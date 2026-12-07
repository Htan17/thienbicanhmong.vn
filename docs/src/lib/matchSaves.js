// Kỷ lục Lật Thẻ Ghép Nghĩa theo TÀI KHOẢN: matchBest/{uid} = {easy,mid,hard,updatedAt}. localStorage vẫn là bản đệm offline.
export const MATCH_COL = 'matchBest';
const key = (uid, lv) => 'tkbc_match_best_' + (uid || '') + '_' + lv;
const LV = ['easy', 'mid', 'hard'];
export async function pullMatchBest(firestore, uid, ls) {
  if (!uid) return {};
  try {
    const d = (await firestore.collection(MATCH_COL).doc(uid).get()).data() || {}; const out = {};
    LV.forEach(l => { const r = Math.max(Number(d[l]) || 0, Number(ls.getItem(key(uid, l))) || 0); if (r > 0) { out[l] = r; ls.setItem(key(uid, l), String(r)); } });
    return out;
  } catch (e) { return {}; }
}
export async function pushMatchBest(firestore, FieldValue, uid, ls) {
  if (!uid) return false;
  const data = {}; LV.forEach(l => { const v = Math.min(100000, Math.max(0, Math.floor(Number(ls.getItem(key(uid, l))) || 0))); if (v > 0) data[l] = v; });
  if (!Object.keys(data).length) return false;
  try { await firestore.collection(MATCH_COL).doc(uid).set({ ...data, updatedAt: FieldValue.serverTimestamp() }); return true; } catch (e) { return false; }
}
