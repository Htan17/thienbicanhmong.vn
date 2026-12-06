// Test Rules của firebaseDataService (mua/trang bị/tiến độ/cài đặt) trên firestore.rules ĐANG DEPLOY.
// TRẠNG THÁI: ĐÃ VIẾT, CHƯA CHẠY (môi trường soạn thảo không có emulator/mạng). Chạy: npm run test:rules (cần Java + firebase-tools).
// Chạy trước khi deploy rules. Nếu có test fail, KHÔNG deploy.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, arrayUnion } from 'firebase/firestore';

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

test('MUA: giá đúng (huyetma=100) thành công', async () => { await assertSucceeds(updateDoc(A(), { spirit: 900, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'huyetma'] })); });
test('MUA: trừ thiếu tiền (gian lận giá) bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 950, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'huyetma'] })); });
test('MUA: không trừ tiền bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 1000, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'huyetma'] })); });
test('MUA: thêm 2 món cùng lúc bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 800, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'huyetma', 'cuuu'] })); });
test('MUA: vật phẩm không có trong bảng giá bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 0, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'vip_free'] })); });
test('MUA: mua trùng vật phẩm không xếp chồng được bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 950, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'luctruc'] })); });
test('MUA: xoá/đổi món cũ trong kho bị chặn', async () => { await assertFails(updateDoc(A(), { spirit: 900, inventory: ['nc_cyan', 'luctruc', 'sfx_chime', 'pa_gold', 'huyetma'] })); });
test('MUA: không đủ tiền (spirit âm) bị chặn', async () => { await assertSucceeds(env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice', { spirit: 10, inventory: [] })))); await assertFails(updateDoc(A(), { spirit: -40, inventory: ['luctruc'] })); });
test('MUA buff: giá 1500 > số dư 1000 bị chặn; x2/buff sai ngày bị chặn', async () => {
  await assertFails(updateDoc(A(), { spirit: -500, inventory: ['luctruc', 'nc_cyan', 'sfx_chime', 'pa_gold', 'linh_tu_phu'], dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } }));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice', { spirit: 9000, inventory: [] })));
  await assertFails(updateDoc(A(), { spirit: 7500, inventory: ['linh_tu_phu'], dailyPurchases: { date: '2000-01-01', count: 0, x2: 0, b: { linh_tu_phu: 1 } } }));
  await assertSucceeds(updateDoc(A(), { spirit: 7500, inventory: ['linh_tu_phu'], dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } }));
});
test('MUA buff lần thứ 4 trong ngày bị chặn', async () => {
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'users/alice'), starter('alice', { spirit: 9000, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: { linh_tu_phu: 3 } } })));
  await assertFails(updateDoc(A(), { spirit: 7500, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: vnToday(), count: 0, x2: 0, b: { linh_tu_phu: 4 } } }));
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
