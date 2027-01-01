// Ngữ pháp cho Bí Tịch tiếng Anh: chỉ phân tích câu tiếng Anh, không làm mất dữ liệu khi lưu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeGrammar, buildGrammarPrompt, isEnglishQuestion, mergeGrammar, parseGrammar, pendingGrammar, saveGrammar, GRAM_BATCH, GRAM_MAX_S } from './quizGrammar.js';
import { makeFake } from './fakeFirestore.mjs';
import { buildQuizFromCards } from './srsTyping.js';

const one = (q, o = []) => ({ q, o, c: 0, type: 'single' });

test('nhận ra câu tiếng Anh (đề Anh, trọng âm, đọc hiểu, từ vựng)', () => {
    for (const q of [
        one('She ___ to school every day.', ['go', 'goes', 'went', 'gone']),
        one('He is ___ doctor.', ['a', 'an', 'the', 'no']),
        one('___ you like tea?', ['Do', 'Does', 'Is', 'Are']),
        one('Choose the word that is closest in meaning to "happy".', ['glad', 'sad', 'angry', 'tired']),
        one('Mark the best answer: I have lived here ___ 2010.', ['since', 'for', 'in', 'at']),
        one('Chọn từ có trọng âm khác các từ còn lại.', ['begin', 'listen', 'happen', 'enter']),
        one('Đọc đoạn sau:\nTom lives in a small house with his family. He goes to work by bus every morning.\nWhere does Tom live?', ['house', 'flat', 'hotel', 'farm']),
        one('Nghĩa của "print" là gì?', ['in', 'xin chào', 'quyển sách', 'con mèo']),
        one('Từ nào có nghĩa là "in"?', ['print', 'book', 'hello', 'cat']),
    ]) assert.equal(isEnglishQuestion(q), true, q.q);
});

test('không gọi AI cho đề môn khác', () => {
    for (const q of [
        one('Tổ chức ASEAN được thành lập năm nào?', ['1967', '1945', '1995', '2000']),
        one('Hội nghị Yalta có sự tham gia của những ai?', ['Stalin, Roosevelt, Churchill', 'Truman, Attlee, Stalin', 'Hitler, Mussolini', 'De Gaulle']),
        one('Chất nào sau đây là bazơ mạnh?', ['NaOH', 'KOH', 'HCl', 'NaCl']),
        one('Giá trị của sin x khi x = 0 là', ['0', '1', '-1', '2']),
        one('Đọc đoạn thông tin sau: Cách mạng tháng Tám năm 1945 đã giành thắng lợi.', ['Đúng', 'Sai']),
        one('Nghĩa của "学习" là gì?', ['học', 'chơi', 'ăn', 'ngủ']),
        one('2 + 2 = ?', ['3', '4', '5', '6']),
    ]) assert.equal(isEnglishQuestion(q), false, q.q);
});

test('Bí Tịch sinh từ bộ từ tiếng Anh: câu nào cũng được phân tích', () => {
    const cards = [['print', 'in'], ['book', 'quyển sách'], ['hello', 'xin chào'], ['water', 'nước'], ['teacher', 'giáo viên']]
        .map(([original, translated], id) => ({ id: 'c' + id, original, translated }));
    const quiz = buildQuizFromCards(cards, { count: 5 });
    assert.ok(quiz.length >= 3);
    assert.equal(pendingGrammar(quiz).length, quiz.length);
});

test('prompt đánh số từ 1; đoạn văn dài giữ phần cuối', () => {
    const p = buildGrammarPrompt([one('x'.repeat(2000) + ' QUESTION?', ['a', 'b'])]);
    assert.match(p, /#1 …x+ QUESTION\?/);
    assert.match(p, /A\. a \| B\. b/);
});

test('đọc kết quả AI: bỏ mục rỗng, cắt độ dài, sai định dạng thì báo lỗi', () => {
    const m = parseGrammar('```json\n[{"id":1,"s":"' + 'a'.repeat(999) + '","vd":""},{"id":2,"s":""},null]\n```');
    assert.equal(m.size, 1);
    assert.equal(m.get(1).s.length, GRAM_MAX_S);
    assert.equal('vd' in m.get(1), false);
    assert.throws(() => parseGrammar('xin lỗi'), /định dạng/);
});

const english = (n) => Array.from({ length: n }, (_, i) => one(`She ___ to school number ${i} every day.`, ['go', 'goes']));

test('chia lô; một lô lỗi thì lô khác vẫn giữ kết quả', async () => {
    let calls = 0;
    const r = await analyzeGrammar(english(GRAM_BATCH + 5), async () => { calls++; if (calls === 2) throw new Error('quota'); return '[{"id":1,"s":"Hiện tại đơn"}]'; });
    assert.equal(calls, 2);
    assert.equal(r.total, GRAM_BATCH + 5);
    assert.equal(r.found.size, 1);
    assert.ok(r.failed > 0);
});

test('câu mà đáp án là từ tiếng Anh: chỉ hiện sau khi trả lời', async () => {
    const r = await analyzeGrammar([one('Từ nào có nghĩa là "in"?', ['print', 'book'])], async () => '[{"id":1,"s":"print (v)"}]');
    assert.equal(r.found.get(0).after, true);
});

test('lưu vào hồ sơ mới nhất: giữ sửa đổi của người dùng và các Bí Tịch khác', async () => {
    const fs = makeFake(), source = english(2);
    fs.setDoc('users/u1', { name: 'a', library: [{ id: 1, title: 'khác', data: [] }, { id: 2, title: 'Anh', code: 'x'.repeat(40), shortCode: 'ABCDEFGH', data: [source[1], one('Câu mới thêm trong lúc AI chạy', ['1', '2'])] }] });
    const found = new Map([[0, { s: 'bỏ' }], [1, { s: 'Hiện tại đơn' }]]);
    const r = await saveGrammar(fs, 'u1', 2, source, found, { now: 5 });
    assert.deepEqual(r, { status: 'ok', added: 1 });
    const [other, item] = fs.docs.get('users/u1').library;
    assert.equal(other.title, 'khác');
    assert.equal(item.data.length, 2);
    assert.equal(item.data[0].gram.s, 'Hiện tại đơn');
    assert.equal(item.data[1].gram, undefined);
    assert.equal(item.gramAt, 5);
    assert.equal(item.code, '');
    assert.equal('shortCode' in item, false);
});

test('Bí Tịch đã xoá hoặc hồ sơ hết chỗ thì không ghi', async () => {
    const fs = makeFake(), source = english(1);
    fs.setDoc('users/u1', { library: [{ id: 1, title: 'to', data: [source[0], one('n'.repeat(939800))] }] });
    assert.equal((await saveGrammar(fs, 'u1', 9, source, new Map())).status, 'gone');
    assert.equal((await saveGrammar(fs, 'u1', 1, source, new Map([[0, { s: 'x'.repeat(300) }]]))).status, 'full');
    assert.equal(fs.docs.get('users/u1').library[0].data[0].gram, undefined);
});

test('mergeGrammar không ghi đè ngữ pháp đã có', () => {
    const q = { ...english(1)[0], gram: { s: 'cũ' } };
    assert.equal(mergeGrammar([q], [q], new Map([[0, { s: 'mới' }]])).added, 0);
});
