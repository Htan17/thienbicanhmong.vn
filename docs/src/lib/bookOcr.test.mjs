import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPagesPrompt, parsePagesJson, mergeLessons, lessonsToDays, dayQuestions, buildBookDays, bookDeckItems, fileFingerprint, pinyinQuestions, sentenceQuestions } from './bookOcr.js';
import { buildTextbookNodes } from './textbook.js';

const seq = () => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const V = (o, p, t, tr = '') => ({ original: o, pinyin: p, pos: 'dt.', translated: t, track: tr });
const mkPage = (page, o = {}) => ({ page, kind: 'other', lessonNo: null, lessonTitle: '', vocab: [], sentences: [], grammar: [], tracks: [], ...o });
// Sách giả lập theo cấu trúc thật: bìa/mục lục -> Bài 1 (4 trang) -> Bài 2 (3 trang) -> phụ lục in lại "Bài 1"
const words = (pre, n) => Array.from({ length: n }, (_, i) => V(pre + i, 'py' + pre + i, 'nghĩa ' + pre + i, '1-4'));
const sents = (pre, n) => Array.from({ length: n }, (_, i) => ({ zh: '句子' + pre + i, pinyin: 'ju' + i, vi: 'câu ' + pre + i, speaker: '', track: '' }));
const BOOK = [
    mkPage(1, { kind: 'cover' }), mkPage(2, { kind: 'toc' }),
    mkPage(3, { kind: 'lesson', lessonNo: 1, lessonTitle: '我们去机场接你们', tracks: ['1-1'] }),
    mkPage(4, { kind: 'vocab', vocab: words('a', 8), tracks: ['1-4'] }),
    mkPage(5, { kind: 'text', sentences: sents('a', 10), tracks: ['1-5'] }),
    mkPage(6, { kind: 'exercise' }),
    mkPage(7, { kind: 'lesson', lessonNo: 2, lessonTitle: '第二课', vocab: words('b', 6) }),
    mkPage(8, { kind: 'text', lessonNo: 2, sentences: sents('b', 8), tracks: ['2-3'] }),
    mkPage(9, { kind: 'grammar', grammar: [{ title: '疑问代词', note: 'đại từ nghi vấn', examples: ['谁来了'] }] }),
    mkPage(10, { kind: 'other', lessonNo: 1, lessonTitle: 'phụ lục đáp án' }),
    mkPage(11, { kind: 'other' })
];

test('parsePagesJson: chịu ```json, ép đúng trang, bỏ mục thiếu dữ liệu, chuẩn hoá mã audio', () => {
    const raw = 'ok\n```json\n' + JSON.stringify({ pages: [
        { page: 16, kind: 'vocab', lessonNo: '1', lessonTitle: '我们去机场接你们', vocab: [{ original: '行李', pinyin: 'xíngli', pos: 'dt.', translated: 'hành lý', track: 'Track 1_4' }, { original: '', translated: 'x' }], sentences: [{ zh: '我的行李怎么还没出来？', vi: 'Hành lý của tôi sao vẫn chưa ra?' }, { zh: '' }], tracks: ['1-4', '1-5', 'xyz'] },
        { page: 99, kind: 'weird', lessonNo: 0 } ] }) + '\n```';
    const r = parsePagesJson(raw, [16, 17]);
    assert.equal(r.length, 2); assert.equal(r[0].page, 16); assert.equal(r[1].page, 17);       // số trang sai nhưng đủ số lượng -> theo thứ tự
    assert.equal(r[0].lessonNo, 1); assert.equal(r[0].vocab.length, 1); assert.equal(r[0].vocab[0].track, '1-4');
    assert.equal(r[0].sentences.length, 1); assert.deepEqual(r[0].tracks, ['1-4', '1-5']);
    assert.equal(r[1].kind, 'other'); assert.equal(r[1].lessonNo, null);
    assert.throws(() => parsePagesJson('không phải json', [1]));
    assert.equal(parsePagesJson('{"pages":[{"page":5}]}', [16, 17]).length, 0);                   // thiếu trang và không đoán được -> bỏ, gọi lại sau
});

test('mergeLessons: bỏ bìa/mục lục, nối trang liền kề vào bài, bỏ phụ lục in lại số bài cũ', () => {
    const ls = mergeLessons([...BOOK].reverse());       // thứ tự vào bất kỳ
    assert.equal(ls.length, 2);
    assert.deepEqual(ls[0].pages, [3, 4, 5, 6]); assert.equal(ls[0].title, '我们去机场接你们');
    assert.equal(ls[0].vocab.length, 8); assert.equal(ls[0].sentences.length, 10);
    assert.deepEqual(ls[1].pages, [7, 8, 9]); assert.equal(ls[1].grammar.length, 1);
    assert.deepEqual(ls[0].tracks.sort(), ['1-1', '1-4', '1-5']);
    assert.ok(!ls.some(l => l.pages.includes(10)));
});

