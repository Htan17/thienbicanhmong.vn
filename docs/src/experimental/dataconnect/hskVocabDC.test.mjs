import test from 'node:test'; import assert from 'node:assert/strict';
import { createHskVocabClient, cleanVocab, dcUrl, DC_CONFIG } from './hskVocabDC.js';
test('dcUrl trỏ đúng service/vùng', () => {
  assert.match(dcUrl('query'), /locations\/asia-southeast1\/services\/thienbicanhmong-service\/connectors\/example:executeQuery$/);
  assert.match(dcUrl('mutation'), /:executeMutation$/);
});
test('cleanVocab kiểm tra dữ liệu', () => {
  assert.deepEqual(cleanVocab({ hanzi: ' 长 ', pinyin: 'cháng', meaning: 'dài', level: '1' }), { hanzi: '长', pinyin: 'cháng', meaning: 'dài', level: 1 });
  assert.throws(() => cleanVocab({ hanzi: '', pinyin: 'a', meaning: 'b', level: 1 }));
  assert.throws(() => cleanVocab({ hanzi: 'a', pinyin: 'a', meaning: 'b', level: 12 }));
});
test('client đọc/ghi qua fetch giả, cần token', async () => {
  const calls = [];
  const fetchImpl = async (u, o) => { calls.push([u, JSON.parse(o.body), o.headers.Authorization]); return { ok: true, status: 200, json: async () => ({ data: { hskVocabs: [{ hanzi: '长' }], hskVocab_insert: { id: 'x' } } }) }; };
  const c = createHskVocabClient({ getIdToken: async () => 'T', fetchImpl });
  assert.equal((await c.listByLevel(1))[0].hanzi, '长');
  assert.deepEqual(await c.add({ hanzi: '长', pinyin: 'cháng', meaning: 'dài', level: 1 }), { id: 'x' });
  assert.equal(calls[0][1].operationName, 'ListHskVocab'); assert.equal(calls[1][1].operationName, 'CreateHskVocab'); assert.equal(calls[0][2], 'Bearer T');
  await assert.rejects(createHskVocabClient({ fetchImpl }).listByLevel(1), /đăng nhập/);
});
