import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRereadVocab, mergeVocab, buildRereadPrompt, rereadVocab, REREAD_MAX_PAGES } from './vocabReread.js';

test('parseRereadVocab: làm sạch, bỏ trùng, gắn dấu AI', () => {
  const r = parseRereadVocab('```json\n{"vocab":[{"original":"你好","pinyin":"nǐ hǎo","pos":"cụm","translated":"xin chào"},{"original":"你好","translated":"trùng"},{"hanzi":"谢谢","meaningVi":"cảm ơn"},{"original":"","translated":"x"},{"original":"空"}]}\n```');
  assert.equal(r.length, 2); assert.deepEqual(r[0], { original: '你好', pinyin: 'nǐ hǎo', translated: 'xin chào', pos: 'cụm', ai: 1 });
  assert.equal(r[1].original, '谢谢'); assert.equal(r[1].translated, 'cảm ơn'); assert.equal(r[1].ai, 1);
});
test('parseRereadVocab: không phải JSON thì ném lỗi, vocab thiếu thì rỗng', () => {
  assert.throws(() => parseRereadVocab('xin lỗi'), /JSON/); assert.deepEqual(parseRereadVocab('{"vocab":[]}'), []); assert.deepEqual(parseRereadVocab('{}'), []);
});
test('mergeVocab: giữ từ đã có (kể cả bản đã sửa), chỉ thêm từ mới', () => {
  const cur = [{ original: '你好', translated: 'chào bạn (đã sửa)', ed: 1 }];
  const m = mergeVocab(cur, [{ original: '你好', translated: 'xin chào', ai: 1 }, { original: '再见', translated: 'tạm biệt', ai: 1 }]);
  assert.equal(m.added, 1); assert.equal(m.list.length, 2); assert.equal(m.list[0].translated, 'chào bạn (đã sửa)'); assert.equal(m.list[1].original, '再见');
  assert.deepEqual(mergeVocab(null, null), { list: [], added: 0 });
});
test('buildRereadPrompt nêu đúng số trang', () => { assert.match(buildRereadPrompt([5, 6]), /2 trang.*5, 6/s); });
test('rereadVocab: chỉ gửi trang có ảnh trên máy này, báo trang thiếu; không có ảnh nào thì không gọi AI', async () => {
  let calls = 0; const blob = { type: 'image/jpeg', size: 3 };
  globalThis.FileReader = class { readAsDataURL() { this.result = 'data:image/jpeg;base64,QUJD'; setTimeout(() => this.onload && this.onload(), 0); } };
  const none = await rereadVocab({ pages: [1, 2], getBlob: async () => null, callGemini: async () => { calls++; return '{}'; } });
  assert.equal(calls, 0); assert.deepEqual(none.missing, [1, 2]); assert.deepEqual(none.vocab, []);
  const some = await rereadVocab({ pages: [1, 2, 3, 4, 5, 6], getBlob: async (n) => (n % 2 ? blob : null), callGemini: async (parts) => { calls++; assert.ok(parts.some(p => p.inline_data && p.inline_data.data === 'QUJD')); return '{"vocab":[{"original":"好","translated":"tốt"}]}'; } });
  assert.equal(calls, 1); assert.deepEqual(some.used, [1, 3]); assert.deepEqual(some.missing, [2, 4]); assert.equal(some.vocab[0].original, '好'); assert.equal(REREAD_MAX_PAGES, 4);
});
