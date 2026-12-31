// Ghi Thẻ Vô Cực thẳng Firestore (studyPass/{uid}). Rules: xp chỉ tăng (≤120/lần), claimed ≤ min(cấp,100), over ≤ cấp-100.
import { firestore } from '../config/firebase.js';
import { currentSeason, seasonDoc, FINALE_ITEMS, PASS_COL, xpForRun, pendingPlan, overPending, rollOver, MAX_LEVEL, levelOf, titleKey } from './studyPass.js';
import { studyXp } from './passXp.js';
import { readWallet, writeWallet, pushMatchBest } from './matchSaves.js';
const FV = () => firebase.firestore.FieldValue;
const ref = (uid) => firestore.collection(PASS_COL).doc(uid);
export const raw = async (uid) => { const s = await ref(uid).get(); return s.exists ? s.data() : null; };
// Bản nhớ trên máy: mở Thẻ là hiện ngay số lần trước, không phải chờ máy chủ; readPass() xong thì đè bản mới lên.
const mem = new Map(), cacheKey = (uid) => 'tkbc_pass_' + uid;
const remember = (uid, doc) => { const { updatedAt, ...v } = doc || {}; mem.set(uid, v); try { localStorage.setItem(cacheKey(uid), JSON.stringify(v)); } catch (e) {} };
export function peekPass(uid) {
  let d = mem.get(uid);
  if (!d) { try { d = JSON.parse(localStorage.getItem(cacheKey(uid)) || 'null'); } catch (e) {} }
  return uid && d ? seasonDoc(d, currentSeason().id) : null;
}
export async function readPass(uid) { try { const d = seasonDoc(await raw(uid), currentSeason().id); remember(uid, d); return d; } catch (e) { return null; } }
// Ghi trọn bộ khi đổi mùa (reset xp/claimed/over, giữ decor+equip); cùng mùa thì merge.
const write = async (uid, patch) => { const sid = currentSeason().id; const old = await raw(uid); const base = seasonDoc(old, sid); const fresh = !old || old.season !== sid;
  const doc = { ...patch, season: sid, updatedAt: FV().serverTimestamp() };
  if (fresh) { await ref(uid).set({ xp: 0, claimed: 0, over: 0, decor: base.decor || [], ...(base.equip ? { equip: base.equip } : {}), ...doc }); } else await ref(uid).set(doc, { merge: true }); };
