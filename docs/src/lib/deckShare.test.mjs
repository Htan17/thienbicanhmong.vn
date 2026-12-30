import test from 'node:test';
import assert from 'node:assert/strict';
import { packDeck, unpackDeck, isDeckCode, normDeckCode, DECK_SHARE_MAX } from './deckShare.js';

test('packDeck/unpackDeck: đi một vòng giữ nguyên từ, nghĩa, phiên âm, ví dụ, từ loại; KHÔNG mang tiến độ', () => {
  const cards = [{ original: 'print', translated: 'in', pinyin: '', example: 'Print it.', partOfSpeech: 'verb', reviewLevel: 7, reps: 9 }, { original: '你好', translated: 'xin chào', pinyin: 'nǐ hǎo' }];
  const pk = packDeck({ name: ' Bài 1 ', lang: 'Tiếng Anh', mode: 'WORD' }, cards);
  assert.equal(pk.n, 'Bài 1'); assert.equal(pk.m, 'WORD'); assert.deepEqual(pk.d[1], { o: '你好', t: 'xin chào', p: 'nǐ hǎo', e: '', s: '' }); assert.ok(pk.d.every(r => !Array.isArray(r))); // không mảng lồng mảng (Firestore cấm)
  assert.ok(!JSON.stringify(pk).includes('reviewLevel'));
  const u = unpackDeck(pk); assert.equal(u.items.length, 2); assert.equal(u.items[0].pos, 'verb'); assert.equal(u.items[1].pinyin, 'nǐ hǎo'); assert.equal(u.mode, 'WORD');
});
test('packDeck: bỏ thẻ thiếu nghĩa/từ, cắt tối đa 500, null khi rỗng, chế độ lạ -> BOTH', () => {
  assert.equal(packDeck({ name: 'x' }, [{ original: 'a' }, null]), null);
  const many = Array.from({ length: 700 }, (_, i) => ({ original: 'w' + i, translated: 't' + i }));
  assert.equal(packDeck({}, many).d.length, DECK_SHARE_MAX); assert.equal(packDeck({ mode: 'HACK' }, many).m, 'BOTH');
});
test('unpackDeck: dữ liệu rác/độc hại -> null hoặc được làm sạch (không tin tưởng Firestore)', () => {
  assert.equal(unpackDeck(null), null); assert.equal(unpackDeck({ d: 'x' }), null); assert.equal(unpackDeck({ d: [[1], 'x', []] }), null);
  const u = unpackDeck({ n: 'a'.repeat(300), m: 'ZZ', d: [['  hi\n there ', 'x'.repeat(999)], 7] });
  assert.equal(u.name.length, 80); assert.equal(u.mode, 'BOTH'); assert.equal(u.items.length, 1); assert.equal(u.items[0].original, 'hi there'); assert.equal(u.items[0].translated.length, 160);
});
test('mã bộ từ: 8 ký tự A-Z/2-9, chuẩn hoá khoảng trắng/gạch ngang', () => {
  assert.ok(isDeckCode('abcd-2345')); assert.equal(normDeckCode(' abcd 2345 '), 'ABCD2345'); assert.ok(!isDeckCode('ABCD0345')); assert.ok(!isDeckCode('ABC'));
});
test('unpackDeck: đọc được MÃ CŨ bị cleanForFirestore bọc {_a:[...]} (lỗi "Bộ từ này bị hỏng dữ liệu") và dạng mảng', () => {
  const legacy = { n: 'Bài cũ', l: 'Tiếng Trung', m: 'BOTH', d: [{ _a: ['像', 'giống', 'xiàng', '', ''] }, { _a: ['你好', 'xin chào', '', '', ''] }] };
  const u = unpackDeck(legacy); assert.ok(u); assert.equal(u.items.length, 2); assert.equal(u.items[0].original, '像'); assert.equal(u.items[0].pinyin, 'xiàng');
  assert.equal(unpackDeck({ n: 'x', d: [['a', 'b']] }).items[0].translated, 'b');
});
