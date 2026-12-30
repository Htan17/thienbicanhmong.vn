import test from 'node:test';
import assert from 'node:assert/strict';
import { verifiedKind, ADMIN_UIDS, VETERAN_UIDS } from '../config/verified.js';

test('admin và kỳ cựu được nhận đúng, người thường không có', () => {
    assert.equal(verifiedKind('0cVqfpjGzIXsz0gtXUsFw5OHl6M2'), 'veteran');
    assert.equal(verifiedKind('AYZ4I2EdgwR90t9e2VUAFiDGBLh1'), 'admin');
    assert.equal(verifiedKind('AYZ4I2EdgwR9Ot9e2VUAFiDGBLh1'), 'admin', 'cả 2 cách gõ O/0');
    assert.equal(verifiedKind('someone'), ''); assert.equal(verifiedKind(''), ''); assert.equal(verifiedKind(undefined), '');
});
test('admin ưu tiên hơn kỳ cựu nếu trùng', () => { assert.ok(!ADMIN_UIDS.some(u => VETERAN_UIDS.includes(u))); });

import { expandConfusable, markSelfAdmin } from '../config/verified.js';
test('UID admin mới + biến thể dễ nhầm l/I, 0/O đều nhận tick admin; admin thật của phiên cũng được', () => {
    assert.deepEqual(expandConfusable('Al0').sort(), ['AI0', 'AIO', 'Al0', 'AlO'].sort());
    ['AYZ4l2EdgwR90t9e2VUAFiDGBLh1', 'AYZ4I2EdgwR90t9e2VUAFiDGBLh1', 'AYZ4l2EdgwR9Ot9e2VUAFiDGBLh1'].forEach(u => assert.ok(ADMIN_UIDS.includes(u), u));
    assert.equal(verifiedKind('someone-else'), ''); markSelfAdmin('someone-else', true); assert.equal(verifiedKind('someone-else'), 'admin'); markSelfAdmin('someone-else', false); assert.equal(verifiedKind('someone-else'), '');
});
