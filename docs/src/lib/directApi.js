// GHI DỮ LIỆU TRỰC TIẾP VÀO FIRESTORE (không qua Cloud Functions). Cùng chữ ký với serverApi.js để thay thế từng hàm.
// Bảo vệ nằm ở firestore.rules (ownerSetName / ownerRename / ownerGacha / ownerRedeem + usernames + giftCodes).
// Tệp functions/ vẫn giữ nguyên (không xóa), chỉ không còn được gọi cho các thao tác dưới đây.
import { firestore } from '../config/firebase.js';

import { guildPerkCost, guildUpgradePlan, guildJoinPlan, guildKickPlan, guildTransferPlan, guildDissolvePlan, isGuildLeader, GUILD_OFFERS, GUILD_CREATE_COST, GUILD_LEAVE_FINE } from './guildPlans.js';
import { NAME_RE, GACHA_COST, RENAME_SPIRIT, RENAME_FAME, gachaOutcome } from './directRules.js';
export { NAME_RE, GACHA_COST, RENAME_SPIRIT, RENAME_FAME, gachaOutcome };
const err = (code, message) => Object.assign(new Error(message), { code });
const FV = () => firebase.firestore.FieldValue;
const me = () => { const u = firebase.auth().currentUser; if (!u) throw err('unauthenticated', 'Cần đăng nhập'); return u.uid; };
const wrap = (e) => {
  if (e && e.code === 'permission-denied') return err('permission-denied', 'Máy chủ từ chối thao tác này (quy tắc bảo mật). Hãy chắc chắn đã deploy firestore.rules mới.');
  if (e && /unavailable|network|offline/i.test(String(e.code) + String(e.message))) return err('unavailable', 'Không kết nối được Firestore. Kiểm tra mạng rồi thử lại.');
  return e;
};
const run = (fn) => firestore.runTransaction(fn).catch((e) => { throw wrap(e); });
const rnd = () => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); } };

export async function nameTaken(name, uid) { const q = await firestore.collection('users').where('name', '==', name).limit(1).get(); return !q.empty && q.docs[0].id !== uid; }
// Chiếm usernames/{name} và nhả tên cũ của chính mình (trong transaction, đọc trước ghi sau)
async function claimName(tx, uid, user, name) {
  const nRef = firestore.doc('usernames/' + name); const n = await tx.get(nRef);
  if (n.exists && n.data().uid !== uid) throw err('failed-precondition', 'Đạo hiệu đã tồn tại');
  const oldRef = user.name && user.name !== name ? firestore.doc('usernames/' + user.name) : null; const old = oldRef ? await tx.get(oldRef) : null;
  return () => { if (!n.exists) tx.set(nRef, { uid }); if (old && old.exists && old.data().uid === uid) tx.delete(oldRef); };
}

