import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanForFirestore, byteSize, friendlyShareError, withRetry, SHARE_MAX_BYTES } from './shareSafe.js';
test('cleanForFirestore bỏ undefined/NaN', () => {
  const o = cleanForFirestore({ a: undefined, b: NaN, c: [1, undefined, { d: undefined, e: 2 }], f: 'x' });
  assert.equal(JSON.stringify(o).includes('undefined'), false);
  assert.equal(o.f, 'x');
});
test('byteSize & giới hạn', () => { assert.ok(byteSize({ a: 'é' }) >= 8); assert.ok(SHARE_MAX_BYTES > 0); });
test('friendlyShareError trả chuỗi', () => { assert.equal(typeof friendlyShareError(new Error('x')), 'string'); });
test('withRetry thử lại', async () => { let n = 0; const r = await withRetry(async () => { if (++n < 2) throw new Error('network'); return 'ok'; }, 3, 1); assert.equal(r, 'ok'); });