test('mergeLessons: trang thất bại/rỗng không làm hỏng; không có bài nào -> []', () => {
    assert.deepEqual(mergeLessons([mkPage(1, { kind: 'cover' }), { page: 2, failed: true }]), []);
    assert.deepEqual(mergeLessons([]), []);
});

test('lessonsToDays: ít ngày hơn bài -> gộp bài; nhiều ngày hơn -> tách bài; luôn đủ ngày không rỗng, không mất mục nào', () => {
    const ls = mergeLessons(BOOK);
    const one = lessonsToDays(ls, 1); assert.equal(one.length, 1); assert.equal(one[0].vocab.length, 14); assert.deepEqual(one[0].nos, [1, 2]);
    const two = lessonsToDays(ls, 2); assert.equal(two.length, 2); assert.match(two[0].title, /^Bài 1/);
    const six = lessonsToDays(ls, 6);
    assert.ok(six.length >= 2 && six.length <= 6);
    assert.equal(six.reduce((a, d) => a + d.vocab.length, 0), 14); assert.equal(six.reduce((a, d) => a + d.sentences.length, 0), 18);
    assert.ok(six.every(d => d.pages.length > 0 && d.title));
    assert.equal(new Set(six.flatMap(d => d.pages)).size, six.reduce((a, d) => a + d.pages.length, 0)); // mỗi trang thuộc đúng 1 ngày
    const many = lessonsToDays(ls, 40); assert.ok(many.length <= 7);                                   // không tạo ngày rỗng khi sách không đủ nội dung
});

test('lessonsToDays: nhóm gộp cân khối lượng, mỗi nhóm >= 1 bài', () => {
    const ls = Array.from({ length: 9 }, (_, i) => ({ no: i + 1, title: 't', pages: [i * 2 + 1, i * 2 + 2], pageTracks: {}, vocab: words('w' + i + '_', 5), sentences: [], grammar: [] }));
    const d = lessonsToDays(ls, 4); assert.equal(d.length, 4); assert.equal(d.flatMap(x => x.nos).length, 9);
    assert.ok(d.every(x => x.nos.length >= 1));
});

test('câu hỏi: đáp án đúng nằm trong lựa chọn, c đúng; thiếu dữ liệu -> không tạo câu hỏng; luôn >= 1 câu', () => {
    const d = lessonsToDays(mergeLessons(BOOK), 2)[0];
    const qs = dayQuestions(d, 10, seq());
    assert.ok(qs.length >= 5);
    qs.forEach(q => { assert.equal(q.type, 'single'); assert.ok(q.c >= 0 && q.c < q.o.length); assert.equal(new Set(q.o).size, q.o.length); });
    const pq = pinyinQuestions(d.vocab, 3, seq()); pq.forEach(q => { const w = q.q.match(/"(.+?)"/)[1]; assert.equal(q.o[q.c], d.vocab.find(v => v.original === w).pinyin); });
    sentenceQuestions(d.sentences, 3, seq()).forEach(q => { const z = q.q.match(/"(.+?)"/)[1]; assert.equal(q.o[q.c], d.sentences.find(s => s.zh === z).vi); });
    assert.equal(dayQuestions({ title: 'x', vocab: [], sentences: [] }, 6).length, 1);
});

test('buildBookDays -> buildTextbookNodes: Ải có lesson.pages/sentences/tracks; ngày 1 mở khoá; id duy nhất', () => {
    const days = lessonsToDays(mergeLessons(BOOK), 4);
    const nodes = buildTextbookNodes(buildBookDays(days, 8, seq()), { reviewEvery: 2, bossEvery: 0 }, seq());
    const lessons = nodes.filter(n => n.type === 'lesson');
    assert.equal(lessons.length, days.length); assert.equal(nodes[0].status, 'unlocked');
    assert.ok(lessons.every(n => Array.isArray(n.lesson.pages) && n.lesson.pages.length > 0 && Array.isArray(n.lesson.sentences)));
    assert.ok(lessons[0].lesson.tracks.length >= 1); assert.equal(new Set(nodes.map(n => n.id)).size, nodes.length);
    assert.ok(nodes.every(n => n.questions.length > 0));
});

test('bookDeckItems: bỏ trùng, gắn câu ví dụ có chứa từ', () => {
    const days = [{ vocab: [V('你好', 'nǐ hǎo', 'xin chào'), V('你好', 'x', 'trùng')], sentences: [{ zh: '你好吗？', vi: 'khoẻ không?' }] }];
    const it = bookDeckItems(days); assert.equal(it.length, 1); assert.equal(it[0].example, '你好吗？'); assert.equal(it[0].pos, 'dt.');
});

test('fileFingerprint ổn định; prompt nhắc đủ số trang', () => {
    assert.equal(fileFingerprint('a.pdf', 10, 5), fileFingerprint('a.pdf', 10, 5)); assert.notEqual(fileFingerprint('a.pdf', 10, 5), fileFingerprint('a.pdf', 11, 5));
    const p = buildPagesPrompt([16, 17, 18], 'HSK 3'); assert.match(p, /3 TRANG LIÊN TIẾP/); assert.match(p, /HSK 3/);
});
