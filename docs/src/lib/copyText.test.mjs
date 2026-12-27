import test from 'node:test'; import assert from 'node:assert/strict';
import { copyText } from './copyText.js';

test('sao chép: chỉ báo "đã chép" khi chép được; bị từ chối thì đưa chuỗi ra để chép tay', async () => {
  const shown = []; globalThis.alert = (m) => shown.push(m);
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const set = (v) => Object.defineProperty(globalThis, 'navigator', { value: v, configurable: true });
  try {
    set({ clipboard: { writeText: async () => {} } });
    assert.equal(await copyText('ABC', 'Đã chép'), true); assert.deepEqual(shown, ['Đã chép']);
    set({ clipboard: { writeText: async () => { throw new Error('denied'); } } });
    assert.equal(await copyText('XYZ', 'Đã chép'), false); assert.match(shown[1], /XYZ/); assert.doesNotMatch(shown[1], /Đã chép/);
    set({}); assert.equal(await copyText('K'), false);
  } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); delete globalThis.alert; }
});
