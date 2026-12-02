// Thống kê hồ sơ: số bài đăng Cộng đồng, tổng lượt thích nhận được, số người theo dõi (+ theo dõi / bỏ theo dõi).
// Người theo dõi: users/{uid}/followers/{followerUid} = { at }  (xem firestore.rules).
import { firestore } from '../config/firebase.js';

const followersCol = (uid) => firestore.collection('users').doc(uid).collection('followers');

// Mỗi phần lỗi riêng (ví dụ Rules chưa cập nhật) -> null, giao diện hiện "—", không làm sập hồ sơ.
export async function fetchProfileStats(uid) {
    const [posts, fol] = await Promise.all([
        firestore.collection('community').where('authorUid', '==', uid).limit(100).get().catch(() => null),
        followersCol(uid).limit(500).get().catch(() => null),
    ]);
    let likes = 0; if (posts) posts.forEach(d => { likes += Number((d.data() || {}).likes) || 0; });
    return { posts: posts ? posts.size : null, likes: posts ? likes : null, followers: fol ? fol.size : null };
}
export async function isFollowing(myUid, uid) { return (await followersCol(uid).doc(myUid).get()).exists; }
export async function setFollow(myUid, uid, on) {
    const ref = followersCol(uid).doc(myUid);
    if (on) await ref.set({ at: Date.now() }); else await ref.delete();
}
