import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRawQuizText as p } from './helpers.js';

test('phương án có dấu ? không làm vỡ câu', () => {
    const r = p('Câu 1: Choose.\nA. How are you?\nB. Where to?\nC. Fine.\nĐáp án: B');
    assert.equal(r.length, 1); assert.equal(r[0].o.length, 3); assert.equal(r[0].c, 1);
});
test('dòng đề bắt đầu bằng "Dao" không phải dòng đáp án', () => {
    const r = p('Câu 3: Con lắc.\nDao động với chu kỳ 2 s là\nA. 1\nB. 2\nDA: B');
    assert.match(r[0].q, /Dao động/); assert.equal(r[0].c, 1);
});
test('chữ sau đáp án không bị tính thêm', () => {
    const q = (a) => p('Câu 1: x\nA. 1\nB. 2\nC. 3\nD. 4\nĐáp án: ' + a)[0].c;
    assert.equal(q('B. Cao nguyên'), 1); assert.equal(q('D (cả ba)'), 3); assert.equal(q('là B'), 1);
    assert.deepEqual(q('A, C'), [0, 2]); assert.deepEqual(q('AC'), [0, 2]); assert.deepEqual(q('A và D'), [0, 3]);
});

test('báo đúng câu thiếu đáp án', () => {
    const r = p('Câu 1: x\nA. 1\nB. 2\nĐáp án: B\nCâu 2: y\nA. 1\nB. 2');
    assert.deepEqual(r.missing, [2]); assert.ok(!JSON.stringify(r).includes('missing'));
});
test('đáp án AI dạng chữ/chuỗi không bị thành A', async () => {
    const { quizJsonToLines: j } = await import('../features/library/quizImportHelpers.js');
    const c = (v, type = 'single') => p(j([{ q: 'x', o: ['1', '2', '3'], c: v, type }]).join('\n'));
    assert.equal(c('C')[0].c, 2); assert.equal(c('2')[0].c, 2); assert.deepEqual(c(['A', 'C'], 'multi')[0].c, [0, 2]);
    assert.deepEqual(c(undefined).missing, [1]);
});
