import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, getGame } from './gameRegistry.js';
test('registry ids are unique and every game has required fields', () => {
  assert.equal(new Set(GAMES.map(g => g.id)).size, GAMES.length);
  for (const g of GAMES) { assert.ok(g.name && g.icon && g.launch && g.tagline.vi && g.desc.vi && g.perks.length); }
});
test('fox runner is registered and unknown ids resolve to null', () => { assert.equal(getGame('fox-runner').launch, 'suphu-bridge'); assert.equal(getGame('nope'), null); });
