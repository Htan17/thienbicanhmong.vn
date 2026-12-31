import test from 'node:test';
import assert from 'node:assert/strict';
import { splitIntoDays, splitUnits, parseDayJson, sanitizeQuestion, vocabQuestions, fallbackDay, topUpQuestions, buildTextbookNodes, collectDeckItems, buildDayPrompt, exampleText, TEXTBOOK_LIMITS } from './textbook.js';
import { parseVocabText } from './vocabImport.js';

const book = (n) => Array.from({ length: n }, (_, i) => `第${i + 1}课 Bài ${i + 1}\n你好${i} = xin chào ${i}\n谢谢${i} = cảm ơn ${i}\n再见${i} = tạm biệt ${i}\n`).join('\n');
const seq = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test('splitIntoDays: chia theo đầu mục 第X课, đủ số ngày, không ngày rỗng, giữ nguyên thứ tự', () => {
    const r = splitIntoDays(book(20), 10);
    assert.equal(r.days, 10); assert.equal(r.parts.length, 10);
    assert.ok(r.parts.every(p => p.text.trim().length > 0));
    assert.match(r.parts[0].title, /第1课/);
    const joined = r.parts.map(p => p.text).join('\n');
    for (let i = 1; i <= 20; i++) assert.ok(joined.includes(`第${i}课`));
    assert.ok(joined.indexOf('第2课') < joined.indexOf('第19课'));
});

test('splitIntoDays: nhận Bài/Lesson/Unit và cân theo độ dài', () => {
    const t = 'Lesson 1\n' + 'a '.repeat(50) + '\nLesson 2\n' + 'b '.repeat(50) + '\nUnit 3\n' + 'c '.repeat(50);
    assert.equal(splitUnits(t).length, 3);
    assert.equal(splitIntoDays(t, 3).days, 3);
});

test('splitIntoDays: ít đầu mục hơn số ngày -> tách theo đoạn; quá ngắn -> giảm số ngày, không tạo ngày rỗng', () => {
    const para = Array.from({ length: 30 }, (_, i) => 'Đoạn số ' + i + ' ' + 'x'.repeat(100)).join('\n\n');
    assert.equal(splitIntoDays(para, 12).days, 12);
    const tiny = splitIntoDays('một dòng duy nhất', 10);
    assert.equal(tiny.days, 1); assert.equal(tiny.parts.length, 1);
    assert.deepEqual(splitIntoDays('   ', 5), { days: 0, parts: [] });
});

test('splitIntoDays: cắt ở maxChars', () => {
    const r = splitIntoDays('x'.repeat(TEXTBOOK_LIMITS.maxChars + 5000), 3);
    assert.ok(r.parts.reduce((a, p) => a + p.text.length, 0) <= TEXTBOOK_LIMITS.maxChars + 5);
});

test('parseDayJson: làm sạch, bỏ câu hỏi sai, chịu được ```json và chữ thừa', () => {
    const raw = 'Đây là kết quả:\n```json\n' + JSON.stringify({ title: 'Chào hỏi', topics: ['Chào hỏi', 'a', 'b', 'c', 'd'], summary: 'Tóm tắt', vocab: [{ original: '你好', pinyin: 'nǐ hǎo', translated: 'xin chào' }, { original: '', translated: 'x' }], grammar: ['A + 是 + B'],
        questions: [{ q: 'ok', o: ['a', 'b', 'c', 'd'], c: 1 }, { q: 'c ngoài phạm vi', o: ['a', 'b'], c: 5 }, { q: 'trùng', o: ['a', 'a'], c: 0 }, { q: '', o: ['a', 'b'], c: 0 }, null] }) + '\n```';
    const d = parseDayJson(raw);
    assert.equal(d.title, 'Chào hỏi'); assert.equal(d.topics.length, 3); assert.equal(d.vocab.length, 1); assert.equal(d.questions.length, 1);
    assert.equal(d.questions[0].type, 'single'); assert.equal(d.questions[0].c, 1);
    assert.throws(() => parseDayJson('không có json'));
});

test('sanitizeQuestion: c phải là số nguyên trong phạm vi đáp án', () => {
    assert.equal(sanitizeQuestion({ q: 'x', o: ['a', 'b'], c: 1.5 }), null);
    assert.equal(sanitizeQuestion({ q: 'x', o: ['a', 'b'], c: '1' }).c, 1);
});

test('vocabQuestions: đáp án đúng nằm trong options, c trỏ đúng; thiếu từ -> rỗng', () => {
    const vocab = [['你好', 'xin chào'], ['谢谢', 'cảm ơn'], ['再见', 'tạm biệt'], ['老师', 'giáo viên'], ['学生', 'học sinh']].map(([original, translated]) => ({ original, translated, pinyin: '' }));
    const qs = vocabQuestions(vocab, 5, seq());
    assert.equal(qs.length, 5);
    qs.forEach(q => { assert.equal(q.o.length, 4); assert.equal(new Set(q.o).size, 4); const w = q.q.match(/"(.+?)"/)[1]; assert.equal(q.o[q.c], vocab.find(v => v.original === w).translated); });
    assert.deepEqual(vocabQuestions(vocab.slice(0, 3), 5), []);
});

