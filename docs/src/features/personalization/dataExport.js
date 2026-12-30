// TRUY XUẤT DỮ LIỆU CỦA TÔI: gói dữ liệu người dùng thành 1 tệp JSON để tải về. THUẦN HÀM (buildExport/serialize) -> test dataExport.test.mjs.
// Chỉ dữ liệu của CHÍNH tài khoản đang đăng nhập; không kèm khoá bí mật nào (app không lưu khoá phía client).
export const EXPORT_SCHEMA = 1;
const plain = (k, v) => { if (typeof v === 'function' || typeof v === 'undefined') return undefined; if (v && typeof v.toMillis === 'function') { try { return new Date(v.toMillis()).toISOString(); } catch (e) { return null; } } return v; };
export function buildExport({ user, notif, personal, cards, decks, posts, notifications, now }) {
    const u = user && typeof user === 'object' ? user : {};
    const lib = Array.isArray(u.library) ? u.library : [];
    const { library, ...account } = u;
    return {
        app: 'Thiên Kiêu Bí Cảnh', schema: EXPORT_SCHEMA, exportedAt: new Date(now || Date.now()).toISOString(),
        summary: { vocabCards: (cards || []).length, vocabDecks: (decks || []).length, quizzes: lib.length, communityPosts: (posts || []).length, notifications: (notifications || []).length },
        account, preferences: { notifications: notif || null, personal: personal || null },
        vocab: { decks: decks || [], cards: cards || [] }, library: lib, communityPosts: posts || [], notifications: notifications || [],
    };
}
export const serialize = (obj) => JSON.stringify(obj, plain, 2);
export const exportFileName = (uid, now) => 'tkbc-du-lieu-' + String(uid || 'user').slice(0, 8) + '-' + new Date(now || Date.now()).toISOString().slice(0, 10) + '.json';
export function downloadText(name, text) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
}
