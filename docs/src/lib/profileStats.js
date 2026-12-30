import { notifyUser, nameOf } from './notifyDirect.js';
// Thống kê hồ sơ: số bài đăng Cộng đồng, tổng lượt thích nhận được, số người theo dõi (+ theo dõi / bỏ theo dõi).
// Người theo dõi: users/{uid}/followers/{followerUid} = { at }  (xem firestore.rules).
import { firestore } from '../config/firebase.js';
import { makeTtlCache } from './ttlCache.js';

const statsCache = makeTtlCache(45000), prefsCache = makeTtlCache(300000);   // mở lại hồ sơ/danh sách trong vài chục giây không truy vấn lại

const followersCol = (uid) => firestore.collection('users').doc(uid).collection('followers');

// Mỗi phần lỗi riêng (ví dụ Rules chưa cập nhật) -> null, giao diện hiện "—", không làm sập hồ sơ.
const loadProfileStats = async (uid) => {
    const [posts, fol] = await Promise.all([
        firestore.collection('community').where('authorUid', '==', uid).limit(100).get().catch(() => null),
        followersCol(uid).limit(500).get().catch(() => null),
    ]);
    let likes = 0; if (posts) posts.forEach(d => { likes += Number((d.data() || {}).likes) || 0; });
    return { posts: posts ? posts.size : null, likes: posts ? likes : null, followers: fol ? fol.size : null };
};
export const fetchProfileStats = (uid) => statsCache.get(uid, () => loadProfileStats(uid), (v) => v.posts !== null || v.followers !== null);
export async function isFollowing(myUid, uid) { return (await followersCol(uid).doc(myUid).get()).exists; }
export async function setFollow(myUid, uid, on) {
    const ref = followersCol(uid).doc(myUid);
    statsCache.delete(uid);   // số người theo dõi đổi -> lần mở hồ sơ sau phải đọc lại
    if (on) { await ref.set({ at: Date.now() }); notifyUser({ type: 'follow', targetUid: uid, actorUid: myUid, actorName: await nameOf(myUid) }); } else await ref.delete();
}

// Cờ riêng tư công khai của một người (publicPrefs/{uid}). Vắng bản ghi / lỗi mạng = mặc định bật hết (không khoá nhầm).
const loadPublicPrefs = async (uid) => {
    const d = { showActivity: true, showStats: true, allowFollow: true };
    try { const s = await firestore.collection('publicPrefs').doc(uid).get(); if (!s.exists) return d; const v = s.data() || {}; return { showActivity: v.showActivity !== false, showStats: v.showStats !== false, allowFollow: v.allowFollow !== false }; } catch (e) { return d; }
};
export const fetchPublicPrefs = (uid) => prefsCache.get(uid, () => loadPublicPrefs(uid));
