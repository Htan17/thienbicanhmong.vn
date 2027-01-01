import { parseRawQuizText, ANSWER_LINE, isNotStem } from '../lib/helpers.js';
import { DOCX_IMPORT_CONFIG as CFG, UNRESOLVED_REASON as WHY } from './docxImportTypes.js';
import { refineQuestion, extractStructure } from './docxTypeDetector.js';
import { expandInlineOptions, inferWithoutAnswerLine } from './docxFormatAnswer.js'; // đáp án từ định dạng/nhãn ĐÚNG-SAI + tách phương án chung dòng // GIAI ĐOẠN 1: nhận diện lại loại câu (Đúng/Sai, điền số, unknown); KHÔNG đổi cách chia câu/ghép ảnh
import { expandStatements } from './docxInlineTf.js'; // đề Đúng/Sai có các ý (1)(2)... nằm chung câu dẫn + nhãn "→ ĐÚNG/SAI - lý do"
import { detectSectionHeader, buildEssay, buildShort, buildPlaceholder, toV2 } from './docxSectionParser.js'; // GIAI ĐOẠN 2 (Quiz Engine V2): PHẦN I–IV + tên loại V2

// Tiêu chí bắt đầu một câu: GIỐNG HỆT parseRawQuizText (lib/helpers.js) để ranh giới khớp với parser cũ.
const isQuestionStart = (t) => /^(Câu|Bài|Q)\s*\d+/i.test(t) || (t.includes('?') && !isNotStem(t));

const imgKey = (im) => (im.dataUri ? `${im.bytes}:${im.dataUri.slice(30, 110)}:${im.dataUri.slice(-60)}` : null);

// lines: [{text, imgIds}], images: [{id, readable, reason, bytes, dataUri, mime}].
// Trả về { questions:[{id,q,o,c,type,imageIds,sourceNo}], unresolved:[{id,reason}], warnings:[] }.
// KHÔNG gọi AI, KHÔNG đoán: không chắc thì đưa ảnh vào unresolved.
// GĐ2: các trường V2 đi kèm câu (chỉ thêm khi có)
const V2_KEYS = ['answerSource', 'sectionId', 'expectedType', 'answerType', 'tolerance', 'acceptedAnswers', 'caseSensitive', 'rubric', 'maxScore', 'sampleAnswer', 'tfNotes'];
const v2Extra = (p) => { const o = {}; V2_KEYS.forEach(k => { if (p[k] !== undefined) o[k] = p[k]; }); return o; };

