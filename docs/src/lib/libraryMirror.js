// BƯỚC 1 của việc tách thư viện Bí Tịch khỏi hồ sơ công khai: mỗi lần thư viện đổi, GHI THÊM một bản sao vào users/{uid}/private/library
// (chỉ chủ tài khoản đọc/ghi được — Rules `private/{docId}` đã có sẵn). App VẪN ĐỌC thư viện ở chỗ cũ (users/{uid}.library) nên chưa có gì đổi với người dùng.
// Bản sao chỉ là dự phòng/chuẩn bị: lỗi bị nuốt, không bao giờ làm hỏng thao tác lưu gốc.
export const MIRROR_DOC = 'library';
export const MIRROR_MAX_BYTES = 900 * 1024; // doc Firestore tối đa 1 MiB, chừa chỗ cho trường phụ
export const touchesLibrary = (payload) => !!payload && Object.keys(payload).some(k => k === 'library' || k.startsWith('library.'));
export function mirrorDoc(items, now) {
  const arr = Array.isArray(items) ? items : [];
  const bytes = JSON.stringify(arr).length;
  if (bytes > MIRROR_MAX_BYTES) return null; // quá lớn: bỏ qua (hồ sơ gốc vẫn là nguồn chính)
  return { items: arr, count: arr.length, bytes, v: 1, at: now };
}
const timers = {};
// Gọi sau khi ghi thành công. Gộp các lần lưu dồn dập (500ms) thành 1 lần chép; đọc lại hồ sơ để lấy đúng mảng cuối cùng (kể cả khi vừa arrayUnion).
export function scheduleMirror(firestore, FieldValue, uid) {
  if (!uid) return;
  clearTimeout(timers[uid]);
  timers[uid] = setTimeout(async () => {
    try {
      const snap = await firestore.collection('users').doc(uid).get();
      const d = mirrorDoc((snap.data() || {}).library, 0); if (!d) return;
      await firestore.collection('users').doc(uid).collection('private').doc(MIRROR_DOC).set({ ...d, at: FieldValue.serverTimestamp() });
    } catch (e) { /* nuốt lỗi: chỉ là bản sao */ }
  }, 500);
}

// BƯỚC 2: mỗi lần mở app (1 lần/phiên) đối chiếu bản sao với thư viện gốc; thiếu hoặc lệch (số mục/dung lượng) thì chép lại.
// KHÔNG xóa gì ở hồ sơ gốc — việc bỏ thư viện khỏi hồ sơ công khai chỉ làm ở bước 3, sau khi bản sao đã được kiểm chứng.
export function needsMirror(items, mirror) {
  const arr = Array.isArray(items) ? items : [];
  if (!arr.length) return false;                    // thư viện trống: không cần chép
  if (JSON.stringify(arr).length > MIRROR_MAX_BYTES) return false;
  if (!mirror) return true;
  return mirror.count !== arr.length || mirror.bytes !== JSON.stringify(arr).length;
}
const done = {};
export async function ensureMirror(firestore, FieldValue, uid, items) {
  if (!uid || done[uid]) return 'skip'; done[uid] = true;
  try {
    const ref = firestore.collection('users').doc(uid).collection('private').doc(MIRROR_DOC);
    const m = await ref.get(); if (!needsMirror(items, m.exists ? m.data() : null)) return 'ok';
    const d = mirrorDoc(items, 0); if (!d) return 'skip';
    await ref.set({ ...d, at: FieldValue.serverTimestamp() }); return 'copied';
  } catch (e) { done[uid] = false; return 'error'; }
}
