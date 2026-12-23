// Rules cho nhật ký nghiên cứu: researchSnapshots (cộng dồn có trần) + activityLogs (create-only). Chạy: npm run test:rules (cần Java + firebase-tools).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, addDoc, increment, serverTimestamp } from 'firebase/firestore';

let env;
const db = (uid) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());
const today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tkbc', firestore: { rules: readFileSync(new URL('../../firestore.rules.hardened', import.meta.url), 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'admins/admin1'), {}); }); });

const snap = (uid, d, day = today()) => setDoc(doc(db(uid), 'researchSnapshots/' + day), { day, ...d }, { merge: true });
test('ALLOW: học viên cộng dồn giờ học hôm nay (≤900s, khớp tổng theo chế độ)', async () => {
  await assertSucceeds(snap('alice', { studySeconds: increment(300), secStudy: increment(300), activeUsers: increment(1) }));
  await assertSucceeds(snap('bob', { studySeconds: increment(600), secStudy: increment(200), secThienkieu: increment(400) }));
});
test('DENY: ghi ngày khác, vượt trần, lệch tổng, giảm số, tăng activeUsers >1, trường lạ, xoá', async () => {
  await assertFails(snap('alice', { studySeconds: increment(300), secStudy: increment(300) }, '2020-01-01'));
  await assertFails(snap('alice', { studySeconds: increment(901), secStudy: increment(901) }));
  await assertFails(snap('alice', { studySeconds: increment(300), secStudy: increment(100) }));
  await assertFails(snap('alice', { studySeconds: increment(-300), secStudy: increment(-300) }));
  await assertFails(snap('alice', { studySeconds: increment(60), secStudy: increment(60), activeUsers: increment(2) }));
  await assertFails(snap('alice', { studySeconds: increment(60), secStudy: increment(60), hack: 1 }));
  await assertSucceeds(snap('alice', { studySeconds: increment(60), secStudy: increment(60) }));
  await assertFails(deleteDoc(doc(db('alice'), 'researchSnapshots/' + today())));
  await assertFails(snap(null, { studySeconds: increment(60), secStudy: increment(60) }));
});
test('chỉ admin đọc researchSnapshots / activityLogs', async () => {
  await snap('alice', { studySeconds: increment(60), secStudy: increment(60) });
  await assertFails(getDoc(doc(db('alice'), 'researchSnapshots/' + today())));
  await assertSucceeds(getDoc(doc(db('admin1'), 'researchSnapshots/' + today())));
});
const ev = (o = {}) => ({ uidHash: 'HS-0A1B2C3D', mode: 'study', type: 'lesson_start', ts: serverTimestamp(), day: today(), ...o });
test('activityLogs: tạo hợp lệ; sai loại/chế độ/mã/ts/trường lạ bị chặn; không sửa/xoá', async () => {
  await assertSucceeds(addDoc(collection(db('alice'), 'activityLogs'), ev()));
  await assertFails(addDoc(collection(db('alice'), 'activityLogs'), ev({ type: 'cheat' })));
  await assertFails(addDoc(collection(db('alice'), 'activityLogs'), ev({ mode: 'x' })));
  await assertFails(addDoc(collection(db('alice'), 'activityLogs'), ev({ uidHash: 'alice' })));
  await assertFails(addDoc(collection(db('alice'), 'activityLogs'), ev({ ts: new Date(0) })));
  await assertFails(addDoc(collection(db('alice'), 'activityLogs'), ev({ email: 'a@b.c' })));
  await assertFails(addDoc(collection(db(null), 'activityLogs'), ev()));
  let id; await env.withSecurityRulesDisabled(async (c) => { const r = await addDoc(collection(c.firestore(), 'activityLogs'), ev()); id = r.id; });
  await assertFails(updateDoc(doc(db('alice'), 'activityLogs/' + id), { type: 'lesson_done' }));
  await assertFails(deleteDoc(doc(db('alice'), 'activityLogs/' + id)));
  await assertFails(getDoc(doc(db('alice'), 'activityLogs/' + id)));
  await assertSucceeds(getDoc(doc(db('admin1'), 'activityLogs/' + id)));
});
