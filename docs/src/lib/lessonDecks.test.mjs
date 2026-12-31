import test from 'node:test';
import assert from 'node:assert/strict';
import { baseTitle, courseIdOf, lessonDecksFromNodes } from './lessonDecks.js';
const v = (w, ln) => ({ original: w, translated: 'nghĩa ' + w, ...(ln ? { ln } : {}) });
const node = (day, nos, words, src = 'scan') => ({ id: 'tb' + day, type: 'lesson', day, lesson: { src, nos, vocab: words.map(w => typeof w === 'string' ? v(w) : w) } });
const shape = r => r.map(d => [d.lessonId, d.items.map(i => i.original)]);

test('gộp các phần của một bài; từ lặp ở bài sau vẫn có ở bài sau', () => {
    const r = lessonDecksFromNodes([node(1, [2], ['点', '菜']), node(2, [2], ['菜', '汤']), node(3, [3], ['点', '小区']), { type: 'review', day: 4 }]);
    assert.deepEqual(shape(r), [['n2', ['点', '菜', '汤']], ['n3', ['点', '小区']]]);
});
test('Ải gộp nhiều bài: chia đúng theo ln; Ải cũ không có ln thì ghi rõ cả dải bài', () => {
    assert.deepEqual(shape(lessonDecksFromNodes([node(1, [2, 3], [v('点', 2), v('小区', 3)])])), [['n2', ['点']], ['n3', ['小区']]]);
    const old = lessonDecksFromNodes([node(1, [2, 3], ['点', '小区'])]);
    assert.deepEqual(shape(old), [['n2-3', ['点', '小区']]]); assert.equal(old[0].label, 'Bài 2-3');
});
test('giáo trình chữ đánh số lại từ đầu hoặc thiếu số -> gom theo ngày', () => {
    assert.deepEqual(lessonDecksFromNodes([node(1, [1], ['a'], 'ai'), node(2, [2], ['b'], 'ai'), node(3, [1], ['c'], 'ai')]).map(d => d.lessonId), ['d1', 'd2', 'd3']);
    assert.deepEqual(lessonDecksFromNodes([node(1, [1], ['a'], 'ai'), node(2, [], ['b'], 'local')]).map(d => d.lessonId), ['d1', 'd2']);
});
test('khoá giáo trình và tên gốc', () => {
    assert.equal(courseIdOf({ bookId: 'b1', createdAt: 5 }), 'b1'); assert.equal(courseIdOf({ createdAt: 5 }), 'p5');
    assert.equal(baseTitle('HSK  3.0 · Phần 2/2 (Bài 10-18)'), 'HSK 3.0');
});