export const setInitialName = async (name = '') => {
  const uid = me(); const raw = String(name || '').trim().toLowerCase();
  if (raw && !NAME_RE.test(raw)) throw err('invalid-argument', 'Đạo hiệu chỉ gồm chữ không dấu/số, 3–30 ký tự');
  if (raw && await nameTaken(raw, uid)) throw err('failed-precondition', 'Đạo hiệu đã tồn tại');
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ'); const user = u.data();
    if (user.nameSetup === true) throw err('failed-precondition', 'Bạn đã đặt tên lần đầu rồi (đổi tiếp sẽ mất phí ở Hồ sơ)');
    if (!raw) { tx.update(uRef, { nameSetup: true }); return { name: user.name || '' }; }
    const commit = await claimName(tx, uid, user, raw); commit();
    tx.update(uRef, { name: raw, nameSetup: true }); return { name: raw };
  });
};
export const renameUser = async (name) => {
  const uid = me(); const raw = String(name || '').trim().toLowerCase();
  if (!NAME_RE.test(raw)) throw err('invalid-argument', 'Đạo hiệu chỉ gồm chữ không dấu/số, 3–30 ký tự');
  if (await nameTaken(raw, uid)) throw err('failed-precondition', 'Đạo hiệu đã tồn tại');
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ'); const user = u.data();
    if (user.name === raw) throw err('failed-precondition', 'Đây đã là Đạo hiệu hiện tại');
    if ((user.spirit || 0) < RENAME_SPIRIT || (user.fame || 0) < RENAME_FAME) throw err('failed-precondition', 'Không đủ 1000 Linh Thạch & 100 Danh Vọng');
    const commit = await claimName(tx, uid, user, raw); commit();
    tx.update(uRef, { name: raw, spirit: (user.spirit || 0) - RENAME_SPIRIT, fame: (user.fame || 0) - RENAME_FAME }); return { name: raw };
  });
};
export const rollGacha = async () => {
  const uid = me();
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ'); const user = u.data();
    if ((user.spirit || 0) < GACHA_COST) throw err('failed-precondition', 'Không đủ ' + GACHA_COST + ' Linh Thạch');
    const inv = Array.isArray(user.inventory) ? user.inventory : [];
    const o = gachaOutcome(rnd(), inv.includes('x2_card'));
    const upd = { spirit: (user.spirit || 0) + o.spirit - GACHA_COST };
    if (o.fame) upd.fame = (user.fame || 0) + o.fame;
    if (o.x2) upd.inventory = [...inv, 'x2_card'];
    tx.update(uRef, upd); return { text: o.text, spirit: o.spirit - GACHA_COST, fame: o.fame, x2: o.x2 };
  });
};
export const redeemGiftCode = async (code) => {
  const uid = me(); const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,40}$/.test(c)) throw err('invalid-argument', 'Mã không hợp lệ');
  return run(async (tx) => {
    const cRef = firestore.doc('giftCodes/' + c), uRef = firestore.doc('users/' + uid);
    const [g, u] = await Promise.all([tx.get(cRef), tx.get(uRef)]);
    if (!g.exists || g.data().disabled) throw err('not-found', 'Mã không hợp lệ');
    const d = g.data(); if (d.expiresAt && Date.now() > d.expiresAt) throw err('failed-precondition', 'Mã đã hết hạn');
    if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ'); const user = u.data(); const used = Array.isArray(user.usedCodes) ? user.usedCodes : [];
    if (used.includes(c)) throw err('already-exists', 'Đã dùng mã này');
    const s = d.s || 0, f = d.f || 0, uses = d.uses || 0; if (d.maxUses != null && uses >= d.maxUses) throw err('failed-precondition', 'Mã đã hết lượt');
    tx.update(uRef, { spirit: (user.spirit || 0) + s, fame: (user.fame || 0) + f, usedCodes: [...used, c] });
    tx.update(cRef, { uses: uses + 1 }); return { s, f };
  });
};

