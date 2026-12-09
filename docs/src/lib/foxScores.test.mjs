import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFoxScore, pickFoxCard, submitFoxScore, foxRowsFromSnapshot } from './foxScores.js';
test('cleanFoxScore clamps and rejects junk', () => { assert.equal(cleanFoxScore('abc'), 0); assert.equal(cleanFoxScore(-5), 0); assert.equal(cleanFoxScore(12.9), 12); assert.equal(cleanFoxScore(9e9), 1000000); });
test('pickFoxCard prefers unasked cards, falls back to current', () => {
  const q = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(pickFoxCard(q, 0, new Set()).id, 'a'); assert.equal(pickFoxCard(q, 0, new Set(['a'])).id, 'b');
  assert.equal(pickFoxCard(q, 1, new Set(['b', 'c'])).id, 'b'); assert.equal(pickFoxCard([], 0, new Set()), null);
});
const mk = (best) => { const w = []; return { w, fs: { collection: () => ({ doc: () => ({ get: async () => ({ exists: best != null, data: () => ({ score: best }) }), set: async (d) => { w.push(d); } }) }) } }; };
test('submitFoxScore only writes a new personal best, with name', async () => {
  const FV = { serverTimestamp: () => 'TS' };
  let m = mk(100); assert.equal(await submitFoxScore(m.fs, FV, { uid: 'u', name: 'An' }, 90), false); assert.equal(m.w.length, 0);
  m = mk(100); assert.equal(await submitFoxScore(m.fs, FV, { uid: 'u', name: 'An' }, 150), true); assert.deepEqual(m.w[0], { name: 'An', score: 150, updatedAt: 'TS' });
  m = mk(null); assert.equal(await submitFoxScore(m.fs, FV, { uid: 'u', name: 'An' }, 0), false);
});
test('foxRowsFromSnapshot keeps names and drops empty scores', () => {
  const snap = { forEach: f => [{ id: 'x', data: () => ({ name: 'Bình', score: 7 }) }, { id: 'y', data: () => ({ name: 'Z', score: 0 }) }].forEach(f) };
  assert.deepEqual(foxRowsFromSnapshot(snap), [{ id: 'x', name: 'Bình', score: 7 }]);
});
