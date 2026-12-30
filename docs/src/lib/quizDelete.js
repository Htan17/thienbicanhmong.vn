import { deletePost } from './community.js';
// Trước khi xoá Bí Tịch: gỡ bản chia sẻ (quizShares) và bài đăng Cộng Đồng của chính mình.
// Trả false nếu chưa gỡ được (mất mạng...) để giữ Bí Tịch lại và thử lại sau.
export function removeSharedCopies(fs, uid, library, item) {
    const rest = library.filter(x => x.id !== item.id);
    const codes = [item.shortCode, ...(item.oldCodes || [])].filter(c => c && !rest.some(x => x.shortCode === c || x.code === c));
    return removeShared(fs, uid, 'quizShares', codes);
}
// Gỡ mã chia sẻ (quizShares, videoShares, deckShares) và bài đăng Cộng Đồng dùng mã đó
export async function removeShared(fs, uid, coll, codes) {
    if (!codes.length) return true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    // permission-denied: mã không phải của mình hoặc đã xoá từ trước, coi như xong
    const tolerate = e => { if (!e || e.code !== 'permission-denied') throw e; };
    try {
        const posts = await fs.collection('community').where('authorUid', '==', uid).limit(100).get();
        for (const d of posts.docs) if (codes.includes((d.data() || {}).code)) await deletePost(fs, d.id).catch(tolerate);
        for (const c of codes) await fs.collection(coll).doc(c).delete().catch(tolerate);
        return true;
    } catch (e) { return false; }
}
