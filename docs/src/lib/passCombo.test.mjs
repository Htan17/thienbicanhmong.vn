import test from 'node:test';
import assert from 'node:assert/strict';
import { comboBonusXp, comboMilestoneXp, comboTier, comboSfx, createCombo, COMBO_RUN_CAP } from './passCombo.js';
import { xpForRun } from './studyPass.js';

test('bậc thưởng theo chuỗi', () => { [[0, 0], [2, 0], [3, 1], [4, 1], [5, 2], [7, 3], [9, 3], [10, 4], [30, 4]].forEach(([s, b]) => assert.equal(comboBonusXp(s), b, 'chuỗi ' + s)); });
test('mốc chuỗi', () => { assert.equal(comboMilestoneXp(5), 3); assert.equal(comboMilestoneXp(10), 8); assert.equal(comboMilestoneXp(20), 20); assert.equal(comboMilestoneXp(30), 20); assert.equal(comboMilestoneXp(25), 0); assert.equal(comboMilestoneXp(4), 0); });
test('bậc + âm báo', () => { assert.equal(comboTier(2), ''); assert.equal(comboTier(3), 'warm'); assert.equal(comboTier(5), 'hot'); assert.equal(comboTier(12), 'fire'); assert.equal(comboSfx(3), 'COMBO'); assert.equal(comboSfx(5), 'COMBO_HOT'); assert.equal(comboSfx(10), 'COMBO_FIRE'); assert.equal(comboSfx(4), ''); });
test('đúng liên tiếp 10 câu = tổng thưởng combo đúng, sai thì đứt', () => {
    const c = createCombo(); let sum = 0; for (let i = 0; i < 10; i++) sum += c.hit().bonus;
    assert.equal(sum, 0 + 0 + 1 + 1 + (2 + 3) + 2 + 3 + 3 + 3 + (4 + 8)); assert.equal(c.best, 10); assert.equal(c.xp, sum);
    assert.deepEqual(c.miss(), { broke: true }); assert.equal(c.streak, 0); assert.equal(c.miss().broke, false); assert.equal(c.hit().bonus, 0); assert.equal(c.best, 10);
});
test('tổng combo mỗi lượt có trần', () => { const c = createCombo(); for (let i = 0; i < 500; i++) c.hit(); assert.equal(c.xp, COMBO_RUN_CAP); });
test('xpForRun: gốc vẫn trần 100, combo cộng riêng', () => { assert.equal(xpForRun(10), 20); assert.equal(xpForRun(900), 100); assert.equal(xpForRun(10, 15), 35); assert.equal(xpForRun(900, 999), 160); assert.equal(xpForRun(0, 5), 5); });
