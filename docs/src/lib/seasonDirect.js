// CHỐT MÙA GIẢI GHI THẲNG FIRESTORE (không cần Cloud Function finalizeSeason/finalizeGuildSeason).
// Cách làm: khi đồng hồ hết giờ, client ĐẦU TIÊN phát hiện sẽ chốt bằng 1 transaction: chụp bảng xếp hạng -> seasonResults/{nextResetCũ}
// và đẩy meta/season.nextReset lên (transaction + rules đảm bảo chỉ 1 người thắng). Mỗi người sau đó TỰ nhận thưởng + reset điểm của mình
// (claimSeason) — rules `ownerSeasonClaim` chỉ cho cộng đúng số trong bảng đã chốt. Giới hạn đã biết: bảng chụp do client tính (xem CHANGELOG).
import { SEASON_DURATION, GUILD_SEASON_DURATION } from '../config/constants.js';
import { seasonRewardFor, LB_MIN_LESSONS } from '../config/gameData.js';
export const GUILD_TIERS = [5000, 3000, 1000];
let busy = false;

// Bảng thưởng: users đủ điều kiện, tối đa 300, thứ hạng i -> seasonRewardFor(i). Hàm thuần (có test).
export const isStaleSeason = (u, lastKey) => (Number(u.seasonClaimed) || 0) < lastKey;
export async function latestSeasonKey(fs) {
  const q = await fs.collection('seasonResults').orderBy('at', 'desc').limit(1).get(); return q.empty ? 0 : Number(q.docs[0].id);
}
export function buildSeasonResults(docs, lastKey = 0) {
  const r = {};
  docs.filter((d) => (d.seasonScore || 0) > 0 && (d.seasonLessons || 0) >= LB_MIN_LESSONS && !isStaleSeason(d, lastKey))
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
    const r = buildSeasonResults(snap.docs.map((d) => ({ uid: d.id, ...d.data() })), await latestSeasonKey(firestore));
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
    // Đọc bảng thưởng và hồ sơ CÙNG LÚC (trước đây nối tiếp nhau: chậm gấp đôi trên mạng yếu)
    const uq = firestore.doc('users/' + uid).get(); uq.catch(() => {});
    // Hỏi 1 mùa mới nhất trước; chỉ khi còn thưởng chưa nhận mới tải 3 mùa (mỗi bảng tới 300 dòng).
    const results = () => firestore.collection('seasonResults').orderBy('at', 'desc');
    const last = await results().limit(1).get(); if (last.empty) return { status: 'none' };
    const key = Number(last.docs[0].id); const u = await uq; if (!u.exists) return { status: 'none' };
    if (!(key > (Number(u.data().seasonClaimed) || 0))) return { status: 'claimed', key };
    const done = Number(u.data().seasonClaimed) || 0;
    const q = await results().limit(3).get();
    const list = q.docs.map((x) => ({ key: Number(x.id), me: (x.data().r || {})[uid] || null })).filter((x) => x.key > done).reverse();
    const won = list.filter((x) => x.me).map((x) => x.me);
    const me = won.length ? { s: won.reduce((t, w) => t + w.s, 0), f: won.reduce((t, w) => t + (w.f || 0), 0), k: won[won.length - 1].k } : null;
    return { status: 'pending', key, me, list };
  } catch (e) { return { status: 'error', code: (e && e.code) || 'unknown', message: (e && e.message) || '' }; }
}

// Nhận thưởng + reset điểm mùa của CHÍNH MÌNH theo bảng đã chốt mới nhất, trả kết quả CHI TIẾT để giao diện báo cho người dùng:
// { ok, status: 'none'|'claimed'|'rewarded'|'marked'|'queued'|'error', rank, s, f, code }. 'marked' = mùa đã chốt nhưng bạn không có tên trong bảng thưởng.
// Rules `ownerSeasonClaim` BẮT BUỘC seasonScore/seasonLessons về 0 sau khi nhận (kể cả khi không có thưởng) nên cả 2 nhánh đều reset điểm mùa.
export const CLAIM_TIMEOUT_MS = 8000;
const inflight = new Map(); // uid -> Promise: nút bấm và lần tự nhận cùng lúc dùng CHUNG một lượt, không ghi đôi
export function claimSeasonDetailed(firestore, FV, uid, timeoutMs = CLAIM_TIMEOUT_MS) {
  let p = inflight.get(uid);
  if (!p) { p = claimOnce(firestore, FV, uid, timeoutMs).finally(() => inflight.delete(uid)); inflight.set(uid, p); }
  return p;
}
// Mạng yếu: Firestore đã ghi vào hàng đợi cục bộ và sẽ tự gửi, nhưng Promise chỉ xong khi máy chủ trả lời -> không để nút quay mãi.
const withTimeout = (pr, ms) => new Promise((ok, no) => { const t = setTimeout(() => ok('queued'), ms); pr.then(() => { clearTimeout(t); ok('done'); }, (e) => { clearTimeout(t); no(e); }); });
async function claimOnce(firestore, FV, uid, timeoutMs) {
  const p = await peekSeasonClaim(firestore, uid);
  if (p.status === 'error') return { ok: false, status: 'error', code: p.code, message: p.message };
  if (p.status !== 'pending') return { ok: true, status: p.status };
  try {
    const uRef = firestore.doc('users/' + uid);
    let sent = 'done';
    for (const it of p.list) {
      const patch = { seasonClaimed: it.key, seasonScore: 0, seasonLessons: 0 };
      if (it.me) { patch.spirit = FV.increment(it.me.s); patch.fame = FV.increment(it.me.f || 0); }
      if ((await withTimeout(uRef.update(patch), timeoutMs)) === 'queued') sent = 'queued';
    }
    const got = p.me ? { rank: p.me.k, s: p.me.s, f: p.me.f || 0 } : {};
    if (sent === 'queued') return { ok: true, status: 'queued', ...got };
    return p.me ? { ok: true, status: 'rewarded', ...got } : { ok: true, status: 'marked' };
  } catch (e) {
    // Máy khác vừa nhận trước đó thì Rules từ chối: đó không phải lỗi.
    if (e && e.code === 'permission-denied' && (await peekSeasonClaim(firestore, uid)).status === 'claimed') return { ok: true, status: 'claimed' };
    return { ok: false, status: 'error', code: (e && e.code) || 'unknown', message: (e && e.message) || '' };
  }
}

// Bản cũ (tự nhận ngầm lúc mở app): trả {rank,s,f} nếu có thưởng, ngược lại null. Lỗi được ghi console để còn truy vết thay vì nuốt im.
export async function claimSeason(firestore, FV, uid) {
  const r = await claimSeasonDetailed(firestore, FV, uid);
  if (r.status === 'error' && typeof console !== 'undefined') console.warn('[season] nhận thưởng lỗi:', r.code, r.message);
  return r.status === 'rewarded' ? { rank: r.rank, s: r.s, f: r.f } : null;
}
