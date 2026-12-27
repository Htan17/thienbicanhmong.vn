import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTextbookPathWithAI } from './examPathHelpers.js';

const book = Array.from({ length: 12 }, (_, i) => `第${i + 1}课\n你好${i} = xin chào ${i}\n谢谢${i} = cảm ơn ${i}\n再见${i} = tạm biệt ${i}\n老师${i} = giáo viên ${i}\n`).join('\n');

test('generateTextbookPathWithAI: không API Key vẫn ra Đạo Lộ đủ ngày, Ải có câu hỏi, có từ vựng cho bộ thẻ', async () => {
    const seen = [];
    const r = await generateTextbookPathWithAI({ text: book, title: 'HSK 3', days: 6, difficultyId: 'normal', apiKey: '', onProgress: (d, t) => seen.push([d, t]) });
    assert.equal(r.days, 6); assert.equal(seen.length, 6); assert.deepEqual(seen[5], [6, 6]);
    assert.equal(r.nodes.filter(n => n.type === 'lesson').length, 6);
    assert.ok(r.nodes.every(n => n.questions.length > 0));
    assert.equal(r.nodes[0].status, 'unlocked');
    assert.ok(r.deckItems.length >= 20); assert.equal(r.lang, 'Tiếng Trung');
});

test('generateTextbookPathWithAI: giáo trình rỗng -> báo lỗi rõ ràng', async () => {
    await assert.rejects(() => generateTextbookPathWithAI({ text: '   ', title: 'x', days: 5, difficultyId: 'ez', apiKey: '' }), /không có chữ/);
});

import { planBookParts, partTitleOf } from './bookPath.js';
const mk = (n) => Array.from({ length: n }, (_, i) => ({ lessonNumber: i + 1 }));

test('planBookParts: sách <= 10 bài giữ 1 lộ trình; dài hơn chia đều, mỗi phần <= 10 bài, liên tiếp, không mất bài', () => {
    assert.equal(planBookParts(mk(10)).length, 1);
    assert.deepEqual(planBookParts(mk(15)).map(g => g.length), [8, 7]);
    assert.deepEqual(planBookParts(mk(20)).map(g => g.length), [10, 10]);
    assert.deepEqual(planBookParts(mk(21)).map(g => g.length), [7, 7, 7]);
    const parts = planBookParts(mk(23));
    assert.ok(parts.every(g => g.length <= 10));
    assert.deepEqual(parts.flat().map(l => l.lessonNumber), mk(23).map(l => l.lessonNumber));
    assert.deepEqual(planBookParts([]), []);
});

test('partTitleOf: ghi rõ Phần x/y và khoảng bài', () => {
    const g = planBookParts(mk(15));
    assert.equal(partTitleOf('HSK 3', 1, 2, g[1]), 'HSK 3 · Phần 2/2 (Bài 9-15)');
    assert.equal(partTitleOf('HSK 3', 0, 1, g[0]), 'HSK 3');
});
