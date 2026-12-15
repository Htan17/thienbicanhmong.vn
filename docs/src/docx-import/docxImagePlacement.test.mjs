// Chạy: node --test src/docx-import/docxImagePlacement.test.mjs  — GĐ ghép ảnh theo thứ tự tài liệu + ảnh ngoài khối câu
import test from 'node:test';
import assert from 'node:assert/strict';
import { importDocxWithImages } from './docxImport.js';
import { assignImage, dismissImage, finalizeQuestions } from './imageQuestionMatcher.js';
import { validatePreview } from './previewValidation.js';

const B64 = (n) => Buffer.from('x'.repeat(n) + Math.random()).toString('base64');
const IMG = () => ({ img: 1, mime: 'image/png', b64: B64(40) });
const fakeMammoth = (blocks) => ({ images: { imgElement: (fn) => fn }, convertToHtml: async (_in, { convertImage }) => { let html = ''; for (const b of blocks) { if (typeof b === 'string') { html += `<p>${b.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`; continue; } const a = await convertImage({ contentType: b.mime, read: async () => b.b64 }); html += `<p><img src="${a.src}" data-img-id="${a['data-img-id']}" /></p>`; } return { value: html, messages: [] }; } });
const run = (blocks) => importDocxWithImages(new ArrayBuffer(8), fakeMammoth(blocks));
const Q = (n, extra = [], ans = true) => [`Câu ${n}: Nội dung câu ${n}?`, ...extra, `A. a${n}`, `B. b${n}`, `C. c${n}`, `D. d${n}`, ...(ans ? ['Đáp án: B'] : [])];

test('Ảnh sau dòng Đáp án của câu ĐÃ có ảnh riêng -> thuộc câu kế tiếp (ảnh đứng trước nội dung câu), có cảnh báo', async () => {
    const r = await run([...Q(1, [IMG()]), IMG(), ...Q(2)]);
    const [q1, q2] = r.state.questions; assert.deepEqual(q1.imageIds, ['img_001']); assert.deepEqual(q2.imageIds, ['img_002']); assert.equal(r.state.unresolved.length, 0);
    assert.ok(r.warnings.some(w => /sau dòng "Đáp án" của câu trước/.test(w)));
});
test('Ảnh sau dòng Đáp án của câu CHƯA có ảnh -> giữ hành vi cũ: thuộc câu đó (không đoán)', async () => {
    const r = await run([...Q(1), IMG(), ...Q(2)]); assert.deepEqual(r.state.questions[0].imageIds, ['img_001']); assert.deepEqual(r.state.questions[1].imageIds, []);
});
test('Ảnh sau chữ giải thích (không phải ảnh đứng riêng ngay sau Đáp án) vẫn thuộc câu hiện tại', async () => {
    const r = await run([...Q(1, [IMG()]), 'Lời giải: vì ...', IMG(), ...Q(2)]); assert.equal(r.state.questions[0].imageIds.length, 2); assert.equal(r.state.questions[1].imageIds.length, 0);
});
test('Ảnh trước Câu 1 (tiêu đề/mở đầu): chưa gắn, có vị trí rõ ràng + gợi ý câu kế tiếp', async () => {
    const r = await run(['ĐỀ KIỂM TRA', IMG(), ...Q(1), ...Q(2)]); const [u] = r.state.unresolved;
    assert.equal(r.state.unresolved.length, 1); assert.match(u.place, /trước câu đầu tiên/i); assert.equal(u.nearQ, r.state.questions[0].id);
});
test('Ảnh cạnh tiêu đề PHẦN giữa hai phần: nêu vị trí giữa Câu N và Câu N+1, gợi ý câu kế tiếp', async () => {
    const r = await run(['PHẦN I. Trắc nghiệm', ...Q(1), 'PHẦN II. Đúng sai', IMG(), 'Câu 2: Xét:', 'a) Một → ĐÚNG', 'b) Hai → SAI']); const u = r.state.unresolved[0];
    assert.ok(u, 'phải có ảnh chưa gắn'); assert.match(u.place, /giữa Câu 1 và Câu 2/i); assert.equal(u.nearQ, r.state.questions.find(q => q.sourceNo === 2).id);
});
test('Ảnh sau câu cuối (câu cuối đã có ảnh) -> chưa gắn, vị trí "sau câu cuối cùng", gợi ý câu cuối', async () => {
    const r = await run([...Q(1, [IMG()]), IMG()]); const u = r.state.unresolved[0];
    assert.match(u.place, /sau câu cuối/i); assert.equal(u.nearQ, r.state.questions[0].id);
});
test('Gán nhanh vào câu gợi ý: một thao tác, ảnh sang câu, hết chặn lưu', async () => {
    const r = await run(['ĐỀ', IMG(), ...Q(1), ...Q(2)]); let st = r.state; assert.ok(validatePreview(st).some(e => /ảnh chưa gán/.test(e)));
    const u = st.unresolved[0]; st = assignImage(st, u.id, st.questions.findIndex(q => q.id === u.nearQ));
    assert.equal(st.unresolved.length, 0); assert.deepEqual(st.questions[0].imageIds, [u.id]); assert.deepEqual(validatePreview(st), []);
});
test('Bỏ qua ảnh: ảnh không được lưu ở đâu cả, không chặn lưu; ảnh không phải chưa gắn thì không đổi', async () => {
    const r = await run(['ĐỀ', IMG(), ...Q(1, [IMG()])]); let st = r.state; const u = st.unresolved[0];
    st = dismissImage(st, u.id); assert.equal(st.unresolved.length, 0); assert.deepEqual(st.dropped, [u.id]); assert.deepEqual(validatePreview(st), []);
    const f = finalizeQuestions(st, id => r.images.find(x => x.id === id).dataUri); assert.equal(f.length, 1); assert.equal(f[0].images.length, 1); // chỉ ảnh của Câu 1
    assert.equal(dismissImage(st, 'img_001'), st); // ảnh đã gắn câu -> không đụng
});
test('Phần chỉ chứa bảng/ảnh minh họa, thiếu dòng đáp án ở vài câu: ảnh vẫn đúng câu, câu vẫn đúng loại', async () => {
    const r = await run(['PHẦN I. Trắc nghiệm', ...Q(1, [IMG()], false), ...Q(2, [IMG()])]); const [q1, q2] = r.state.questions;
    assert.equal(q1.type, 'single'); assert.equal(q1.c, null); assert.deepEqual(q1.imageIds, ['img_001']); assert.deepEqual(q2.imageIds, ['img_002']); assert.equal(q2.c, 1);
});
