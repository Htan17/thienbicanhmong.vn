import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { planNotification } from './notifyPlan.js';
const require = createRequire(import.meta.url);
const N = require('../../functions/lib/notify.js');
test('like/follow khớp functions/lib/notify.js', () => {
  for (const ev of [{ type: 'like', targetUid: 'a', actorUid: 'b', actorName: 'B', postId: 'p1', postTitle: 'Tiêu đề' }, { type: 'follow', targetUid: 'a', actorUid: 'b', actorName: 'B' }])
    assert.deepEqual(planNotification(ev), N.planNotification(ev, null));
});
test('không tự thông báo; report ẩn danh', () => {
  assert.equal(planNotification({ type: 'follow', targetUid: 'a', actorUid: 'a' }), null);
  const r = planNotification({ type: 'report', targetUid: 'a', actorUid: 'zzz', actorName: 'Kẻ báo cáo' });
  assert.equal(r.id, 'report__zzz'); assert.ok(!JSON.stringify(r.doc).includes('Kẻ báo cáo'));
});
