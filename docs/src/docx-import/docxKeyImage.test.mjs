import test from 'node:test';
import assert from 'node:assert/strict';
import { importDocxWithImages } from './docxImport.js';

test('đề có bảng đáp án: dòng trùng chữ không làm mất câu và ảnh', async () => {
    const p = (a) => a.map(s => `<p>${s}</p>`).join('');
    const html = p(['Câu 1: x', 'A. 3', 'B. 4', 'D. Sai', 'Câu 2: y', '<img data-img-id="img_001" />', 'A. 1', 'B. 2', 'D. Sai', 'ĐÁP ÁN', '1.B 2.A']);
    const mammoth = { images: { imgElement: f => f }, convertToHtml: async (_, o) => { await o.convertImage({ contentType: 'image/png', read: async () => 'AAAA' }); return { value: html }; } };
    const r = await importDocxWithImages(new ArrayBuffer(8), mammoth);
    assert.equal(r.questions.length, 2); assert.deepEqual(r.questions[1].imageIds, ['img_001']); assert.equal(r.questions[0].c, 1);
});
