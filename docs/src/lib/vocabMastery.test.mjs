import test from 'node:test';
import assert from 'node:assert/strict';
import { MASTERY, applyDrill, remeetGrade, masteryInfo, targetFor, todayCount, isMastered, dueAgain, clampTarget, gapDays, dueLabel } from './vocabMastery.js';

const DAY = 864e5, T0 = Date.parse('2026-12-17T03:00:00Z');   // 10:00 giờ VN
const card = (x = {}) => ({ id: 'c1', original: '你好', translated: 'xin chào', reps: 0, reviewLevel: 0, lapses: 0, prio: 0, state: 'New', nextReviewAt: T0, ...x });

test('đúng 15 lần trong 1 ngày => thành thạo, hẹn gặp lại sau 2 ngày', () => {
  const c = card(); let r;
  for (let i = 1; i <= 14; i++) { r = applyDrill(c, true, T0 + i * 1000); assert.equal(r.newlyMastered, false); assert.equal(isMastered(c), false); }
  r = applyDrill(c, true, T0 + 15000);
  assert.equal(r.newlyMastered, true); assert.ok(isMastered(c)); assert.equal(c.state, 'Mastered');
  assert.equal(c.nextReviewAt, T0 + 15000 + 2 * DAY);
  assert.equal(c.reviewLevel, 7); assert.equal(c.ls, 4);
});

test('mới đúng 14 lần thì chưa thành thạo; qua ngày mới đếm lại từ 0', () => {
  const c = card(); for (let i = 0; i < 14; i++) applyDrill(c, true, T0 + i);
  assert.equal(todayCount(c, T0 + 100).ok, 14);
  assert.equal(todayCount(c, T0 + DAY).ok, 0, 'sang ngày sau bộ đếm về 0');
  applyDrill(c, true, T0 + DAY); assert.equal(isMastered(c), false); assert.equal(c.dc.ok, 1);
});

test('từ khó hôm nay (sai >= 2 lần) cần đủ 20 lần đúng', () => {
  const c = card(); applyDrill(c, false, T0); applyDrill(c, false, T0 + 1);
  assert.equal(targetFor(c, 15, T0 + 2), 20);
  for (let i = 0; i < 19; i++) applyDrill(c, true, T0 + 10 + i);
  assert.equal(isMastered(c), false, '19 lần đúng chưa đủ với từ khó');
  const r = applyDrill(c, true, T0 + 100); assert.ok(r.newlyMastered);
});

test('ưu tiên người dùng chọn 20 lần; giá trị ngoài khoảng bị kẹp về 15-20', () => {
  assert.equal(clampTarget(3), 15); assert.equal(clampTarget(99), 20); assert.equal(clampTarget('18'), 18); assert.equal(clampTarget(NaN), 15);
  const c = card(); for (let i = 0; i < 15; i++) applyDrill(c, true, T0 + i, 20);
  assert.equal(isMastered(c), false); for (let i = 0; i < 5; i++) applyDrill(c, true, T0 + 20 + i, 20); assert.ok(isMastered(c));
});

test('gặp lại: đúng => lên bậc 2 -> 3 -> 7 -> 14 -> 30 ngày, không vượt bậc cuối', () => {
  const c = card(); for (let i = 0; i < 15; i++) applyDrill(c, true, T0 + i);
  let now = T0 + 2 * DAY + 1000; assert.ok(dueAgain(c, now));
  const seq = []; for (let k = 0; k < 6; k++) { const r = applyDrill(c, true, now); assert.ok(r.advanced); seq.push(Math.round((c.nextReviewAt - now) / DAY)); now = c.nextReviewAt + 1; }
  assert.deepEqual(seq, [3, 7, 14, 30, 30, 30]);
  assert.equal(gapDays(99), 30); assert.equal(gapDays(-1), 2);
});

test('gặp lại mà SAI => mất thành thạo, quay về Đang học, phải cày lại', () => {
  const c = card(); for (let i = 0; i < 15; i++) applyDrill(c, true, T0 + i);
  const now = T0 + 3 * DAY, r = applyDrill(c, false, now);
  assert.ok(r.lost); assert.equal(isMastered(c), false); assert.ok(c.reviewLevel <= 3); assert.ok(c.ls <= 3); assert.equal(c.lapses, 1);
  assert.equal(c.dc.ok, 0);
});

test('sai khi CHƯA đến hạn gặp lại thì không bị phạt', () => {
  const c = card(); for (let i = 0; i < 15; i++) applyDrill(c, true, T0 + i);
  const r = applyDrill(c, false, T0 + DAY); assert.equal(r.lost, false); assert.ok(isMastered(c)); assert.equal(c.lapses, 0);
});

test('luyện lần đầu: đánh dấu đã học nhưng hẹn ôn từ ngày mai (không tràn vào "Cần ôn" ngay)', () => {
  const c = card(); applyDrill(c, true, T0);
  assert.equal(c.learned, 1); assert.equal(c.reps, 1); assert.ok(c.nextReviewAt >= T0 + DAY); assert.equal(c.state, 'Learning');
});

test('masteryInfo / dueLabel', () => {
  const c = card(); for (let i = 0; i < 6; i++) applyDrill(c, true, T0 + i);
  let m = masteryInfo(c, 15, T0 + 10); assert.equal(m.n, 6); assert.equal(m.target, 15); assert.equal(m.pct, 40); assert.equal(m.mastered, false);
  for (let i = 0; i < 9; i++) applyDrill(c, true, T0 + 20 + i);
  m = masteryInfo(c, 15, T0 + 100); assert.ok(m.mastered); assert.equal(m.pct, 100); assert.ok(m.dueAt > T0);
  assert.match(dueLabel(m.dueAt, T0 + 100), /sau 2 ngày/); assert.match(dueLabel(m.dueAt, m.dueAt + 5), /đến hạn/); assert.equal(dueLabel(0), '');
  assert.equal(masteryInfo(null).n, 0);
});

test('remeetGrade: chấm lịch ôn SRS cho từ đã thành thạo', () => {
  const c = card(); for (let i = 0; i < 15; i++) applyDrill(c, true, T0 + i);
  assert.equal(remeetGrade(card(), true), false, 'từ chưa thành thạo -> không xử lý');
  const now = T0 + 2 * DAY + 5; assert.ok(remeetGrade(c, true, now)); assert.equal(Math.round((c.nextReviewAt - now) / DAY), 3);
  assert.ok(remeetGrade(c, false, now + 4 * DAY)); assert.equal(isMastered(c), false);
});

test('hằng số đúng yêu cầu 15-20 lần, 2-3 ngày', () => {
  assert.equal(MASTERY.min, 15); assert.equal(MASTERY.max, 20); assert.deepEqual(MASTERY.gapsDays.slice(0, 2), [2, 3]);
});
