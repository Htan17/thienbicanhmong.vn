import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
test('rules: chuỗi tự lên chỉ đổi streakCount + lastPlayedDate về hôm nay (giờ máy chủ), đúng số', () => {
  assert.match(rules, /function ownerStreakTick\(\)/);
  assert.match(rules, /hasOnly\(\['streakCount', 'lastPlayedDate'\]\)/);
  assert.match(rules, /vnToday\(\)/); assert.match(rules, /\|\| \(isOwner\(uid\) && ownerStreakTick\(\)\)/);
  assert.match(rules, /streakRestorePending/);
});
