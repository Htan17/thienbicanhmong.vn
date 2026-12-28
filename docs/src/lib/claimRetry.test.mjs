import test from 'node:test'; import assert from 'node:assert/strict';
import { claimWithRetry, isRetryable } from './claimRetry.js';
const err = (code) => Object.assign(new Error(code), { code });

test('nhận thưởng: rớt mạng thì hỏi và thử lại đến khi được', async () => {
  let n = 0, asked = 0;
  const r = await claimWithRetry(async () => { if (++n < 3) throw err('offline'); return 'ok'; }, async () => { asked++; return true; });
  assert.deepEqual([r, n, asked], ['ok', 3, 2]);
});
test('nhận thưởng: người dùng huỷ, hoặc lỗi không do mạng -> ném lỗi, không lặp', async () => {
  let n = 0;
  await assert.rejects(claimWithRetry(async () => { n++; throw err('unavailable'); }, async () => false)); assert.equal(n, 1);
  await assert.rejects(claimWithRetry(async () => { n++; throw err('denied'); }, async () => { throw new Error('không được hỏi'); })); assert.equal(n, 2);
  assert.equal(isRetryable(err('firestore/deadline-exceeded')), true); assert.equal(isRetryable(new Error('x')), false);
});
