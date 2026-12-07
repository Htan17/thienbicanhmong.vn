// Chạy: node --test src/docx-import/docxFormat.test.mjs
// DOCX THẬT (zip tạo bằng node:zlib) để kiểm tra đọc định dạng từ đầu đến cuối; Mammoth dùng bản giả như các test khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { importDocxWithImages } from './docxImport.js';
import { buildFormatLines, readDocxFormats } from './docxFormatReader.js';
import { splitInlineOptions, detectEmphasis } from './docxFormatAnswer.js';
import { quickSetAnswer } from './imageQuestionMatcher.js';
import { validatePreview } from './previewValidation.js';

// ---- dựng .docx ----
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const zip = (files) => {
    const parts = [], cd = []; let off = 0;
    for (const [name, text] of Object.entries(files)) {
        const nm = Buffer.from(name), raw = Buffer.from(text), def = zlib.deflateRawSync(raw), crc = crc32(raw);
        const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(def.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
        const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(def.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
        parts.push(lh, nm, def); cd.push(ch, nm); off += 30 + nm.length + def.length;
    }
    const cdb = Buffer.concat(cd); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
    const buf = Buffer.concat([...parts, cdb, end]); return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// đoạn = chuỗi (không định dạng) | mảng run: chuỗi hoặc {t,b,hl,shd,color,u}
const runXml = (r) => { if (typeof r === 'string') r = { t: r }; const pr = (r.b ? '<w:b/>' : '') + (r.u ? '<w:u w:val="single"/>' : '') + (r.color ? `<w:color w:val="${r.color}"/>` : '') + (r.hl ? `<w:highlight w:val="${r.hl}"/>` : '') + (r.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${r.shd}"/>` : ''); return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(r.t)}</w:t></w:r>`; };
const paraXml = (p) => { const runs = typeof p === 'string' ? [p] : p.runs || p; const ppr = p.num ? `<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${p.num}"/></w:numPr></w:pPr>` : ''; return `<w:p>${ppr}${runs.map(runXml).join('')}</w:p>`; };
const plain = (p) => (typeof p === 'string' ? p : (p.runs || p).map(r => (typeof r === 'string' ? r : r.t)).join(''));
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';
const docx = (paras, extra = {}) => zip({ 'word/document.xml': `<?xml version="1.0"?><w:document ${NS}><w:body>${paras.map(paraXml).join('')}</w:body></w:document>`, ...extra });
const fakeMammoth = (paras) => ({ images: { imgElement: (fn) => fn }, convertToHtml: async () => ({ value: paras.map(p => `<p>${esc(plain(p))}</p>`).join(''), messages: [] }) });
const imp = (paras, extra) => importDocxWithImages(docx(paras, extra), fakeMammoth(paras), { allowTextOnly: true });
const B = (t) => ({ t, b: true });
const Q = (st, k) => st.questions[k];

test('Reader: đậm / highlight / tô nền / màu / gạch chân, màu đen = mặc định, ngắt dòng mềm', async () => {
    const f = await readDocxFormats(docx([[B('Đậm'), ' thường'], [{ t: 'Vàng', hl: 'yellow' }, { t: 'Nền', shd: '92D050' }, { t: 'Đỏ', color: 'FF0000' }, { t: 'Đen', color: '000000' }, { t: 'Gạch', u: true }]]));
    const [a, b] = f.lines; assert.equal(a.text, 'Đậm thường'); assert.equal(a.runs[0].b, true); assert.equal(a.runs[1].b, false);
    assert.equal(b.runs[0].hl, true); assert.equal(b.runs[1].shd, true); assert.equal(b.runs[2].color, true); assert.equal(b.runs[3].color, false); assert.equal(b.runs[4].u, true);
    const x = buildFormatLines(`<w:document ${NS}><w:body><w:p><w:r><w:t>Một</w:t><w:br/><w:t>Hai</w:t></w:r></w:p></w:body></w:document>`);
    assert.deepEqual(x.lines.map(l => l.text), ['Một', 'Hai']);
});
test('Reader: kiểu (style) đậm, mc:Fallback không nhân đôi chữ, công thức OMML bị bỏ qua như mammoth', () => {
    const styles = `<w:styles ${NS}><w:style w:type="character" w:styleId="Strong"><w:rPr><w:b/></w:rPr></w:style></w:styles>`;
    const xml = `<w:document ${NS}><w:body><w:p><w:r><w:rPr><w:rStyle w:val="Strong"/></w:rPr><w:t>Kiểu đậm</w:t></w:r></w:p><w:p><mc:AlternateContent><mc:Choice><w:r><w:t>Một lần</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>Một lần</w:t></w:r></mc:Fallback></mc:AlternateContent></w:p></w:body></w:document>`;
    const f = buildFormatLines(xml, styles); assert.equal(f.lines[0].runs[0].b, true); assert.equal(f.lines.length, 2); assert.equal(f.lines[1].text, 'Một lần');
});
test('Reader: nhãn danh sách A. B. C. D. tự động được sinh đúng và đoạn rỗng vẫn tăng bộ đếm', () => {
    const num = `<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:num w:numId="5"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
    const p = (t) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="5"/></w:numPr></w:pPr><w:r><w:t>${t}</w:t></w:r></w:p>`;
    const f = buildFormatLines(`<w:document ${NS}><w:body>${p('Một')}${p('Hai')}${p('Ba')}</w:body></w:document>`, null, num);
    assert.deepEqual(f.lines.map(l => l.label), ['A.', 'B.', 'C.']);
});
test('Reader: không phải zip / thiếu document.xml -> null, không ném lỗi', async () => {
    assert.equal(await readDocxFormats(new ArrayBuffer(8)), null); assert.equal(await readDocxFormats(zip({ 'x.txt': 'a' })), null);
});

test('ĐẬM một phương án, KHÔNG có dòng "Đáp án" -> Trắc nghiệm 1 đáp án', async () => {
    const r = await imp(['Câu 1: Thủ đô của Việt Nam?', 'A. Huế', [B('B. Hà Nội')], 'C. Đà Nẵng', 'D. Cần Thơ']);
    const q = Q(r.state, 0); assert.equal(q.type, 'single'); assert.equal(q.c, 1); assert.equal(q.answerSource, 'format'); assert.equal(r.formatUsed, true); assert.deepEqual(validatePreview(r.state), []);
});
test('HIGHLIGHT / tô nền xanh / màu chữ đều nhận diện; nhãn chữ cái đậm riêng cũng được', async () => {
    for (const mk of [(t) => ({ t, hl: 'green' }), (t) => ({ t, shd: '92D050' }), (t) => ({ t, color: '0000FF' })]) {
        const r = await imp(['Câu 1: 1+1=?', ['A. 1'], ['B. ', mk('2')], ['C. 3'], ['D. 4']]); const q = Q(r.state, 0); assert.equal(q.type, 'single', JSON.stringify(mk('x'))); assert.equal(q.c, 1);
    }
    const r2 = await imp(['Câu 1: 1+1=?', 'A. 1', [B('B.'), ' 2'], 'C. 3', 'D. 4']); assert.equal(Q(r2.state, 0).c, 1); // chỉ nhãn B đậm
});
test('Tất cả phương án cùng đậm = KHÔNG phải tín hiệu; không có định dạng -> giữ hành vi cũ (loại chưa xác định)', async () => {
    const r = await imp(['Câu 1: 1+1=?', [B('A. 1')], [B('B. 2')], [B('C. 3')], [B('D. 4')]]);
    assert.equal(r.formatUsed, false); assert.equal(Q(r.state, 0).type, 'unknown');
});
test('Đáp án ghi rõ bằng chữ LUÔN thắng định dạng', async () => {
    const r = await imp(['Câu 1: 1+1=?', [B('A. 1')], 'B. 2', 'C. 3', 'D. 4', 'Đáp án: B']); assert.equal(Q(r.state, 0).c, 1); assert.notEqual(Q(r.state, 0).answerSource, 'format');
});
test('>= 2 phương án đậm (không có phần) -> nhiều đáp án đúng, lưu kiểu Đúng/Sai từng ý và YÊU CẦU xác nhận', async () => {
    const r = await imp(['Câu 1: Số nguyên tố?', [B('A. 2')], 'B. 4', [B('C. 3')], 'D. 6']); const q = Q(r.state, 0);
    assert.equal(q.type, 'truefalse'); assert.deepEqual(q.c, [0, 2]); assert.equal(q.requiresReview, true); assert.match(q.parseReason, /NHIỀU ĐÁP ÁN/);
});
test('PHẦN I (1 đáp án) mà tô 2 phương án -> không ép: loại chưa xác định kèm giải thích, có sẵn gợi ý Đúng/Sai', async () => {
    const r = await imp(['PHẦN I. Trắc nghiệm', 'Câu 1: Số nguyên tố?', [B('A. 2')], 'B. 4', [B('C. 3')], 'D. 6']); const q = Q(r.state, 0);
    assert.equal(q.type, 'unknown'); assert.ok(q.parseReason); assert.ok(validatePreview(r.state).length > 0);
});
test('Phương án nằm CHUNG MỘT DÒNG vẫn tách được và giữ đúng định dạng từng phương án', async () => {
    const paras = ['Câu 1: 1+1=?', ['A. 1\t', B('B. 2\t'), 'C. 3\t', 'D. 4']];
    const r = await imp(paras); const q = Q(r.state, 0); assert.deepEqual(q.o.length, 4); assert.equal(q.type, 'single'); assert.equal(q.c, 1);
    assert.equal(splitInlineOptions({ text: 'A. Hà Nội B. Huế' }).length, 2); assert.equal(splitInlineOptions({ text: 'Cho A. rồi B. xong' }).length, 1);
});

test('Nhãn → ĐÚNG / (Sai) cuối mỗi ý -> Đúng/Sai, nhãn được cắt khỏi nội dung', async () => {
    const r = await imp(['Câu 1: Xét các phát biểu sau:', 'a) Trái đất tròn → ĐÚNG', 'b) Mặt trời mọc đằng tây (Sai)', 'c) 2+2=4 - Đúng', 'd) Cá biết bay → SAI']); const q = Q(r.state, 0);
    assert.equal(q.type, 'truefalse'); assert.deepEqual(q.c, [0, 2]); assert.equal(q.o[0], 'Trái đất tròn'); assert.equal(q.o[1], 'Mặt trời mọc đằng tây'); assert.equal(q.answerSource, 'inline'); assert.deepEqual(validatePreview(r.state), []);
});
test('Một ý đơn lẻ kết thúc bằng chữ "đúng" / "5 s" KHÔNG bị hiểu là nhãn Đúng/Sai', async () => {
    const r = await imp(['Câu 1: Chọn nhận định?', 'A. Kết quả này là đúng', 'B. Sai số lớn', 'C. Thời gian 5 s', 'D. Không rõ', 'Đáp án: A']); assert.equal(Q(r.state, 0).type, 'single');
    const r2 = await imp(['Câu 1: Chọn?', 'A. Vận tốc đầu - đúng', 'B. Gia tốc', 'C. Thời gian 5 S', 'D. x']); assert.notEqual(Q(r2.state, 0).type, 'truefalse');
});
test('PHẦN II: ý được tô = Đúng, ý không tô = Sai (cần xác nhận)', async () => {
    const r = await imp(['PHẦN II. Đúng sai', 'Câu 1: Xét các phát biểu:', 'a) Một', [{ t: 'b) Hai', hl: 'yellow' }], 'c) Ba', [{ t: 'd) Bốn', hl: 'yellow' }]]); const q = Q(r.state, 0);
    assert.equal(q.type, 'truefalse'); assert.deepEqual(q.c, [1, 3]); assert.equal(q.requiresReview, true);
});

test('Thiếu dòng đáp án ở PHẦN II -> VẪN là Đúng/Sai, chặn lưu, chọn nhanh từng ý rồi hết lỗi', async () => {
    const r = await imp(['PHẦN II. Đúng sai', 'Câu 1: Xét:', 'a) Một', 'b) Hai', 'c) Ba', 'd) Bốn']); let st = r.state; assert.equal(Q(st, 0).type, 'truefalse');
    assert.ok(validatePreview(st).some(e => /chưa chọn Đúng\/Sai/.test(e)));
    [true, false, false, true].forEach((v, i) => { st = quickSetAnswer(st, 0, { tf: { index: i, value: v } }); });
    assert.deepEqual(Q(st, 0).c, [0, 3]); assert.equal(Q(st, 0).requiresReview, false); assert.deepEqual(validatePreview(st), []);
});
test('Thiếu dòng đáp án ở PHẦN I -> VẪN là Trắc nghiệm 1 đáp án (không "loại chưa xác định"), chọn nhanh A-D', async () => {
    const r = await imp(['PHẦN I. Trắc nghiệm', 'Câu 1: 1+1=?', 'A. 1', 'B. 2', 'C. 3', 'D. 4', 'Câu 2: 2+2=?', 'A. 1', 'B. 2', 'C. 3', 'D. 4', 'Đáp án: D']);
    let st = r.state; assert.equal(Q(st, 0).type, 'single'); assert.equal(Q(st, 0).c, null); assert.equal(Q(st, 1).c, 3);
    assert.equal(validatePreview(st).filter(e => /Câu 1/.test(e)).length > 0, true); st = quickSetAnswer(st, 0, { single: 1 }); assert.deepEqual(validatePreview(st), []);
});
test('Thiếu dòng đáp án ở PHẦN III -> VẪN là Trả lời ngắn, nhập nhanh', async () => {
    const r = await imp(['PHẦN III. Trả lời ngắn', 'Câu 1: 2+3=?', 'Câu 2: 4+4=?', 'Đáp án: 8']); let st = r.state;
    assert.equal(Q(st, 0).type, 'short'); assert.equal(Q(st, 1).type, 'short'); assert.ok(validatePreview(st).length > 0);
    st = quickSetAnswer(st, 0, { short: '5' }); assert.deepEqual(validatePreview(st), []);
});
test('PHẦN I không đọc được lựa chọn (nằm trong hình) -> giữ câu đúng loại, không bị bỏ rơi', async () => {
    const r = await imp(['PHẦN I. Trắc nghiệm', 'Câu 1: Quan sát hình và chọn đáp án đúng.']); assert.equal(r.state.questions.length, 1); assert.equal(Q(r.state, 0).type, 'single'); assert.equal(Q(r.state, 0).requiresReview, true);
});
test('"Trả lời: ..." -> Tự luận (không cần tiêu đề phần); dòng có "?" trong bài mẫu không tách câu mới', async () => {
    const r = await imp(['Câu 1: Phân tích nhân vật.', 'Trả lời: Nhân vật là ai? Là người dũng cảm.', 'Câu 2: Nêu cảm nghĩ.', 'Trả lời: Tùy học sinh.']); assert.equal(r.state.questions.length, 2);
    assert.equal(Q(r.state, 0).type, 'essay'); assert.match(Q(r.state, 0).sampleAnswer, /dũng cảm/); assert.equal(r.formatUsed, true);
});
test('"Đáp án: <chữ>" không có lựa chọn, không có phần -> Trả lời ngắn (chữ) cần xác nhận', async () => {
    const r = await imp(['Câu 1: Thủ đô của Pháp là gì?', 'Đáp án: Paris']); const q = Q(r.state, 0); assert.equal(q.type, 'short'); assert.equal(q.c, 'Paris'); assert.equal(q.requiresReview, true);
});
test('Đề thường (có "Đáp án: X", không định dạng) không đổi hành vi và không chuyển sang xem trước', async () => {
    const r = await imp(['Câu 1: 1+1=?', 'A. 1', 'B. 2', 'C. 3', 'D. 4', 'Đáp án: B']); assert.equal(r.formatUsed, false); assert.equal(r.hasSections, false); assert.equal(Q(r.state, 0).c, 1);
});
test('detectEmphasis: thiếu định dạng ở một phương án -> không đoán', () => {
    assert.equal(detectEmphasis([null, [{ t: 'A. x', b: true }], [{ t: 'B. y' }]], [0, 1, 2]), null);
});
test('quickSetAnswer: chỉ số sai / loại không hợp -> không đổi state', () => {
    const st = { questions: [{ id: 'q1', type: 'single', o: ['a', 'b'], c: null, imageIds: [] }], unresolved: [], dropped: [] };
    assert.equal(quickSetAnswer(st, 0, { single: 9 }), st); assert.equal(quickSetAnswer(st, 5, { single: 0 }), st); assert.equal(quickSetAnswer(st, 0, { short: 'x' }), st);
});
