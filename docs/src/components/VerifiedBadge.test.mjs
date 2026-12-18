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
