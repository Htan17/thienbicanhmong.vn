import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGlossary, findInGlossary } from './glossary.js';

test('normalizeGlossary: mảng -> map, bỏ mục thiếu nghĩa', () => {
  const g = normalizeGlossary([{ w: '你好', meaning: 'xin chào', pos: 'thán từ', pinyin: 'nǐ hǎo' }, { w: '', meaning: 'x' }, { w: 'abc' }]);
  assert.deepEqual(Object.keys(g), ['你好']);
  assert.equal(g['你好'].partOfSpeech, 'thán từ');
  assert.equal(g['你好'].level, 'Không rõ');
});
test('normalizeGlossary: đầu vào rác', () => {
  assert.deepEqual(normalizeGlossary(null), {});
  assert.deepEqual(normalizeGlossary('x'), {});
});
test('findInGlossary: khớp đúng, bỏ dấu câu/hoa thường, theo cụm', () => {
  const g = normalizeGlossary([{ w: 'Hello', meaning: 'xin chào' }, { w: '学生', meaning: 'học sinh' }, { w: 'beautiful', meaning: 'đẹp' }]);
  assert.equal(findInGlossary(g, 'Hello').meaning, 'xin chào');
  assert.equal(findInGlossary(g, 'hello,').meaning, 'xin chào');
  assert.equal(findInGlossary(g, '学').meaning, 'học sinh');
  assert.equal(findInGlossary(g, 'beauty'), null);
  assert.equal(findInGlossary(g, 'a'), null);
  assert.equal(findInGlossary(null, 'x'), null);
});
