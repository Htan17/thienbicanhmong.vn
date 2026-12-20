// Đồng bộ dữ liệu Fox Runner theo TÀI KHOẢN: foxRunnerSaves/{uid} = {save, stats, best} (chuỗi JSON).
// Host (TKBC) và game cùng origin nên dùng chung localStorage; game đọc/ghi khóa `hr.*.<uid>` (xem fox-runner/js/storage.js).
export const FOX_SAVE_COL = 'foxRunnerSaves';
const LEG = ['hr.save', 'hr.stats', 'hr.best'];
const k = (name, uid) => name + '.' + uid;
const okJson = (s) => { try { JSON.parse(s); return true; } catch (e) { return false; } };

export async function pullFoxSave(firestore, uid, ls) {
  if (!uid) return 'nouid';
  try {
    if (ls.getItem(k('hr.dirty', uid))) return 'dirty';                       // có dữ liệu chơi offline chưa đẩy lên -> giữ bản máy này
    const snap = await firestore.collection(FOX_SAVE_COL).doc(uid).get();
    const d = snap.exists ? snap.data() : null;
    if (d && typeof d.save === 'string' && okJson(d.save)) {
      ls.setItem(k('hr.save', uid), d.save);
      if (typeof d.stats === 'string' && okJson(d.stats)) ls.setItem(k('hr.stats', uid), d.stats);
      const best = Math.max(Number(ls.getItem(k('hr.best', uid))) || 0, Number(d.best) || 0); ls.setItem(k('hr.best', uid), String(best));
      return 'remote';
    }
    if (!ls.getItem(k('hr.save', uid)) && ls.getItem('hr.save')) {              // tài khoản mới: nhận dữ liệu cũ của máy này MỘT lần
      LEG.forEach(n => { const v = ls.getItem(n); if (v != null) { ls.setItem(k(n, uid), v); ls.removeItem(n); } });
      return 'adopted';
    }
    return 'empty';
  } catch (e) { return 'offline'; }
}
export async function pushFoxSave(firestore, FieldValue, uid, ls) {
  if (!uid) return false;
  const save = ls.getItem(k('hr.save', uid)); if (!save || !okJson(save) || save.length > 60000) return false;
  const stats = ls.getItem(k('hr.stats', uid)) || '{}';
  const best = Math.min(1000000, Math.max(0, Math.floor(Number(ls.getItem(k('hr.best', uid))) || 0)));
  try {
    await firestore.collection(FOX_SAVE_COL).doc(uid).set({ save, stats: okJson(stats) ? stats : '{}', best, updatedAt: FieldValue.serverTimestamp() });
    ls.removeItem(k('hr.dirty', uid)); return true;
  } catch (e) { ls.setItem(k('hr.dirty', uid), '1'); return false; }
}
