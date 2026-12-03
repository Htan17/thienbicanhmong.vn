import test from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.window = globalThis; globalThis.TKBC_USE_EMULATORS = true; globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: () => ({ useEmulator() {} }), app: () => ({ functions: () => ({ useEmulator() {} }) }) };
const { SRS } = await import('./srs.js');
const user = { uid: 'del-test', videoNotes: [
  { link: 'v1', transcript: ['こんにちは世界'], translations: [{ original: 'こんにちは', translated: 'xin chào' }, { original: '世界', translated: 'thế giới' }] },
  { link: 'v2', transcript: ['hello world'], translations: [{ original: 'hello', translated: 'xin chào' }, { original: 'world', translated: 'thế giới' }] } ] };
SRS.init(user, null);
await new Promise(r => setTimeout(r, 20));
const JA = 'Tiếng Nhật', EN = 'Tiếng Anh / Latinh';

test('migrate tạo thẻ từ video theo ngôn ngữ', () => {
  const m = Object.fromEntries(SRS.langs().map(l => [l.k, l.n]));
  assert.equal(m[JA], 2); assert.equal(m[EN], 2);
});

test('removeLang xoá đúng ngôn ngữ, đưa bộ lọc về ALL, bộ từ rỗng bị gỡ', () => {
  SRS.addDeck({ name: 'Bộ Nhật', lang: JA }, [{ original: 'ありがとう', translated: 'cảm ơn' }]);
  SRS.setLang(JA);
  const r = SRS.removeLang(JA);
  assert.equal(r.n, 3);
  assert.equal(SRS.lang(), 'ALL');
  assert.ok(!SRS.langs().some(l => l.k === JA));
  assert.equal(SRS.deckList().length, 0, 'bộ chỉ chứa thẻ tiếng Nhật bị xoá cùng');
  assert.ok(SRS.langs().some(l => l.k === EN), 'ngôn ngữ khác nguyên vẹn');
});

test('migrate KHÔNG hồi sinh thẻ đã xoá (lỗi "cộng dồn lại" khi mở lại app)', () => {
  SRS.init(user, null);
  SRS.init({ ...user, videoNotes: [...user.videoNotes] }, null);
  assert.ok(!SRS.langs().some(l => l.k === JA), 'tiếng Nhật không tự quay lại');
});

test('chủ động thêm lại từ (tra từ) thì thẻ được tạo lại', () => {
  SRS.addLookup('こんにちは', { meaning: 'xin chào' }, '');
  assert.ok(SRS.langs().some(l => l.k === JA));
});

test('undo khôi phục thẻ và bộ từ', () => {
  const before = SRS.cards().length;
  const r = SRS.removeLang(JA); assert.ok(r && r.n >= 1);
  assert.equal(SRS.undo(r.snap), r.n);
  assert.equal(SRS.cards().length, before);
  SRS.init(user, null);
  assert.ok(SRS.langs().some(l => l.k === JA), 'sau undo, mở lại app vẫn còn');
});

test('removeAll xoá sạch và undo trả lại đủ', () => {
  const n = SRS.cards().length; const r = SRS.removeAll();
  assert.equal(r.n, n); assert.equal(SRS.langs().length, 0);
  assert.equal(SRS.removeAll(), null, 'kho trống thì không làm gì');
  SRS.undo(r.snap); assert.equal(SRS.cards().length, n);
});
