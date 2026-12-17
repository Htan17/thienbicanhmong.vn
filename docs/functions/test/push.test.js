const test = require('node:test'); const assert = require('node:assert'); const P = require('../lib/push');
const VN = 'Asia/Ho_Chi_Minh'; const utc = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h, mi);
// 2026-12-01 (Thứ Ba) 12:00 giờ VN = 05:00 UTC ; 23:30 VN = 16:30 UTC
const NOON = utc(2026, 12, 1, 5, 0), LATE = utc(2026, 12, 1, 16, 30);
const base = { enabled: true, push: true, mode: 'instant', quiet: { start: '07:00', end: '22:00', tz: VN, dnd: false, restDays: [] } };
test('localParts: đúng giờ + thứ theo múi giờ', () => { const a = P.localParts(VN, NOON); assert.strictEqual(a.minute, 720); assert.strictEqual(a.dow, 2); assert.strictEqual(P.localParts('Not/Zone', NOON).minute, 720); });
test('schedulePush: tắt tổng / tắt push / tắt nhóm -> drop', () => {
  assert.strictEqual(P.schedulePush({ ...base, enabled: false }, 'messages', NOON).action, 'drop');
  assert.strictEqual(P.schedulePush({ ...base, push: false }, 'messages', NOON).action, 'drop');
  assert.strictEqual(P.schedulePush({ ...base, groups: { messages: false } }, 'messages', NOON).action, 'drop');
  assert.strictEqual(P.schedulePush(null, 'messages', NOON).action, 'drop'); // chưa bật push = không gửi
});
test('trong khung giờ + instant -> now', () => assert.strictEqual(P.schedulePush(base, 'community', NOON).action, 'now'));
test('ngoài khung giờ -> later, đúng 07:00 sáng hôm sau (giờ VN)', () => {
  const r = P.schedulePush(base, 'messages', LATE); assert.strictEqual(r.action, 'later');
  assert.strictEqual(r.deliverAt, utc(2026, 12, 1, 0, 0) + 24 * 3600e3); // 07:00 VN = 00:00 UTC ngày 2
});
test('khung qua nửa đêm 22:00-06:00', () => { const q = { ...base, quiet: { ...base.quiet, start: '22:00', end: '06:00' } }; assert.strictEqual(P.schedulePush(q, 'messages', LATE).action, 'now'); assert.strictEqual(P.schedulePush(q, 'messages', NOON).action, 'later'); });
test('ngày nghỉ: Thứ Ba nghỉ -> hoãn sang Thứ Tư', () => { const r = P.schedulePush({ ...base, quiet: { ...base.quiet, restDays: [2] } }, 'messages', NOON); assert.strictEqual(r.action, 'later'); assert.ok(r.deliverAt > NOON + 12 * 3600e3); assert.strictEqual(P.localParts(VN, r.deliverAt).dow, 3); });
test('Không làm phiền bật vô thời hạn -> drop (không giữ mãi)', () => assert.strictEqual(P.schedulePush({ ...base, quiet: { ...base.quiet, dnd: true } }, 'messages', NOON).action, 'drop'));
test('gom nhóm: community + smart hoãn 10 phút, digest 3 giờ, tin nhắn vẫn gửi ngay', () => {
  const s = P.schedulePush({ ...base, mode: 'smart' }, 'community', NOON); assert.strictEqual(s.action, 'later'); assert.strictEqual(s.deliverAt, NOON + P.SMART_BATCH_MS);
  assert.strictEqual(P.schedulePush({ ...base, mode: 'digest' }, 'community', NOON).deliverAt, NOON + P.DIGEST_BATCH_MS);
  assert.strictEqual(P.schedulePush({ ...base, mode: 'smart' }, 'messages', NOON).action, 'now');
});
test('mergeItems: 1 mục giữ nguyên; nhiều mục gộp 1 tin có đếm', () => {
  const one = P.mergeItems([{ type: 'like', title: 'T', body: 'B', route: 'COMMUNITY', notifId: 'x', group: 'community' }]); assert.strictEqual(one.length, 1); assert.strictEqual(one[0].tag, 'n_x');
  const many = P.mergeItems([{ type: 'like', notifId: 'a', group: 'community' }, { type: 'like', notifId: 'b', group: 'community' }, { type: 'follow', notifId: 'c', group: 'community' }]);
  assert.strictEqual(many.length, 1); assert.match(many[0].body, /2 lượt thích, 1 người theo dõi mới/); assert.deepStrictEqual(P.mergeItems([]), []);
});
test('isDeadToken: nhận diện token hết hạn', () => { assert.ok(P.isDeadToken('messaging/registration-token-not-registered')); assert.ok(!P.isDeadToken('messaging/internal-error')); });
test('flushDecision: trong giờ -> send; ngoài giờ -> later; tắt push/nhóm -> drop (không lặp vô hạn việc gom)', () => {
  assert.deepStrictEqual(P.flushDecision({ ...base, mode: 'smart' }, 'community', NOON), { action: 'send' });
  const l = P.flushDecision(base, 'community', LATE); assert.strictEqual(l.action, 'later'); assert.ok(l.deliverAt > LATE);
  assert.strictEqual(P.flushDecision({ ...base, push: false }, 'community', NOON).action, 'drop');
  assert.strictEqual(P.flushDecision({ ...base, groups: { community: false } }, 'community', NOON).action, 'drop');
});
