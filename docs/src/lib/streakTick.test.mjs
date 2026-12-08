import test from 'node:test'; import assert from 'node:assert/strict';
const mod = await import('./streakPlan.js');
const d = (s) => Date.parse(s + 'T12:00:00+07:00');
test('streakTickPlan: lên khi hôm qua có chơi / chưa có chuỗi; không khi đã tính hôm nay hoặc chuỗi đứt', () => {
  const now = d('2026-12-08');
  assert.deepEqual(mod.streakTickPlan({ streakCount: 4, lastPlayedDate: '2026-12-07' }, now), { streakCount: 5, lastPlayedDate: '2026-12-08' });
  assert.deepEqual(mod.streakTickPlan({}, now), { streakCount: 1, lastPlayedDate: '2026-12-08' });
  assert.deepEqual(mod.streakTickPlan({ streakCount: 0, lastPlayedDate: '2026-11-01' }, now), { streakCount: 1, lastPlayedDate: '2026-12-08' });
  assert.equal(mod.streakTickPlan({ streakCount: 4, lastPlayedDate: '2026-12-08' }, now), null);
  assert.equal(mod.streakTickPlan({ streakCount: 4, lastPlayedDate: '2026-12-05' }, now), null);
  assert.equal(mod.streakTickPlan({ streakCount: 4, lastPlayedDate: '2026-12-07', streakRestorePending: true }, now), null);
});