export const parseDocxLines = (lines, images) => {
    const byId = {}; (images || []).forEach(im => { byId[im.id] = im; });
    lines = expandInlineOptions(lines);
    const segs = []; const pre = []; const preInfo = {}; let cur = null; let curSection = null; let sawSection = false; let lead = [];
    const ANS_LINE = ANSWER_LINE;
    // Ảnh ngoài khối câu: ghi vị trí để người dùng thấy rõ (trước Câu đầu / cạnh tiêu đề phần) và gán nhanh hoặc bỏ qua
    const addPre = (ids, kind) => { (ids || []).forEach(id => { pre.push(id); preInfo[id] = { atNo: segs.length + 1, kind, place: segs.length === 0 ? 'Nằm trước câu đầu tiên (phần mở đầu / tiêu đề)' : `Nằm giữa Câu ${segs.length} và Câu ${segs.length + 1} của tệp (cạnh tiêu đề phần)` }; }); };
    const LETTER = /^[A-F]\s*[.:)]/iu; const SAMPLE_START = /^(Trả lời|Lời giải)\s*[:：]/iu;
    // Thứ tự tài liệu: ảnh đứng riêng NGAY SAU dòng "Đáp án" (chưa có chữ giải thích nào) của một câu ĐÃ CÓ ảnh riêng là ảnh của CÂU KẾ TIẾP (ảnh nằm trước nội dung câu). Còn lại ảnh thuộc câu hiện tại.
    const startSeg = (t, l) => { cur = { lines: [t], fmts: [l.fmt || null], imgs: [...lead, ...(l.imgIds || [])], leadIds: [...lead], section: curSection, closed: ANS_LINE.test(t) }; lead = []; segs.push(cur); };
    const addLine = (t, l) => {
        const ids = l.imgIds || [];
        if (t) { if (!ANS_LINE.test(t)) cur.closed = false; else cur.closed = true; cur.lines.push(t); cur.fmts.push(l.fmt || null); cur.imgs.push(...ids); }
        else if (cur.closed && cur.imgs.length > 0) lead.push(...ids); // câu hiện tại ĐÃ có ảnh riêng -> ảnh thêm sau dòng Đáp án là của câu kế tiếp; chưa có ảnh -> giữ hành vi cũ (thuộc câu hiện tại)
        else cur.imgs.push(...ids);
    };
    // Câu "Câu n" chưa có phương án/đáp án: dòng có "?" vẫn thuộc đoạn thông tin của câu (giống parseRawQuizText)
    const NUMBERED = /^(Câu|Bài|Q)\s*\d+/i;
    const inStem = (sg) => NUMBERED.test(sg.lines[0]) && !sg.lines.slice(1).some(x => LETTER.test(x) || ANS_LINE.test(x));
    (lines || []).forEach(l => {
        const t = (l.text || '').trim();
        const hdr = t ? detectSectionHeader(t) : null; // GĐ2: tiêu đề "PHẦN I..IV" (kiểm tra TRƯỚC isQuestionStart vì tiêu đề có thể chứa dấu "?")
        if (hdr) { curSection = hdr; sawSection = true; cur = null; addPre([...lead, ...(l.imgIds || [])], 'next'); lead = []; return; }
        if (t && curSection === 'essay' && /^(Câu|Bài)\s*\d+/i.test(t)) startSeg(t, l);
        else if (t && curSection === 'essay' && cur) addLine(t, l); // tự luận: dòng có "?" KHÔNG tự thành câu mới
        else if (t && cur && SAMPLE_START.test(t) && !cur.lines.slice(1).some(x => LETTER.test(x))) { addLine(t, l); cur.sample = true; } // dòng "Trả lời: ..." (kể cả có "?") là bài mẫu của câu hiện tại
        else if (t && cur && cur.sample && !/^(Câu|Bài)\s*\d+/i.test(t)) addLine(t, l); // sau "Trả lời: ..." (không có phần): dòng có "?" vẫn là nội dung bài mẫu
        else if (t && cur && isQuestionStart(t) && !NUMBERED.test(t) && inStem(cur)) addLine(t, l);
        else if (t && isQuestionStart(t)) startSeg(t, l);
        else if (cur) { addLine(t, l); if (t && SAMPLE_START.test(t) && !cur.lines.slice(1).some(x => LETTER.test(x))) cur.sample = true; }
        else addPre(l.imgIds, 'next');
    });
    // Ý (1)(2)(3)(4) nằm trong câu dẫn -> tách thành A/B/C/D + Đúng/Sai + lời giải riêng (phải chạy TRƯỚC các bước nhận diện cấu trúc bên dưới)
    segs.forEach(sg => { const r = expandStatements(sg.lines, sg.fmts, sg.section); if (r) { sg.lines = r.lines; sg.fmts = r.fmts; if (r.notes) sg.notes = r.notes; } });
    // Đề KHÔNG có tiêu đề phần: nhận diện theo cấu trúc câu. Có "Trả lời: ..." và không có A/B/C/D -> Tự luận; "Đáp án: <chữ>" và không có A/B/C/D -> Trả lời ngắn (chữ).
    segs.forEach(sg => {
        if (sg.section) return; const st = extractStructure(sg.lines); if (st.options.length) return;
        if (sg.lines.slice(1).some(x => SAMPLE_START.test(x))) { sg.section = 'essay'; sg.auto = 'marker'; return; }
        const first = (st.answerLines.find(x => x) || '').trim();
        if (st.seenAnswerMarker && first && !/^[=\s]*-?\d+(?:[.,]\d+)?\s*$/.test(first) && !/^[A-F]$/i.test(first)) { sg.section = 'short_answer'; sg.auto = 'marker'; }
    });
    // PHẦN I/II mà không đọc được đủ lựa chọn (lựa chọn nằm trong hình/bảng ảnh): giữ đúng loại theo phần thay vì bỏ câu
    segs.forEach(sg => { if ((sg.section === 'multiple_choice' || sg.section === 'true_false') && extractStructure(sg.lines).options.length < 2) sg.placeholder = true; });

    const unresolved = []; const warnings = []; const questions = [];
    const dupCount = {}; (images || []).forEach(im => { const k = imgKey(im); if (k) dupCount[k] = (dupCount[k] || 0) + 1; });
    const classify = (id) => {
        const im = byId[id];
        if (!im || !im.readable) return WHY.UNREADABLE;
        const k = imgKey(im); if (k && dupCount[k] > 1) return WHY.DUPLICATE;
        return null;
    };
    const seen = new Set();
    const toUnresolved = (id, reason, meta = {}) => { if (seen.has(id)) return; seen.add(id); unresolved.push({ id, reason, ...meta }); };

    // Ảnh nằm trước "Câu 1" -> không tự gắn
    pre.forEach(id => toUnresolved(id, classify(id) || WHY.BEFORE_FIRST, { place: preInfo[id].place, atNo: preInfo[id].atNo, mode: 'next' }));

    // Mỗi đoạn (từ 1 điểm bắt đầu câu đến trước điểm bắt đầu câu sau) cho ra tối đa 1 câu
    // GĐ2: câu Trả lời ngắn (PHẦN III) và Tự luận (PHẦN IV) được dựng trực tiếp (parser cũ chỉ hiểu câu có A–D hoặc đáp án số) nên không đưa vào phép kiểm tra chéo của parser cũ.
    const isDirect = (sg) => sg.placeholder || sg.section === 'short_answer' || sg.section === 'essay';
    const parsedSegs = segs.map(sg => ({ sg, parsed: isDirect(sg) ? null : parseRawQuizText(sg.lines.join('\n')) }));
    const normalSegs = parsedSegs.filter(p => p.parsed);
    const whole = parseRawQuizText(normalSegs.map(p => p.sg.lines.join('\n')).join('\n'));
    const okCount = normalSegs.filter(p => p.parsed.length === 1).length;
    const crossOk = normalSegs.every(p => p.parsed.length <= 1) && whole.length === okCount;
    if (!crossOk) warnings.push('Không chắc chắn vị trí ảnh: số câu nhận được không khớp. Ảnh được để ở danh sách chưa gắn.');

    let no = 0;
    parsedSegs.forEach(({ sg, parsed }) => {
        no++;
        if (!isDirect(sg) && parsed.length !== 1) { sg.imgs.forEach(id => toUnresolved(id, classify(id) || WHY.ORPHAN, { place: `Nằm trong khối câu số ${no} của tệp (không nhận diện được câu hỏi)`, atNo: no, mode: 'prev' })); return; }
        // p = câu đã dựng: parser cũ + kiểm tra lại loại/đáp án (GĐ1), rồi đổi tên loại sang V2 và ép theo tiêu đề phần (GĐ2)
        const withFormat = (r) => (r.type === 'unknown' ? inferWithoutAnswerLine(r, sg.lines, sg.fmts, sg.section) : r); // chỉ khi câu CHƯA có dòng đáp án
        const p = sg.placeholder ? buildPlaceholder(sg.lines, sg.section) : sg.section === 'essay' ? buildEssay(sg.lines) : sg.section === 'short_answer' ? buildShort(sg.lines) : toV2(withFormat(refineQuestion(parsed[0], sg.lines)), sg.section); const imageIds = [];
        if (sg.auto === 'marker') { p.answerSource = 'marker'; if (p.type === 'short' && p.answerType === 'text') { p.requiresReview = true; p.parseConfidence = 0.75; p.parseReason = 'Đáp án dạng chữ và không có lựa chọn: hiểu là câu Trả lời ngắn (chữ). Hãy xác nhận.'; } }
        if (sg.notes && p.type === 'truefalse') p.tfNotes = sg.notes;
        sg.imgs.forEach(id => {
            const bad = classify(id); const meta = { place: `Thuộc câu số ${no} của tệp`, atNo: no, mode: 'prev' };
            if (bad) toUnresolved(id, bad, meta);
            else if (!crossOk) toUnresolved(id, WHY.CROSSCHECK, meta);
            else if (!imageIds.includes(id)) imageIds.push(id);
        });
        const moved = (sg.leadIds || []).filter(id => imageIds.includes(id));
        if (moved.length) warnings.push(`Câu số ${no} trong tệp: ${moved.length} ảnh nằm ngay sau dòng "Đáp án" của câu trước (câu đó đã có ảnh riêng) nên được gắn vào câu này (ảnh đứng trước nội dung câu). Hãy kiểm tra.`);
        questions.push({ id: CFG.idPrefix + String(questions.length + 1).padStart(3, '0'), q: p.q, o: p.o, c: p.c, type: p.type, parseConfidence: p.parseConfidence, parseReason: p.parseReason, requiresReview: p.requiresReview, ...(p.tfPartial ? { tfPartial: p.tfPartial } : {}), ...v2Extra(p), imageIds, sourceNo: no });
    });
    // Ảnh đứng sau dòng "Đáp án" của câu CUỐI: không có câu kế tiếp để gắn -> chưa gắn, nêu rõ vị trí
    lead.forEach(id => toUnresolved(id, classify(id) || WHY.ORPHAN, { place: 'Nằm sau câu cuối cùng (sau dòng Đáp án)', atNo: segs.length, mode: 'prev' }));
    // Ảnh còn sót (không nằm trong dòng nào) cũng không bị mất
    (images || []).forEach(im => { if (!seen.has(im.id) && !questions.some(q => q.imageIds.includes(im.id))) toUnresolved(im.id, classify(im.id) || WHY.ORPHAN, { place: 'Không xác định được vị trí trong tài liệu' }); });
    // Gợi ý câu GẦN NHẤT cho từng ảnh chưa gắn (để gán nhanh một lần bấm): ảnh ngoài khối câu -> câu kế tiếp; ảnh trong/sau khối câu -> câu liền trước
    const near = (mode, no) => { if (!questions.length || typeof no !== 'number') return null; if (mode === 'next') { const q = questions.find(x => x.sourceNo >= no); return (q || questions[questions.length - 1]).id; } const c = questions.filter(x => x.sourceNo <= no); return (c.length ? c[c.length - 1] : questions[0]).id; };
    unresolved.forEach(u => { const q = near(u.mode, u.atNo); if (q) u.nearQ = q; delete u.mode; delete u.atNo; });
    return { questions, unresolved, warnings, crossChecked: crossOk, hasSections: sawSection, formatUsed: questions.some(q => q.answerSource === 'format' || q.answerSource === 'inline' || q.answerSource === 'marker') };
};