// ===== Tông Môn: ghi thẳng Firestore (cùng chữ ký serverApi.js). Quyền Bang Chủ lấy từ guilds/{tên}.leader trong transaction. =====
// Rules: guilds (Bang Chủ sửa; thành viên chỉ members/exp), users.guild (đặt null để trục xuất), ownerGuildPay (chỉ TRỪ spirit), ownerGuildExchange.
const planErr = (p) => err(p.code || 'failed-precondition', p.error);
const guildNameOf = (v) => { const s = String(v || '').replace(/[\/\.\#\$\[\]]/g, '').trim(); if (!s || s.length > 30) throw err('invalid-argument', 'Tên Tông môn không hợp lệ'); return s; };
const myGuild = (user) => 'guilds/' + (user.guild || '_');
export const createGuild = async (name) => {
  const uid = me(); const gn = guildNameOf(name);
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid), gRef = firestore.doc('guilds/' + gn); const [u, g] = await Promise.all([tx.get(uRef), tx.get(gRef)]);
    if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ'); if (g.exists) throw err('failed-precondition', 'Tên Tông môn đã tồn tại');
    if (u.data().guild) throw err('failed-precondition', 'Đã ở trong một Tông môn'); if ((u.data().spirit || 0) < GUILD_CREATE_COST) throw err('failed-precondition', 'Không đủ ' + GUILD_CREATE_COST + ' Linh Thạch');
    const guildId = String(Math.floor(100000 + rnd() * 900000));
    tx.set(gRef, { name: gn, level: 1, members: [uid], leader: uid, guildId, notice: 'Chào mừng đến với tông môn!', exp: 0 });
    tx.update(uRef, { spirit: (u.data().spirit || 0) - GUILD_CREATE_COST, guild: gn });
    return { guildId, name: gn };
  });
};
export const joinGuild = async (guild, inviteId = null) => {
  const uid = me(); const key = String(guild || '').trim(); if (!key || key.length > 40 || /\//.test(key)) throw err('invalid-argument', 'Mã hoặc tên Tông môn không hợp lệ');
  let gName = null; const byName = await firestore.doc('guilds/' + key).get().catch((e) => { throw wrap(e); });
  if (byName.exists) gName = key; else { const q = await firestore.collection('guilds').where('guildId', '==', key).limit(1).get().catch((e) => { throw wrap(e); }); if (!q.empty) gName = q.docs[0].id; }
  if (!gName) throw err('not-found', 'Không tìm thấy Tông môn');
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid), gRef = firestore.doc('guilds/' + gName); const [u, g] = await Promise.all([tx.get(uRef), tx.get(gRef)]);
    if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const plan = guildJoinPlan(g.exists ? g.data() : null, uid, u.data().guild); if (plan.error) throw planErr(plan);
    tx.update(gRef, { members: plan.members });
    const upd = { guild: gName }; if (inviteId != null) upd.requests = (u.data().requests || []).filter((r) => String(r && r.id) !== String(inviteId));
    tx.update(uRef, upd); tx.delete(firestore.doc('users/' + uid + '/guildInvites/' + gName)); return { joined: gName }; // dọn chiếu thư đã dùng
  });
};
export const leaveGuild = async () => {
  const uid = me();
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const name = u.data().guild; if (!name) throw err('failed-precondition', 'Không ở trong Tông môn nào');
    if ((u.data().spirit || 0) < GUILD_LEAVE_FINE) throw err('failed-precondition', 'Không đủ tài sản để nộp phạt ' + GUILD_LEAVE_FINE + ' Linh Thạch');
    const gRef = firestore.doc('guilds/' + name); const g = await tx.get(gRef);
    if (g.exists) { const rest = (g.data().members || []).filter((m) => m !== uid); if (!rest.length) tx.delete(gRef); else tx.update(gRef, { members: rest, leader: isGuildLeader(g.data(), uid, u.data().name) ? rest[0] : g.data().leader }); }
    tx.update(uRef, { spirit: (u.data().spirit || 0) - GUILD_LEAVE_FINE, guild: null }); return { left: name };
  });
};
export const kickGuildMember = async (targetUid) => {
  const uid = me(); const t = String(targetUid || ''); if (!t || /\//.test(t)) throw err('invalid-argument', 'Người nhận không hợp lệ');
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid), tRef = firestore.doc('users/' + t); const [u, tu] = await Promise.all([tx.get(uRef), tx.get(tRef)]); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef);
    const plan = guildKickPlan(g.exists ? g.data() : null, uid, u.data().name, t); if (plan.error) throw planErr(plan);
    tx.update(gRef, { members: plan.members }); if (tu.exists && tu.data().guild === gRef.id) tx.update(tRef, { guild: null }); return { kicked: t };
  });
};
export const transferGuildLeader = async (targetUid) => {
  const uid = me(); const t = String(targetUid || ''); if (!t || /\//.test(t)) throw err('invalid-argument', 'Người nhận không hợp lệ');
  return run(async (tx) => {
    const u = await tx.get(firestore.doc('users/' + uid)); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef);
    const plan = guildTransferPlan(g.exists ? g.data() : null, uid, u.data().name, t); if (plan.error) throw planErr(plan);
    tx.update(gRef, { leader: plan.leader }); return { leader: plan.leader };
  });
};
export const dissolveGuild = async () => {
  const uid = me();
  return run(async (tx) => {
    const u = await tx.get(firestore.doc('users/' + uid)); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef);
    const plan = guildDissolvePlan(g.exists ? g.data() : null, uid, u.data().name); if (plan.error) throw planErr(plan);
    const refs = plan.members.map((m) => firestore.doc('users/' + m)); const ms = await Promise.all(refs.map((r) => tx.get(r)));
    ms.forEach((m) => { if (m.exists && m.data().guild === gRef.id) tx.update(m.ref, { guild: null }); });
    tx.delete(gRef); return { dissolved: gRef.id };
  });
};
export const upgradeGuild = async () => {
  const uid = me();
  return run(async (tx) => {
    const u = await tx.get(firestore.doc('users/' + uid)); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef); if (!g.exists) throw err('failed-precondition', 'Tông môn không tồn tại');
    if (!isGuildLeader(g.data(), uid, u.data().name)) throw err('permission-denied', 'Chỉ Bang Chủ mới có quyền này');
    const ms = await Promise.all((g.data().members || []).slice(0, 50).map((m) => tx.get(firestore.doc('users/' + m))));
    const plan = guildUpgradePlan(g.data(), ms.map((m) => (m.exists ? m.data().rank : null))); if (plan.error) throw err('failed-precondition', plan.error);
    tx.update(gRef, { level: plan.level }); return { level: plan.level };
  });
};
export const buyGuildPerk = async (perkType, value) => {
  const uid = me(); const v = typeof value === 'string' ? value.slice(0, 40) : null; if (v === null) throw err('invalid-argument', 'value');
  const cost = guildPerkCost(String(perkType || ''), v); if (cost.error) throw err('invalid-argument', cost.error);
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef); if (!g.exists) throw err('failed-precondition', 'Tông môn không tồn tại');
    if (!isGuildLeader(g.data(), uid, u.data().name)) throw err('permission-denied', 'Chỉ Bang Chủ mới có quyền này');
    if ((cost.spirit || 0) > (u.data().spirit || 0)) throw err('failed-precondition', 'Không đủ Linh Thạch');
    if ((cost.exp || 0) > (g.data().exp || 0)) throw err('failed-precondition', 'Tông môn không đủ Công Trạng');
    const gUpd = { [perkType]: v }; if (cost.exp) gUpd.exp = FV().increment(-cost.exp);
    tx.update(gRef, gUpd); if (cost.spirit) tx.update(uRef, { spirit: (u.data().spirit || 0) - cost.spirit });
    return { perkType, value: v };
  });
};
export const exchangeGuildExp = async (offerId) => {
  const uid = me(); const o = Object.prototype.hasOwnProperty.call(GUILD_OFFERS, offerId) ? GUILD_OFFERS[offerId] : null; if (!o) throw err('invalid-argument', 'Phần thưởng không tồn tại');
  return run(async (tx) => {
    const uRef = firestore.doc('users/' + uid); const u = await tx.get(uRef); if (!u.exists) throw err('failed-precondition', 'Chưa có hồ sơ');
    const gRef = firestore.doc(myGuild(u.data())); const g = await tx.get(gRef); if (!g.exists) throw err('failed-precondition', 'Tông môn không tồn tại');
    if (!isGuildLeader(g.data(), uid, u.data().name)) throw err('permission-denied', 'Chỉ Bang Chủ mới có quyền này');
    if ((g.data().exp || 0) < o.cost) throw err('failed-precondition', 'Tông môn không đủ Công Trạng');
    const inv = Array.isArray(u.data().inventory) ? u.data().inventory : []; const sp = u.data().spirit || 0; const upd = {}; let note = '';
    if (o.type === 'spirit') upd.spirit = sp + o.value; else if (o.type === 'x2') upd.inventory = [...inv, 'x2_card', 'x2_card'];
    else if (inv.includes(o.value)) { upd.spirit = sp + 2000; note = 'duplicate_refund'; } else upd.inventory = [...inv, o.value];
    tx.update(gRef, { exp: (g.data().exp || 0) - o.cost }); tx.update(uRef, upd); return { offerId, note };
  });
};
