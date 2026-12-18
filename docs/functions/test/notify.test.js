const test = require('node:test'); const assert = require('node:assert'); const N = require('../lib/notify');
const like = { type: 'like', targetUid: 'A', actorUid: 'B', actorName: 'Lan', postId: 'quiz__ABCD2345', postTitle: 'Dao động điều hòa' };
test('planNotification: thích bài -> thông báo nhóm community, id chống trùng theo bài+người', () => {
  const r = N.planNotification(like, null);
  assert.strictEqual(r.id, 'like__quiz__ABCD2345__B'); assert.strictEqual(r.doc.group, 'community'); assert.strictEqual(r.doc.read, false);
  assert.match(r.doc.body, /Lan.*Dao động điều hòa/); assert.strictEqual(r.doc.data.route, 'COMMUNITY');
});
test('planNotification: theo dõi -> id theo người theo dõi, mở hồ sơ', () => {
  const r = N.planNotification({ type: 'follow', targetUid: 'A', actorUid: 'B', actorName: 'Lan' }, undefined);
  assert.strictEqual(r.id, 'follow__B'); assert.strictEqual(r.doc.data.route, 'VIEW_PROFILE');
});
test('không tự thông báo, thiếu dữ liệu hoặc loại lạ -> null', () => {
  assert.strictEqual(N.planNotification({ ...like, actorUid: 'A' }, null), null);
  assert.strictEqual(N.planNotification({ ...like, postId: '' }, null), null);
  assert.strictEqual(N.planNotification({ type: 'x', targetUid: 'A', actorUid: 'B' }, null), null);
  assert.strictEqual(N.planNotification(null, null), null);
});
test('tôn trọng cài đặt: tắt tổng / tắt trong app / tắt nhóm community -> không tạo', () => {
  assert.strictEqual(N.planNotification(like, { enabled: false }), null);
  assert.strictEqual(N.planNotification(like, { inApp: false }), null);
  assert.strictEqual(N.planNotification(like, { groups: { community: false } }), null);
  assert.ok(N.planNotification(like, { groups: { messages: false }, mode: 'smart' }));
});
test('cắt độ dài tên/tiêu đề, làm sạch khoảng trắng', () => {
  const r = N.planNotification({ ...like, actorName: ' '.repeat(3) + 'x'.repeat(99), postTitle: 'a\n\nb'.repeat(50) }, null);
  assert.ok(r.doc.body.length < 140); assert.ok(!/\n/.test(r.doc.body));
});
