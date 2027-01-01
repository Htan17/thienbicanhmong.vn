// Gom các bộ từ của CÙNG một giáo trình thành 1 nhóm gọn (thay vì 18 khung dài như "HSK 3.0 Bài 1 … Bài 18").
// Thuần hàm, không phụ thuộc React/Firebase -> test được bằng node --test.
//   "HSK 3.0 Bài 1"            -> nhóm "HSK 3.0", bài 1
//   "Giáo trình X - Ngày 12"   -> nhóm "Giáo trình X", ngày 12
//   "新HSK3 第5课"              -> nhóm "新HSK3", bài 5
// Bộ có trường `group` (do chức năng giáo trình ghi) được ưu tiên hơn việc đoán theo tên.
const SEP = '[\\s\\-–—·:|,_]';
const RE_KW = new RegExp('^(.+?)' + SEP + '+(bài|ngày|day|lesson|unit|lecture|chapter|chương|tuần|week)\\s*[_.\\-]?\\s*(\\d{1,3})(?!\\d)' + SEP + '*(.*)$', 'i');
const RE_CN = new RegExp('^(.+?)' + SEP + '*第\\s*(\\d{1,3})\\s*[课課]' + SEP + '*(.*)$');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

// -> { group, no, kw, rest } hoặc null nếu tên không có dạng "<giáo trình> <Bài N>".
export const lessonInfo = (name) => {
    const s = String(name || '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (!s) return null;
    let m = s.match(RE_CN);
    if (m && m[1].trim()) return { group: m[1].trim(), no: +m[2], kw: 'Bài', rest: (m[3] || '').trim() };
    m = s.match(RE_KW);
    if (m && m[1].trim()) return { group: m[1].trim(), no: +m[3], kw: cap(m[2]), rest: (m[4] || '').trim() };
    return null;
};

export const deckGroupOf = (d) => {
    const li = lessonInfo(d && d.name);
    if (d && d.group) return { group: String(d.group).trim(), no: Number.isFinite(+d.no) && d.no != null && d.no !== '' ? +d.no : (li ? li.no : null), kw: li ? li.kw : 'Bài', rest: li ? li.rest : '' };
    return li ? { ...li } : null;
};

const gkey = g => String(g).normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');

// decks: mảng từ SRS.deckList(). Trả về danh sách hiển thị, đã sắp: mới tạo gần đây lên trước.
//   { type: 'group', key, name, items: [deck...] (theo số bài tăng dần) } | { type: 'single', deck }
// Bộ có dạng "<giáo trình> Bài N" luôn vào nhóm gọn (kể cả mới có 1 bài, để các bài sau xuất hiện thì tự xếp lưới như Đại Lộ);
// bộ không có số bài giữ nguyên dạng khung riêng.
export const groupDecks = (decks) => {
    const map = new Map(), order = [];
    (decks || []).forEach(d => { const gi = deckGroupOf(d); const k = d.course ? 'course:' + d.course : gi ? gkey(gi.group) : null;   // bộ giáo trình gom theo courseId, không theo tên
        if (!k) { order.push({ type: 'single', deck: d, t: d.createdAt || 0 }); return; }
        if (!map.has(k)) { map.set(k, { type: 'group', key: k, name: gi.group, items: [], t: 0 }); order.push(map.get(k)); }
        const g = map.get(k); g.items.push({ deck: d, gi }); g.t = Math.max(g.t, d.createdAt || 0); });
    const out = order.map(e => {
        if (e.type === 'single') return e;
        const items = e.items.sort((a, b) => (a.gi.no == null ? 1e9 : a.gi.no) - (b.gi.no == null ? 1e9 : b.gi.no) || (a.deck.createdAt || 0) - (b.deck.createdAt || 0))
            .map(x => ({ ...x.deck, _gi: x.gi }));
        return { type: 'group', key: e.key, name: e.name, items, t: e.t };
    });
    // Hai giáo trình trùng tên vẫn là 2 nhóm: đánh số (2), (3) để phân biệt.
    const used = {};
    out.filter(e => e.type === 'group').sort((a, b) => a.t - b.t).forEach(e => { const k = gkey(e.name); used[k] = (used[k] || 0) + 1; if (used[k] > 1) e.name += ' (' + used[k] + ')'; });
    return out.sort((a, b) => b.t - a.t);
};

// Nhãn ngắn trên ô bài: "Bài 3"; không có số thì dùng tên bộ đã bỏ tiền tố nhóm.
export const tileLabel = (d, groupName) => {
    if (d.label) return d.label;
    const gi = d._gi || deckGroupOf(d);
    if (gi && gi.no != null) return gi.kw + ' ' + gi.no;
    const n = String(d.name || ''); const g = String(groupName || '');
    return g && n.toLowerCase().startsWith(g.toLowerCase()) ? (n.slice(g.length).replace(new RegExp('^' + SEP + '+'), '') || n) : n;
};

// d.sb = [chưa học, đang học, ôn tập, thành thạo] (xem SRS.deckList). Trả về nhãn đánh giá mức thành thạo của 1 bài.
export const verdictOf = (d) => {
    const n = d.n || 0; if (!n) return { k: 'none', label: 'Trống', cls: 'text-zinc-500' };
    const sb = d.sb || [0, 0, 0, 0], mastered = (sb[3] + (d.st ? d.st[4] : 0) * 0) / n;
    const done = Math.max(sb[3], d.st ? d.st[4] : 0) / n;       // thành thạo (SRS cấp 7) hoặc đã qua đủ 4 ải học thuộc
    if (sb[0] === n && !(d.st && d.st[4])) return { k: 'new', label: 'Chưa học', cls: 'text-zinc-400' };
    if (done >= 0.8 || mastered >= 0.8) return { k: 'master', label: 'Thành thạo', cls: 'text-emerald-400' };
    if ((d.pct || 0) >= 50 || done >= 0.5) return { k: 'good', label: 'Khá vững', cls: 'text-cyan-300' };
    return { k: 'learning', label: 'Đang học', cls: 'text-amber-300' };
};

// Bài nên làm tiếp theo: bài đầu tiên (theo thứ tự bài) còn từ chưa học hoặc chưa thuộc lòng. null nếu đã xong cả nhóm.
export const nextLesson = (items) => (items || []).find(d => (d.unl || 0) > 0 || (d.remaining || 0) > 0) || null;

// Tổng hợp cả nhóm cho bảng tổng kết.
export const sumGroup = (items) => {
    const t = { n: 0, sb: [0, 0, 0, 0], due: 0, lv: 0, path: 0, lessons: (items || []).length, doneLessons: 0 };
    (items || []).forEach(d => { t.n += d.n || 0; (d.sb || [0, 0, 0, 0]).forEach((v, i) => { t.sb[i] += v; }); t.due += d.due || 0; t.lv += d.lv || 0; t.path += d.st ? d.st[4] : 0;
        if (verdictOf(d).k === 'master') t.doneLessons++; });
    t.pct = t.n ? Math.round(t.lv / (t.n * 7) * 100) : 0; return t;
};
