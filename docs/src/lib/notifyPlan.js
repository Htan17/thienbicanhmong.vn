// Kế hoạch THÔNG BÁO (bản ESM của functions/lib/notify.js, thêm loại "report"). Khớp test: notifyPlan.test.mjs và firestore.rules (validNotif).
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
export function planNotification(ev) {
  if (!ev || !ev.targetUid || !ev.actorUid || ev.targetUid === ev.actorUid) return null;
  const actor = clip(ev.actorName, 30) || 'Một đạo hữu';
  let id, title, body, data;
  if (ev.type === 'like') {
    if (!ev.postId) return null;
    id = `like__${ev.postId}__${ev.actorUid}`.slice(0, 200);
    title = '❤ Có người thích bài đăng của bạn'; body = `${actor} đã thích "${clip(ev.postTitle, 80)}"`;
    data = { route: 'COMMUNITY', postId: String(ev.postId).slice(0, 100), actorUid: ev.actorUid };
  } else if (ev.type === 'follow') {
    id = `follow__${ev.actorUid}`.slice(0, 200);
    title = '👥 Có người theo dõi bạn mới'; body = `${actor} đã bắt đầu theo dõi bạn`;
    data = { route: 'VIEW_PROFILE', actorUid: ev.actorUid };
  } else if (ev.type === 'report') {
    id = `report__${ev.actorUid}`.slice(0, 200);   // ẩn danh người báo cáo: không đưa tên vào nội dung
    title = '⚠ Hồ sơ của bạn vừa bị báo cáo'; body = 'Có người báo cáo hồ sơ của bạn. Quản trị viên sẽ xem xét; hãy giữ nội dung lịch sự.';
    data = { route: 'NOTIFICATIONS', actorUid: ev.actorUid };
  } else return null;
  return { id, doc: { type: ev.type, group: 'community', title, body, data, read: false } };
}
