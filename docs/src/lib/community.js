import { notifyUser, nameOf } from './notifyDirect.js';
// 🌐 CỘNG ĐỒNG: đăng "mã chia sẻ" (Bí Tịch trắc nghiệm / Bài học video) để mọi người cùng dùng.
// Bài đăng KHÔNG chứa nội dung bài học, chỉ trỏ tới mã đã có ở quizShares / videoShares (người dùng nạp mã như bình thường).
// Doc id = `${type}__${CODE}` -> mỗi mã chỉ đăng được 1 lần. Lượt thích: community/{id}/likes/{uid} + tăng `likes` (xem firestore.rules).
import { makeShortCode } from './shareCode.js';
export const COMMUNITY_TYPES = Object.freeze(['quiz', 'video', 'deck']);
export const COMMUNITY_SUBJECTS = Object.freeze(['Ngoại ngữ', 'Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Lịch sử', 'Địa lý', 'Ngữ văn', 'Tin học', 'Luyện thi', 'Khác']);
export const normCode = (s) => String(s || '').trim().toUpperCase().replace(/[\s-]/g, '');
export const isCodeShape = (type, code) => type === 'video' ? /^([A-Z2-9]{8}|\d{12})$/.test(code) : /^[A-Z2-9]{8}$/.test(code);
export const postId = (type, code) => type + '__' + normCode(code);
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

// Kiểm tra dữ liệu bài đăng ở máy khách (rules máy chủ kiểm lại). Trả { ok, error?, post? }
export function validatePost(input, isBlocked) {
    const type = input && input.type, code = normCode(input && input.code);
    if (!COMMUNITY_TYPES.includes(type)) return { ok: false, error: 'Loại bài đăng không hợp lệ.' };
    if (!isCodeShape(type, code)) return { ok: false, error: type === 'video' ? 'Mã video gồm 8 ký tự (hoặc 12 chữ số với mã cũ).' : type === 'deck' ? 'Mã bộ từ gồm 8 ký tự chữ và số.' : 'Mã Bí Tịch gồm 8 ký tự chữ và số.' };
    const title = clip(input.title, 80), desc = clip(input.desc, 200);
    if (title.length < 3) return { ok: false, error: 'Tiêu đề cần ít nhất 3 ký tự.' };
    const subject = COMMUNITY_SUBJECTS.includes(input.subject) ? input.subject : 'Khác';
    if (isBlocked && (isBlocked(title) || isBlocked(desc))) return { ok: false, error: 'Nội dung chứa từ không phù hợp. Vui lòng chỉnh lại.' };
    return { ok: true, post: { type, code, title, desc, subject, count: Math.max(0, Math.min(999, Number(input.count) || 0)) } };
}
export const relTime = (ts, now) => { const s = Math.max(0, Math.floor(((now || Date.now()) - (Number(ts) || 0)) / 1000));
    if (s < 60) return 'vừa xong'; if (s < 3600) return Math.floor(s / 60) + ' phút trước'; if (s < 86400) return Math.floor(s / 3600) + ' giờ trước'; if (s < 2592000) return Math.floor(s / 86400) + ' ngày trước'; return Math.floor(s / 2592000) + ' tháng trước'; };
// Sắp xếp: 'new' theo thời gian, 'hot' theo lượt thích rồi thời gian
export const sortPosts = (list, mode) => [...(list || [])].sort((a, b) => mode === 'hot' ? ((b.likes || 0) - (a.likes || 0)) || ((b.createdAt || 0) - (a.createdAt || 0)) : (b.createdAt || 0) - (a.createdAt || 0));
export const filterPosts = (list, { type, subject, q, hidden } = {}) => {
    const k = String(q || '').trim().toLowerCase();
    return (list || []).filter(p => (!type || type === 'all' || p.type === type) && (!subject || subject === 'all' || p.subject === subject)
        && !(hidden && hidden[p.id]) && (!k || (p.title + ' ' + (p.desc || '') + ' ' + (p.authorName || '')).toLowerCase().includes(k)));
};

