// Tăng tốc Thẻ Vô Cực: XP nhân hệ số, hạn mức ngày nhân theo, mỗi lần ghi vẫn ≤120 (firestore.rules).
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { PASS_SOURCES, XP_BOOST, studyXp, bindPassXp, pendingXp, dailyLeft } = await import('./passXp.js');

test('XP nhân hệ số, hạn mức ngày cũng vậy, ghi theo khúc ≤120', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [];
  bindPassXp('u-boost', async (uid, n) => { writes.push(n); return true; });
  assert.equal(XP_BOOST, 3);
  assert.equal(PASS_SOURCES.quiz.daily, 2400);
  assert.match(PASS_SOURCES.quiz.rule, /\+6 XP mỗi câu đúng \(tối đa 300\/lượt\)/);
  assert.equal(studyXp('quiz', 100), 300);
  t.mock.timers.tick(3000);
  for (let i = 0; i < 10; i++) await Promise.resolve();
  assert.deepEqual(writes, [120, 120, 60]);
  assert.equal(pendingXp(), 0);
  assert.equal(studyXp('lookup', 1000), 60);   // chạm hạn mức ngày đã nhân
  assert.equal(studyXp('lookup', 1), 0);
  assert.equal(dailyLeft('quiz'), 2100);
});
