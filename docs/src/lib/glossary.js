// 📖 TỪ ĐIỂN SẴN CỦA VIDEO: AI trả "glossary" (mảng) ngay lúc phân tích -> đổi thành map { từ: {meaning,...} }
// để bấm từ trong Văn Bản là hiện nghĩa NGAY, không gọi AI lần nữa (tiết kiệm token).
export const normalizeGlossary = (g) => {
    const out = {};
    const put = (w, d) => {
        const word = String(w || '').trim();
        if (!word || !d || !String(d.meaning || '').trim()) return;
        out[word] = { meaning: String(d.meaning).trim(), partOfSpeech: d.partOfSpeech || d.pos || '', usage: d.usage || '', example: d.example || '', pinyin: d.pinyin || '', level: d.level || 'Không rõ' };
    };
    if (Array.isArray(g)) g.forEach(x => x && put(x.w || x.word, x));
    else if (g && typeof g === 'object') Object.keys(g).forEach(k => put(k, g[k]));
    return out;
};

// Tìm nghĩa của 1 từ người học vừa bấm trong glossary: khớp đúng -> bỏ dấu câu/hoa thường ->
// khớp theo cụm gần nhất (từ nằm trong mục glossary hoặc ngược lại, ưu tiên mục dài nhất).
export const findInGlossary = (g, word) => {
    if (!g || !word) return null;
    const w = String(word).trim();
    if (g[w]) return g[w];
    const clean = (x) => String(x).toLowerCase().replace(/[\s.,!?;:、。，！？；：「」『』（）()"'“”‘’…-]+/g, '');
    const cw = clean(w);
    if (!cw) return null;
    let best = null, bestLen = 0;
    for (const k of Object.keys(g)) {
        const ck = clean(k);
        if (!ck) continue;
        if (ck === cw) return g[k];
        if ((ck.includes(cw) || cw.includes(ck)) && ck.length > bestLen && Math.min(ck.length, cw.length) >= (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(cw) ? 1 : 3)) { best = g[k]; bestLen = ck.length; }
    }
    return best;
};
