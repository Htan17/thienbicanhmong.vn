// Gửi thông báo đẩy (FCM) khi app người nhận đang đóng — chạy trên Vercel, không cần gói Blaze của Firebase.
// Máy khách gọi SAU KHI đã ghi users/{uid}/notifications/{nid} (rules validNotif đã kiểm sự kiện có thật).
// Biến môi trường: FIREBASE_SERVICE_ACCOUNT (JSON khoá dịch vụ, BÍ MẬT), ALLOWED_ORIGIN (vd https://htan17.github.io).
import admin from 'firebase-admin';
import PUSH from '../lib/push.cjs';

const MAX_PER_HOUR = 20;
function app() {
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  return admin;
}
const ID = /^[A-Za-z0-9_-]{1,200}$/;

export async function handle(req, res, sdk) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || 'https://htan17.github.io');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  const { uid, nid } = req.body || {};
  if (!token || !ID.test(uid || '') || !ID.test(nid || '')) return res.status(400).json({ error: 'input' });
  const a = sdk || app();
  let caller;
  try { caller = (await a.auth().verifyIdToken(token)).uid; } catch (e) { return res.status(401).json({ error: 'auth' }); }
  const db = a.firestore();
  const snap = await db.doc(`users/${uid}/notifications/${nid}`).get();
  const n = snap.exists ? snap.data() : null;
  if (!n || !n.data || n.data.actorUid !== caller) return res.status(403).json({ error: 'not-yours' });

  const ps = await db.doc(`users/${uid}/preferences/notifications`).get();
  // Không có hàng đợi/cron ở đây: trong khung giờ nhận thì gửi ngay, ngoài khung giờ thì bỏ (tin vẫn nằm trong app).
  if (PUSH.flushDecision(ps.exists ? ps.data() : null, n.group, Date.now()).action !== 'send') return res.status(200).json({ sent: 0, reason: 'prefs' });

  // Mỗi (người nhận, loại, người gây ra) chỉ đẩy 1 lần mỗi giờ, và tối đa MAX_PER_HOUR tin tới một người.
  const ref = db.doc(`users/${uid}/serverState/rate_push`);
  const ok = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const now = Date.now(), d = s.exists ? s.data() : {};
    const log = (Array.isArray(d.log) ? d.log : []).filter((x) => now - x.at < 3600e3);
    if (log.length >= MAX_PER_HOUR || log.some((x) => x.nid === nid)) return false;
    tx.set(ref, { log: [...log, { nid, at: now }] }); return true;
  });
  if (!ok) return res.status(200).json({ sent: 0, reason: 'rate' });

  const devs = (await db.collection(`users/${uid}/devices`).limit(10).get()).docs
    .filter((d) => d.data().active !== false && String(d.data().token || '').length > 20);
  if (!devs.length) return res.status(200).json({ sent: 0, reason: 'no-device' });
  const r = await a.messaging().sendEachForMulticast({
    tokens: devs.map((d) => d.data().token),
    data: { title: String(n.title || '').slice(0, 120), body: String(n.body || '').slice(0, 240), route: 'NOTIFICATIONS', tag: ('n_' + nid).slice(0, 80) },
    webpush: { headers: { Urgency: 'high', TTL: '86400' } },
  });
  await Promise.all(r.responses.map((x, i) => (!x.success && PUSH.isDeadToken(x.error && x.error.code)) ? devs[i].ref.delete().catch(() => {}) : null));
  return res.status(200).json({ sent: r.successCount });
}
export default (req, res) => handle(req, res);
