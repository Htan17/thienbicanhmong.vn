// QUIZ NGỮ PHÁP — hàm thuần (test: grammarQuiz.test.mjs). 3 dạng giúp nhớ cấu trúc bằng cách LÀM chứ không chỉ đọc:
//   MATCH  ghép nối 2 cột: cấu trúc/tên điểm ↔ câu ví dụ, hoặc câu ↔ nghĩa tiếng Việt (chạm trái rồi chạm phải)
//   ORDER  sắp xếp các từ bị xáo thành câu đúng (chạm lần lượt các mảnh)
//   PICK   chọn câu ĐÚNG trong 4 câu (3 câu còn lại là cùng các từ nhưng sai trật tự) theo nghĩa tiếng Việt cho trước
const SENT_END = /[，,。.！!？?；;、：:…~～"“”‘’'（）()《》\s\u3000]+/g;
export const stripPunct = (s) => String(s || '').replace(SENT_END, '');

// Tách câu thành các "mảnh" để xáo. Tiếng Trung/Nhật: Intl.Segmenter (nếu máy có), không có thì cắt 2 chữ; ngôn ngữ có dấu cách: cắt theo từ.
export const tokenize = (text, lang = 'zh', { min = 3, max = 8 } = {}) => {
    const t = String(text || '').trim(); if (!t) return null;
    let toks = [];
    if (/^(zh|ja|ko-hanja)/i.test(lang) || /[\u3400-\u9fff\u3040-\u30ff]/.test(t)) {
        const clean = t.replace(/[，,。.！!？?；;、：:…~～"“”‘’（）()《》]/g, ' ');
        try { if (typeof Intl !== 'undefined' && Intl.Segmenter) { const seg = new Intl.Segmenter(/^ja/i.test(lang) ? 'ja' : 'zh', { granularity: 'word' }); for (const p of seg.segment(clean)) { const w = p.segment.replace(/\s+/g, ''); if (w) toks.push(w); } } } catch (e) { toks = []; }
        if (!toks.length) { clean.split(/\s+/).filter(Boolean).forEach(part => { for (let i = 0; i < part.length; i += 2) toks.push(part.slice(i, i + 2)); }); }
    } else toks = t.replace(/[，,.。！!？?；;:：…"“”]/g, ' ').split(/\s+/).filter(Boolean);
    while (toks.length > max) { // gộp cặp mảnh ngắn nhất cạnh nhau cho đủ <= max
        let bi = 0, bl = Infinity; for (let i = 0; i < toks.length - 1; i++) { const l = toks[i].length + toks[i + 1].length; if (l < bl) { bl = l; bi = i; } }
        toks.splice(bi, 2, toks[bi] + (/[\u3400-\u9fff\u3040-\u30ff]/.test(toks[bi]) ? '' : ' ') + toks[bi + 1]);
    }
    return toks.length >= min ? toks : null;
};
const joinToks = (toks) => toks.join(toks.some(x => /[\u3400-\u9fff\u3040-\u30ff]/.test(x)) ? '' : ' ');
export const sameOrder = (a, b) => joinToks(a) === joinToks(b);

export const shuffle = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Xáo cho KHÁC thứ tự gốc (thử vài lần; token ít/giống nhau hoàn toàn thì trả null)
export const shuffleDifferent = (toks, rnd = Math.random) => { if (new Set(toks).size < 2) return null; for (let i = 0; i < 12; i++) { const s = shuffle(toks, rnd); if (!sameOrder(s, toks)) return s; } return null; };

// points: [{ id, title, pattern, note, examples:[zh], exd:[{zh,py,vi}] }] -> danh sách câu { pid, title, pattern, zh, py, vi }
export const collectSentences = (points) => { const out = [], seen = new Set();
    (points || []).forEach(p => { const det = p.exd || [], list = (p.examples || []).length ? p.examples : det.map(d => d.zh);
        list.forEach(zh => { const k = stripPunct(zh); if (!k || seen.has(k)) return; seen.add(k); const d = det.find(x => stripPunct(x.zh) === k) || {};
            out.push({ pid: p.id, title: p.title || '', pattern: p.pattern || '', zh: String(zh), py: d.py || '', vi: d.vi || '' }); }); });
    return out; };

// ---------- MATCH ----------
// kind 'sent-vi': câu ↔ nghĩa (cần có nghĩa) | 'point-sent': tên điểm/cấu trúc ↔ 1 câu ví dụ (mỗi điểm 1 câu, khác điểm nhau)
export const buildMatch = (points, { kind = 'auto', n = 5, rnd = Math.random } = {}) => {
    const sents = collectSentences(points), withVi = sents.filter(s => s.vi);
    let k = kind; if (k === 'auto') k = withVi.length >= 3 ? 'sent-vi' : 'point-sent';
    let pairs = [];
    if (k === 'sent-vi') { pairs = shuffle(withVi, rnd).slice(0, n).map((s, i) => ({ id: 'm' + i, left: s.zh, right: s.vi, pid: s.pid })); }
    else { const byP = new Map(); shuffle(sents, rnd).forEach(s => { if (!byP.has(s.pid) && (s.title || s.pattern)) byP.set(s.pid, s); });
        pairs = [...byP.values()].slice(0, n).map((s, i) => ({ id: 'm' + i, left: s.pattern ? s.title + ' · ' + s.pattern : s.title, right: s.zh, pid: s.pid })); }
    if (pairs.length < 2) return null;
    return { type: 'MATCH', kind: k, pairs, left: pairs.map(p => ({ id: p.id, text: p.left })), right: shuffle(pairs.map(p => ({ id: p.id, text: p.right })), rnd), title: k === 'sent-vi' ? 'Ghép câu với nghĩa tiếng Việt' : 'Ghép điểm ngữ pháp với câu ví dụ' };
};

// ---------- ORDER ----------
export const buildOrder = (sent, lang, rnd = Math.random) => { const toks = tokenize(sent.zh, lang); if (!toks) return null; const sh = shuffleDifferent(toks, rnd); if (!sh) return null;
    return { type: 'ORDER', pid: sent.pid, title: sent.title, pattern: sent.pattern, hint: sent.vi, py: sent.py, zh: sent.zh, answer: toks, pieces: sh.map((t, i) => ({ id: 'p' + i, text: t })) }; };

// ---------- PICK ----------
export const buildPick = (sent, all, lang, rnd = Math.random) => { const toks = tokenize(sent.zh, lang); if (!toks) return null;
    const wrong = new Set(); for (let i = 0; i < 10 && wrong.size < 3; i++) { const s = shuffleDifferent(toks, rnd); if (s) wrong.add(joinToks(s)); }
    const right = joinToks(toks); wrong.delete(right);
    if (wrong.size < 3) { // câu quá ngắn để xáo đủ 3 -> bù bằng câu khác cùng bộ
        shuffle((all || []).filter(x => x.zh !== sent.zh), rnd).forEach(x => { if (wrong.size < 3) wrong.add(x.zh); }); }
    if (wrong.size < 2) return null;
    const options = shuffle([{ id: 'ok', text: right }, ...[...wrong].slice(0, 3).map((t, i) => ({ id: 'w' + i, text: t }))], rnd);
    return { type: 'PICK', pid: sent.pid, title: sent.title, pattern: sent.pattern, prompt: sent.vi || sent.title, hasVi: !!sent.vi, py: sent.py, options, answer: 'ok', zh: sent.zh }; };

// Phiên luyện: kind = 'MATCH' | 'ORDER' | 'PICK' | 'MIX'. Trả danh sách câu hỏi (MATCH = 1 vòng nhiều cặp).
export const buildSession = (points, kind, { lang = 'zh', count = 8, rnd = Math.random } = {}) => {
    const sents = collectSentences(points), out = [];
    if (kind === 'MATCH') { const pool = [...(points || [])]; for (let r = 0; r < Math.max(1, Math.ceil(count / 5)); r++) { const m = buildMatch(pool, { n: 5, rnd, kind: r % 2 ? 'point-sent' : 'auto' }); if (m) out.push(m); } return out; }
    const ord = shuffle(sents, rnd);
    for (const s of ord) { if (out.length >= count) break;
        const k = kind === 'MIX' ? (out.length % 2 ? 'PICK' : 'ORDER') : kind;
        const q = k === 'ORDER' ? buildOrder(s, lang, rnd) : buildPick(s, sents, lang, rnd); if (q) out.push(q); }
    return out;
};
