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

// Nhận thưởng + reset điểm mùa của CHÍNH MÌNH theo bảng đã chốt mới nhất. Trả {rank,s,f} nếu có thưởng.
export async function claimSeason(firestore, FV, uid) {
  try {
    const q = await firestore.collection('seasonResults').orderBy('at', 'desc').limit(1).get(); if (q.empty) return null;
    const d = q.docs[0]; const key = Number(d.id); const uRef = firestore.doc('users/' + uid); const u = await uRef.get(); if (!u.exists) return null;
    const claimed = Number(u.data().seasonClaimed) || 0; if (!(key > claimed)) return null;
    const me = (d.data().r || {})[uid];
    if (!me) { await uRef.update({ seasonClaimed: key }); return null; }   // không có trong bảng: chỉ đánh dấu (không động tới điểm mùa mới)
    await uRef.update({ seasonClaimed: key, seasonScore: 0, seasonLessons: 0, spirit: FV.increment(me.s), fame: FV.increment(me.f || 0) });
    return { rank: me.k, s: me.s, f: me.f || 0 };
  } catch (e) { return null; }
}
