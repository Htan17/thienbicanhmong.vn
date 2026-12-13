import test from 'node:test'; import assert from 'node:assert/strict';
import { joinPdfItems, isLikelyScanned, PDF_LIMITS, splitOcrByPage, pageRangesForParts, buildOcrPrompt } from './pdfText.js';
const it = (str, x, y) => ({ str, transform: [12, 0, 0, 12, x, y] });
test('joinPdfItems: gom theo dòng, trên→dưới, trái→phải', () => {
  const out = joinPdfItems([it('课', 60, 700), it('第1', 40, 700), it('你好', 40, 680), it('Bài 2', 40, 650)]);
  assert.equal(out, '第1课\n你好\nBài 2');
});
test('joinPdfItems: bỏ mục rỗng, chịu sai lệch y nhỏ cùng dòng', () => {
  const out = joinPdfItems([it('a', 10, 500), it('   ', 20, 500), it('b', 30, 501.5), it('', 0, 0)]);
  assert.equal(out, 'ab');
});
test('joinPdfItems: đầu vào rỗng/lạ không ném lỗi', () => { assert.equal(joinPdfItems(null), ''); assert.equal(joinPdfItems([null, {}, { str: 5 }]), ''); });
test('isLikelyScanned: ít chữ = scan', () => { assert.equal(isLikelyScanned(''), true); assert.equal(isLikelyScanned('x'.repeat(PDF_LIMITS.minTextChars)), false); });

test('splitOcrByPage: tách theo <<<TRANG N>>>, thiếu dấu thì dồn vào trang đầu', () => {
  const out = splitOcrByPage('<<<TRANG 5>>>\n第1课 你好\n<<<TRANG 6>>>\nBài 2\n<<<TRANG 7>>>\nxyz', 5, 3);
  assert.deepEqual(out, ['第1课 你好', 'Bài 2', 'xyz']);
  assert.deepEqual(splitOcrByPage('chỉ có chữ', 9, 2), ['chỉ có chữ', '']);
  assert.deepEqual(splitOcrByPage('', 1, 2), ['', '']);
});
test('buildOcrPrompt nêu số trang đầu và dấu trang', () => { const p = buildOcrPrompt(12, 4); assert.match(p, /<<<TRANG N>>>/); assert.match(p, /trang 12/); });
test('pageRangesForParts: ngày ↔ trang theo độ dài chữ', () => {
  const pages = ['a'.repeat(100), 'b'.repeat(100), 'c'.repeat(100), 'd'.repeat(100)];
  const parts = ['a'.repeat(100) + ' ' + 'b'.repeat(50), 'b'.repeat(50) + '\n' + 'c'.repeat(100), 'd'.repeat(100)];
  assert.deepEqual(pageRangesForParts(pages, parts), [[1, 2], [2, 3], [4, 4]]);
  assert.equal(pageRangesForParts([], parts), null); assert.equal(pageRangesForParts(['', ''], parts), null);
});
