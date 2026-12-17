import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOUND_KEYS, SOUND_LABELS } from './soundCatalog.js';
import { UI_KEYS } from '../../lib/audioPrefs.js';

const src = fs.readFileSync(new URL('../../lib/audio.js', import.meta.url), 'utf8');
const i = src.indexOf('const P = {'), j = src.indexOf('};', i);
const real = [...src.slice(i, j).matchAll(/^\s+([A-Z_]+):/gm)].map(m => m[1]);

test('danh mục âm thanh khớp ĐÚNG các khoá thật trong audio.js (không thiếu, không thừa)', () => {
  assert.ok(real.length >= 50);
  assert.deepEqual([...SOUND_KEYS].sort(), [...real].sort());
  for (const k of SOUND_KEYS) assert.ok(SOUND_LABELS[k].length >= 3, k);
});
test('mọi khoá âm giao diện (UI_KEYS) đều có trong danh mục', () => { for (const k of UI_KEYS) assert.ok(SOUND_LABELS[k], 'thiếu nhãn ' + k); });
