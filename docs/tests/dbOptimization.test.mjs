import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const walk = (d, out = []) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p, out) : /\.(jsx?|mjs)$/.test(f) && !/\.test\./.test(f) && out.push(p); } return out; };
const here = new URL('../', import.meta.url).pathname;

test('Firestore: trường lớn không bao giờ bị truy vấn đã được loại khỏi chỉ mục đơn trường (giảm chi phí ghi + dung lượng chỉ mục)', () => {
  const idx = JSON.parse(read('firestore.indexes.json'));
  const off = new Set(idx.fieldOverrides.filter((o) => o.collectionGroup === 'users' && Array.isArray(o.indexes) && o.indexes.length === 0).map((o) => o.fieldPath));
  for (const f of ['library', 'videoNotes', 'examPathSaves', 'thanMoc']) assert.ok(off.has(f), f + ' phải được loại khỏi chỉ mục');
  const src = [...walk(join(here, 'src')), join(here, 'functions/index.js')].map((p) => readFileSync(p, 'utf8')).join('\n');
  for (const f of off) assert.equal(new RegExp(`\\.(where|orderBy)\\(\\s*['"\`]${f}['"\`]`).test(src), false, `${f} đang bị truy vấn — không được loại khỏi chỉ mục`);
});
test('SQL (Data Connect/PostgreSQL): có chỉ mục (level, hanzi) khớp truy vấn ListHskVocab, và truy vấn luôn có limit', () => {
  const schema = read('dataconnect/schema/schema.gql'), q = read('dataconnect/example/queries.gql');
  assert.match(schema, /@index\(fields: \["level", "hanzi"\]/);
  assert.match(q, /where: \{ level: \{ eq: \$level \} \}[\s\S]*orderBy: \[\{ hanzi: ASC \}\][\s\S]*limit: \d+/);
});
