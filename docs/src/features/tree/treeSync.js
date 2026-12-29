// Thần Mộc: đọc-gộp-ghi users/{uid}.thanMoc trong MỘT transaction để nhiều thiết bị không ghi đè nhau.
// Nhận firestore từ nơi gọi (test được bằng bản giả).
export const makeTreeSync = (firestore, uid) => (merge) => firestore.runTransaction(async (tx) => {
    const ref = firestore.collection('users').doc(uid); const snap = await tx.get(ref);
    if (!snap.exists) throw new Error('Chưa có hồ sơ');
    const cur = snap.data().thanMoc || null, next = merge(cur);
    if (JSON.stringify(next) !== JSON.stringify(cur)) tx.update(ref, { thanMoc: next });
    return next;
});
