import test from 'node:test';
import assert from 'node:assert/strict';
import { withTimeout, createSingleFlight } from './authFlow.js';

test('withTimeout: trả kết quả bình thường, dọn timer', async () => {
    assert.equal(await withTimeout(Promise.resolve(7), 1000), 7);
});
test('withTimeout: treo -> reject auth/timeout đúng hạn', async () => {
    const t0 = Date.now();
    await assert.rejects(withTimeout(new Promise(() => {}), 60), (e) => e.code === 'auth/timeout');
    assert.ok(Date.now() - t0 < 500);
});
test('withTimeout: lỗi gốc được giữ nguyên', async () => {
    await assert.rejects(withTimeout(Promise.reject(Object.assign(new Error('x'), { code: 'auth/wrong-password' })), 1000), (e) => e.code === 'auth/wrong-password');
});
test('singleFlight: bấm trùng bị bỏ qua, nhả khóa sau khi xong và sau khi lỗi', async () => {
    const states = []; const sf = createSingleFlight((b) => states.push(b)); let runs = 0;
    const p1 = sf.run(async () => { runs++; await new Promise(r => setTimeout(r, 30)); return 'a'; });
    const p2 = sf.run(async () => { runs++; return 'b'; }); // đang bận
    assert.equal(await p2, undefined); assert.equal(await p1, 'a'); assert.equal(runs, 1); assert.equal(sf.isBusy(), false);
    await assert.rejects(sf.run(async () => { throw new Error('boom'); }));
    assert.equal(sf.isBusy(), false); assert.equal(await sf.run(async () => 'c'), 'c');
    assert.deepEqual(states, [true, false, true, false, true, false]);
});
test('singleFlight + timeout: treo vô hạn vẫn nhả khóa', async () => {
    const sf = createSingleFlight();
    await assert.rejects(sf.run(() => withTimeout(new Promise(() => {}), 40)));
    assert.equal(sf.isBusy(), false);
});
