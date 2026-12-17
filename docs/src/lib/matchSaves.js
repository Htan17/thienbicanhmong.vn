// Dữ liệu Lật Thẻ Ghép Nghĩa theo TÀI KHOẢN: matchBest/{uid} = {easy,mid,hard, coins,hints,removes,wt, updatedAt}.
// localStorage là bản đệm offline. Kỷ lục: lấy max. Ví/bùa: bản có mốc thời gian `wt` mới hơn thắng.
export const MATCH_COL = 'matchBest';
export const SHOP = Object.freeze([
  { id: 'hints', icon: '💡', vi: 'Bùa Gợi Ý', en: 'Hint Charm', price: 25, dvi: 'Làm sáng một cặp đúng trong 2 giây', den: 'Highlights a correct pair for 2s' },
  { id: 'removes', icon: '🧹', vi: 'Bùa Xóa Bỏ', en: 'Clear Charm', price: 60, dvi: 'Tự ghép xong một cặp (không tính lượt)', den: 'Clears one pair for you (no move counted)' },
]);
const key = (uid, lv) => 'tkbc_match_best_' + (uid || '') + '_' + lv;
const wkey = (uid) => 'tkbc_match_wallet_' + (uid || '');
const LV = ['easy', 'mid', 'hard'];
const int = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
export function readWallet(uid, ls) { try { const w = JSON.parse(ls.getItem(wkey(uid)) || '{}'); return { coins: int(w.coins, 1e6), hints: int(w.hints, 999), removes: int(w.removes, 999), wt: Number(w.wt) || 0 }; } catch (e) { return { coins: 0, hints: 0, removes: 0, wt: 0 }; } }
export function writeWallet(uid, ls, w) { const o = { coins: int(w.coins, 1e6), hints: int(w.hints, 999), removes: int(w.removes, 999), wt: Date.now() }; try { ls.setItem(wkey(uid), JSON.stringify(o)); } catch (e) {} return o; }
export async function pullMatchBest(firestore, uid, ls) {
  if (!uid) return {};
  try {
    const d = (await firestore.collection(MATCH_COL).doc(uid).get()).data() || {}; const out = {};
    LV.forEach(l => { const r = Math.max(Number(d[l]) || 0, Number(ls.getItem(key(uid, l))) || 0); if (r > 0) { out[l] = r; ls.setItem(key(uid, l), String(r)); } });
    const lw = readWallet(uid, ls);
    if (Number(d.wt) > lw.wt) { try { ls.setItem(wkey(uid), JSON.stringify({ coins: int(d.coins, 1e6), hints: int(d.hints, 999), removes: int(d.removes, 999), wt: Number(d.wt) })); } catch (e) {} }
    out.wallet = readWallet(uid, ls);
    return out;
  } catch (e) { return {}; }
}
export async function pushMatchBest(firestore, FieldValue, uid, ls) {
  if (!uid) return false;
  const data = {}; LV.forEach(l => { const v = int(ls.getItem(key(uid, l)), 100000); if (v > 0) data[l] = v; });
  const w = readWallet(uid, ls); if (w.wt) { data.coins = w.coins; data.hints = w.hints; data.removes = w.removes; data.wt = w.wt; }
  if (!Object.keys(data).length) return false;
  try { await firestore.collection(MATCH_COL).doc(uid).set({ ...data, updatedAt: FieldValue.serverTimestamp() }); return true; } catch (e) { return false; }
}
