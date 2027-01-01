// Suy luận ĐÁP ÁN từ ĐỊNH DẠNG (đậm / highlight / tô nền / gạch chân / màu) và từ nhãn ĐÚNG/SAI ở cuối mỗi ý, khi đề KHÔNG có dòng "Đáp án: ...".
// THUẦN HÀM: không AI, không Firestore. Chỉ chạy khi câu chưa có dòng đáp án; đáp án ghi rõ bằng chữ luôn được ưu tiên (xem parseDocxLines).
// Loại trả về dùng tên cũ mà toV2() hiểu: 'single' | 'multi' (= Đúng/Sai nhiều ý: c = mảng chỉ số ý ĐÚNG) | 'unknown'.
// Giới hạn của Quiz Engine: không có loại "chọn nhiều đáp án" riêng, nên >= 2 phương án được tô được lưu theo kiểu Đúng/Sai từng ý (ý tô = Đúng, còn lại = Sai) và LUÔN yêu cầu xác nhận.
import { ANSWER_LINE } from '../lib/helpers.js';
import { extractStructure } from './docxTypeDetector.js';

const LABEL = /^\s*\(?([A-Fa-f])\s*[.:)]\s*/;
const TF_CUE = /(đúng hay sai|đúng\/sai|đúng sai|mỗi (phát biểu|nhận định|ý|mệnh đề)|xét tính đúng)/iu;
const L = (i) => String.fromCharCode(65 + i);
const KIND_NAME = { hl: 'tô nền highlight', shd: 'tô nền', b: 'in đậm', u: 'gạch chân', color: 'màu chữ' };

// ---- Tách phương án nằm CHUNG MỘT DÒNG ("A. 1   B. 2   C. 3   D. 4") thành các dòng riêng, cắt cả định dạng tương ứng ----
export const sliceRuns = (runs, from, to) => {
    const out = []; let pos = 0;
    (runs || []).forEach(r => { const s = Math.max(from, pos), e = Math.min(to, pos + r.t.length); if (e > s) out.push({ ...r, t: r.t.slice(s - pos, e - pos) }); pos += r.t.length; });
    return out;
};
export const splitInlineOptions = (line) => {
    const text = String(line.text || ''); const first = text.match(/^\s*([A-Fa-f])\s*[.:)]\s*\S/); if (!first) return [line];
    const base = first[1] === first[1].toUpperCase() ? 'A' : 'a'; if (first[1].toUpperCase() !== 'A') return [line];
    const cuts = [0]; let want = 1;
    while (want < 6) {
        const re = new RegExp('(?:^|\\s)' + String.fromCharCode(base.charCodeAt(0) + want) + '\\s*[.:)]\\s*\\S', 'g'); re.lastIndex = cuts[cuts.length - 1] + 2;
        const m = re.exec(text); if (!m) break; cuts.push(m.index + (/^\s/.test(m[0]) ? 1 : 0)); want++;
    }
    if (cuts.length < 2) return [line];
    return cuts.map((c, i) => { const to = i + 1 < cuts.length ? cuts[i + 1] : text.length; const t = text.slice(c, to).trim(); const res = { ...line, text: t, imgIds: i === 0 ? line.imgIds : [] }; if (line.fmt) res.fmt = sliceRuns(line.fmt, c, to); else delete res.fmt; return res; });
};
export const expandInlineOptions = (lines) => (lines || []).flatMap(l => (l.text ? splitInlineOptions(l) : [l]));

// ---- Vị trí các dòng phương án (cùng luật với extractStructure) ----
const optionLineIdx = (lines) => {
    const idx = [];
    for (let i = 1; i < lines.length; i++) {
        const line = String(lines[i] || '').trim(); if (!line) continue;
        if (ANSWER_LINE.test(line)) break;
        const m = line.match(/^([A-F])\s*[.:)]\s*(.*)$/iu); if (!m) continue;
        const k = m[1].toUpperCase().charCodeAt(0) - 65; if (k === idx.length && idx.length < 6) idx.push(i); else if (k < idx.length) break;
    }
    return idx;
};

