// ĐỀ ĐÚNG/SAI NHIỀU Ý mà các ý nằm CHUNG trong câu dẫn, đánh số "(1) (2) (3) (4)" (không có A/B/C/D), kèm nhãn "→ ĐÚNG - lý do" / "→ SAI - lý do" sau mỗi ý.
// Trước đây cả đoạn (ý + nhãn + lời giải) bị coi là MỘT câu dẫn. Module này tách lại: câu dẫn | từng ý | Đúng/Sai của ý | lời giải của ý.
// THUẦN HÀM, không AI, không Firestore. Đầu ra là các dòng "A. ..." + (nếu có nhãn) dòng "Đáp án: A: Đúng, B: Sai ..." để toàn bộ pipeline cũ (refineQuestion, toV2...) chạy như bình thường.
import { ANSWER_LINE } from '../lib/helpers.js';
import { sliceRuns, stripVerdict } from './docxFormatAnswer.js';

const ANS_LINE = ANSWER_LINE;
const LETTER_LINE = /^[A-F]\s*[.:)]/iu;
const TF_CUE = /(đúng hay sai|đúng\/sai|đúng sai|mỗi (phát biểu|nhận định|ý|mệnh đề)|xét tính đúng|nhận định|phát biểu|mệnh đề)/iu;
const NONE = { b: false, u: false, hl: false, shd: false, color: false };
const L = (i) => String.fromCharCode(65 + i);
const MARK = /(^|\s)\((\d{1,2}|[a-fA-F])\)(?=\s|$)\s*|^(\d{1,2})\)\s+/g; // "(1) ", "(a) " đứng đầu dòng hoặc sau khoảng trắng; "1) " chỉ đứng đầu dòng
const WORD_V = /\s*(?:→|->|=>|⇒)\s*(?:(ĐÚNG|ĐUNG|SAI|TRUE|FALSE)|(Đ|S))(?![\p{L}\d])\s*(?:[-–—:;.,]\s*)?/iu;

const seqIndex = (label) => (/^\d+$/.test(label) ? parseInt(label, 10) - 1 : label.toLowerCase().charCodeAt(0) - 97);
const isTrueWord = (w) => /^(đúng|đung|true|đ)$/iu.test(w);

/** Tách nhãn Đúng/Sai (+ lời giải) khỏi một ý: "Lá A lớn hơn B. → ĐÚNG - vì 25 > 10" -> {text, value, note}. Lấy nhãn ĐẦU TIÊN có mũi tên; các mũi tên sau đó thuộc lời giải. */
export const splitVerdict = (body) => {
    const src = String(body || '').trim();
    const re = new RegExp(WORD_V.source, 'giu'); let m;
    while ((m = re.exec(src))) {
        const word = m[1] || m[2]; if (m[2] && m[2] !== m[2].toUpperCase()) continue; // chữ đơn Đ/S phải viết hoa
        return { text: src.slice(0, m.index).trim().replace(/[\s.;,:-]+$/u, ''), value: isTrueWord(word), note: src.slice(m.index + m[0].length).trim(), cut: m.index };
    }
    const t = stripVerdict(src); // nhãn đứng cuối ý: "... (Đúng)", "... ĐÚNG"
    if (t) return { text: t.text.replace(/[\s.;,:-]+$/u, ''), value: t.value, note: '', cut: t.text.length };
    return null;
};

const findMarks = (text) => {
    const out = []; const re = new RegExp(MARK.source, 'g'); let m;
    while ((m = re.exec(text))) {
        const label = m[2] || m[3]; const at = m.index + (m[1] ? m[1].length : 0);
        out.push({ label, at, end: m.index + m[0].length });
    }
    return out;
};

/**
 * lines/fmts: các dòng (chuỗi) của MỘT câu + định dạng tương ứng. section: id phần hoặc null.
 * Trả null nếu không phải dạng "(1)(2)... trong câu dẫn"; ngược lại { lines, fmts, notes, verdicts } (đã thay các ý bằng dòng "A. ...").
 */
