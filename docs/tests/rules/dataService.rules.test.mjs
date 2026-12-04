// Test Rules của firebaseDataService (trang bị/tiến độ/cài đặt/đặt tên lần đầu) và việc CHẶN client tự mua/đổi tên tốn phí, trên firestore.rules ĐANG DEPLOY.
// Chạy: npm run test:rules (cần Java + firebase-tools).
// Chạy trước khi deploy rules. Nếu có test fail, KHÔNG deploy.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, arrayUnion, writeBatch, getDocs, collection } from 'firebase/firestore';

let env; const db = (uid) => env.authenticatedContext(uid).firestore();
const vnToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const starter = (name, extra = {}) => ({ name, spirit: 1000, fame: 100, seasonScore: 0, seasonLessons: 0, streakCount: 0, lastPlayedDate: '', library: [], videoNotes: [], inventory: [], friends: [], requests: [], guild: null, gameId: '12345678', lastActive: 1, photo: 'x', rank: 'refining', bio: 'hi', ...extra });
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tkbc', firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore();
    await setDoc(doc(f, 'users/alice'), starter('alice', { inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold'], spirit: 1000 }));
    await setDoc(doc(f, 'users/bob'), starter('bob'));
  });
});
const A = () => doc(db('alice'), 'users/alice');

const INV = ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold'];
// KIẾN TRÚC: mua vật phẩm CHỈ qua Cloud Function purchaseItem (Admin SDK bỏ qua Rules). Mọi cách client tự ghi spirit/inventory/dailyPurchases đều phải bị chặn,
// kể cả khi "giá đúng" — vì Rules không còn nhánh mua nào.
test('MUA bởi client: dù giá đúng (huyetma=100) cũng BỊ CHẶN (chỉ Cloud Function được mua)', async () => { await assertFails(updateDoc(A(), { spirit: 900, inventory: [...INV, 'huyetma'] })); });
test('MUA bởi client: trừ thiếu / không trừ / thêm 2 món / món lạ / mua trùng đều bị chặn', async () => {
  await assertFails(updateDoc(A(), { spirit: 950, inventory: [...INV, 'huyetma'] }));
  await assertFails(updateDoc(A(), { spirit: 1000, inventory: [...INV, 'huyetma'] }));
  await assertFails(updateDoc(A(), { spirit: 800, inventory: [...INV, 'huyetma', 'cuuu'] }));
  await assertFails(updateDoc(A(), { spirit: 0, inventory: [...INV, 'vip_free'] }));
  await assertFails(updateDoc(A(), { spirit: 950, inventory: [...INV, 'luctruc'] }));
});
test('MUA bởi client: arrayUnion vào kho / ghi dailyPurchases / buff bị chặn', async () => {
  await assertFails(updateDoc(A(), { inventory: arrayUnion('mathan') }));
  await assertFails(updateDoc(A(), { dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: {} } }));
  await assertFails(updateDoc(A(), { spirit: 500, inventory: [...INV, 'linh_tu_phu'], dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } }));
});

test('CHỐNG GIAN LẬN: chủ tự cộng spirit/fame/inventory/rank/buffs/name bị chặn', async () => {
  await assertFails(updateDoc(A(), { spirit: 999999 }));
  await assertFails(updateDoc(A(), { fame: 99999 }));
  await assertFails(updateDoc(A(), { inventory: arrayUnion('mathan') }));
  await assertFails(updateDoc(A(), { rank: 'sangthe' }));
  await assertFails(updateDoc(A(), { 'buffs.linh_tu_phu': 9999999999999 }));
  await assertFails(updateDoc(A(), { x2BoostExpiresAt: 9999999999999 }));
  await assertFails(updateDoc(A(), { usedCodes: [] }));
  await assertFails(updateDoc(A(), { name: 'freerename' }));
});
test('CHỐNG GIAN LẬN: người khác không tăng được tiền của bạn (đã bỏ nhánh cũ)', async () => { await assertFails(updateDoc(doc(db('bob'), 'users/alice'), { spirit: 1500 })); });
test('Hồ sơ: tạo giàu bị chặn, tạo khởi điểm được; xoá hồ sơ bị chặn', async () => {
  await assertFails(setDoc(doc(db('carol'), 'users/carol'), starter('carol', { spirit: 1e9 })));
  await assertFails(setDoc(doc(db('carol'), 'users/carol'), starter('carol', { spirit: 500, inventory: ['mathan'] })));
  await assertSucceeds(setDoc(doc(db('carol'), 'users/carol'), starter('carol', { spirit: 500 })));
  await assertFails(deleteDoc(doc(db('alice'), 'users/alice')));
});
test('Tiến độ/hồ sơ cá nhân vẫn ghi được', async () => {
  await assertSucceeds(updateDoc(A(), { library: [{ id: 1, title: 't' }], videoNotes: [], bio: 'hello', photo: 'p', theme: 'dark', uiMode: 'study', studySeconds: 5, lastActive: 2, examPath: { x: 1 } }));
});
test('TRANG BỊ: đang sở hữu được; chưa sở hữu bị chặn; tháo được; ghi 2 ô một lúc bị chặn', async () => {
  await assertSucceeds(updateDoc(A(), { frame: 'luctruc' }));
  await assertFails(updateDoc(A(), { frame: 'mathan' }));
  await assertSucceeds(updateDoc(A(), { nameColor: '#00ffff' }));
  await assertFails(updateDoc(A(), { nameColor: '#ff00ff' }));
  await assertSucceeds(updateDoc(A(), { aura: 'aura-gold' }));
  await assertFails(updateDoc(A(), { aura: 'aura-chaos' }));
  await assertSucceeds(updateDoc(A(), { sfxPack: 'chime' }));
  await assertFails(updateDoc(A(), { sfxPack: 'thunder' }));
  await assertSucceeds(updateDoc(A(), { sfxPack: 'default' }));
  await assertSucceeds(updateDoc(A(), { frame: '' }));
  await assertFails(updateDoc(A(), { frame: 'luctruc', nameFrame: 'nf_tongsu' }));
});
test('Cài đặt: preferences có updatedAt hợp lệ; khóa lạ bị chặn; người khác không ghi được', async () => {
  const P = (uid, id) => doc(db(uid), `users/alice/preferences/${id}`);
  const n = { enabled: true, inApp: true, push: false, mode: 'smart', groups: {}, quiet: {}, updatedAt: Date.now() };
  await assertSucceeds(setDoc(P('alice', 'notifications'), n));
  await assertFails(setDoc(P('alice', 'notifications'), { ...n, evil: 1 }));
  await assertFails(setDoc(P('alice', 'notifications'), { ...n, updatedAt: 'x' }));
  await assertSucceeds(setDoc(P('alice', 'personal'), { learning: {}, ui: {}, privacy: {}, updatedAt: Date.now() }));
  await assertFails(setDoc(P('bob', 'personal'), { learning: {}, ui: {}, privacy: {} }));
});

