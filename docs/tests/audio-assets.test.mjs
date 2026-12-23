// Bảo vệ âm thanh mặc định: mọi đường dẫn trong AUDIO_URLS (src/lib/audio.js) phải trỏ tới tệp .mp3 có thật
// trong dự án (do tools/gen-audio.py sinh), không còn hotlink bên ngoài.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'src/lib/audio.js'), 'utf8');
const block = src.slice(src.indexOf('export const AUDIO_URLS'), src.indexOf('};', src.indexOf('export const AUDIO_URLS')));
const entries = [...block.matchAll(/(\w+):\s*__abs\('([^']+)'\)/g)].map((m) => [m[1], m[2]]);

test('AUDIO_URLS chỉ gồm hiệu ứng (đã bỏ nhạc nền) và không hotlink ngoài', () => {
  assert.ok(!entries.some((e) => e[0] === 'BGM'), 'không còn nhạc nền');
  assert.ok(entries.length >= 17);
  assert.ok(['BUY', 'CLICK', 'COMBO', 'CORRECT', 'DING', 'ERROR', 'FAIL', 'FANFARE', 'GACHA', 'HINT', 'LEVELUP', 'MAGIC',
    'QUEST_DONE', 'REWARD', 'SUCCESS', 'VICTORY', 'WRONG'].every((k) => entries.some((e) => e[0] === k)));
  assert.equal(/https?:\/\//.test(block), false);
});

test('không còn thư mục/ký hiệu nhạc nền', () => {
  assert.equal(existsSync(path.join(root, 'audio/bgm')), false);
  assert.equal(src.includes('BGM_TRACKS'), false);
});

test('mỗi khoá trỏ tới tệp mp3 thật, khác nhau, có header MP3', () => {
  const seen = new Set();
  for (const [key, rel] of entries) {
    const p = path.join(root, rel);
    assert.ok(existsSync(p), `${key}: thiếu ${rel}`);
    assert.ok(statSync(p).size > 1500, `${key}: tệp quá nhỏ`);
    assert.ok(!seen.has(rel), `${key}: trùng tệp ${rel}`);
    seen.add(rel);
    const h = readFileSync(p).subarray(0, 3);
    assert.ok((h[0] === 0xff && (h[1] & 0xe0) === 0xe0) || h.toString('latin1') === 'ID3', `${key}: không phải MP3`);
  }
});

test('sw.js lưu sẵn mọi hiệu ứng', () => {
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const [key, rel] of entries) assert.equal(sw.includes(`'${rel}'`), true, `${key}: phải được sw.js lưu sẵn`);
});