const levelSent = new Map();   // uid -> cấp đã chép sang users trong phiên này (cấp không đổi thì khỏi ghi lại)
// Ghi n XP (≤120/lần theo rules) + cập nhật bản sao công khai users/{uid}.passLevel (để người khác thấy cấp Thẻ trong hồ sơ).
// Trả false nếu không ghi được để hàng đợi (passXp.js) giữ lại thử sau; mùa đã hết thì bỏ (trả true để khỏi kẹt hàng đợi).
export async function addPassXpAmount(uid, n) {
  n = Math.min(120, Math.max(0, Math.floor(Number(n) || 0))); if (!uid || n <= 0) return true;
  try {
    const cs = currentSeason(); if (cs.over) return true; const old = await raw(uid); const cur = seasonDoc(old, cs.id); await write(uid, { xp: (cur.xp || 0) + n });
    remember(uid, { ...cur, xp: (cur.xp || 0) + n });
    const level = Math.min(MAX_LEVEL, levelOf((cur.xp || 0) + n));
    if (levelSent.get(uid) !== level) { try { await firestore.collection('users').doc(uid).update({ passLevel: level }); levelSent.set(uid, level); } catch (e) { /* bản sao công khai: lỗi thì bỏ qua */ } }
    return true;
  } catch (e) { return false; }
}
// Quiz: +2 XP/câu đúng (tối đa 100/lượt) + thưởng COMBO (tối đa 60/lượt). Đi qua hàng đợi chung nên không đua ghi với các nguồn XP khác.
export async function addPassXp(uid, correct, comboBonus = 0) {
  const n = xpForRun(correct, comboBonus); if (!uid || n <= 0) return 0;
  return studyXp('quiz', n);
}
// Thần Mộc: cộng Túi xu / bùa vào ví trò chơi (cùng nơi Thẻ Vô Cực cấp quà) rồi đẩy lên matchBest/{uid}.
export function grantWallet(uid, g) {
  const w = readWallet(uid, localStorage);
  writeWallet(uid, localStorage, { ...w, coins: w.coins + (g.coins || 0), hints: w.hints + (g.hints || 0), removes: w.removes + (g.removes || 0) });
  try { pushMatchBest(firestore, FV(), uid, localStorage); } catch (e) {}
}
// Thần Mộc: trừ Túi xu để mua thuốc. Trả false (không trừ gì) nếu không đủ xu.
export function spendWallet(uid, n) {
  n = Math.max(0, Math.floor(Number(n) || 0)); const w = readWallet(uid, localStorage);
  if (!uid || n <= 0 || w.coins < n) return false;
  writeWallet(uid, localStorage, { ...w, coins: w.coins - n });
  try { pushMatchBest(firestore, FV(), uid, localStorage); } catch (e) {}
  return true;
}
export async function claimPending(uid) {
  const doc = await readPass(uid); if (!doc) throw new Error('Chưa đọc được dữ liệu Thẻ');
  const p = pendingPlan(doc, currentSeason().finale); if (!p.levels.length) return { levels: 0 };
  const cs = currentSeason(); const decor = Array.from(new Set([...(Array.isArray(doc.decor) ? doc.decor : []), ...p.decor, ...(p.finale ? [titleKey(cs.id)] : [])]));   // cấp 100: + DANH HIỆU của mùa (lưu cùng mảng decor)
  const pd = { claimed: p.claimed, decor, season: currentSeason().id, updatedAt: FV().serverTimestamp() };
  if (p.finale) { // cấp 100: cấp khung + chủ đề + âm thanh vào kho đồ (một batch cùng studyPass.claimed=100; rules ownerPassFinale đối chiếu)
    const uRef = firestore.collection('users').doc(uid); const us = await uRef.get(); const inv = Array.isArray(us.data() && us.data().inventory) ? us.data().inventory : [];
    const add = FINALE_ITEMS.filter(x => !inv.includes(x)); const b = firestore.batch();
    if (add.length === FINALE_ITEMS.length) b.update(uRef, { inventory: [...inv, ...add] });
    b.set(ref(uid), pd, { merge: true }); await b.commit();
    try { await uRef.update({ passTitle: cs.title || '' }); } catch (e) { /* bản sao công khai của danh hiệu: ghi riêng, lỗi thì bỏ qua (không ảnh hưởng batch đã duyệt bởi rules) */ }
  } else await ref(uid).set(pd, { merge: true });
  if (p.hints || p.removes || p.coins) { const w = readWallet(uid, localStorage); writeWallet(uid, localStorage, { ...w, hints: w.hints + p.hints, removes: w.removes + p.removes, coins: w.coins + p.coins }); try { pushMatchBest(firestore, FV(), uid, localStorage); } catch (e) {} }
  return { levels: p.levels.length, hints: p.hints, removes: p.removes, coins: p.coins, decor: p.decor, finale: p.finale };
}
// Mỗi lần nhận 1 cấp vượt trần: một batch gồm users (+Linh Thạch/Danh Vọng) và studyPass.over+1 (rules đối chiếu bằng getAfter).
export async function claimOver(uid) {
  const doc = await readPass(uid); if (!doc) throw new Error('Chưa đọc được dữ liệu Thẻ');
  if (overPending(doc) <= 0 || (doc.claimed || 0) < MAX_LEVEL && levelOf(doc.xp) >= MAX_LEVEL) return null;
  const r = rollOver(); const b = firestore.batch();
  b.update(firestore.collection('users').doc(uid), { [r.kind]: FV().increment(r.n) });
  b.set(ref(uid), { over: (doc.over || 0) + 1, season: currentSeason().id, updatedAt: FV().serverTimestamp() }, { merge: true });
  await b.commit(); return r;
}
export async function equipDecor(uid, id) { await write(uid, { equip: id || FV().delete() }); }