// ===== ĐẶT TÊN LẦN ĐẦU / ĐỔI TÊN (usernames/{name}) =====
const batchName = (uid, name, userFields, { reserve = true, as = uid } = {}) => { const f = db(uid); const b = writeBatch(f); if (reserve) b.set(doc(f, 'usernames/' + name), { uid: as }); b.update(doc(f, 'users/' + uid), userFields); return b.commit(); };
test('TÊN lần đầu: đặt chỗ + name + nameSetup cùng batch thành công, không đụng tiền', async () => { await assertSucceeds(batchName('alice', 'minhanh', { name: 'minhanh', nameSetup: true })); });
test('TÊN lần đầu: giữ nguyên tên (chỉ nameSetup) thành công; đổi tên mà KHÔNG đặt chỗ bị chặn', async () => {
  await assertSucceeds(updateDoc(A(), { nameSetup: true }));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice')));
  await assertFails(batchName('alice', 'minhanh', { name: 'minhanh', nameSetup: true }, { reserve: false }));
});
test('TÊN lần đầu: chỉ 1 lần (nameSetup đã true thì đổi tên miễn phí bị chặn); client không tự hạ nameSetup về false', async () => {
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice', { nameSetup: true })));
  await assertFails(batchName('alice', 'khacten', { name: 'khacten', nameSetup: true }));
  await assertFails(updateDoc(A(), { nameSetup: false }));
});
test('TÊN: tên sai định dạng / kèm tiền khác / đặt chỗ hộ người khác bị chặn', async () => {
  await assertFails(batchName('alice', 'Minh Anh', { name: 'Minh Anh', nameSetup: true }));
  await assertFails(batchName('alice', 'minhanh', { name: 'minhanh', nameSetup: true, spirit: 99999 }));
  await assertFails(batchName('alice', 'minhanh', { name: 'minhanh', nameSetup: true }, { as: 'bob' }));
});
test('TÊN: đặt chỗ lẻ (không đổi hồ sơ) để chiếm tên bị chặn; không liệt kê được usernames; không xoá chỗ của người khác', async () => {
  await assertFails(setDoc(doc(db('alice'), 'usernames/datten'), { uid: 'alice' }));
  await assertFails(getDocs(collection(db('alice'), 'usernames')));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'usernames/cuaBob'.toLowerCase()), { uid: 'bob' }));
  await assertFails(deleteDoc(doc(db('alice'), 'usernames/cuabob')));
  await assertSucceeds(deleteDoc(doc(db('bob'), 'usernames/cuabob')));
});
test('ĐỔI TÊN tốn phí bởi client BỊ CHẶN (chỉ Cloud Function renameUser): dù trừ đúng 1000 LT + 100 DV và đã đặt chỗ tên', async () => {
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice', { nameSetup: true, spirit: 1500, fame: 150 })));
  await assertFails(batchName('alice', 'moi12345', { name: 'moi12345', spirit: 500, fame: 50 }));
  await assertFails(batchName('alice', 'moi12345', { name: 'moi12345' })); // đổi tên không trả phí
});
