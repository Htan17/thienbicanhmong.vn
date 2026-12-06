import test from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
globalThis.window = globalThis;
const { T, setLang, getLang, langLabel, posLabel } = await import('./i18n.js');
setLang('vi'); // Node có navigator.language=en-US nên mặc định là en; trình duyệt tiếng Việt mặc định vi

test('mặc định tiếng Việt; T trả đúng chuỗi theo ngôn ngữ', () => {
  assert.equal(getLang(), 'vi'); assert.equal(T('Xin chào', 'Hello'), 'Xin chào'); assert.equal(store.tkbc_lang, 'vi');
  setLang('en'); assert.equal(T('Xin chào', 'Hello'), 'Hello'); assert.equal(store.tkbc_lang, 'en');
  assert.equal(T('Chỉ tiếng Việt'), 'Chỉ tiếng Việt', 'thiếu bản Anh thì trả bản Việt');
  setLang('vi');
});
test('chế độ Học tập đổi thuật ngữ khi dùng tiếng Việt', () => {
  globalThis.__uiMode = 'study'; globalThis.__term = s => s.replace('Linh Thạch', 'Điểm thưởng');
  assert.equal(T('+5 Linh Thạch', '+5 points'), '+5 Điểm thưởng'); setLang('en'); assert.equal(T('+5 Linh Thạch', '+5 points'), '+5 points'); setLang('vi');
  delete globalThis.__uiMode;
});
test('langLabel / posLabel', () => {
  assert.equal(langLabel('Tiếng Nhật'), 'Tiếng Nhật'); assert.equal(posLabel('n'), 'danh từ'); assert.equal(posLabel('v / adj'), 'động từ / tính từ');
  setLang('en'); assert.equal(langLabel('Tiếng Nhật'), 'Japanese'); assert.equal(langLabel('ALL'), 'All'); assert.equal(posLabel('N.'), 'noun'); assert.equal(posLabel('xyz'), 'xyz'); setLang('vi');
});
