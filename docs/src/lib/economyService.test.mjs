// Test firebaseDataService (mua, trang bị, thưởng/BXH, điểm danh/chuỗi) với Firestore giả CÓ ngữ nghĩa Transaction (đọc-trước-ghi, chạy lại khi tranh chấp).
// KHÔNG kiểm tra firestore.rules (xem tests/rules/economy.rules.test.mjs, cần Emulator).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FV, makeFake } from './fakeFirestore.mjs';
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: FV }), app: () => ({}) };
const { createDataService } = await import('./firebaseDataService.js');
const { createEconomyService } = await import('./economyDataService.js');
const T = (iso) => Date.parse(iso);
const NOON = T('2026-12-04T05:00:00Z');
const base = (extra = {}) => ({ name: 'alice', spirit: 1000, fame: 100, rank: 'refining', inventory: [], seasonScore: 0, seasonLessons: 0, streakCount: 0, lastPlayedDate: '', ...extra });
function setup(users = { u1: base() }, opts = {}) {
    let t = opts.now || NOON; let online = true; const fs = makeFake(() => t);
    Object.entries(users).forEach(([id, d]) => fs.setDoc('users/' + id, d));
    const mem = new Map(); const storage = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
    let n = 0; const common = { firestore: fs, FieldValue: FV, now: () => t, isOnline: () => online, timeoutMs: 800, newId: () => 'rid' + String(++n).padStart(8, '0') };
    const svc = createDataService({ ...common, storage }); const eco = createEconomyService(common);
    return { fs, svc, eco, rw: (id = 'u1') => fs.docs.get(`users/${id}/rewardState/daily`), u: (id = 'u1') => fs.docs.get('users/' + id), setNow: (x) => { t = x; }, setOnline: (v) => { online = v; fs.net = v; }, ledger: (id, uid = 'u1') => fs.docs.get(`users/${uid}/ledger/${id}`) };
}

