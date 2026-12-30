// Khung đăng nhập mạng xã hội không được chặn lúc mở app trên điện thoại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deferPopupHelper } from './popupHelper.js';

const fake = ({ eager = true, init = async () => {} } = {}) => {
    const calls = []; let listener = null, unsubbed = 0;
    class Resolver { get _shouldInitProactively() { return eager; } _initialize(a) { calls.push(a); return init(); } }
    const resolver = new Resolver(), inner = { _popupRedirectResolver: resolver };
    const auth = { _delegate: inner, onAuthStateChanged: (cb) => { listener = cb; return () => { unsubbed++; }; } };
    return { auth, inner, resolver, calls, fire: () => listener(null), unsubbed: () => unsubbed };
};

test('điện thoại: tắt nạp sớm, chỉ nạp khung SAU khi Auth đã báo trạng thái', async () => {
    const f = fake(), state = deferPopupHelper(f.auth);
    assert.equal(f.resolver._shouldInitProactively, false);
    assert.equal(state.pending, true);
    assert.equal(f.calls.length, 0);
    f.fire(); await state.promise;
    assert.deepEqual(f.calls, [f.inner]);
    assert.equal(state.pending, false);
    assert.equal(f.unsubbed(), 1);
});

test('nạp khung lỗi thì vẫn mở khoá nút', async () => {
    const f = fake({ init: async () => { throw new Error('offline'); } }), state = deferPopupHelper(f.auth);
    f.fire(); await state.promise;
    assert.equal(state.pending, false);
});

test('khung treo mãi thì mở khoá sau thời hạn', async () => {
    const f = fake({ init: () => new Promise(() => {}) }), state = deferPopupHelper(f.auth, { maxMs: 20 });
    f.fire(); await state.promise;
    assert.equal(state.pending, false);
});

test('máy tính hoặc SDK khác cấu trúc: không đụng gì', () => {
    assert.equal(deferPopupHelper(fake({ eager: false }).auth), null);
    assert.equal(deferPopupHelper({}), null);
    assert.equal(deferPopupHelper({ _delegate: {} }), null);
    assert.equal(deferPopupHelper(undefined), null);
});
