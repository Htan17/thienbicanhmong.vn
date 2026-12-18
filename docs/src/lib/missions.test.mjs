import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)) };
const { bump, list, claim, claimable, weekKeyVN, dayKeyVN, DAILY, WEEKLY } = await import('./missions.js');
const U = 'u1', T0 = Date.parse('2026-12-17T10:00:00+07:00');   // thứ Năm

test('khóa tuần = thứ Hai (giờ VN)', () => { assert.equal(weekKeyVN(T0), '2026-12-14'); assert.equal(weekKeyVN(Date.parse('2026-12-20T23:30:00+07:00')), '2026-12-14', 'Chủ nhật vẫn thuộc tuần đó'); assert.equal(weekKeyVN(Date.parse('2026-12-21T00:10:00+07:00')), '2026-12-21'); });
test('mỗi định nghĩa có id duy nhất, goal>0, xp>0', () => { const ids = [...DAILY, ...WEEKLY].map(m => m.id); assert.equal(new Set(ids).size, ids.length); [...DAILY, ...WEEKLY].forEach(m => assert.ok(m.goal > 0 && m.xp > 0 && m.vi && m.en)); });
test('tiến độ cộng dồn, trần ở goal, bestCombo lấy max', () => {
    assert.deepEqual(bump('correct', 12, U, T0), []); const fin = bump('correct', 12, U, T0);
    assert.deepEqual(fin.map(m => m.id), ['d_correct']); const l = list(U, T0), d = l.find(m => m.id === 'd_correct');
    assert.equal(d.value, 20); assert.ok(d.done && !d.claimed); assert.equal(l.find(m => m.id === 'w_correct').value, 24);
    bump('bestCombo', 4, U, T0); bump('bestCombo', 3, U, T0); assert.equal(list(U, T0).find(m => m.id === 'd_combo').value, 4);
    bump('bestCombo', 6, U, T0); assert.ok(list(U, T0).find(m => m.id === 'd_combo').done);
});
test('tuần đếm số ngày có học', () => { bump('correct', 1, U, T0 + 86400000); bump('correct', 1, U, T0 + 2 * 86400000); assert.equal(list(U, T0 + 2 * 86400000).find(m => m.id === 'w_days').value, 3); });
test('sang ngày mới: nhiệm vụ ngày reset, tuần giữ nguyên', () => { const l = list(U, T0 + 3 * 86400000), d = l.find(m => m.id === 'd_correct'); assert.equal(d.value, 0); assert.equal(l.find(m => m.id === 'w_correct').value, 26); assert.equal(list(U, T0 + 11 * 86400000).find(m => m.id === 'w_correct').value, 0, 'sang tuần mới thì reset'); });
test('claim: chỉ khi xong, chỉ 1 lần', () => {
    const V = 'u2'; claim('d_correct', V, T0); bump('correct', 20, V, T0); assert.equal(claimable(V, T0), 1);
    assert.equal(list(V, T0).find(m => m.id === 'd_correct').claimed, false, 'chưa xong thì không đánh dấu'); claim('d_correct', V, T0);
    assert.equal(list(V, T0).find(m => m.id === 'd_correct').claimed, true); assert.equal(claim('d_correct', V, T0), 0); assert.equal(claim('khong_co', V, T0), 0);
});
test('uid rỗng không làm gì', () => { assert.deepEqual(bump('correct', 5, '', T0), []); assert.deepEqual(list('', T0), []); });
