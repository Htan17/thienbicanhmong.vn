import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAMES, getGame } from './gameRegistry.js';
test('registry ids are unique and every game has required fields', () => {
  assert.equal(new Set(GAMES.map(g => g.id)).size, GAMES.length);
  for (const g of GAMES) { assert.ok(g.name && g.icon && g.launch && g.tagline.vi && g.desc.vi && g.perks.length); }
});
test('fox runner is registered and unknown ids resolve to null', () => { assert.equal(getGame('fox-runner').launch, 'suphu-bridge'); assert.equal(getGame('nope'), null); });

// Lỗi "Thẻ Vô Cực che hết tab game": hàng tiêu đề và hàng tab không được co lại trong cột flex có cuộn.
test('GamesHub: hàng tab và tiêu đề có flex-shrink-0 (không bị Thẻ Vô Cực ép xẹp)', () => {
  const src = readFileSync(new URL('./GamesHub.jsx', import.meta.url), 'utf8');
  assert.match(src, /className="flex-shrink-0 flex gap-1\.5 overflow-x-auto[^"]*" role="tablist"/);
  assert.match(src, /className="flex-shrink-0 flex items-center justify-between[^"]*"/);
});
