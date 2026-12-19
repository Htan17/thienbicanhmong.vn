import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonInfo, deckGroupOf, groupDecks, tileLabel, verdictOf, nextLesson, sumGroup } from './deckGroups.js';

test('lessonInfo: nhận "<giáo trình> Bài N" và các biến thể', () => {
  assert.deepEqual(lessonInfo('HSK 3.0 Bài 1'), { group: 'HSK 3.0', no: 1, kw: 'Bài', rest: '' });
  assert.equal(lessonInfo('Giáo trình X - Ngày 12').group, 'Giáo trình X');
  assert.equal(lessonInfo('Giáo trình X - Ngày 12').no, 12);
  assert.equal(lessonInfo('新HSK3 第5课').no, 5);
  assert.equal(lessonInfo('HSK 3.0 bài 18: Sức khoẻ').rest, 'Sức khoẻ');
});
test('lessonInfo: không nhầm tên thường', () => {
  assert.equal(lessonInfo('Birthday 3'), null);
  assert.equal(lessonInfo('Bài 3'), null);
  assert.equal(lessonInfo('Từ vựng IELTS'), null);
  assert.equal(lessonInfo(''), null);
});
test('deckGroupOf: trường group ưu tiên hơn tên', () => {
  assert.equal(deckGroupOf({ name: 'Abc', group: 'Sách Y', no: 4 }).no, 4);
  assert.equal(deckGroupOf({ name: 'Abc' }), null);
});
const D = (id, name, t, x = {}) => ({ id, name, createdAt: t, n: 10, sb: [10, 0, 0, 0], st: [10, 0, 0, 0, 0], pct: 0, remaining: 10, unl: 10, due: 0, lv: 0, ...x });
test('groupDecks: gom bộ cùng giáo trình (kể cả chỉ 1 bài), sắp theo số bài; bộ không có số bài giữ nguyên', () => {
  const r = groupDecks([D('a', 'HSK 3.0 Bài 10', 5), D('b', 'HSK 3.0 Bài 2', 3), D('c', 'HSK 3.0 Bài 1', 1), D('d', 'Từ lẻ', 9), D('e', 'Sách Z Bài 1', 2)]);
  const g = r.find(x => x.type === 'group');
  assert.equal(g.name, 'HSK 3.0'); assert.deepEqual(g.items.map(x => x.id), ['c', 'b', 'a']);
  assert.equal(r.filter(x => x.type === 'single').length, 1);          // chỉ "Từ lẻ"; "Sách Z Bài 1" thành nhóm 1 bài
  assert.equal(r.filter(x => x.type === 'group').length, 2);
  assert.equal(r[0].type, 'single'); assert.equal(r[0].deck.id, 'd');   // mới tạo nhất lên đầu
});
test('tileLabel', () => {
  const [g] = groupDecks([D('a', 'HSK 3.0 Bài 10', 5), D('b', 'HSK 3.0 Bài 2', 3)]);
  assert.equal(tileLabel(g.items[0], g.name), 'Bài 2');
  assert.equal(tileLabel({ name: 'HSK 3.0 - Ôn tập' }, 'HSK 3.0'), 'Ôn tập');
});
test('verdictOf + nextLesson + sumGroup', () => {
  assert.equal(verdictOf(D('a', 'x', 1)).k, 'new');
  assert.equal(verdictOf(D('a', 'x', 1, { sb: [0, 0, 2, 8], unl: 0 })).k, 'master');
  assert.equal(verdictOf(D('a', 'x', 1, { sb: [0, 8, 2, 0], unl: 0, pct: 20 })).k, 'learning');
  assert.equal(verdictOf(D('a', 'x', 1, { sb: [0, 2, 6, 2], unl: 0, pct: 60 })).k, 'good');
  const items = [D('1', 'a', 1, { unl: 0, remaining: 0, sb: [0, 0, 0, 10] }), D('2', 'b', 2), D('3', 'c', 3)];
  assert.equal(nextLesson(items).id, '2');
  assert.equal(nextLesson([items[0]]), null);
  const s = sumGroup(items); assert.equal(s.n, 30); assert.equal(s.sb[3], 10); assert.equal(s.doneLessons, 1);
});
