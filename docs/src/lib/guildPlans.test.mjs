import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as P from './guildPlans.js';
const require = createRequire(import.meta.url);
const E = require('../../functions/lib/economy.js'); const C = require('../../functions/lib/catalog.js');
test('catalog khớp functions', () => { assert.deepEqual(P.GUILD_PERKS, C.GUILD_PERKS); assert.deepEqual(P.GUILD_OFFERS, C.GUILD_OFFERS); assert.equal(P.GUILD_MAX_LEVEL, C.GUILD_MAX_LEVEL); assert.equal(P.GUILD_UPGRADE_MEMBERS, C.GUILD_UPGRADE_MEMBERS); });
test('kế hoạch khớp functions', () => {
  const g = { leader: 'a', level: 2, members: ['a', 'b', 'c'] };
  assert.deepEqual(P.guildJoinPlan(g, 'd', null), E.guildJoinPlan(g, 'd', null));
  assert.deepEqual(P.guildJoinPlan(g, 'b', null), E.guildJoinPlan(g, 'b', null));
  assert.deepEqual(P.guildJoinPlan(g, 'd', 'x'), E.guildJoinPlan(g, 'd', 'x'));
  assert.deepEqual(P.guildKickPlan(g, 'a', 'n', 'b').members, E.guildKickPlan(g, 'a', 'n', 'b').members);
  assert.equal(P.guildKickPlan(g, 'b', 'n', 'c').code, 'permission-denied');
  assert.deepEqual(P.guildTransferPlan(g, 'a', 'n', 'b'), E.guildTransferPlan(g, 'a', 'n', 'b'));
  assert.deepEqual(P.guildDissolvePlan(g, 'a', 'n'), E.guildDissolvePlan(g, 'a', 'n'));
  for (const [t, v] of [['beast', '🐉'], ['aura', 'guild-aura-rainbow'], ['frame', 'x'], ['nope', 'x'], ['color', '']]) assert.deepEqual(P.guildPerkCost(t, v), E.guildPerkCost(t, v));
  assert.deepEqual(P.guildUpgradePlan({ level: 1 }, ['refining']), E.guildUpgradePlan({ level: 1 }, ['refining']));
});
