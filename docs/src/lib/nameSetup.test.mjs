import test from 'node:test';
import assert from 'node:assert/strict';
import { slugName, validateName, checkName, suggestNames, shouldPromptName } from './nameSetup.js';
test('slugName', () => { assert.equal(slugName('Nguyễn Đức An!'), 'nguyenducan'); assert.equal(slugName(null), ''); });
test('validateName / checkName', () => {
  assert.equal(validateName('').ok, false);
  assert.equal(validateName('ab').ok, false);
  const ok = validateName('minhanh'); assert.ok(ok.ok); assert.equal(ok.name, 'minhanh');
  const fx = validateName('Minh Anh'); assert.ok(fx.ok && fx.fixed); assert.equal(fx.name, 'minhanh');
  assert.equal(checkName('abcdefghijklmnopqrstuvwxyz').hint, 'long');
  assert.equal(checkName('admin', { reserved: n => n === 'admin' }).hint, 'reserved');
  assert.equal(checkName('xxx', { blocked: () => true }).hint, 'blocked');
  assert.equal(checkName('anna', { taken: n => n === 'anna' }).hint, 'taken');
});
test('suggestNames', () => {
  const a = suggestNames('Lan Hương', 'uid1'), b = suggestNames('Lan Hương', 'uid1');
  assert.deepEqual(a, b); assert.equal(a.length, 3); assert.equal(a[0], 'lanhuong');
  const s = suggestNames('lanhuong', 'u', { taken: n => n === 'lanhuong' }); assert.ok(!s.includes('lanhuong'));
  assert.ok(suggestNames('', 'u').length >= 1);
});
test('shouldPromptName', () => {
  const now = Date.now();
  assert.equal(shouldPromptName({ name: 'a' }, now - 1000, now), true);
  assert.equal(shouldPromptName({ name: 'a', nameSetup: true }, now - 1000, now), false);
  assert.equal(shouldPromptName({ name: 'a' }, now - 5 * 86400000, now), false);
  assert.equal(shouldPromptName(null, now, now), false);
  assert.equal(shouldPromptName({ name: 'a' }, 0, now), false);
});
