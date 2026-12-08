// Song ngữ Việt / Anh (VI/EN) — nhẹ, không phụ thuộc thư viện ngoài.
//  • T(vi, en)  : chuỗi theo ngôn ngữ hiện tại. Tiếng Việt + chế độ "Học tập" → tự đổi thuật ngữ tu tiên sang phổ thông (window.__term).
//  • useLang()  : hook React; component dùng T() nên gọi hook này (hoặc nằm dưới App đã gọi) để vẽ lại khi đổi ngôn ngữ.
//  • Phần còn lại của giao diện (chuỗi tĩnh trong JSX) được js/lang-dict.js dịch ở tầng DOM — xem js/boot.js.
// An toàn khi chạy trong Node (test): không có window/localStorage thì dùng mặc định.
const KEY = 'tkbc_lang';
const W = typeof window !== 'undefined' ? window : {};
const getStore = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const detect = () => {
    if (W.__lang === 'vi' || W.__lang === 'en') return W.__lang;
    const v = getStore(KEY); if (v === 'vi' || v === 'en') return v;
    const n = String((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase();
    return !n || n.startsWith('vi') ? 'vi' : 'en';
};
let cur = detect();
const subs = new Set();
export const getLang = () => cur;
export const setLang = (l) => {
    l = l === 'en' ? 'en' : 'vi'; if (l === cur) return;
    cur = l; try { localStorage.setItem(KEY, l); } catch (e) {}
    try { if (W.__applyLang) W.__applyLang(l); else if (typeof document !== 'undefined') document.documentElement.lang = l; } catch (e) {}
    subs.forEach((f) => { try { f(l); } catch (e) {} });
};
export const useLang = () => {
    const R = globalThis.React; const [l, set] = R.useState(cur);
    R.useEffect(() => { subs.add(set); set(cur); return () => { subs.delete(set); }; }, []);
    return l;
};
export const T = (vi, en) => {
    if (cur === 'en') return en == null ? vi : en;
    return W.__uiMode === 'study' && typeof W.__term === 'function' ? W.__term(vi) : vi;
};

// Tên ngôn ngữ học: khoá lưu trong thẻ là tiếng Việt (không đổi để tương thích dữ liệu cũ) — chỉ đổi cách HIỂN THỊ.
const LANG_EN = { 'Tiếng Anh / Latinh': 'English / Latin', 'Tiếng Anh': 'English', 'Tiếng Trung': 'Chinese', 'Tiếng Nhật': 'Japanese', 'Tiếng Hàn': 'Korean', 'Tiếng Nga': 'Russian', 'Tiếng Ả Rập': 'Arabic', 'Tiếng Pháp': 'French', 'Tiếng Đức': 'German', 'Tiếng Tây Ban Nha': 'Spanish', 'Tiếng Ý': 'Italian', 'Tiếng Thái': 'Thai', ALL: 'All' };
export const langLabel = (k) => (cur === 'en' ? (LANG_EN[k] || k) : (k === 'ALL' ? 'Tất cả' : k));

// Loại từ: thẻ lưu viết tắt ("n", "v", "adj"...). Hiển thị đầy đủ thay vì chữ cái trơ trọi.
const POS = { n: ['danh từ', 'noun'], noun: ['danh từ', 'noun'], v: ['động từ', 'verb'], verb: ['động từ', 'verb'], adj: ['tính từ', 'adjective'], a: ['tính từ', 'adjective'], adjective: ['tính từ', 'adjective'], adv: ['trạng từ', 'adverb'], adverb: ['trạng từ', 'adverb'],
    prep: ['giới từ', 'preposition'], pron: ['đại từ', 'pronoun'], conj: ['liên từ', 'conjunction'], interj: ['thán từ', 'interjection'], int: ['thán từ', 'interjection'], num: ['số từ', 'numeral'], det: ['hạn định từ', 'determiner'], aux: ['trợ động từ', 'auxiliary verb'], mw: ['lượng từ', 'measure word'], m: ['lượng từ', 'measure word'], part: ['trợ từ', 'particle'], prefix: ['tiền tố', 'prefix'], suffix: ['hậu tố', 'suffix'] };
export const posLabel = (p) => {
    const raw = String(p || '').trim(); if (!raw) return '';
    const parts = raw.split(/\s*[\/,;]\s*/).filter(Boolean).map((x) => { const k = x.toLowerCase().replace(/[.\s]+$/g, ''); const m = POS[k]; return m ? m[cur === 'en' ? 1 : 0] : x; });
    return parts.join(' / ');
};
