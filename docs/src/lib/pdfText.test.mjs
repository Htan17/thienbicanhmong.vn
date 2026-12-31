import test from 'node:test'; import assert from 'node:assert/strict';
import { joinPdfItems, isLikelyScanned, PDF_LIMITS } from './pdfText.js';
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
