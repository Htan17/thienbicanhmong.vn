// Chia từ vựng của Đạo Lộ giáo trình thành TỪNG BÀI để AI Ôn Tập tạo mỗi bài một bộ thẻ. Thuần hàm (test được bằng node).
// Khoá của một bộ = courseId/lessonId (KHÔNG dựa vào tên sách hay tên bài).
//   courseId: path.courseId (giáo trình chữ) -> path.bookId (sách scan, dấu vân tay tệp) -> 'p' + path.createdAt (lộ trình cũ)
//   lessonId: 'n<số bài>' | 'n<a>-<b>' (Ải gộp cũ không biết từ nào thuộc bài nào) | 'd<ngày/thứ tự>' (không có số bài tin cậy)
import { exampleText } from './textbook.js';

const clean = (s) => String(s || '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
// "HSK 3.0 · Phần 2/3 (Bài 9-15)" -> "HSK 3.0": tên hiển thị chung của các phần cùng một sách.
export const baseTitle = (t) => clean(t).replace(/\s*·\s*Phần\s+\d+\/\d+.*$/i, '').trim() || 'Giáo trình';

export const courseIdOf = (p) => String((p && (p.courseId || p.bookId)) || 'p' + ((p && p.createdAt) || 0));
// Giáo trình chữ không có tệp để lấy vân tay: băm nội dung + số ngày (khác số ngày = cắt bài khác nhau).
export const textCourseId = (text, days) => { let h = 5381; const s = clean(text); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 't' + h.toString(36) + '-' + days; };

// nodes: MỌI Ải của lộ trình (để chọn đúng cách đánh số). only: id Ải, nếu chỉ lưu riêng Ải đó.
// Trả [{ lessonId, label, kw, no, items }] theo thứ tự bài; items rỗng = bài chưa có từ (để báo thiếu). Chỉ khử trùng TRONG một bài.
export const lessonDecksFromNodes = (nodes, { only } = {}) => {
    const list = (nodes || []).filter(n => n && n.type === 'lesson' && n.lesson);
    const scan = list.some(n => n.lesson.src === 'scan');
    const nosOf = (n) => (Array.isArray(n.lesson.nos) ? n.lesson.nos : []).map(Number).filter(x => x > 0);
    // Giáo trình chữ: chỉ gom theo số bài khi ngày nào cũng có đúng 1 số bài và số không quay lại từ đầu.
    // Ngày không có số bài = phần tiếp của bài trước (bài dài bị cắt qua nhiều ngày).
    const multi = new Set(list.flatMap(nosOf)).size >= 2; // chỉ nối tiếp khi giáo trình thật sự đánh số nhiều bài
    let last = 0;
    const eff = list.map(n => { const a = nosOf(n); if (a.length) { last = a[a.length - 1]; return a; } return multi && last ? [last] : []; });
    const hasLn = !scan && list.some(n => (n.lesson.vocab || []).some(v => v && v.ln));
    const byNumber = !scan && eff.every((a, i) => a.length <= 1 && (!i || !eff[i - 1].length || a[0] >= eff[i - 1][0]));
    const map = new Map();
    const at = (lessonId, label, kw, no) => { if (!map.has(lessonId)) map.set(lessonId, { lessonId, label, kw, no, items: [], seen: new Set() }); return map.get(lessonId); };
    const byNo = (no) => at('n' + no, 'Bài ' + no, 'Bài', no);
    list.forEach((n, i) => {
        if (only && n.id !== only) return;
        const l = n.lesson, nos = nosOf(n), vocab = Array.isArray(l.vocab) ? l.vocab : [];
        const tagged = vocab.some(v => v && v.ln), day = Number(n.day) || i + 1;
        const home = () => {
            if (scan && nos.length) return nos.length === 1 || tagged ? byNo(nos[0]) : at('n' + nos[0] + '-' + nos[nos.length - 1], 'Bài ' + nos[0] + '-' + nos[nos.length - 1], 'Bài', nos[0]);
            if ((byNumber || hasLn) && eff[i].length) return byNo(eff[i][0]);
            return at('d' + day, 'Ngày ' + day, 'Ngày', day);
        };
        if (scan && tagged) nos.forEach(byNo); else if (hasLn && nos.length) nos.forEach(byNo); else home();
        vocab.forEach(v => {
            if (!v || !clean(v.original)) return;
            const d = (scan ? nos.includes(Number(v.ln)) : Number(v.ln) > 0) ? byNo(Number(v.ln)) : home();
            const k = clean(v.original).toLowerCase(); if (d.seen.has(k)) return; d.seen.add(k);
            const s = (l.sentences || []).find(x => x.zh && x.zh.includes(v.original));
            const example = exampleText(v) || (s ? (s.vi ? s.zh + ' — ' + s.vi : s.zh) : '');
            d.items.push({ original: v.original, translated: v.translated || '', pinyin: v.pinyin || '', example, pos: v.pos || '' });
        });
    });
    return [...map.values()].sort((a, b) => a.no - b.no).map(({ seen, ...d }) => d);
};
