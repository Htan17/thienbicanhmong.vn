import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const src = fs.readFileSync(new URL('./audio.js', import.meta.url), 'utf8');
const trim = JSON.parse(src.match(/SFX_TRIM = Object\.freeze\((\{.*?\})\)/)[1]);
const blk = src.slice(src.indexOf('const P = {'), src.indexOf('const PACKS'));
const keys = [...new Set([...blk.matchAll(/^\s{4}([A-Z][A-Z0-9_]*):\s*\[\[/gm)].map(m => m[1]))];
test('SFX_TRIM phủ đủ mọi khoá âm và không có khoá thừa', () => {
  assert.deepEqual(keys.filter(k => !(k in trim)), []); assert.deepEqual(Object.keys(trim).filter(k => !keys.includes(k)), []);
});
test('SFX_TRIM nằm trong khoảng an toàn (không làm nổ âm / không câm)', () => {
  for (const [k, v] of Object.entries(trim)) assert.ok(v >= .55 && v <= 3.7, k + '=' + v);
});
test('phím gõ/tick được nâng lên (trước đây gần như không nghe thấy)', () => { assert.ok(trim.TYPE > 2 && trim.TICK > 2.5 && trim.TAP > 2); });
