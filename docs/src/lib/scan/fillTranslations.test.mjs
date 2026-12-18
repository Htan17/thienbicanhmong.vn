import test from 'node:test';
import assert from 'node:assert/strict';
import { missingItems, countMissingVi, buildTranslatePrompt, parseTranslateJson, applyTranslations, translateItems, fillScanLessons } from './fillTranslations.js';

const lesson = { vocab: [{ original: '长', pinyin: 'zhǎng', translated: '' }, { original: '像', pinyin: '', translated: 'giống' }, { original: '丢', pinyin: 'diū', translated: 'làm mất' }], sentences: [{ zh: '我还以为是同乐呢', pinyin: '', vi: '' }, { zh: '他不是杨同乐', pinyin: 'tā bú shì', vi: 'Anh ấy không phải' }] };

test('missingItems: chỉ lấy mục thiếu nghĩa hoặc pinyin', () => {
    const m = missingItems(lesson); assert.deepEqual(m.map(x => x.id), ['v0', 'v1', 's0']);
    assert.equal(m[0].needVi, true); assert.equal(m[0].needPy, false); assert.equal(m[1].needVi, false); assert.equal(m[1].needPy, true);
    assert.equal(countMissingVi(lesson), 2); assert.deepEqual(missingItems({}), []);
});
test('prompt có id, loại và yêu cầu pinyin theo ngữ cảnh', () => { const p = buildTranslatePrompt(missingItems(lesson)); assert.ok(p.includes('v0 | từ | 长') && p.includes('s0 | câu') && p.includes('cần pinyin') && p.includes('NGỮ CẢNH')); });
test('parse: bỏ id lạ, id trùng, chịu được ```json', () => {
    const it = missingItems(lesson), m = parseTranslateJson('```json\n{"items":[{"id":"v0","vi":"phát triển","py":""},{"id":"zzz","vi":"x"},{"id":"v0","vi":"khác"},{"id":"s0","vi":"Tôi còn tưởng là Đồng Nhạc","py":"wǒ hái yǐwéi"}]}\n```', it);
    assert.equal(m.size, 2); assert.equal(m.get('v0').vi, 'phát triển'); assert.equal(m.get('s0').py, 'wǒ hái yǐwéi');
    assert.throws(() => parseTranslateJson('không phải json', it));
});
test('apply: chỉ điền ô trống, KHÔNG ghi đè nghĩa đã có', () => {
    const map = new Map([['v0', { vi: 'phát triển', py: 'ZZZ' }], ['v2', { vi: 'SAI', py: 'SAI' }], ['s0', { vi: 'Tôi còn tưởng', py: 'wǒ hái' }]]);
    const r = applyTranslations(lesson, map);
    assert.equal(r.vocab[0].translated, 'phát triển'); assert.equal(r.vocab[0].pinyin, 'zhǎng', 'pinyin đã có phải giữ');
    assert.equal(r.vocab[2].translated, 'làm mất'); assert.equal(r.sentences[0].vi, 'Tôi còn tưởng'); assert.equal(r.sentences[1].vi, 'Anh ấy không phải');
    assert.equal(r.filled, 2); assert.equal(lesson.vocab[0].translated, '', 'không sửa bản gốc');
});
test('translateItems: chia lô, lô lỗi không làm mất lô tốt', async () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ id: 'v' + i, kind: 'v', text: 'x' + i, needVi: true, needPy: false })); let call = 0;
    const r = await translateItems(items, async (p) => { call++; if (call === 2) throw new Error('mạng lỗi'); const ids = [...p.matchAll(/^(v\d) \|/gm)].map(m => m[1]); return JSON.stringify({ items: ids.map(id => ({ id, vi: 'n-' + id })) }); }, { batch: 2 });
    assert.equal(call, 3); assert.equal(r.errors.length, 1); assert.equal(r.map.size, 3); assert.ok(r.map.has('v0') && r.map.has('v4') && !r.map.has('v2'));
});
test('fillScanLessons: điền meaningVi cho bài đã gộp', async () => {
    const ls = [{ lessonNumber: 1, vocabulary: [{ hanzi: '长', pinyin: 'zhǎng', meaningVi: '' }, { hanzi: '丢', pinyin: 'diū', meaningVi: 'làm mất' }], keySentences: [{ hanzi: '你好', pinyin: '', meaningVi: '' }] }];
    const r = await fillScanLessons(ls, async () => JSON.stringify({ items: [{ id: 'L0v0', vi: 'phát triển' }, { id: 'L0s0', vi: 'Xin chào', py: 'nǐ hǎo' }] }));
    assert.equal(r.filled, 2); assert.equal(r.total, 2); assert.equal(r.lessons[0].vocabulary[0].meaningVi, 'phát triển'); assert.equal(r.lessons[0].keySentences[0].pinyin, 'nǐ hǎo'); assert.equal(ls[0].vocabulary[0].meaningVi, '');
    const none = await fillScanLessons([{ vocabulary: [{ hanzi: 'a', pinyin: 'a', meaningVi: 'b' }], keySentences: [] }], async () => { throw new Error('không được gọi'); }); assert.equal(none.total, 0);
});
