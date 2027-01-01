// Ghép BẢNG ĐÁP ÁN ở cuối đề vào từng câu (chèn dòng "Đáp án: ..."). Thuần hàm, không AI.
import { detectSectionHeader } from './docxSectionParser.js';
const KEY_HEAD = /^\s*(bảng\s+)?(đáp án( và hướng dẫn chấm)?|hướng dẫn chấm( và đáp án)?)\s*$/iu;
const Q = /^\s*Câu\s*(\d+)/iu;
const TF = /^(đúng|sai|đ|s)$/iu;
const isT = (v) => /^đ/iu.test(v);
const tfLine = (vals) => vals.map((v, i) => `${'ABCD'[i]}-${isT(v) ? 'Đ' : 'S'}`).join(', ');
const extra = (t) => (/luyện thêm/iu.test(t) && /trả lời ngắn/iu.test(t) ? 'short_answer' : null);

export const parseKey = (rows) => {
    const key = new Map(); let sec = ''; let head = null; let essay = null;
    const put = (n, v, s = sec) => key.set(`${s}:${+n}`, v);
    for (const row of rows) {
        const t = row.trim(); if (!t) continue;
        const cells = t.split(/\s*[\t|]\s*/).filter(Boolean);
        const h = detectSectionHeader(t); if (h) { sec = h; head = null; essay = null; continue; }
        if (/^luyện thêm\s*:/iu.test(t)) { for (const m of t.matchAll(/(\d+)\s*[.)]\s*(-?\d+(?:,\d+)?)/g)) put(m[1], m[2], 'short_answer'); continue; }
        if (cells.length > 1) {
            if (/^câu$/iu.test(cells[0])) { head = cells; continue; }
            if (/^(đáp án|đa|chọn)$/iu.test(cells[0]) && head) { cells.slice(1).forEach((v, i) => head[i + 1] && put(head[i + 1], v)); continue; }
            if (/^\d+$/.test(cells[0])) {
                const tf = cells.slice(1, 5);
                if (tf.length === 4 && tf.every(v => TF.test(v))) put(cells[0], tfLine(tf), sec || 'true_false');
                else put(cells[0], cells[1]);
            }
            continue;
        }
        const q = t.match(/^câu\s*(\d+)\s*(\([^)]*\))?\s*[:.\-]?\s*(.*)$/iu);
        if (sec === 'essay') {
            if (q) { essay = []; put(q[1], essay); if (q[3]) essay.push(q[3]); } else if (essay) essay.push(t);
            continue;
        }
        const tfq = q && q[3].match(/(?<![\p{L}])(đúng|sai|đ|s)(?![\p{L}])/giu);
        if (q && tfq && tfq.length === 4) { put(q[1], tfLine(tfq)); continue; }
        if (q && q[3]) { put(q[1], q[3]); continue; }
        for (const m of t.matchAll(/(\d+)\s*[.\-:)]\s*([A-D](?![\p{L}])|-?\d+(?:,\d+)?)/gu)) put(m[1], m[2]);
    }
    return key;
};

// lines: [{text,imgIds}] của phần đề; keyRows: các dòng phần đáp án
export const applyKey = (lines, keyRows) => {
    const key = parseKey(keyRows); const out = []; let sec = ''; let cur = null; let answered = false; let used = 0;
    const flush = () => {
        if (cur == null || answered) return;
        const v = key.get(`${sec}:${cur}`) ?? key.get(`:${cur}`);
        if (v == null) return;
        const add = Array.isArray(v) ? ['Rubric:', ...v] : [`Đáp án: ${v}`];
        add.forEach(text => out.push({ text, imgIds: [] })); used++;
    };
    for (const l of lines) {
        const h = detectSectionHeader(l.text) || extra(l.text); const q = l.text.match(Q);
        if (h || q || /^-+\s*hết\s*-+$/iu.test(l.text)) { flush(); cur = q && !h ? +q[1] : null; answered = false; }
        if (h) sec = h;
        if (/^(Đáp án|DA)\s*[:：]/iu.test(l.text)) answered = true;
        if (/^-+\s*hết\s*-+$/iu.test(l.text)) continue;
        out.push(extra(l.text) ? { text: 'PHẦN III. TRẢ LỜI NGẮN', imgIds: [] } : { ...l, text: l.text.replace(/\s*Trả lời\s*:\s*[….]*\s*$/iu, '') });
    }
    flush();
    return { lines: out, used };
};

export const splitAtKey = (lines) => {
    const i = lines.findIndex((l, n) => n > 3 && KEY_HEAD.test(l.text));
    return i < 0 ? null : { body: lines.slice(0, i), keyRows: lines.slice(i + 1).map(l => l.text) };
};
