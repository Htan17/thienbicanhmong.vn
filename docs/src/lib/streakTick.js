// Chuỗi điểm danh TỰ LÊN: mỗi ngày (giờ VN) khi người dùng ĐĂNG NHẬP ĐỦ 5 PHÚT (tab đang mở) hoặc HỌC BÀI (có XP học). Trước đây chỉ lên khi nhận thưởng quiz.
// Ghi thẳng Firestore (users/{uid}: streakCount + lastPlayedDate); firestore.rules `ownerStreakTick` đối chiếu giờ máy chủ.
import { firestore } from '../config/firebase.js';
export const ONLINE_SECONDS_FOR_STREAK = 300;
import { streakTickPlan } from './streakPlan.js';
export { streakTickPlan };
export async function tickStreak(uid, now = Date.now()) {
  if (!uid) return null;
  const ref = firestore.collection('users').doc(uid);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref); if (!snap.exists) return null;
    const plan = streakTickPlan(snap.data(), now); if (!plan) return null;
    tx.update(ref, plan); return plan;
  });
}
