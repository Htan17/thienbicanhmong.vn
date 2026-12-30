import test from 'node:test'; import assert from 'node:assert/strict';
import { makeTreeSync } from './treeSync.js';
const fake = (doc) => { const writes = []; return { writes, collection: () => ({ doc: (id) => id }), runTransaction: (fn) => fn({ get: async () => ({ exists: !!doc, data: () => doc }), update: (r, v) => writes.push([r, v]) }) }; };
test('syncTree: đọc bản máy chủ, gộp, chỉ ghi khi khác', async () => {
  const fs = fake({ thanMoc: { pts: 1 } });
  assert.deepEqual(await makeTreeSync(fs, 'u')((cur) => ({ pts: cur.pts + 1 })), { pts: 2 }); assert.deepEqual(fs.writes, [['u', { thanMoc: { pts: 2 } }]]);
  await makeTreeSync(fs, 'u')((cur) => cur); assert.equal(fs.writes.length, 1);
  await assert.rejects(makeTreeSync(fake(null), 'u')((c) => c), /hồ sơ/);
});
