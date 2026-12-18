// 🔁 ẢI ÔN BÀI: học đến bài nào thì ải quiz ôn của bài đó mở ra ngay (trước đây ải Ôn Tập/Boss chỉ xuất hiện sau mỗi 3-5 bài nên
// người học xong bài 3 vẫn chưa thấy quiz ôn bài 2). Ải ôn KHÔNG nằm trong danh sách node đã lưu (không đổi hồ sơ, không đụng chuỗi mở khoá):
// nó được SUY RA từ trạng thái các bài hiện có, câu hỏi lấy từ chính bài đó. THUẦN HÀM, test ở reviewGates.test.mjs.

export const REVIEW_PICK = 12;    // tối đa số câu của chính bài đang ôn
export const REVIEW_OLDER = 4;    // + vài câu của các bài đã xong trước đó (ôn cuốn chiếu, nhớ lâu hơn)
export const REVIEW_PASS = 80;    // >= ngần này % = ải ôn đạt (ô xanh lá)

export const lessonNodesOf = (nodes) => (Array.isArray(nodes) ? nodes : []).filter(n => n && n.type === 'lesson' && Array.isArray(n.questions) && n.questions.length > 0);

// 'open' khi bài đã xong HOẶC bài kế tiếp đã được mở (tức người học đã đi tới bài sau); còn lại 'locked'.
export const gateStatusOf = (lessons, i) => {
    const me = lessons[i]; if (!me) return 'locked';
    if (me.status === 'done') return 'open';
    const nx = lessons[i + 1];
    return nx && nx.status && nx.status !== 'locked' ? 'open' : 'locked';
};

// scores: { [nodeId]: { best: %, tries: n, last: ts } }
export function buildReviewGates(nodes, scores = {}) {
    const lessons = lessonNodesOf(nodes);
    return lessons.map((n, i) => {
        const sc = (scores && scores[n.id]) || null, status = gateStatusOf(lessons, i), tries = sc ? sc.tries || 0 : 0, best = sc && sc.tries ? Math.round(sc.best || 0) : null;
        const kind = status === 'locked' ? 'locked' : !tries ? 'fresh' : best >= REVIEW_PASS ? 'passed' : 'retry';
        const prev = i > 0 ? lessons[i - 1] : null;
        return { id: 'rv-' + n.id, nodeId: n.id, index: i, title: n.title, status, kind, count: Math.min(REVIEW_PICK + (i > 0 ? REVIEW_OLDER : 0), n.questions.length + (i > 0 ? REVIEW_OLDER : 0)), best, tries,
            hint: status === 'locked' ? 'Mở khi bạn học tới bài kế tiếp' : '', prevTitle: prev ? prev.title : '' };
    });
}

// Gợi ý ải nên làm tiếp: ải MỚI (chưa làm) đầu tiên; không có thì ải điểm thấp nhất chưa đạt; không có thì null.
export const nextReviewGate = (gates) => {
    const open = (gates || []).filter(g => g.status === 'open');
    return open.find(g => g.kind === 'fresh') || open.filter(g => g.kind === 'retry').sort((a, b) => (a.best || 0) - (b.best || 0))[0] || null;
};
export const freshCount = (gates) => (gates || []).filter(g => g.kind === 'fresh').length;

const shuffle = (arr, rnd) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Câu hỏi của 1 ải ôn: câu của bài đó + vài câu của các bài ĐÃ XONG trước nó (khử trùng theo nội dung câu), xáo trộn.
export function reviewQuestions(nodes, nodeId, rnd = Math.random) {
    const lessons = lessonNodesOf(nodes), i = lessons.findIndex(n => n.id === nodeId); if (i < 0) return [];
    const seen = new Set(), out = [];
    const take = (list) => list.forEach(q => { const k = String((q && q.q) || ''); if (q && !seen.has(k)) { seen.add(k); out.push(q); } });
    take(shuffle(lessons[i].questions, rnd).slice(0, REVIEW_PICK));
    take(shuffle(lessons.slice(0, i).filter(n => n.status === 'done').flatMap(n => n.questions), rnd).slice(0, REVIEW_OLDER));
    return shuffle(out, rnd);
}

// ---- Lưu điểm tốt nhất trên máy (localStorage; lỗi/đầy bộ nhớ thì bỏ qua, không ảnh hưởng ôn tập) ----
export const scoreKey = (uid, examPath) => 'tkbc_rvg_' + (uid || '') + '_' + String((examPath && (examPath.contentKey || examPath.title)) || '').slice(0, 60);
export const loadScores = (key, storage) => { try { return JSON.parse((storage || localStorage).getItem(key)) || {}; } catch (e) { return {}; } };
export const recordScore = (key, nodeId, correct, total, storage, now = Date.now()) => {
    try { const st = storage || localStorage, all = loadScores(key, st), o = all[nodeId] || { best: 0, tries: 0 }, pct = total ? Math.round(correct * 100 / total) : 0;
        all[nodeId] = { best: Math.max(o.best || 0, pct), tries: (o.tries || 0) + 1, last: now }; st.setItem(key, JSON.stringify(all)); return all; } catch (e) { return null; }
};