test('fallbackDay: không AI vẫn ra bài (từ vựng nhận diện tại chỗ + câu hỏi); không có từ vựng -> 1 câu tự kiểm', () => {
    const part = splitIntoDays(book(2), 2).parts[0];
    const d = fallbackDay({ part: { title: part.title, text: part.text + '\n老师 = giáo viên\n学生 = học sinh' }, day: 1, qCount: 6, parseVocab: parseVocabText, rnd: seq() });
    assert.ok(d.vocab.length >= 4); assert.ok(d.questions.length >= 1); assert.equal(d.local, true);
    const empty = fallbackDay({ part: { title: 'Trống', text: 'chỉ là một đoạn văn xuôi dài không có cột nào' }, day: 2, qCount: 6, parseVocab: parseVocabText });
    assert.equal(empty.questions.length, 1); assert.equal(empty.questions[0].c, 0);
    assert.doesNotThrow(() => fallbackDay({ part: { title: 't', text: 'x' }, day: 1, qCount: 5 })); // không có parseVocab
});

test('topUpQuestions: AI trả thiếu câu -> bổ sung từ từ vựng', () => {
    const vocab = Array.from({ length: 6 }, (_, i) => ({ original: 'w' + i, translated: 'm' + i, pinyin: '' }));
    const d = topUpQuestions({ title: 't', vocab, questions: [] }, 5, seq());
    assert.equal(d.questions.length, 5);
    const full = topUpQuestions({ title: 't', vocab, questions: [{}, {}, {}] }, 5);
    assert.equal(full.questions.length, 3);
});

test('buildTextbookNodes: ngày 1 mở khoá, còn lại khoá; có Ôn Tập/Boss theo độ khó; mọi Ải có câu hỏi; giữ lesson', () => {
    const days = Array.from({ length: 8 }, (_, i) => ({ title: 'N' + (i + 1), topics: ['T' + (i % 2)], summary: 's', vocab: [{ original: 'a' + i, translated: 'b', pinyin: '' }], grammar: ['g'], questions: [{ q: 'q' + i, type: 'single', o: ['x', 'y'], c: 0 }] }));
    const nodes = buildTextbookNodes(days, { reviewEvery: 4, bossEvery: 7 }, seq());
    assert.equal(nodes.filter(n => n.type === 'lesson').length, 8);
    assert.equal(nodes.filter(n => n.type === 'review').length, 1);
    assert.equal(nodes.filter(n => n.type === 'boss').length, 1);
    assert.equal(nodes[0].status, 'unlocked'); assert.ok(nodes.slice(1).every(n => n.status === 'locked'));
    assert.ok(nodes.every(n => n.questions.length > 0 && n.topics.length > 0));
    assert.equal(new Set(nodes.map(n => n.id)).size, nodes.length);
    assert.equal(nodes[0].lesson.grammar[0], 'g');
    assert.equal(buildTextbookNodes(days, { reviewEvery: 0, bossEvery: 0 }).length, 8);
});

test('collectDeckItems: bỏ trùng từ gốc giữa các ngày', () => {
    const items = collectDeckItems([{ vocab: [{ original: 'A', translated: 'a' }, { original: 'B', translated: 'b' }] }, { vocab: [{ original: 'a', translated: 'a2' }, { original: 'C', translated: 'c' }] }]);
    assert.deepEqual(items.map(i => i.original), ['A', 'B', 'C']);
});

test('buildDayPrompt: chứa tên giáo trình, số ngày, và cắt nội dung quá dài', () => {
    const p = buildDayPrompt({ dayText: 'x'.repeat(50000), day: 2, totalDays: 7, qCount: 10, bookTitle: 'HSK 3 (3.0)' });
    assert.match(p, /HSK 3 \(3\.0\)/); assert.match(p, /NGÀY 2\/7/); assert.ok(p.length < 15000);
});

test('từ vựng có câu ví dụ + bản dịch: parse, gộp cho flashcard, gắn trang sách vào ngày', () => {
  const r = parseDayJson(JSON.stringify({ summary: 's', vocab: [{ original: '家', pinyin: 'jiā', translated: 'nhà', example: '我家有四口人。', exampleTranslated: 'Nhà tôi có bốn người.' }, { original: '妈妈', translated: 'mẹ' }], grammar: [], questions: [] }));
  assert.equal(r.vocab[0].example, '我家有四口人。'); assert.equal(r.vocab[0].exampleTranslated, 'Nhà tôi có bốn người.'); assert.equal(r.vocab[1].example, '');
  assert.equal(exampleText(r.vocab[0]), '我家有四口人。 — Nhà tôi có bốn người.'); assert.equal(exampleText(r.vocab[1]), '');
  assert.match(buildDayPrompt({ title: 'Bài 1', text: 'x', difficulty: undefined }) || '', /exampleTranslated|example/);
});