// ---- Độ phủ định dạng trên đoạn [from,to) của dòng (bỏ khoảng trắng) ----
const coverage = (runs, from, to, kind) => {
    let tot = 0, hit = 0, pos = 0;
    (runs || []).forEach(r => { for (let k = 0; k < r.t.length; k++) { const p = pos + k; if (p >= from && p < to && !/\s/.test(r.t[k])) { tot++; if (r[kind]) hit++; } } pos += r.t.length; });
    return tot ? hit / tot : 0;
};
const SIGNALS = [['hl', 'body'], ['shd', 'body'], ['hl', 'label'], ['shd', 'label'], ['b', 'body'], ['b', 'label'], ['u', 'body'], ['u', 'label'], ['color', 'body'], ['color', 'label']];

/** Tìm tập phương án được NHẤN MẠNH. Chỉ tính tín hiệu PHÂN BIỆT (có ít nhất 1 và không phải tất cả): nếu mọi phương án cùng đậm thì không phải đáp án. */
export const detectEmphasis = (fmts, optIdx) => {
    const n = optIdx.length; if (n < 2) return null;
    const info = optIdx.map(i => { const runs = fmts[i]; if (!runs) return null; const text = runs.map(r => r.t).join(''); const m = text.match(LABEL); const end = m ? m[0].length : 0; return { runs, end, len: text.length }; });
    if (info.some(x => !x)) return null; // thiếu định dạng ở một phương án -> không đoán
    for (const [kind, part] of SIGNALS) {
        const flagged = info.map((x, k) => (part === 'body' ? coverage(x.runs, x.end, x.len, kind) >= 0.6 : (x.end > 0 && coverage(x.runs, 0, x.end, kind) >= 0.99)) ? k : -1).filter(k => k >= 0);
        if (flagged.length >= 1 && flagged.length < n) return { flagged, kind, part };
    }
    return null;
};

// ---- Nhãn ĐÚNG/SAI ở cuối mỗi ý: "a) ... → ĐÚNG", "(Sai)", "- Đúng", "ĐÚNG" in hoa ----
const WORD = '(đúng|đung|sai|true|false)';
const TAIL_ARROW = new RegExp('\\s*(?:→|->|=>|⇒)\\s*' + WORD + '\\s*[.;,]?\\s*$', 'iu');
const TAIL_PUNCT = new RegExp('\\s*[:\\-–—=]\\s*' + WORD + '\\s*[.;,]?\\s*$', 'iu');
const TAIL_PAREN = new RegExp('\\s*[\\(\\[]\\s*' + WORD + '\\s*[\\)\\]]\\s*[.;,]?\\s*$', 'iu');
const TAIL_CAPS = /\s+(ĐÚNG|SAI)\s*[.;,]?\s*$/u;
const TAIL_SHORT = /\s*(?:(?:→|->|=>|⇒)\s*|[\(\[]\s*)(Đ|S)\s*[\)\]]?\s*[.;,]?\s*$/u; // chữ đơn Đ/S chỉ khi có mũi tên hoặc ngoặc (tránh nhầm "5 s")
const isTrue = (w) => /^(đúng|đung|true|đ)$/iu.test(w);
export const stripVerdict = (body) => {
    for (const re of [TAIL_ARROW, TAIL_PAREN, TAIL_CAPS, TAIL_SHORT, TAIL_PUNCT]) { const m = body.match(re); if (m) return { text: body.slice(0, m.index).trim(), value: isTrue(m[1]) }; }
    return null;
};
/** Chỉ chấp nhận khi >= 2 ý mang nhãn (một ý đơn lẻ kết thúc bằng chữ "đúng" là chuyện bình thường của câu văn). */
export const readInlineVerdicts = (lines, optIdx) => {
    const vals = optIdx.map(i => { const body = String(lines[i]).trim().replace(LABEL, ''); return stripVerdict(body); });
    const found = vals.filter(Boolean).length; if (found < 2) return null;
    return { values: vals.map(v => (v ? v.value : null)), cleaned: optIdx.map((i, k) => (vals[k] ? vals[k].text : String(lines[i]).trim().replace(LABEL, '').trim())), found, total: optIdx.length };
};

