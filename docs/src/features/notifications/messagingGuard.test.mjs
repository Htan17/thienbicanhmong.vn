import test from 'node:test';
import assert from 'node:assert/strict';
import { primeMessagingSw, getAppSwRegistration, __resetForTest } from './messagingGuard.js';

const setGlobals = ({ sw, fb }) => {
    Object.defineProperty(globalThis, 'navigator', { value: sw === undefined ? {} : { serviceWorker: sw }, configurable: true });
    globalThis.window = { firebase: fb };
};
const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
test.afterEach(() => { __resetForTest(); delete globalThis.window; if (origNav) Object.defineProperty(globalThis, 'navigator', origNav); });

test('primeMessagingSw: gắn đúng registration của sw.js (đường dẫn tương đối) cho Messaging', async () => {
    const reg = { active: {}, scope: 'https://x.github.io/repo/' }; let used = null; let asked = null;
    setGlobals({ sw: { getRegistration: async (p) => { asked = p; return reg; }, ready: new Promise(() => {}) }, fb: { messaging: Object.assign(() => ({ useServiceWorker: (r) => { used = r; } }), { isSupported: () => true }) } });
    assert.equal(await primeMessagingSw(), true); assert.equal(used, reg); assert.equal(asked, './');
    assert.equal(await primeMessagingSw(), true); // lần 2 không làm lại
});
test('primeMessagingSw: không hỗ trợ / thiếu SDK / SDK ném lỗi -> trả false, KHÔNG ném lỗi, KHÔNG alert', async () => {
    let alerts = 0; globalThis.alert = () => { alerts++; };
    setGlobals({ sw: { getRegistration: async () => ({ active: {} }) }, fb: undefined }); assert.equal(await primeMessagingSw(), false);
    setGlobals({ sw: { getRegistration: async () => ({ active: {} }) }, fb: { messaging: Object.assign(() => ({}), { isSupported: () => false }) } }); assert.equal(await primeMessagingSw(), false);
    setGlobals({ sw: { getRegistration: async () => ({ active: {} }) }, fb: { messaging: () => { throw new Error('Messaging: unsupported-browser'); } } }); assert.equal(await primeMessagingSw(), false);
    assert.equal(alerts, 0); delete globalThis.alert;
});
test('getAppSwRegistration: không có service worker -> null (không chờ vô hạn)', async () => {
    setGlobals({ sw: { getRegistration: async () => undefined, ready: new Promise(() => {}) }, fb: undefined });
    const t0 = Date.now(); assert.equal(await getAppSwRegistration(60), null); assert.ok(Date.now() - t0 < 1000);
    setGlobals({ sw: undefined, fb: undefined }); assert.equal(await getAppSwRegistration(60), null);
});
