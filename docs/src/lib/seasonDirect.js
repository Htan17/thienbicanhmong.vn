// CHỐT MÙA GIẢI GHI THẲNG FIRESTORE (không cần Cloud Function finalizeSeason/finalizeGuildSeason).
// Cách làm: khi đồng hồ hết giờ, client ĐẦU TIÊN phát hiện sẽ chốt bằng 1 transaction: chụp bảng xếp hạng -> seasonResults/{nextResetCũ}
// và đẩy meta/season.nextReset lên (transaction + rules đảm bảo chỉ 1 người thắng). Mỗi người sau đó TỰ nhận thưởng + reset điểm của mình
// (claimSeason) — rules `ownerSeasonClaim` chỉ cho cộng đúng số trong bảng đã chốt. Giới hạn đã biết: bảng chụp do client tính (xem CHANGELOG).
import { SEASON_DURATION, GUILD_SEASON_DURATION } from '../config/constants.js';
import { seasonRewardFor, LB_MIN_LESSONS } from '../config/gameData.js';
export const GUILD_TIERS = [5000, 3000, 1000];
let busy = false;

// Bảng thưởng: users đủ điều kiện, tối đa 300, thứ hạng i -> seasonRewardFor(i). Hàm thuần (có test).
export function buildSeasonResults(docs) {
  const r = {};
  docs.filter((d) => (d.seasonScore || 0) > 0 && (d.seasonLessons || 0) >= LB_MIN_LESSONS)
    .sort((a, b) => (b.seasonScore || 0) - (a.seasonScore || 0)).slice(0, 300)
    .forEach((d, i) => { const w = seasonRewardFor(i); r[d.uid] = { s: w.s, f: w.f, k: i + 1 }; });
  return r;
}
export function buildGuildAwards(guilds) {
  return guilds.map((g) => ({ id: g.id, level: g.level || 1, exp: g.exp || 0 })).sort((a, b) => (b.level - a.level) || (b.exp - a.exp)).slice(0, 3).map((g, i) => ({ id: g.id, add: GUILD_TIERS[i] }));
}

export async function tickSeason(firestore) {
  if (busy) return 'busy'; busy = true;
  try {
    const mRef = firestore.doc('meta/season'); const m = await mRef.get(); const now = Date.now(); const nr = Number(m.exists && m.data().nextReset);
    if (!(nr > 0)) { await mRef.set({ nextReset: now + SEASON_DURATION }); return 'init'; }
    if (now < nr) return 'wait';
    const snap = await firestore.collection('users').where('seasonScore', '>', 0).orderBy('seasonScore', 'desc').limit(600).get();
    const r = buildSeasonResults(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
    await firestore.runTransaction(async (tx) => {
      const c = await tx.get(mRef); if (Number(c.data().nextReset) !== nr) throw Object.assign(new Error('raced'), { code: 'aborted' });
      tx.set(firestore.doc('seasonResults/' + nr), { r, at: now });
      tx.update(mRef, { nextReset: Math.max(now, nr) + SEASON_DURATION });
    });
    return 'finalized';
  } catch (e) { return (e && e.code === 'aborted') ? 'raced' : 'error:' + ((e && e.code) || (e && e.message)); } finally { busy = false; }
}

export async function tickGuildSeason(firestore) {
  try {
    const mRef = firestore.doc('meta/guildSeason'); const m = await mRef.get(); const now = Date.now(); const nr = Number(m.exists && m.data().nextReset);
    if (!(nr > 0)) { await mRef.set({ nextReset: now + GUILD_SEASON_DURATION }); return 'init'; }
    if (now < nr) return 'wait';
    const gs = await firestore.collection('guilds').get(); const awards = buildGuildAwards(gs.docs.map((d) => ({ id: d.id, ...d.data() })));
    await firestore.runTransaction(async (tx) => {
      const c = await tx.get(mRef); if (Number(c.data().nextReset) !== nr) throw Object.assign(new Error('raced'), { code: 'aborted' });
      const snaps = await Promise.all(awards.map((a) => tx.get(firestore.doc('guilds/' + a.id))));
      snaps.forEach((sn, i) => { if (sn.exists) tx.update(sn.ref, { exp: (sn.data().exp || 0) + awards[i].add }); });
      tx.update(mRef, { nextReset: Math.max(now, nr) + GUILD_SEASON_DURATION });
    });
    return 'finalized';
  } catch (e) { return 'error:' + ((e && e.code) || (e && e.message)); }
}

// Xem bảng thưởng mùa mới nhất của CHÍNH MÌNH mà KHÔNG ghi gì. status: 'none' (chưa chốt mùa nào / chưa có hồ sơ) | 'claimed' (đã nhận rồi)
// | 'pending' (có thể nhận; me = {s,f,k} hoặc null nếu không có trong bảng) | 'error' (code = mã lỗi Firestore, vd permission-denied).
export async function peekSeasonClaim(firestore, uid) {
  try {
    if (!uid) return { status: 'none' };
    const q = await firestore.collection('seasonResults').orderBy('at', 'desc').limit(1).get(); if (q.empty) return { status: 'none' };
    const d = q.docs[0]; const key = Number(d.id); const u = await firestore.doc('users/' + uid).get(); if (!u.exists) return { status: 'none' };
    if (!(key > (Number(u.data().seasonClaimed) || 0))) return { status: 'claimed', key };
    return { status: 'pending', key, me: (d.data().r || {})[uid] || null };
  } catch (e) { return { status: 'error', code: (e && e.code) || 'unknown', message: (e && e.message) || '' }; }
}

// Nhận thưởng + reset điểm mùa của CHÍNH MÌNH theo bảng đã chốt mới nhất, trả kết quả CHI TIẾT để giao diện báo cho người dùng:
// { ok, status: 'none'|'claimed'|'rewarded'|'marked'|'error', rank, s, f, code }. 'marked' = mùa đã chốt nhưng bạn không có tên trong bảng thưởng.
// Rules `ownerSeasonClaim` BẮT BUỘC seasonScore/seasonLessons về 0 sau khi nhận (kể cả khi không có thưởng) nên cả 2 nhánh đều reset điểm mùa.
export async function claimSeasonDetailed(firestore, FV, uid) {
  const p = await peekSeasonClaim(firestore, uid);
  if (p.status === 'error') return { ok: false, status: 'error', code: p.code, message: p.message };
  if (p.status !== 'pending') return { ok: true, status: p.status };
  try {
    const uRef = firestore.doc('users/' + uid);
    if (!p.me) { await uRef.update({ seasonClaimed: p.key, seasonScore: 0, seasonLessons: 0 }); return { ok: true, status: 'marked' }; }
    await uRef.update({ seasonClaimed: p.key, seasonScore: 0, seasonLessons: 0, spirit: FV.increment(p.me.s), fame: FV.increment(p.me.f || 0) });
    return { ok: true, status: 'rewarded', rank: p.me.k, s: p.me.s, f: p.me.f || 0 };
  } catch (e) { return { ok: false, status: 'error', code: (e && e.code) || 'unknown', message: (e && e.message) || '' }; }
}

// Bản cũ (tự nhận ngầm lúc mở app): trả {rank,s,f} nếu có thưởng, ngược lại null. Lỗi được ghi console để còn truy vết thay vì nuốt im.
export async function claimSeason(firestore, FV, uid) {
  const r = await claimSeasonDetailed(firestore, FV, uid);
  if (r.status === 'error' && typeof console !== 'undefined') console.warn('[season] nhận thưởng lỗi:', r.code, r.message);
  return r.status === 'rewarded' ? { rank: r.rank, s: r.s, f: r.f } : null;
}