const withOpts = (base, o) => ({ ...base, o });
/**
 * Suy luận cho câu CHƯA có dòng đáp án. refined = kết quả refineQuestion (đang là 'unknown' vì thiếu đáp án).
 * section = 'multiple_choice' | 'true_false' | null (đề không có tiêu đề phần). Trả câu mới, hoặc refined nếu không có cơ sở suy luận (giữ nguyên hành vi cũ).
 */
export const inferWithoutAnswerLine = (refined, lines, fmts, section) => {
    const st = extractStructure(lines);
    if (st.seenAnswerMarker || st.answerLines.length || st.options.length < 2) return refined;
    const n = st.options.length; const optIdx = optionLineIdx(lines); const base = { q: refined.q, o: st.options, c: null, type: 'unknown' };
    const stemTf = TF_CUE.test(st.stem); const tfCtx = section === 'true_false' || (!section && stemTf);
    const mark = (src) => ({ answerSource: src });

    // 1) Nhãn ĐÚNG/SAI ngay trên từng ý
    const iv = optIdx.length === n ? readInlineVerdicts(lines, optIdx) : null;
    if (iv) {
        const o = iv.cleaned;
        if (iv.found === n) return { ...withOpts(base, o), type: 'multi', c: iv.values.map((v, i) => (v ? i : -1)).filter(i => i >= 0), parseConfidence: 0.95, parseReason: 'Nhận diện Đúng/Sai từ nhãn ĐÚNG/SAI ở cuối mỗi ý.', requiresReview: false, ...mark('inline') };
        return { ...withOpts(base, o), type: 'unknown', tfPartial: iv.values, parseConfidence: 0.4, requiresReview: true, parseReason: 'Chỉ một số ý có nhãn ĐÚNG/SAI: hãy chọn Đúng/Sai cho các ý còn lại.', expectedType: 'truefalse', ...mark('inline') };
    }

    // 2) Định dạng nhấn mạnh
    const em = optIdx.length === n ? detectEmphasis(fmts || [], optIdx) : null;
    if (em) {
        const how = `${KIND_NAME[em.kind]}${em.part === 'label' ? ' ở nhãn' : ''}`; const names = em.flagged.map(L).join(', ');
        if (tfCtx) return { ...base, type: 'multi', c: em.flagged, parseConfidence: 0.85, requiresReview: true, parseReason: `Đúng/Sai: ý ${names} được ${how} nên hiểu là ĐÚNG, các ý còn lại là SAI. Hãy xác nhận.`, ...mark('format') };
        if (em.flagged.length === 1) {
            const strong = em.kind === 'hl' || em.kind === 'shd' || em.kind === 'b';
            return { ...base, type: 'single', c: em.flagged[0], parseConfidence: strong ? 0.95 : 0.8, requiresReview: false, parseReason: `Đáp án ${names} được nhận diện từ ${how}.`, ...mark('format') };
        }
        return { ...base, type: 'multi', c: em.flagged, tfPartial: st.options.map((_, i) => em.flagged.includes(i)), parseConfidence: 0.6, requiresReview: true, parseReason: `${em.flagged.length} phương án (${names}) được ${how}: hiểu là câu NHIỀU ĐÁP ÁN ĐÚNG. Hệ thống lưu theo kiểu Đúng/Sai từng ý (ý được tô = Đúng, còn lại = Sai). Hãy xác nhận.`, ...mark('format') };
    }

    // 3) Không có dòng đáp án, không có định dạng: phân loại theo PHẦN / cấu trúc để KHÔNG báo lỗi "loại câu chưa xác định" hàng loạt; chỉ thiếu đáp án (chọn nhanh trên bản xem trước)
    if (tfCtx) return { ...base, type: 'multi', c: [], tfPartial: st.options.map(() => null), parseConfidence: 0.5, requiresReview: true, parseReason: 'Câu Đúng/Sai chưa có đáp án: hãy chọn Đúng/Sai cho từng ý ngay bên dưới.', ...mark('structure') };
    if (section === 'multiple_choice') return { ...base, type: 'single', c: null, parseConfidence: 0.5, requiresReview: true, parseReason: 'Câu trắc nghiệm chưa có đáp án: hãy chọn đáp án đúng ngay bên dưới.', ...mark('structure') };
    return refined;
};
