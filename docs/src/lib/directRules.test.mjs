import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { gachaOutcome, GACHA_COST, NAME_RE } from './directRules.js';
const require = createRequire(import.meta.url);
const E = require('../../functions/lib/economy.js');
test('gachaOutcome khớp functions/lib/economy.js (giữ Functions & Rules đồng bộ)', () => {
  assert.equal(GACHA_COST, E.GACHA_COST);
  for (let i = 0; i <= 1000; i++) for (const x2 of [false, true]) assert.deepEqual(gachaOutcome(i / 1000, x2), E.gachaOutcome(i / 1000, x2));
});
test('chỉ có đúng các độ lệch spirit/fame mà firestore.rules ownerGacha cho phép', () => {
  const seen = new Set(); for (let i = 0; i < 1000; i++) for (const x2 of [false, true]) { const o = gachaOutcome(i / 1000, x2); seen.add([o.spirit - GACHA_COST, o.fame, o.x2 ? 'x2' : ''].join('|')); }
  assert.deepEqual([...seen].sort(), ['-150|0|', '-200|0|x2', '-200|80|', '100|0|', '1300|0|'].sort());
});
test('NAME_RE', () => { assert.ok(NAME_RE.test('minhanh')); assert.ok(!NAME_RE.test('Minh Anh')); assert.ok(!NAME_RE.test('ab')); });
