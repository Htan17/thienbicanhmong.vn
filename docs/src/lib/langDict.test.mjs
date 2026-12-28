import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const win = {}; vm.runInNewContext(fs.readFileSync(new URL('../../js/lang-dict.js', import.meta.url), 'utf8'), { window: win });
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const all = [...win.__EN_PAIRS, ...win.__EN_TERMS];
test('mọi mục từ điển có đủ [Việt, Anh] không rỗng', () => { for (const p of all) { assert.ok(Array.isArray(p) && p.length >= 2 && p[0] && p[1], JSON.stringify(p)); p.forEach(x => assert.equal(typeof x, 'string')); } });
test('bản Anh không lẫn chữ có dấu tiếng Việt (trừ tên riêng cho phép)', () => {
  const ok = new Set(['Thiên Kiêu Bí Cảnh']);
  for (const p of all) for (const en of p.slice(1)) if (VI.test(en) && ![...ok].some(k => en.includes(k))) assert.fail('bản Anh còn dấu Việt: ' + JSON.stringify(p));
});
test('không có khoá trùng với bản dịch mâu thuẫn trong __EN_PAIRS', () => {
  const KNOWN = new Set(['từ']); // trùng sẵn từ trước ("words" / "Word"; mục sau thắng) — giữ nguyên hành vi, chỉ chặn trùng MỚI
  const m = new Map(); const bad = [];
  for (const [vi, en] of win.__EN_PAIRS) { const k = vi.toLowerCase(); if (!KNOWN.has(k) && m.has(k) && m.get(k) !== en) bad.push([vi, m.get(k), en]); m.set(k, en); }
  assert.deepEqual(bad, []);
});