// ---- Firestore (truyền `fs` = firestore, `fv` = firebase.firestore.FieldValue để dễ test) ----
export async function loadTitleForCode(fs, type, rawCode, uid) {
    const code = normCode(rawCode);
    if (!isCodeShape(type, code)) { const e = new Error('Mã không đúng định dạng.'); e.code = 'bad-code'; throw e; }
    if (type === 'deck') {
        const dd = await fs.collection('deckShares').doc(code).get();
        if (!dd.exists) { const e = new Error('Không tìm thấy mã ' + code + '.'); e.code = 'not-found'; throw e; }
        const w = dd.data() || {};
        if (w.owner && uid && w.owner !== uid) { const e = new Error('Chỉ chủ nhân của bộ từ mới được đăng mã này.'); e.code = 'not-owner'; throw e; }
        return { code, title: String(w.n || ''), count: Array.isArray(w.d) ? w.d.length : 0 };
    }
    const d = await fs.collection(type === 'quiz' ? 'quizShares' : 'videoShares').doc(code).get();
    if (!d.exists) { const e = new Error('Không tìm thấy mã ' + code + '.'); e.code = 'not-found'; throw e; }
    const v = d.data() || {};
    if (type === 'quiz' && v.owner && uid && v.owner !== uid) { const e = new Error('Chỉ chủ nhân của Bí Tịch mới được đăng mã này.'); e.code = 'not-owner'; throw e; }
    return { code, title: type === 'quiz' ? String(v.t || '') : String(v.summary || '').slice(0, 60), count: type === 'quiz' ? (Array.isArray(v.d) ? v.d.length : 0) : (Array.isArray(v.translations) ? v.translations.length : 0) };
}
export async function publishPost(fs, user, post) {
    const id = postId(post.type, post.code);
    const ref = fs.collection('community').doc(id);
    if ((await ref.get()).exists) { const e = new Error('Mã này đã được đăng rồi.'); e.code = 'exists'; throw e; }
    await ref.set({ type: post.type, code: post.code, title: post.title, desc: post.desc, subject: post.subject, count: post.count, authorUid: user.uid, authorName: clip(user.name || user.displayName || 'Ẩn danh', 30), likes: 0, createdAt: Date.now() });
    return id;
}
export const COMMUNITY_PAGE = 40;   // số bài tải mỗi lượt (trước đây 60 + 30 lần đọc "đã thích" nên mở tab rất chậm)
export async function fetchPosts(fs, max = 50) {
    const snap = await fs.collection('community').orderBy('createdAt', 'desc').limit(max).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
// ---- Bộ nhớ đệm trên máy: mở tab Cộng đồng là hiện NGAY bài lần trước, rồi tải bản mới ở nền (stale-while-revalidate) ----
const CACHE_KEY = 'tkbc_community_v1', LIKED_KEY = (uid) => 'tkbc_community_liked_' + uid;
export const readPostsCache = (storage) => { try { const o = JSON.parse((storage || localStorage).getItem(CACHE_KEY)); return o && Array.isArray(o.posts) ? o : null; } catch (e) { return null; } };
export const writePostsCache = (posts, storage, now = Date.now()) => { try { (storage || localStorage).setItem(CACHE_KEY, JSON.stringify({ at: now, posts: (posts || []).slice(0, COMMUNITY_PAGE) })); return true; } catch (e) { return false; } };
export const readLikedCache = (uid, storage) => { try { const o = JSON.parse((storage || localStorage).getItem(LIKED_KEY(uid))); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
export const writeLikedCache = (uid, map, storage) => { try { const t = {}; Object.keys(map || {}).forEach(k => { if (map[k]) t[k] = 1; }); (storage || localStorage).setItem(LIKED_KEY(uid), JSON.stringify(t)); return true; } catch (e) { return false; } };
// Chỉ hỏi máy chủ những bài CHƯA biết là đã thích (tối đa `limit` bài mới nhất); bài đã thích thì nhớ vĩnh viễn trên máy (thích rồi không bỏ thích được).
export async function resolveLiked(fs, uid, posts, known = {}, limit = 12) {
    const out = { ...known }, todo = (posts || []).filter(p => !out[p.id]).slice(0, limit);
    const got = await Promise.all(todo.map(p => hasLiked(fs, uid, p.id).catch(() => false)));
    todo.forEach((p, i) => { if (got[i]) out[p.id] = true; });
    return out;
}
export async function likePost(fs, uid, id) {
    const batch = fs.batch();
    batch.set(fs.collection('community').doc(id).collection('likes').doc(uid), { at: Date.now() });
    batch.update(fs.collection('community').doc(id), { likes: firebase.firestore.FieldValue.increment(1) });
    await batch.commit();
    notifyLike(fs, uid, id); // chạy nền: người bấm không phải chờ thêm 2 lượt đọc
}
async function notifyLike(fs, uid, id) {
    try { const ps = await fs.collection('community').doc(id).get(); const pd = ps.data() || {}; if (pd.authorUid) notifyUser({ type: 'like', targetUid: pd.authorUid, actorUid: uid, actorName: await nameOf(uid), postId: id, postTitle: pd.title }); } catch (e) {}
}
export async function hasLiked(fs, uid, id) { return (await fs.collection('community').doc(id).collection('likes').doc(uid).get()).exists; }
export async function deletePost(fs, id) {
    const ref = fs.collection('community').doc(id);
    try { // xoá lượt thích cùng lúc với bài, để không còn tài liệu mồ côi
        const likes = await ref.collection('likes').limit(200).get();
        const batch = fs.batch(); likes.docs.forEach(d => batch.delete(d.ref)); batch.delete(ref); await batch.commit();
    } catch (e) { await ref.delete(); } // rules cũ chưa cho xoá lượt thích
}
// Danh sách người đã thích (chỉ tác giả / quản trị viên đọc được - xem firestore.rules). Trả [{ uid, at }], mới nhất trước.
export async function fetchLikers(fs, id, max = 100) {
    const snap = await fs.collection('community').doc(id).collection('likes').orderBy('at', 'desc').limit(max).get();
    return snap.docs.map(d => ({ uid: d.id, at: (d.data() || {}).at || 0 }));
}
export { makeShortCode };