test('MUA: một transaction trừ ĐÚNG giá + thêm món vào túi; đọc trước ghi', async () => {
    const e = setup(); const r = await e.svc.purchaseItem('u1', 'huyetma');
    assert.equal(r.price, 100); assert.equal(e.u().spirit, 900); assert.deepEqual(e.u().inventory, ['huyetma']);
    assert.equal(e.fs.commits, 1);
});
test('MUA: thiếu tiền / đã sở hữu / món lạ -> lỗi, KHÔNG thay đổi dữ liệu', async () => {
    const e = setup({ u1: base({ spirit: 99, inventory: ['luctruc'] }) }); const before = structuredClone(e.u());
    await assert.rejects(() => e.svc.purchaseItem('u1', 'huyetma'), /Không đủ Linh Thạch/);
    await assert.rejects(() => e.svc.purchaseItem('u1', 'luctruc'), /sở hữu/);
    await assert.rejects(() => e.svc.purchaseItem('u1', 'khong_co'), /không tồn tại/);
    assert.deepEqual(e.u(), before); assert.equal(e.fs.commits, 0);
});
test('MUA: tranh chấp (hai thao tác cùng lúc) -> transaction chạy lại, món không chồng chỉ được mua MỘT lần, trừ tiền một lần', async () => {
    const e = setup(); const rival = e.svc.purchaseItem('u1', 'huyetma'); // thao tác thứ hai chen vào ngay trước commit của thao tác đầu
    e.fs.hooks.beforeCommit = () => { const d = e.u(); e.fs.setDoc('users/u1', { ...d, spirit: d.spirit - 100, inventory: [...d.inventory, 'huyetma'] }); };
    await assert.rejects(() => rival, /sở hữu/);
    assert.equal(e.u().spirit, 900); assert.deepEqual(e.u().inventory, ['huyetma']); assert.ok(e.fs.txRuns >= 2, 'transaction được chạy lại với dữ liệu mới');
});
test('MUA: giới hạn bùa 3/ngày; sang ngày VN mới mua lại được; offline -> lỗi rõ, không ghi', async () => {
    const e = setup({ u1: base({ spirit: 100000 }) });
    for (let i = 0; i < 3; i++) await e.svc.purchaseItem('u1', 'tay_tuy_dan');
    await assert.rejects(() => e.svc.purchaseItem('u1', 'tay_tuy_dan'), /tối đa 3/);
    e.setNow(T('2026-12-04T17:05:00Z')); await e.svc.purchaseItem('u1', 'tay_tuy_dan'); assert.equal(e.u().dailyPurchases.date, '2026-12-05'); assert.equal(e.u().dailyPurchases.b.tay_tuy_dan, 1);
    const spiritBefore = e.u().spirit; e.setOnline(false);
    await assert.rejects(() => e.svc.purchaseItem('u1', 'luctruc'), { code: 'offline' }); assert.equal(e.u().spirit, spiritBefore);
    await assert.rejects(() => e.svc.purchaseItem('', 'luctruc'), { code: 'unauthenticated' });
});
test('TRANG BỊ/THÁO: chỉ đồ đang sở hữu; mua xong trang bị được; tháo về rỗng; không đụng túi đồ/số dư', async () => {
    const e = setup(); await assert.rejects(() => e.svc.equip('u1', 'frame', 'huyetma'), { code: 'invalid' });
    await e.svc.purchaseItem('u1', 'huyetma'); await e.svc.purchaseItem('u1', 'nc_cyan').catch(() => {});
    const r = await e.svc.equip('u1', 'frame', 'huyetma'); assert.deepEqual([r.field, r.value, r.queued], ['frame', 'huyetma', false]); assert.equal(e.u().frame, 'huyetma');
    await assert.rejects(() => e.svc.equip('u1', 'nameFrame', 'huyetma'), { code: 'invalid' }); assert.equal(e.u().nameFrame, undefined);
    await e.svc.equip('u1', 'frame', ''); assert.equal(e.u().frame, ''); assert.deepEqual(e.u().inventory, ['huyetma']); assert.equal(e.u().spirit, 900);
});
test('TRANG BỊ: màu tên/hào quang/âm thanh ghi đúng giá trị; mua sfx rồi trang bị được', async () => {
    const e = setup({ u1: base({ spirit: 20000, inventory: ['nc_cyan', 'pa_gold', 'sfx_chime'] }) });
    await e.svc.equip('u1', 'nameColor', 'nc_cyan'); await e.svc.equip('u1', 'aura', 'pa_gold'); await e.svc.equip('u1', 'sfx', 'chime');
    assert.deepEqual([e.u().nameColor, e.u().aura, e.u().sfxPack], ['#00ffff', 'aura-gold', 'chime']); await e.svc.equip('u1', 'sfx', ''); assert.equal(e.u().sfxPack, 'default');
});
test('BÙA + ĐỘT PHÁ: kích hoạt tiêu 1 bùa & đặt hạn; đột phá trừ LT/DV đúng, tuần tự', async () => {
    const e = setup({ u1: base({ spirit: 5000, inventory: ['linh_tu_phu', 'linh_tu_phu', 'x2_card'] }) });
    await e.eco.activateBuff('u1', 'linh_tu_phu', 'ab000001'); assert.deepEqual(e.u().inventory, ['linh_tu_phu', 'x2_card']); assert.equal(e.u().buffs.linh_tu_phu, NOON + 24 * 3600e3);
    await e.eco.activateBuff('u1', 'x2_card', 'ab000002'); assert.equal(e.u().x2BoostExpiresAt, NOON + 2 * 3600e3); assert.deepEqual(e.u().inventory, ['linh_tu_phu']);
    await assert.rejects(() => e.eco.activateBuff('u1', 'x2_card', 'ab000003'), /chưa sở hữu/);
    await e.eco.buyRank('u1', 'foundation', 'rk000001'); assert.deepEqual([e.u().rank, e.u().spirit, e.u().fame], ['foundation', 4500, 200]);
    await assert.rejects(() => e.eco.buyRank('u1', 'nascent', 'rk000002'), /kế tiếp/);
});
test('THƯỞNG + BXH + CHUỖI: một lượt Vượt Ải ghi spirit/fame/điểm mùa/buổi học/chuỗi cùng lúc; cùng mã phiên không nhận 2 lần', async () => {
    const e = setup(); const r = await e.eco.claimQuizReward('u1', { correct: 10, total: 10 }, 'sess0001');
    assert.deepEqual([r.stones, r.fame, r.season, r.streakCount], [500, 50, 15, 1]);
    assert.deepEqual([e.u().spirit, e.u().fame, e.u().seasonScore, e.u().seasonLessons, e.u().streakCount, e.u().lastPlayedDate], [1500, 150, 15, 1, 1, '2026-12-04']);
    assert.equal(e.rw().spirit, 500); assert.equal(e.ledger('quiz_sess0001').type, 'quiz');
    const dup = await e.eco.claimQuizReward('u1', { correct: 10, total: 10 }, 'sess0001'); assert.equal(dup.replay, true); assert.equal(e.u().spirit, 1500);
    await e.eco.claimQuizReward('u1', { correct: 5, total: 5 }, 'sess0002'); assert.equal(e.u().streakCount, 1, 'cùng ngày VN: chuỗi không tăng thêm'); assert.equal(e.u().seasonLessons, 2);
    e.setNow(T('2026-12-04T17:10:00Z')); await e.eco.claimQuizReward('u1', { correct: 3, total: 3 }, 'sess0003'); assert.deepEqual([e.u().streakCount, e.u().lastPlayedDate], [2, '2026-12-05']);
});
test('THƯỞNG: trần/ngày được áp dụng; dữ liệu phi lý bị từ chối và không ghi gì', async () => {
    const e = setup(); e.fs.setDoc('users/u1/rewardState/daily', { date: '2026-12-04', spirit: 29950, fame: 0, season: 0, exam: 0 });
    const r = await e.eco.claimQuizReward('u1', { correct: 10, total: 10 }, 'sess0010'); assert.equal(r.stones, 50); assert.equal(e.rw().spirit, 30000);
    const snap = structuredClone(e.u()); await assert.rejects(() => e.eco.claimQuizReward('u1', { correct: 99, total: 10 }, 'sess0011'), /không hợp lệ/); assert.deepEqual(e.u(), snap);
});
test('ĐIỂM DANH ĐỨT -> KHÔI PHỤC -> HỌC NỐI CHUỖI (luồng đầy đủ, lưu Firestore)', async () => {
    const e = setup({ u1: base({ streakCount: 12, lastPlayedDate: '2026-11-30', spirit: 1000 }) });
    await e.eco.restoreStreak('u1', 'spirit', 'rs000001'); assert.deepEqual([e.u().spirit, e.u().lastPlayedDate, e.u().streakCount], [760, '2026-12-03', 12]);
    await assert.rejects(() => e.eco.restoreStreak('u1', 'spirit', 'rs000002'), /không cần/);
    await e.eco.claimQuizReward('u1', { correct: 2, total: 2 }, 'sess0020'); assert.equal(e.u().streakCount, 13);
});
test('KHÔI PHỤC CHUỖI bằng học: đặt cờ chờ, lượt học kế tiếp nối chuỗi và XÓA cờ; bỏ chuỗi -> về 0', async () => {
    const e = setup({ u1: base({ streakCount: 7, lastPlayedDate: '2026-11-25' }), u2: base({ streakCount: 7, lastPlayedDate: '2026-11-25' }) });
    await e.eco.restoreStreak('u1', 'study', 'rs000003'); assert.equal(e.u().streakRestorePending, true);
    await e.eco.claimQuizReward('u1', { correct: 1, total: 4 }, 'sess0021'); assert.equal(e.u().streakCount, 8); assert.equal('streakRestorePending' in e.u(), false);
    await e.eco.restoreStreak('u2', 'dismiss', 'rs000004'); assert.equal(e.u('u2').streakCount, 0);
});
test('ĐIỂM DANH 5 PHÚT: +1 đúng một lần/ngày VN; chuỗi đứt hoặc đang chờ "học để khôi phục" thì KHÔNG tự nối', async () => {
    const e = setup({ u1: base({ streakCount: 4, lastPlayedDate: '2026-12-03' }), u2: base({ streakCount: 7, lastPlayedDate: '2026-11-25' }) });
    await e.eco.tickStreak('u1'); assert.deepEqual([e.u().streakCount, e.u().lastPlayedDate], [5, '2026-12-04']);
    await e.eco.tickStreak('u1'); assert.equal(e.u().streakCount, 5);
    assert.equal((await e.eco.tickStreak('u2')).skipped, 'broken');
    await e.eco.restoreStreak('u2', 'study', 'rs000009');
    assert.equal((await e.eco.tickStreak('u2')).skipped, 'pending'); assert.deepEqual([e.u('u2').streakCount, e.u('u2').streakRestorePending], [7, true]);
    await e.eco.claimQuizReward('u2', { correct: 1, total: 2 }, 'sess0030'); assert.equal(e.u('u2').streakCount, 8); assert.equal('streakRestorePending' in e.u('u2'), false);
});
test('THƯỞNG VIDEO: một lần cho mỗi link; ải ôn video + SRS chống nhận lặp theo requestId', async () => {
    const e = setup(); const a = await e.eco.claimVideoReward('u1', 'https://youtu.be/abc'); assert.equal(a.spirit, 100); assert.equal(e.u().spirit, 1100);
    const b = await e.eco.claimVideoReward('u1', 'https://youtu.be/abc'); assert.equal(b.already, true); assert.equal(e.u().spirit, 1100);
    await e.eco.claimVideoReward('u1', 'https://youtu.be/xyz'); assert.equal(e.u().spirit, 1200);
    await e.eco.claimVideoQuizRound('u1', { spirit: 150, fame: 50 }, 'vq000001'); await e.eco.claimVideoQuizRound('u1', { spirit: 150, fame: 50 }, 'vq000001'); assert.equal(e.u().spirit, 1350); assert.equal(e.u().fame, 150);
    await e.eco.claimSrsReward('u1', { spirit: 900000, fame: 900000 }, 'sr000001'); assert.equal(e.rw().spirit, 30000, 'trần/ngày chặn thưởng khổng lồ'); assert.equal(e.rw().fame, 1500);
});
test('BXH: đọc điểm THẬT từ Firestore, đồng bộ giữa tài khoản: A học xong thì B thấy điểm mới & thứ hạng đổi', async () => {
    const e = setup({ a: base({ name: 'a', seasonScore: 40, seasonLessons: 4, fame: 10 }), b: base({ name: 'b', seasonScore: 30, seasonLessons: 4, fame: 500 }), c: base({ name: 'c', seasonScore: 99, seasonLessons: 1 }), d: base({ name: 'd', seasonScore: 0, seasonLessons: 9 }) });
    assert.deepEqual((await e.eco.getLeaderboard()).map(u => u.uid), ['a', 'b']);
    await e.eco.claimQuizReward('b', { correct: 20, total: 20 }, 'sessb001'); // b +25 điểm mùa
    const rows = await e.eco.getLeaderboard(); assert.deepEqual(rows.map(u => [u.uid, u.seasonScore]), [['b', 55], ['a', 40]]);
    const fame = await e.eco.getLeaderboard({ kind: 'fame', limit: 2 }); assert.equal(fame.length, 2); assert.equal(fame[0].uid, 'b'); // b có 500 Danh Vọng (cao nhất)
    e.setOnline(false); await assert.rejects(() => e.eco.getLeaderboard(), { code: 'offline' });
});
test('KIẾN TRÚC: service có đủ đường giao dịch trực tiếp, vẫn KHÔNG có đổi tên tốn phí (còn ở Cloud Functions)', async () => {
    const e = setup(); for (const k of ['purchaseItem', 'equip']) assert.equal(typeof e.svc[k], 'function', k);
    for (const k of ['activateBuff', 'buyRank', 'claimQuizReward', 'claimVideoReward', 'restoreStreak', 'getLeaderboard', 'onLeaderboard']) assert.equal(typeof e.eco[k], 'function', k);
    assert.equal(e.svc.renameUser, undefined); assert.equal(e.eco.renameUser, undefined);
});
