import test from 'node:test'; import assert from 'node:assert/strict';
import { CHENGYU, unlockedLeaves, skyOf } from './chengyu.js';
test('Sổ lá: 31 thành ngữ không trùng, đủ chữ Hán, pinyin và hai ngôn ngữ', () => {
  assert.equal(CHENGYU.length, 31); assert.equal(new Set(CHENGYU.map((c) => c.zh)).size, 31);
  for (const c of CHENGYU) { assert.match(c.zh, /^[\u4e00-\u9fff，]+$/); assert.ok(c.py && c.vi && c.en, c.zh);
    assert.equal(c.py.split(/[\s,]+/).filter(Boolean).length, c.zh.replace(/，/g, '').length, 'số âm tiết khớp số chữ: ' + c.zh); }
});
test('Mỗi ngày sinh trưởng mở một lá, không vượt quá số lá', () => {
  assert.equal(unlockedLeaves(0), 0); assert.equal(unlockedLeaves(3), 3); assert.equal(unlockedLeaves(999), 31); assert.equal(unlockedLeaves('x'), 0);
});
test('Trời theo giờ Việt Nam', () => {
  const at = (h) => skyOf(Date.parse(`2026-12-23T${String(h).padStart(2, '0')}:00:00+07:00`));
  assert.deepEqual([at(5), at(12), at(17), at(19), at(2)], ['dawn', 'day', 'dusk', 'night', 'night']);
});
