import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const src = readFileSync(new URL('./SuPhuHub.jsx', import.meta.url), 'utf8');
test('Fox Runner challenge requires a real active AI Su Phu review card', () => {
  assert.match(src, /foxSessionActive = tab === 'REVIEW' && !!sess && foxIdx >= 0 && !!\(sess\.q && sess\.q\[foxIdx\]\)/);
  assert.match(src, /pickFoxCard\(sess\.q, foxIdx/);
  assert.match(src, /checkAnswer\('MEANING', String\(m\.answer \|\| ''\), challenge\.card\)/);
});
test('Fox Runner does not mutate SRS grades for revive challenge', () => {
  const start = src.indexOf("if (m.type === 'REVIVE_ANSWER')");
  const end = src.indexOf("return;\n            }", start);
  const block = src.slice(start, end < 0 ? start + 1600 : end);
  assert.doesNotMatch(block, /SRS\.grade/);
});
test('iframe is same-origin and served from public fox-runner module', () => {
  assert.match(src, /src=\"fox-runner\/index\.html\"/);
  assert.ok(existsSync(new URL('../../fox-runner/index.html', import.meta.url)), 'fox-runner/ must live at the static root (Vercel/Firebase serve "."), not public/');
  assert.ok(!existsSync(new URL('../../public/fox-runner', import.meta.url)), 'public/ is not served by this deployment');
  assert.match(src, /e\.origin !== window\.location\.origin/);
});
