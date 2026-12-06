import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NOTIF, DEFAULT_PERSONAL, NOTIF_GROUPS, normalizeNotif, normalizePersonal, inReceiveWindow, isValidTz } from './prefsModel.js';

test('normalizeNotif: rỗng/rác -> mặc định (SMART, push tắt, 6 nhóm bật, 07:00-22:00)', () => {
  assert.deepEqual(normalizeNotif(null), { ...DEFAULT_NOTIF, groups: { ...DEFAULT_NOTIF.groups }, quiet: { ...DEFAULT_NOTIF.quiet, restDays: [] } });
  assert.equal(normalizeNotif('x').mode, 'smart'); assert.equal(normalizeNotif({}).push, false);
  assert.equal(Object.keys(normalizeNotif({}).groups).length, NOTIF_GROUPS.length);
});
test('normalizeNotif: chặn giá trị sai (giờ, múi giờ, chế độ, ngày nghỉ)', () => {
  const n = normalizeNotif({ mode: 'spam', quiet: { start: '25:00', end: '9:5', tz: 'Not/AZone', restDays: [1, 1, 9, 'x', 6, 0] }, groups: { messages: false, bogus: true } });
  assert.equal(n.mode, 'smart'); assert.equal(n.quiet.start, '07:00'); assert.equal(n.quiet.end, '22:00'); assert.equal(n.quiet.tz, '');
  assert.deepEqual(n.quiet.restDays, [0, 1, 6]); assert.equal(n.groups.messages, false); assert.equal('bogus' in n.groups, false);
  assert.equal(normalizeNotif({ quiet: { tz: 'Asia/Ho_Chi_Minh' } }).quiet.tz, 'Asia/Ho_Chi_Minh'); assert.equal(isValidTz('nope'), false);
});
test('normalizePersonal: kẹp mục tiêu 5-240, giờ nhắc hợp lệ, mặc định riêng tư mở', () => {
  assert.equal(normalizePersonal({ learning: { dailyGoalMin: 9999 } }).learning.dailyGoalMin, 240);
  assert.equal(normalizePersonal({ learning: { dailyGoalMin: 'abc' } }).learning.dailyGoalMin, DEFAULT_PERSONAL.learning.dailyGoalMin);
  assert.equal(normalizePersonal({ learning: { reminderTime: '7pm' } }).learning.reminderTime, '19:00');
  assert.equal(normalizePersonal(null).privacy.allowFollow, true); assert.equal(normalizePersonal(null).ui.reduceMotion, false);
});
test('inReceiveWindow: khung thường, qua nửa đêm, và start==end = cả ngày', () => {
  const q = { start: '07:00', end: '22:00' };
  assert.equal(inReceiveWindow(q, 7 * 60), true); assert.equal(inReceiveWindow(q, 22 * 60), false); assert.equal(inReceiveWindow(q, 3 * 60), false);
  const n = { start: '22:00', end: '06:00' }; assert.equal(inReceiveWindow(n, 23 * 60), true); assert.equal(inReceiveWindow(n, 5 * 60), true); assert.equal(inReceiveWindow(n, 12 * 60), false);
  assert.equal(inReceiveWindow({ start: '08:00', end: '08:00' }, 3 * 60), true);
});

import { ACCENTS, FONT_SCALES } from './prefsModel.js';
test('normalizePersonal: màu nhấn + cỡ chữ chỉ nhận giá trị hợp lệ, mặc định Kim sắc/100%', () => {
  assert.equal(normalizePersonal(null).ui.accent, 'gold'); assert.equal(normalizePersonal(null).ui.fontScale, 100);
  assert.equal(normalizePersonal({ ui: { accent: 'jade', fontScale: 115 } }).ui.accent, 'jade'); assert.equal(normalizePersonal({ ui: { accent: 'jade', fontScale: 115 } }).ui.fontScale, 115);
  assert.equal(normalizePersonal({ ui: { accent: 'hack', fontScale: 500 } }).ui.accent, 'gold'); assert.equal(normalizePersonal({ ui: { fontScale: '130' } }).ui.fontScale, 100);
  assert.ok(ACCENTS.length === 5 && FONT_SCALES.includes(100));
});
