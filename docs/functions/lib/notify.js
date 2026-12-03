// THÔNG BÁO TRONG ỨNG DỤNG (REV13): logic thuần quyết định có tạo thông báo hay không + nội dung. Test: test/notify.test.js.
// Thông báo do SERVER ghi vào users/{uid}/notifications/{id}; client chỉ đọc / đánh dấu đã đọc / xoá (xem firestore.rules).
// id = khoá chống trùng (cùng sự kiện không tạo 2 lần, bấm thích/theo dõi lặp lại không spam).
const GROUPS = ['messages', 'community', 'ranking', 'learning', 'content', 'rewards'];
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

// prefs = nội dung users/{uid}/preferences/notifications (có thể null = mặc định: bật hết)
function allowsInApp(prefs, group) {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  if (p.enabled === false || p.inApp === false) return false;
  const g = p.groups && typeof p.groups === 'object' ? p.groups : {};
  return g[group] !== false;
}

// ev: { type: 'like'|'follow', targetUid, actorUid, actorName, postId?, postTitle? } -> null | { id, doc }
function planNotification(ev, prefs) {
  if (!ev || !ev.targetUid || !ev.actorUid || ev.targetUid === ev.actorUid) return null; // không tự thông báo cho chính mình
  const actor = clip(ev.actorName, 30) || 'Một đạo hữu';
  let id, group = 'community', title, body, data;
  if (ev.type === 'like') {
    if (!ev.postId) return null;
    id = `like__${ev.postId}__${ev.actorUid}`.slice(0, 200);
    title = '❤ Có người thích bài đăng của bạn'; body = `${actor} đã thích "${clip(ev.postTitle, 80)}"`;
    data = { route: 'COMMUNITY', postId: String(ev.postId).slice(0, 100), actorUid: ev.actorUid };
  } else if (ev.type === 'follow') {
    id = `follow__${ev.actorUid}`.slice(0, 200);
    title = '👥 Có người theo dõi bạn mới'; body = `${actor} đã bắt đầu theo dõi bạn`;
    data = { route: 'VIEW_PROFILE', actorUid: ev.actorUid };
  } else return null;
  if (!allowsInApp(prefs, group)) return null;
  return { id, doc: { type: ev.type, group, title, body, data, read: false } };
}
module.exports = { GROUPS, allowsInApp, planNotification };
