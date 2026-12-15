import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeasonResults, buildGuildAwards } from './seasonDirect.js';
test('bảng mùa: lọc <3 bài, xếp hạng, thưởng đúng bậc', () => {
  const docs = Array.from({ length: 12 }, (_, i) => ({ uid: 'u' + i, seasonScore: 100 - i, seasonLessons: 3 }));
  docs.push({ uid: 'x', seasonScore: 999, seasonLessons: 1 }, { uid: 'z', seasonScore: 0, seasonLessons: 9 });
  const r = buildSeasonResults(docs);
  assert.equal(r.x, undefined); assert.equal(r.z, undefined);
  assert.deepEqual(r.u0, { s: 3000, f: 80, k: 1 }); assert.deepEqual(r.u1, { s: 2000, f: 50, k: 2 }); assert.deepEqual(r.u2, { s: 1200, f: 30, k: 3 });
  assert.deepEqual(r.u3, { s: 400, f: 10, k: 4 }); assert.deepEqual(r.u10, { s: 150, f: 0, k: 11 });
});
test('top 3 tông môn theo cấp rồi exp', () => {
  const a = buildGuildAwards([{ id: 'a', level: 1, exp: 9 }, { id: 'b', level: 3, exp: 1 }, { id: 'c', level: 3, exp: 5 }, { id: 'd', level: 2, exp: 99 }]);
  assert.deepEqual(a, [{ id: 'c', add: 5000 }, { id: 'b', add: 3000 }, { id: 'd', add: 1000 }]);
});
