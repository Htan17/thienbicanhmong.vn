// GHI DỮ LIỆU TRỰC TIẾP VÀO FIRESTORE (không qua Cloud Functions). Cùng chữ ký với serverApi.js để thay thế từng hàm.
// Bảo vệ nằm ở firestore.rules (ownerSetName / ownerRename / ownerGacha / ownerRedeem + usernames + giftCodes).
// Tệp functions/ vẫn giữ nguyên (không xóa), chỉ không còn được gọi cho các thao tác dưới đây.
import { firestore } from '../config/firebase.js';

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

async function nameTaken(name, uid) { const q = await firestore.collection('users').where('name', '==', name).limit(1).get(); return !q.empty && q.docs[0].id !== uid; }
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
