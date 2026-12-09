// Test firestore.rules cho các giao dịch kinh tế xử lý TRỰC TIẾP từ client (mua, bùa, đột phá, trang bị, thưởng/BXH, điểm danh/khôi phục chuỗi, ledger).
// Chạy: npm run test:rules (cần Java + firebase-tools; Emulator Firestore). Chạy trên firestore.rules ĐANG DEPLOY.
// QUAN TRỌNG: file này viết trong môi trường KHÔNG có mạng/Emulator nên CHƯA ĐƯỢC CHẠY THẬT lần nào — hãy chạy `npm run test:rules` trước khi deploy rules.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection, serverTimestamp, deleteField, writeBatch } from 'firebase/firestore';
import { vnDate, vnYesterday } from '../../src/lib/economyPlans.js';

let env; const db = (uid) => env.authenticatedContext(uid).firestore();
const now = () => Date.now(); const today = () => vnDate(now()); const yesterday = () => vnYesterday(now()); const longAgo = () => vnDate(now() - 10 * 86400e3);
const starter = (name, extra = {}) => ({ name, spirit: 1000, fame: 100, seasonScore: 0, seasonLessons: 0, streakCount: 0, lastPlayedDate: '', library: [], videoNotes: [], inventory: [], friends: [], requests: [], guild: null, gameId: '12345678', lastActive: 1, photo: 'x', rank: 'refining', bio: 'hi', ...extra });
const seed = async (alice = {}) => env.withSecurityRulesDisabled(async (ctx) => { const f = ctx.firestore(); await setDoc(doc(f, 'users/alice'), starter('alice', alice)); await setDoc(doc(f, 'users/bob'), starter('bob', { seasonScore: 77, seasonLessons: 5 })); });
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tkbc', firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(); });
const A = () => doc(db('alice'), 'users/alice'); const B = () => doc(db('bob'), 'users/alice');
const setAlice = async (data) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'users/alice'), starter('alice', data)));

