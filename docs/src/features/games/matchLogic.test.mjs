import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoard, isMatch, scoreFor, usableCards } from './matchLogic.js';
const C = (n) => Array.from({ length: n }, (_, i) => ({ id: 'c' + i, original: 'w' + i, translated: 'nghĩa ' + i }));
test('needs at least 3 real usable cards (never fabricates)', () => { assert.equal(buildBoard(C(2)), null); assert.equal(buildBoard([]), null); assert.equal(buildBoard(null), null); });
test('board has two tiles per picked card, pairs match only with same pair id', () => {
  const b = buildBoard(C(10)); assert.equal(b.pairs, 6); assert.equal(b.tiles.length, 12);
  const w = b.tiles.find(t => t.side === 'word'), m = b.tiles.find(t => t.side === 'mean' && t.pair === w.pair), o = b.tiles.find(t => t.side === 'mean' && t.pair !== w.pair);
  assert.ok(isMatch(w, m)); assert.ok(!isMatch(w, o)); assert.ok(!isMatch(w, w));
});
test('duplicates and identical word/meaning are dropped', () => { assert.equal(usableCards([{ original: 'a', translated: 'a' }, { original: '', translated: 'x' }]).length, 0); const b = buildBoard([...C(4), { id: 'd', original: 'W0', translated: 'x' }]); assert.equal(b.pairs, 4); });
test('score rewards fewer moves and faster time, never negative', () => { assert.ok(scoreFor(6, 6, 30) > scoreFor(6, 14, 30)); assert.ok(scoreFor(6, 6, 30) > scoreFor(6, 6, 120)); assert.equal(scoreFor(6, 100, 900), 0); assert.ok(scoreFor(6, 6, 30, 6) > scoreFor(6, 6, 30, 1)); });
test('easy/hard boards size by level', () => { assert.equal(buildBoard(C(12), Math.random, 4).tiles.length, 8); assert.equal(buildBoard(C(12), Math.random, 8).tiles.length, 16); });
