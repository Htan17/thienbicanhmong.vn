// Gửi thông báo GHI THẲNG vào users/{người nhận}/notifications (không cần Cloud Function notifyOnLike/notifyOnFollow).
// Rules `validNotif` chỉ cho tạo khi sự kiện có thật (đã thích/đã theo dõi) và id chống trùng; lỗi bị nuốt để không làm hỏng thao tác gốc.
const fs = async () => (await import('../config/firebase.js')).firestore; // nạp muộn: unit test không cần global firebase
import { planNotification } from './notifyPlan.js';
export async function notifyUser(ev) {
  try {
    const plan = planNotification(ev); if (!plan) return false;
    await (await fs()).doc('users/' + ev.targetUid + '/notifications/' + plan.id).set({ ...plan.doc, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    return true;
  } catch (e) { return false; }
}
export async function nameOf(uid) { try { const s = await (await fs()).doc('users/' + uid).get(); return s.exists ? String((s.data() || {}).name || '') : ''; } catch (e) { return ''; } }
