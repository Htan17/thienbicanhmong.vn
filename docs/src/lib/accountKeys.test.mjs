import test from 'node:test'; import assert from 'node:assert/strict';
import { claimGeminiKeys, KEY_OWNER_ITEM } from './accountKeys.js';
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('API Key: tài khoản khác đăng nhập cùng máy thì xoá khoá của người trước', () => {
  const s = mem({ geminiApiKey: 'A1', geminiApiKey2: 'A2' });
  assert.equal(claimGeminiKeys('a', s), false);          // khoá cũ chưa ghi chủ: nhận về tài khoản đang đăng nhập
  assert.equal(s.getItem(KEY_OWNER_ITEM), 'a');
  assert.equal(claimGeminiKeys('', s), false);           // đăng xuất: không đụng
  assert.equal(claimGeminiKeys('a', s), false);          // chính chủ quay lại: còn nguyên
  assert.equal(s.getItem('geminiApiKey'), 'A1');
  assert.equal(claimGeminiKeys('b', s), true);
  assert.equal(s.getItem('geminiApiKey'), null); assert.equal(s.getItem('geminiApiKey2'), null); assert.equal(s.getItem(KEY_OWNER_ITEM), 'b');
});
test('API Key: trình duyệt chặn localStorage không làm hỏng đăng nhập', () => {
  assert.equal(claimGeminiKeys('a', { getItem: () => { throw new Error('blocked'); } }), false);
});
