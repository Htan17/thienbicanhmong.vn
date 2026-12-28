import test from 'node:test';
import assert from 'node:assert/strict';
import { slimOther, SELF_ONLY_HEAVY } from './slimUser.js';

const big = { uid: 'b', name: 'B', xp: 5, examPath: { nodes: [1] }, library: [{ data: new Array(50).fill('x') }], videoNotes: [1], examPathSaves: [2] };
test('người khác: bỏ trường nặng chỉ-chủ-đọc, giữ thông tin công khai và examPath', () => {
    const o = slimOther(big, 'a');
    for (const k of SELF_ONLY_HEAVY) assert.equal(k in o, false, k);
    assert.deepEqual([o.uid, o.name, o.xp, o.examPath.nodes.length], ['b', 'B', 5, 1]);
    assert.ok('library' in big, 'không sửa đối tượng gốc');
});
test('chính mình: giữ nguyên đối tượng', () => { assert.equal(slimOther({ ...big, uid: 'a' }, 'a').library.length, 1); });
test('không có trường nặng thì trả về chính đối tượng (không sao chép thừa); null an toàn', () => {
    const u = { uid: 'c', name: 'C' }; assert.equal(slimOther(u, 'a'), u); assert.equal(slimOther(null, 'a'), null);
});