// ---------------- MUA ----------------
test('MUA: đúng giá + đúng 1 món cuối túi -> được; sai giá, thêm 2 món, món lạ, mua trùng, tráo túi, số dư âm -> bị chặn', async () => {
    await setAlice({ spirit: 1000, inventory: ['luctruc'] });
    await assertFails(updateDoc(A(), { spirit: 950, inventory: ['luctruc', 'huyetma'] }));            // trừ thiếu
    await assertFails(updateDoc(A(), { spirit: 850, inventory: ['luctruc', 'huyetma'] }));            // trừ thừa (không cho "tặng")
    await assertFails(updateDoc(A(), { spirit: 1000, inventory: ['luctruc', 'huyetma'] }));           // không trừ
    await assertFails(updateDoc(A(), { spirit: 800, inventory: ['luctruc', 'huyetma', 'cuuu'] }));    // 2 món một lần
    await assertFails(updateDoc(A(), { spirit: 0, inventory: ['luctruc', 'vip_free'] }));             // món không có trong bảng giá
    await assertFails(updateDoc(A(), { spirit: 950, inventory: ['luctruc', 'luctruc'] }));            // mua trùng đồ không chồng
    await assertFails(updateDoc(A(), { spirit: 900, inventory: ['huyetma', 'luctruc'] }));            // tráo thứ tự / không giữ nguyên phần đã có
    await assertFails(updateDoc(A(), { spirit: 900, inventory: ['mathan'] }));                        // thay cả túi
    await assertFails(updateDoc(A(), { spirit: 900, inventory: ['luctruc', 'huyetma'], rank: 'sangthe' })); // kèm trường khác
    await assertSucceeds(updateDoc(A(), { spirit: 900, inventory: ['luctruc', 'huyetma'] }));
});
test('MUA: số dư không đủ bị chặn (không cho âm); người khác không mua hộ được', async () => {
    await setAlice({ spirit: 99, inventory: [] }); await assertFails(updateDoc(A(), { spirit: -1, inventory: ['huyetma'] }));
    await setAlice({ spirit: 1000, inventory: [] }); await assertFails(updateDoc(B(), { spirit: 900, inventory: ['huyetma'] }));
});
test('MUA bùa: bắt buộc cập nhật dailyPurchases đúng ngày VN; tối đa 3/loại/ngày; Bùa Nhân Đôi 2/ngày', async () => {
    await setAlice({ spirit: 50000, inventory: [] });
    await assertFails(updateDoc(A(), { spirit: 48500, inventory: ['linh_tu_phu'] }));                                                           // thiếu dailyPurchases
    await assertFails(updateDoc(A(), { spirit: 48500, inventory: ['linh_tu_phu'], dailyPurchases: { date: yesterday(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } })); // sai ngày
    await assertFails(updateDoc(A(), { spirit: 48500, inventory: ['linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 0 } } }));    // không tăng bộ đếm
    await assertSucceeds(updateDoc(A(), { spirit: 48500, inventory: ['linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } }));
    await assertSucceeds(updateDoc(A(), { spirit: 47000, inventory: ['linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 2 } } }));
    await assertSucceeds(updateDoc(A(), { spirit: 45500, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 3 } } }));
    await assertFails(updateDoc(A(), { spirit: 44000, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 4 } } }));
    await assertFails(updateDoc(A(), { spirit: 44000, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 1 } } })); // hạ bộ đếm để lách
    await assertFails(updateDoc(A(), { spirit: 42500, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu', 'danh_vong_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 0, danh_vong_phu: 1 } } })); // xóa bộ đếm loại khác
    await assertSucceeds(updateDoc(A(), { spirit: 44300, inventory: ['linh_tu_phu', 'linh_tu_phu', 'linh_tu_phu', 'danh_vong_phu'], dailyPurchases: { date: today(), count: 0, x2: 0, b: { linh_tu_phu: 3, danh_vong_phu: 1 } } }));
});
test('MUA Bùa Nhân Đôi: tối đa 2/ngày; ghi dailyPurchases cho đồ thường (không giới hạn) bị chặn', async () => {
    await setAlice({ spirit: 50000, inventory: [] });
    await assertSucceeds(updateDoc(A(), { spirit: 47000, inventory: ['x2_card'], dailyPurchases: { date: today(), count: 0, x2: 1, b: {} } }));
    await assertSucceeds(updateDoc(A(), { spirit: 44000, inventory: ['x2_card', 'x2_card'], dailyPurchases: { date: today(), count: 0, x2: 2, b: {} } }));
    await assertFails(updateDoc(A(), { spirit: 41000, inventory: ['x2_card', 'x2_card', 'x2_card'], dailyPurchases: { date: today(), count: 0, x2: 3, b: {} } }));
    await setAlice({ spirit: 1000, inventory: [] });
    await assertFails(updateDoc(A(), { spirit: 900, inventory: ['huyetma'], dailyPurchases: { date: today(), count: 5, x2: 0, b: {} } }));
});
test('Tự cộng/ghi thẳng trường kinh tế vẫn bị chặn (arrayUnion, spirit, rank, buffs, dailyReward, streak...)', async () => {
    await assertFails(updateDoc(A(), { spirit: 999999 })); await assertFails(updateDoc(A(), { fame: 99999 })); await assertFails(updateDoc(A(), { rank: 'sangthe' }));
    await assertFails(updateDoc(A(), { 'buffs.linh_tu_phu': 9999999999999 })); await assertFails(updateDoc(A(), { x2BoostExpiresAt: 9999999999999 }));
    await assertFails(updateDoc(A(), { streakCount: 999 })); await assertFails(updateDoc(A(), { seasonScore: 99999 }));
    await assertFails(updateDoc(A(), { examPathTitles: ['ept_1'] })); await assertFails(updateDoc(B(), { spirit: 1500 }));
});
// ---------------- TRANG BỊ ----------------
test('TRANG BỊ/THÁO: chỉ đồ ĐANG SỞ HỮU, đúng ô, mỗi lần 1 ô; tháo được; không sửa được túi đồ/số dư qua đường này', async () => {
    await setAlice({ inventory: ['huyetma', 'nc_cyan', 'sfx_chime'] });
    await assertSucceeds(updateDoc(A(), { frame: 'huyetma' })); await assertSucceeds(updateDoc(A(), { nameColor: '#00ffff' })); await assertSucceeds(updateDoc(A(), { sfxPack: 'chime' })); await assertSucceeds(updateDoc(A(), { frame: '' }));
    await assertFails(updateDoc(A(), { frame: 'mathan' })); await assertFails(updateDoc(A(), { nameFrame: 'huyetma' })); await assertFails(updateDoc(A(), { nameColor: '#ff00ff' }));
    await assertFails(updateDoc(A(), { frame: 'huyetma', nameColor: '#00ffff' })); await assertFails(updateDoc(A(), { frame: 'huyetma', spirit: 5000 })); await assertFails(updateDoc(B(), { frame: 'huyetma' }));
});
// ---------------- BÙA ----------------
test('KÍCH HOẠT BÙA: tiêu đúng 1 bản + hạn không quá 24h/48h; không tiêu / tiêu đồ khác / kéo dài lố bị chặn', async () => {
    await setAlice({ inventory: ['luctruc', 'linh_tu_phu', 'linh_tu_phu'] }); const t = now();
    await assertFails(updateDoc(A(), { inventory: ['luctruc', 'linh_tu_phu', 'linh_tu_phu'], buffs: { linh_tu_phu: t + 86400e3 } }));            // không tiêu bùa
    await assertFails(updateDoc(A(), { inventory: ['linh_tu_phu', 'linh_tu_phu'], buffs: { linh_tu_phu: t + 86400e3 } }));                       // tiêu khung thay vì bùa
    await assertFails(updateDoc(A(), { inventory: ['luctruc', 'linh_tu_phu'], buffs: { linh_tu_phu: t + 5 * 86400e3 } }));                       // hạn quá dài
    await assertFails(updateDoc(A(), { inventory: ['luctruc', 'linh_tu_phu', 'danh_vong_phu'], buffs: { linh_tu_phu: t + 86400e3 } }));          // đổi bùa lấy bùa khác
    await assertSucceeds(updateDoc(A(), { inventory: ['luctruc', 'linh_tu_phu'], buffs: { linh_tu_phu: t + 86400e3 } }));
});
test('KÍCH HOẠT Bùa Nhân Đôi: 2 giờ, không chồng khi đang hiệu lực', async () => {
    await setAlice({ inventory: ['x2_card', 'x2_card'] }); const t = now();
    await assertFails(updateDoc(A(), { inventory: ['x2_card'], x2BoostExpiresAt: t + 20 * 3600e3 }));
    await assertSucceeds(updateDoc(A(), { inventory: ['x2_card'], x2BoostExpiresAt: t + 7200e3 }));
    await assertFails(updateDoc(A(), { inventory: [], x2BoostExpiresAt: t + 7200e3 + 1000 }));      // đang hiệu lực: không kích hoạt chồng
});
// ---------------- ĐỘT PHÁ ----------------
test('ĐỘT PHÁ: tuần tự, trừ đúng Linh Thạch và Danh Vọng; nhảy cóc/không đủ/trừ sai bị chặn', async () => {
    await setAlice({ spirit: 3000, fame: 100 });
    await assertFails(updateDoc(A(), { rank: 'goldencore', spirit: 1000, fame: 200 }));    // nhảy cóc
    await assertFails(updateDoc(A(), { rank: 'foundation', spirit: 2600, fame: 200 }));    // trừ thiếu
    await assertFails(updateDoc(A(), { rank: 'foundation', spirit: 2500, fame: 900 }));    // thưởng Danh Vọng sai
    await assertSucceeds(updateDoc(A(), { rank: 'foundation', spirit: 2500, fame: 200 }));
    await setAlice({ spirit: 100, fame: 100 }); await assertFails(updateDoc(A(), { rank: 'foundation', spirit: -400, fame: 200 }));
});
// ---------------- THƯỞNG / BXH ----------------
// Mỗi lần nhận thưởng = MỘT lô: cập nhật users/alice + ghi bộ đếm trần users/alice/rewardState/daily (Rules buộc độ tăng khớp nhau).
const dr = (extra = {}) => ({ date: today(), spirit: 0, fame: 0, season: 0, exam: 0, ...extra });
const RW = (who = 'alice') => doc(db(who), 'users/alice/rewardState/daily');
const seedDr = (obj) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'users/alice/rewardState/daily'), obj));
const reward = (user, counter, who = 'alice') => { const b = writeBatch(db(who)); b.update(doc(db(who), 'users/alice'), user); b.set(RW(who), counter); return b.commit(); };
test('THƯỞNG HỌC + ĐIỂM MÙA: đúng trong trần/ngày -> được; vượt trần, giảm, bộ đếm không khớp, điểm mùa quá lớn, người khác ghi -> bị chặn', async () => {
    await assertSucceeds(reward({ spirit: 1500, fame: 150, seasonScore: 15, seasonLessons: 1, streakCount: 1, lastPlayedDate: today() }, dr({ spirit: 500, fame: 50, season: 15 })));
    await setAlice({}); await env.clearFirestore(); await seed();
    await assertFails(updateDoc(A(), { spirit: 1500, seasonScore: 15, seasonLessons: 1, streakCount: 1, lastPlayedDate: today() }));                                                // thiếu bộ đếm (không ghi rewardState)
    await assertFails(reward({ spirit: 1500, seasonScore: 15, seasonLessons: 1, streakCount: 1, lastPlayedDate: today() }, dr({ spirit: 100, season: 15 })));                      // bộ đếm không khớp độ tăng
    await assertFails(reward({ spirit: 40000, seasonLessons: 1, streakCount: 1, lastPlayedDate: today() }, dr({ spirit: 39000 })));                                                 // quá trần 30000/ngày
    await assertFails(reward({ spirit: 900 }, dr()));                                                                                                                               // giảm tiền qua nhánh thưởng
    await assertFails(reward({ seasonScore: 5000, seasonLessons: 1, streakCount: 1, lastPlayedDate: today() }, dr({ season: 5000 })));                                              // điểm mùa vượt trần
    await assertFails(reward({ seasonScore: 100, seasonLessons: 2, streakCount: 1, lastPlayedDate: today() }, dr({ season: 100 })));                                                // +2 buổi học một lần
    await assertFails(reward({ spirit: 1500 }, { ...dr({ spirit: 500 }), extra: 1 }));                                                                                              // khóa lạ
    await assertFails(reward({ spirit: 1500 }, dr({ spirit: 500 }), 'bob'));                                                                                                        // người khác
});
test('rewardState: bộ đếm chỉ tăng trong ngày, không vượt trần, không xóa; ngày mới đặt lại; người khác không ghi', async () => {
    await seedDr(dr({ spirit: 1000, fame: 10, season: 5 }));
    await assertFails(setDoc(RW(), dr({ spirit: 10 })));                      // hạ bộ đếm để lách trần
    await assertFails(setDoc(RW(), dr({ spirit: 30001, fame: 10, season: 5 }))); await assertFails(setDoc(RW(), dr({ spirit: 1000, fame: 1501, season: 5 })));
    await assertFails(setDoc(RW(), dr({ spirit: 1000, fame: 10, season: 1501 }))); await assertFails(setDoc(RW(), dr({ spirit: 1000, fame: 10, season: 5, exam: 1201 })));
    await assertFails(setDoc(RW(), { ...dr({ spirit: 1000, fame: 10, season: 5 }), date: yesterday() })); await assertFails(deleteDoc(RW())); await assertFails(setDoc(RW('bob'), dr({ spirit: 2000 })));
    await assertSucceeds(setDoc(RW(), dr({ spirit: 1200, fame: 10, season: 5 })));
    await seedDr(dr({ date: yesterday(), spirit: 30000 })); await assertSucceeds(setDoc(RW(), dr({ spirit: 100 })));
});
test('THƯỞNG: sang ngày VN mới bộ đếm đặt lại; bộ đếm ngày cũ không được tái dùng để lách', async () => {
    await seedDr(dr({ spirit: 29900 }));
    await assertFails(reward({ spirit: 1200 }, dr({ spirit: 30100 }))); await assertSucceeds(reward({ spirit: 1100 }, dr({ spirit: 30000 })));
    await seedDr(dr({ date: yesterday(), spirit: 30000 })); await setAlice({ spirit: 1000 });
    await assertSucceeds(reward({ spirit: 1500 }, dr({ spirit: 500 })));
    await seedDr(dr({ date: yesterday(), spirit: 30000 })); await setAlice({ spirit: 1000 });
    await assertFails(reward({ spirit: 1500 }, dr({ spirit: 30500 })));
});
test('ĐIỂM DANH: chuỗi phải khớp quy tắc ngày VN (cùng ngày giữ, hôm qua +1, đứt về 1, cờ chờ khôi phục +1 và xóa cờ)', async () => {
    const claim = (extra) => ({ spirit: 1100, seasonScore: 3, seasonLessons: 1, lastPlayedDate: today(), ...extra }); const cnt = dr({ spirit: 100, season: 3 });
    await setAlice({ streakCount: 4, lastPlayedDate: yesterday(), seasonLessons: 0 }); await assertFails(reward(claim({ streakCount: 9 }), cnt)); await assertFails(reward(claim({ streakCount: 4 }), cnt)); await assertSucceeds(reward(claim({ streakCount: 5 }), cnt));
    await env.clearFirestore(); await seed(); await setAlice({ streakCount: 4, lastPlayedDate: longAgo() }); await assertFails(reward(claim({ streakCount: 5 }), cnt)); await assertSucceeds(reward(claim({ streakCount: 1 }), cnt));
    await env.clearFirestore(); await seed(); await setAlice({ streakCount: 4, lastPlayedDate: today(), seasonLessons: 2 }); await assertFails(reward(claim({ streakCount: 5, seasonLessons: 3 }), cnt)); await assertSucceeds(reward(claim({ streakCount: 4, seasonLessons: 3 }), cnt));
    await env.clearFirestore(); await seed(); await setAlice({ streakCount: 9, lastPlayedDate: longAgo(), streakRestorePending: true }); await assertFails(reward(claim({ streakCount: 10 }), cnt)); // phải xóa cờ
    await assertSucceeds(reward(claim({ streakCount: 10, streakRestorePending: deleteField() }), cnt));
    await env.clearFirestore(); await seed(); await setAlice({ streakCount: 4, lastPlayedDate: yesterday() }); await assertFails(reward({ spirit: 1100, seasonScore: 3, streakCount: 99 }, cnt)); // đổi chuỗi mà không có buổi học
    await assertFails(reward(claim({ streakCount: 5, lastPlayedDate: '2030-01-01' }), cnt));                                                                                         // ngày bịa
});
test('KHÔI PHỤC CHUỖI: chỉ khi chuỗi đã đứt; đúng chi phí; mọi phương án khác bị chặn', async () => {
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), spirit: 1000, fame: 100, buffs: { tay_tuy_dan: now() + 3600e3 } });
    await assertSucceeds(updateDoc(A(), { streakRestorePending: true }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), spirit: 1000, fame: 100 }); await assertSucceeds(updateDoc(A(), { streakCount: 0 }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), spirit: 1000, fame: 100 });
    await assertFails(updateDoc(A(), { spirit: 900, lastPlayedDate: yesterday() }));        // trừ thiếu (cần 200)
    await assertFails(updateDoc(A(), { spirit: 800, lastPlayedDate: today() }));            // sai ngày
    await assertSucceeds(updateDoc(A(), { spirit: 800, lastPlayedDate: yesterday() }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), spirit: 1000, fame: 100 }); await assertSucceeds(updateDoc(A(), { fame: 50, lastPlayedDate: yesterday() })); await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), fame: 100 }); await assertFails(updateDoc(A(), { fame: 60, lastPlayedDate: yesterday() }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), buffs: { tay_tuy_dan: now() + 3600e3 } }); await assertSucceeds(updateDoc(A(), { lastPlayedDate: yesterday(), buffs: { tay_tuy_dan: 0 } }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), buffs: {} }); await assertFails(updateDoc(A(), { lastPlayedDate: yesterday(), buffs: { tay_tuy_dan: 0 } }));         // không có bùa hộ chuỗi
    for (const last of [today(), yesterday()]) { await setAlice({ streakCount: 10, lastPlayedDate: last, spirit: 1000 }); await assertFails(updateDoc(A(), { spirit: 800, lastPlayedDate: yesterday() })); await assertFails(updateDoc(A(), { streakRestorePending: true })); }
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo(), streakRestorePending: true }); await assertFails(updateDoc(A(), { streakCount: 0 }));
    await setAlice({ streakCount: 10, lastPlayedDate: longAgo() }); await assertFails(updateDoc(A(), { streakCount: 50 })); await assertFails(updateDoc(B(), { streakRestorePending: true }));
});
test('BXH: mọi người đã đăng nhập đọc được điểm; chưa đăng nhập thì không; người khác không reset/ghi điểm của bạn', async () => {
    await assertSucceeds(getDocs(collection(db('bob'), 'users'))); await assertSucceeds(getDoc(B()));
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'users')));
    await assertFails(updateDoc(doc(db('alice'), 'users/bob'), { seasonScore: 0 })); await assertFails(updateDoc(doc(db('alice'), 'users/bob'), { seasonScore: 0, seasonLessons: 0 }));
    await assertFails(updateDoc(doc(db('alice'), 'users/bob'), { examPathDailyScore: 0 })); await assertFails(updateDoc(doc(db('alice'), 'users/bob'), { examPathTitles: ['ept_1'] }));
});
// ---------------- LEDGER / CLAIMS ----------------
test('LEDGER users/{uid}/ledger: tự tạo 1 lần (idempotent), không sửa/xóa, người khác không đọc/ghi; claims video tạo 1 lần', async () => {
    const L = (id, uid = 'alice', who = 'alice') => doc(db(who), `users/${uid}/ledger/${id}`);
    await assertSucceeds(setDoc(L('req00000001'), { type: 'purchase', detail: { itemId: 'huyetma', price: 100 }, at: serverTimestamp() }));
    await assertFails(setDoc(L('req00000001'), { type: 'purchase', detail: {}, at: serverTimestamp() }));          // ghi đè = update bị cấm
    await assertFails(deleteDoc(L('req00000001'))); await assertFails(setDoc(L('req00000002'), { type: 'purchase', detail: {}, at: 123 })); await assertFails(setDoc(L('req00000003'), { type: 'hack', detail: {}, at: serverTimestamp() }));
    await assertFails(setDoc(L('x'), { type: 'purchase', detail: {}, at: serverTimestamp() })); await assertFails(setDoc(L('req00000004', 'alice', 'bob'), { type: 'purchase', detail: {}, at: serverTimestamp() }));
    await assertSucceeds(getDoc(L('req00000001'))); await assertFails(getDoc(L('req00000001', 'alice', 'bob')));
    const C = (k, who = 'alice') => doc(db(who), `users/alice/claims/${k}`);
    await assertSucceeds(setDoc(C('vabc123def'), { at: 1 })); await assertFails(setDoc(C('vabc123def'), { at: 2 })); await assertFails(setDoc(C('../x'), { at: 1 })); await assertFails(setDoc(C('vabc123dee', 'bob'), { at: 1 }));
});
test('TRANSACTION THẬT: mua + ghi ledger cùng lúc (writeBatch) thành công; mua sai giá thì cả lô thất bại (ledger không được tạo)', async () => {
    await setAlice({ spirit: 1000, inventory: [] });
    const good = writeBatch(db('alice')); good.update(A(), { spirit: 900, inventory: ['huyetma'] }); good.set(doc(db('alice'), 'users/alice/ledger/req00000010'), { type: 'purchase', detail: { itemId: 'huyetma' }, at: serverTimestamp() }); await assertSucceeds(good.commit());
    const bad = writeBatch(db('alice')); bad.update(A(), { spirit: 899, inventory: ['huyetma', 'cuuu'] }); bad.set(doc(db('alice'), 'users/alice/ledger/req00000011'), { type: 'purchase', detail: {}, at: serverTimestamp() }); await assertFails(bad.commit());
    await env.withSecurityRulesDisabled(async (ctx) => { const s = await getDoc(doc(ctx.firestore(), 'users/alice/ledger/req00000011')); if (s.exists()) throw new Error('ledger không được tạo khi lô thất bại'); });
});
