import test from 'node:test';
import assert from 'node:assert/strict';
import { grammarKey, sameGrammar, dedupeGrammar, mergeGrammarInto, similarity } from './grammarDedupe.js';
import { normalizeBatch } from './scanSchema.js';

test('grammarKey: bỏ số thứ tự, nhãn, dấu ngoặc; có chữ Hán thì chỉ giữ chữ Hán', () => {
    assert.equal(grammarKey('3. “把”字句'), '把字句'); assert.equal(grammarKey('语法 2.1：“把”字句 (Câu chữ 把)'), '把字句'); assert.equal(grammarKey('Ngữ pháp: Câu so sánh'), 'causosanh');
    assert.equal(grammarKey(''), '');
});
test('sameGrammar: cùng lõi / rất giống / cùng giải thích; khác điểm thì KHÔNG gộp', () => {
    assert.ok(sameGrammar({ title: '“把”字句' }, { title: '把字句（câu chữ 把）' }));
    assert.ok(sameGrammar({ title: '', explanationVi: 'Câu chữ 把 đặt tân ngữ trước động từ để nhấn mạnh kết quả.' }, { title: 'X', explanationVi: 'câu chữ 把 đặt tân ngữ trước động từ để nhấn mạnh kết quả' }));
    assert.ok(!sameGrammar({ title: '“把”字句' }, { title: '“被”字句' })); assert.ok(!sameGrammar({ title: '比较句' }, { title: '比字句' }));
    assert.ok(similarity('abcdef', 'abcdef') === 1 && similarity('ab', '') === 0);
});
test('dedupeGrammar: gộp ví dụ không trùng, giữ giải thích dài hơn, đếm số mục bỏ', () => {
    const { list, removed } = dedupeGrammar([
        { title: '“把”字句', explanationVi: 'ngắn', examples: ['我把门关上。'], exampleDetails: [{ hanzi: '我把门关上。', pinyin: '', meaningVi: 'Tôi đóng cửa.' }] },
        { title: '2. 把字句', explanationVi: 'Giải thích dài hơn nhiều', examples: ['我把门关上。', '请把书给我。'], exampleDetails: [] },
        { title: '比较句', explanationVi: 'x', examples: [], exampleDetails: [] }]);
    assert.equal(list.length, 2); assert.equal(removed, 1); assert.equal(list[0].explanationVi, 'Giải thích dài hơn nhiều'); assert.deepEqual(list[0].examples, ['我把门关上。', '请把书给我。']);
    assert.equal(list[0].exampleDetails.length, 1);
});
test('normalizeBatch: chấp nhận ví dụ dạng chuỗi (bản cũ) và đối tượng (bản mới), tự khử trùng ngay trong batch', () => {
    const b = normalizeBatch({ pageRange: '1-5', lessonHint: { lessonNumber: 1 }, vocabulary: [], keySentences: [], grammarPoints: [
        { lessonNumber: 1, title: '“把”字句', structure: 'S + 把 + O + V', explanationVi: 'a', examples: [{ hanzi: '我把门关上。', pinyin: 'wǒ bǎ mén guān shàng', meaningVi: 'Tôi đóng cửa.' }] },
        { lessonNumber: 1, title: '把字句', explanationVi: 'b dài hơn', examples: ['请把书给我。'] }] });
    assert.equal(b.grammarPoints.length, 1); assert.equal(b.grammarPoints[0].examples.length, 2); assert.equal(b.grammarPoints[0].exampleDetails[0].meaningVi, 'Tôi đóng cửa.'); assert.equal(b.grammarPoints[0].structure, 'S + 把 + O + V');
    assert.deepEqual(normalizeBatch(b), b);
});