export const expandStatements = (lines, fmts, section) => {
    if (section && section !== 'true_false') return null;
    const ls = (lines || []).map(x => String(x || '')); const fm = fmts || [];
    if (ls.filter(t => LETTER_LINE.test(t.trim())).length >= 2) return null; // đã có A/B/C/D thật
    let end = ls.findIndex((t, i) => i > 0 && ANS_LINE.test(t.trim())); if (end < 0) end = ls.length;
    // 1) Gom dấu hiệu ý theo thứ tự liên tiếp 1,2,3... (hoặc a,b,c...)
    const marks = []; let kind = null; // kind: 'n' | 'a'
    for (let i = 0; i < end; i++) {
        for (const mk of findMarks(ls[i])) {
            const isNum = /^\d+$/.test(mk.label); const want = marks.length;
            if (marks.length === 0) { if (seqIndex(mk.label) !== 0) continue; kind = isNum ? 'n' : 'a'; }
            else if (isNum !== (kind === 'n') || seqIndex(mk.label) !== want) continue;
            marks.push({ ...mk, line: i });
        }
    }
    if (marks.length < 2 || marks.length > 6) return null;
    const first = marks[0].line;
    // 2) Dựng các ý: đoạn từ dấu hiệu tới dấu hiệu kế (kể cả các dòng tiếp nối ở giữa)
    const pieces = []; const lastLineOfBlock = end - 1;
    const stems = []; const stemFm = [];
    for (let i = 0; i < first; i++) { stems.push(ls[i]); stemFm.push(fm[i] || null); }
    const head = ls[first].slice(0, marks[0].at); const headRuns = fm[first] ? sliceRuns(fm[first], 0, marks[0].at) : null;
    if (head.trim() || first === 0) { stems.push(head.trim()); stemFm.push(head.trim() ? headRuns : null); }
    marks.forEach((mk, k) => {
        const nx = marks[k + 1]; let text = ''; let runs = []; let hasRuns = true;
        const add = (t, r) => { const clean = t.replace(/\s+$/u, ''); if (!clean.trim()) return; if (text) { text += ' '; if (runs) runs.push({ t: ' ', ...NONE }); } text += clean; if (r && runs) runs.push(...r); else hasRuns = false; };
        for (let i = mk.line; i <= (nx ? nx.line : lastLineOfBlock); i++) {
            const from = i === mk.line ? mk.end : 0; const to = nx && i === nx.line ? nx.at : ls[i].length;
            if (nx && i === nx.line && i === mk.line && to < from) continue;
            add(ls[i].slice(from, to), fm[i] ? sliceRuns(fm[i], from, to) : null);
        }
        pieces.push({ text, runs: hasRuns ? runs : null });
    });
    // 3) Điều kiện chắc chắn: phần PHẦN II, hoặc có nhãn ĐÚNG/SAI ở >= 2 ý, hoặc câu dẫn nói về nhận định/phát biểu
    const split = pieces.map(p => splitVerdict(p.text));
    const found = split.filter(Boolean).length;
    const stemText = stems.join(' ');
    if (section !== 'true_false' && found < 2 && !TF_CUE.test(stemText)) return null;
    // 4) Xuất dòng
    const outLines = [...stems]; const outFm = [...stemFm]; const notes = []; const values = [];
    pieces.forEach((p, k) => {
        const sv = split[k]; const body = sv ? sv.text : p.text;
        const runs = p.runs ? (sv ? sliceRuns(p.runs, 0, Math.min(sv.cut, p.runs.reduce((a, r) => a + r.t.length, 0))) : p.runs) : null;
        outLines.push(`${L(k)}. ${body}`); outFm.push(runs ? [{ t: `${L(k)}. `, ...NONE }, ...runs] : null);
        notes.push(sv ? sv.note : ''); values.push(sv ? sv.value : null);
    });
    if (found > 0) { outLines.push('Đáp án: ' + values.map((v, k) => (v == null ? '' : `${L(k)}: ${v ? 'Đúng' : 'Sai'}`)).filter(Boolean).join(', ')); outFm.push(null); }
    for (let i = end; i < ls.length; i++) { outLines.push(ls[i]); outFm.push(fm[i] || null); } // dòng "Đáp án" thật (nếu có) và phần sau giữ nguyên
    return { lines: outLines, fmts: outFm, notes: notes.some(Boolean) ? notes : null, verdicts: values, found };
};
