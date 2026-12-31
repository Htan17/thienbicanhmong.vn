// Rules đang deploy: kết bạn / mời Tông môn, chống bơm Công Trạng, trần thưởng mùa. Chạy: npm run test:rules (cần Java + firebase-tools).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, writeBatch, serverTimestamp, arrayUnion, arrayRemove, increment } from 'firebase/firestore';

let env; const db = (uid) => env.authenticatedContext(uid).firestore();
const user = (name, extra = {}) => ({ name, spirit: 1000, fame: 100, seasonScore: 5, seasonLessons: 3, inventory: [], friends: [], requests: [], guild: null, ...extra });
const guild = { name: 'Gate', level: 1, members: ['alice', 'carol'], leader: 'alice', guildId: '123456', notice: 'hi', exp: 100 };
const past = Date.now() - 1000;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tkbc', firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    await setDoc(doc(f, 'users/alice'), user('alice', { guild: 'Gate' }));
    await setDoc(doc(f, 'users/bob'), user('bob'));
    await setDoc(doc(f, 'users/carol'), user('carol', { guild: 'Gate' }));
    await setDoc(doc(f, 'guilds/Gate'), guild);
    await setDoc(doc(f, 'meta/guildSeason'), { nextReset: past });
  });
});
const g = (who) => doc(db(who), 'guilds/Gate');

test('kết bạn: gửi lời mời rồi chấp nhận (tạo 2 bên + xoá lời mời)', async () => {
  await assertSucceeds(setDoc(doc(db('bob'), 'users/alice/friendRequests/bob'), { fromUid: 'bob', fromName: 'bob', type: 'friend', createdAt: serverTimestamp() }));
  const a = db('alice'); const w = writeBatch(a);
  w.set(doc(a, 'users/alice/friends/bob'), { since: serverTimestamp() });
  w.set(doc(a, 'users/bob/friends/alice'), { since: serverTimestamp() });
  w.delete(doc(a, 'users/alice/friendRequests/bob'));
  await assertSucceeds(w.commit());
});
test('mời Tông môn: chỉ Bang Chủ', async () => {
  const inv = (who, name) => setDoc(doc(db(who), 'users/bob/guildInvites/Gate'), { fromUid: who, fromName: name, guildId: 'Gate', createdAt: serverTimestamp() });
  await assertFails(inv('carol', 'carol'));
  await assertSucceeds(inv('alice', 'alice'));
});
test('người lạ không ghi đè được requests/friends/guild của người khác', async () => {
  await assertFails(updateDoc(doc(db('bob'), 'users/carol'), { requests: [{ x: 1 }] }));
  await assertFails(updateDoc(doc(db('bob'), 'users/carol'), { friends: ['bob'] }));
  await assertFails(updateDoc(doc(db('bob'), 'users/carol'), { guild: null }));
  await assertSucceeds(updateDoc(doc(db('alice'), 'users/carol'), { guild: null }));
});
test('Công Trạng: không tự đặt được', async () => {
  await assertFails(updateDoc(g('alice'), { exp: 1000000 }));
  await assertFails(updateDoc(g('bob'), { exp: increment(5000) }));
  await assertFails(updateDoc(g('carol'), { exp: 0 }));
  await assertFails(setDoc(doc(db('bob'), 'guilds/Rich'), { ...guild, name: 'Rich', leader: 'bob', members: ['bob'], exp: 1e9 }));
  await assertSucceeds(setDoc(doc(db('bob'), 'guilds/Mine'), { ...guild, name: 'Mine', leader: 'bob', members: ['bob'], exp: 0 }));
});
test('Công Trạng hợp lệ: thành viên học bài, Bang Chủ chi, chốt mùa', async () => {
  await assertSucceeds(updateDoc(g('carol'), { exp: increment(20) }));
  await assertSucceeds(updateDoc(g('alice'), { exp: increment(-100) }));
  const b = db('bob'); const w = writeBatch(b);
  w.update(doc(b, 'guilds/Gate'), { exp: increment(5000) });
  w.set(doc(b, 'meta/guildSeason'), { nextReset: Date.now() + 86400000 });
  await assertSucceeds(w.commit());
});
test('thành viên: chỉ tự vào / tự rời; Bang Chủ trục xuất, nâng 1 cấp', async () => {
  await assertFails(updateDoc(g('bob'), { members: [] }));
  await assertSucceeds(updateDoc(g('bob'), { members: arrayUnion('bob') }));
  await assertSucceeds(updateDoc(g('bob'), { members: arrayRemove('bob') }));
  await assertFails(updateDoc(g('alice'), { level: 5 }));
  await assertSucceeds(updateDoc(g('alice'), { level: 2 }));
  await assertSucceeds(updateDoc(g('alice'), { members: arrayRemove('carol') }));
});
test('thưởng mùa: bảng bị bơm quá trần thì không nhận được', async () => {
  const claim = (key, s, f) => updateDoc(doc(db('bob'), 'users/bob'), { seasonClaimed: key, seasonScore: 0, seasonLessons: 0, spirit: increment(s), fame: increment(f) });
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'seasonResults/1'), { r: { bob: { s: 999999, f: 0, k: 1 } }, at: 1 });
    await setDoc(doc(c.firestore(), 'seasonResults/2'), { r: { bob: { s: 3000, f: 80, k: 1 } }, at: 2 });
  });
  await assertFails(claim(1, 999999, 0));
  await assertSucceeds(claim(2, 3000, 80));
});
