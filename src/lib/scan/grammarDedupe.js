// KHỬ TRÙNG LẶP ĐIỂM NGỮ PHÁP — hàm thuần (test: grammarDedupe.test.mjs). Dùng ở 2 nơi: gộp batch khi AI đọc sách (scanMerge) và tab Ngữ pháp (GrammarStudy).
// Lỗi cũ: khoá chỉ là "tên đã bỏ dấu câu" nên “把”字句 / 把字句 / 3. “把”字句 (Câu chữ 把) vẫn bị tính 2-3 điểm khác nhau; bài chia nhiều phần
// (1/3, 2/3…) hoặc phần "Tổng kết ngữ pháp" cuối bài lặp lại điểm đã có.
const PUNCT = /[\s\u3000\-_.,;:!?'"`~()（）［］\[\]{}<>《》“”‘’、，。！？；：…—·•*+/\\|=＝→⇒~～]/g;
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/g;
const LABEL = /^\s*(ngữ pháp|điểm ngữ pháp|cấu trúc|语法|語法|grammar)\s*[:：\-–—]?\s*/i;
const NUM = /^\s*(\d+|[ivxIVX]+|[a-zA-Z])\s*[.)、:：\-–]\s*/;
const stripVi = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

// Phần "lõi" của tên: bỏ số thứ tự, nhãn "Ngữ pháp:", dấu câu; nếu có chữ Hán thì CHỈ giữ chữ Hán (phần tiếng Việt chú thích trong ngoặc không làm khác khoá).
export const grammarKey = (title) => {
    const t = String(title || '').normalize('NFC').replace(LABEL, '').replace(NUM, '');
    const outside = t.replace(/[（(][^）)]*[）)]/g, ' '), han = outside.match(HAN) || t.match(HAN); // chú thích trong ngoặc chỉ dùng khi ngoài ngoặc không có chữ Hán
    if (han && han.length >= 1) return han.join('');
    return stripVi(outside.trim() ? outside : t).toLowerCase().replace(PUNCT, '');
};
const bigrams = (s) => { const a = []; for (let i = 0; i < s.length - 1; i++) a.push(s.slice(i, i + 2)); return a; };
export const similarity = (a, b) => { if (!a || !b) return 0; if (a === b) return 1; const x = bigrams(a), y = bigrams(b); if (!x.length || !y.length) return 0; const m = new Map(); x.forEach(g => m.set(g, (m.get(g) || 0) + 1)); let hit = 0; y.forEach(g => { const c = m.get(g); if (c) { hit++; m.set(g, c - 1); } }); return (2 * hit) / (x.length + y.length); };
const noteKey = (s) => stripVi(s).toLowerCase().replace(PUNCT, '').slice(0, 40);

// 2 điểm có phải cùng một điểm ngữ pháp? (cùng khoá lõi | tên rất giống | cùng phần giải thích khi tên trống/khác kiểu viết)
export const sameGrammar = (a, b) => {
    const ka = grammarKey(a.title || a.pattern || a.structure), kb = grammarKey(b.title || b.pattern || b.structure);
    if (ka && kb) { if (ka === kb) return true; const hanA = /[\u3400-\u9fff]/.test(ka), hanB = /[\u3400-\u9fff]/.test(kb); if (hanA === hanB && Math.min(ka.length, kb.length) >= 4 && similarity(ka, kb) >= 0.85) return true; }
    const na = noteKey(a.explanationVi || a.note), nb = noteKey(b.explanationVi || b.note);
    return !!(na && nb && na.length >= 20 && na === nb);
};

const longer = (a, b) => (String(b || '').length > String(a || '').length ? b : a);
const detKey = (d) => String(d && (d.hanzi || d.zh) || '').replace(PUNCT, '');
// Gộp b vào a (không mất thông tin): lấy tên/giải thích/cấu trúc dài hơn, hợp các ví dụ (khử trùng theo chữ Hán).
export const mergeGrammarInto = (a, b, max = 6) => {
    a.title = longer(a.title, b.title); a.explanationVi = longer(a.explanationVi, b.explanationVi); a.structure = longer(a.structure, b.structure);
    const seen = new Set(), exs = [], det = [];
    const addEx = (hz, d) => { const k = String(hz || '').replace(PUNCT, ''); if (!k || seen.has(k)) return; seen.add(k); exs.push(hz); if (d) det.push(d); };
    const da = a.exampleDetails || [], db = b.exampleDetails || [];
    (a.examples || []).forEach((x, i) => addEx(x, da.find(d => detKey(d) === String(x).replace(PUNCT, '')) || null));
    (b.examples || []).forEach((x) => addEx(x, db.find(d => detKey(d) === String(x).replace(PUNCT, '')) || null));
    a.examples = exs.slice(0, max); a.exampleDetails = det.filter(d => a.examples.includes(d.hanzi)).slice(0, max); return a;
};
// Khử trùng 1 danh sách: điểm trùng gộp vào điểm đầu tiên. Trả { list, removed }.
export const dedupeGrammar = (items) => { const out = []; let removed = 0;
    (items || []).forEach(g => { const hit = out.find(x => sameGrammar(x, g)); if (hit) { mergeGrammarInto(hit, g); removed++; } else out.push({ ...g, examples: [...(g.examples || [])], exampleDetails: [...(g.exampleDetails || [])] }); });
    return { list: out, removed }; };
