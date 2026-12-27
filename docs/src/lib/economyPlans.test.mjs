// Test LOGIC thuần của giao dịch kinh tế chạy ở client (không cần mạng/emulator): mua, bùa, đột phá, thưởng học, điểm danh/chuỗi/khôi phục chuỗi, BXH.
import test from 'node:test';
import assert from 'node:assert/strict';
class FV { constructor(k) { this.k = k; } }
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: FV }), app: () => ({}) };
const P = await import('./economyPlans.js');
const T = (iso) => Date.parse(iso);
const NOON = T('2026-12-04T05:00:00Z');        // 12:00 ngày 04/12 giờ VN
const BUFF = 'linh_tu_phu';

test('MÚI GIỜ: ngày VN đổi đúng lúc 17:00 UTC (00:00 giờ VN), không đổi theo múi giờ máy', () => {
    assert.equal(P.vnDate(T('2026-12-04T16:59:59Z')), '2026-12-04');
    assert.equal(P.vnDate(T('2026-12-04T17:00:00Z')), '2026-12-05');
    assert.equal(P.vnDate(T('2026-12-31T17:00:00Z')), '2027-01-01');
    assert.equal(P.vnYesterday(T('2026-12-05T00:30:00Z')), '2026-12-04');
});
test('KÍCH HOẠT bùa: tiêu đúng 1 bản, cộng giờ, trần 48h; Bùa Nhân Đôi không chồng', () => {
    const u = { inventory: [BUFF, BUFF, 'luctruc'], buffs: {} };
    const a = P.activatePlan(u, BUFF, NOON); assert.deepEqual(a.inventory, [BUFF, 'luctruc']); assert.equal(a.buffs[BUFF], NOON + 24 * 3600e3);
    assert.match(P.activatePlan({ inventory: [BUFF], buffs: { [BUFF]: NOON + 48 * 3600e3 } }, BUFF, NOON).error, /tối đa 48/);
    assert.match(P.activatePlan({ inventory: [] }, BUFF, NOON).error, /chưa sở hữu/);
    assert.match(P.activatePlan({ inventory: ['x2_card'], x2BoostExpiresAt: NOON + 1000 }, 'x2_card', NOON).error, /đang có hiệu lực/);
    assert.equal(P.activatePlan({ inventory: ['x2_card'] }, 'x2_card', NOON).x2BoostExpiresAt, NOON + 2 * 3600e3);
    assert.ok(P.activatePlan({ inventory: ['luctruc'] }, 'luctruc', NOON).error);
});
test('ĐỘT PHÁ: chỉ lên cảnh giới kế tiếp; trừ LT = giá, DV = -reqFame + 100', () => {
    assert.deepEqual(P.rankPlan({ rank: 'refining', spirit: 600, fame: 100 }, 'foundation'), { rank: 'foundation', spirit: 100, fame: 200 });
    assert.match(P.rankPlan({ rank: 'refining', spirit: 99999, fame: 0 }, 'goldencore').error, /kế tiếp/);
    assert.match(P.rankPlan({ rank: 'nascent', spirit: 99999, fame: 999 }, 'divine').error, /Danh Vọng/);
    assert.match(P.rankPlan({ rank: 'refining', spirit: 10, fame: 0 }, 'foundation').error, /Linh Thạch/);
});
test('THƯỞNG HỌC: công thức đúng + trần/ngày + reset theo ngày VN', () => {
    const u = { rank: 'refining', spirit: 0, fame: 0, seasonScore: 0, seasonLessons: 0 };
    const p = P.quizClaimPlan(u, { correct: 10, total: 10 }, NOON);
    assert.equal(p.upd.spirit, 500); assert.equal(p.upd.fame, 50); assert.equal(p.upd.seasonScore, 15); assert.equal(p.upd.seasonLessons, 1);
    assert.deepEqual(p.upd.dailyReward, { date: '2026-12-04', spirit: 500, fame: 50, season: 15, exam: 0 });
    const nearCap = { ...u, dailyReward: { date: '2026-12-04', spirit: 29900, fame: 1500, season: 1495, exam: 0 } };
    const c = P.quizClaimPlan(nearCap, { correct: 10, total: 10 }, NOON); assert.equal(c.result.stones, 100); assert.equal(c.result.fame, 0); assert.equal(c.result.season, 5);
    assert.equal(c.upd.dailyReward.spirit, 30000);
    const nd = P.quizClaimPlan(nearCap, { correct: 10, total: 10 }, T('2026-12-04T17:30:00Z')); assert.equal(nd.result.stones, 500, 'ngày VN mới: trần được reset');
    const bonus = P.quizClaimPlan({ ...u, rank: 'foundation', x2BoostExpiresAt: NOON + 9e6, buffs: { [BUFF]: NOON + 9e6 } }, { correct: 4, total: 8 }, NOON);
    assert.equal(bonus.result.stones, Math.round(Math.round(4 * 50 * 1.05) * 2 * 1.5));
});
test('THƯỞNG HỌC: đầu vào phi lý bị từ chối; 0 câu đúng không tính buổi học/chuỗi', () => {
    const u = { spirit: 5, streakCount: 3, lastPlayedDate: '2026-12-03' };
    for (const bad of [{ correct: 11, total: 10 }, { correct: -1, total: 10 }, { correct: 1.5, total: 10 }, { correct: 1, total: 0 }, { correct: 1, total: 301 }]) assert.ok(P.quizClaimPlan(u, bad, NOON).error, JSON.stringify(bad));
    const z = P.quizClaimPlan(u, { correct: 0, total: 10 }, NOON); assert.equal(z.upd.streakCount, undefined); assert.equal(z.upd.seasonLessons, undefined); assert.equal(z.upd.spirit, 5);
});
test('ĐIỂM DANH: cùng ngày giữ nguyên; hôm qua +1; đứt -> 1; qua nửa đêm VN tính ngày mới', () => {
    assert.deepEqual(P.streakUpdate({ streakCount: 4, lastPlayedDate: '2026-12-04' }, NOON), { streakCount: 4, lastPlayedDate: '2026-12-04' });
    assert.deepEqual(P.streakUpdate({ streakCount: 4, lastPlayedDate: '2026-12-03' }, NOON), { streakCount: 5, lastPlayedDate: '2026-12-04' });
    assert.deepEqual(P.streakUpdate({ streakCount: 4, lastPlayedDate: '2026-12-01' }, NOON), { streakCount: 1, lastPlayedDate: '2026-12-04' });
    assert.deepEqual(P.streakUpdate({ streakCount: 4, lastPlayedDate: '2026-12-04' }, T('2026-12-04T17:01:00Z')), { streakCount: 5, lastPlayedDate: '2026-12-05' }, '00:01 VN = ngày mới');
    assert.deepEqual(P.streakUpdate({ streakCount: 4, lastPlayedDate: '2026-12-04' }, T('2026-12-04T16:59:00Z')), { streakCount: 4, lastPlayedDate: '2026-12-04' }, '23:59 VN vẫn là hôm nay');
    assert.deepEqual(P.streakUpdate({ streakCount: 9, lastPlayedDate: '2026-11-20', streakRestorePending: true }, NOON), { streakCount: 10, lastPlayedDate: '2026-12-04', clearPending: true });
    const q = P.quizClaimPlan({ streakCount: 9, lastPlayedDate: '2026-11-20', streakRestorePending: true }, { correct: 1, total: 1 }, NOON); assert.equal(q.clearPending, true); assert.equal(q.upd.streakCount, 10);
});
test('KHÔI PHỤC CHUỖI: chỉ khi chuỗi đã đứt; từng phương án đúng chi phí', () => {
    const broken = { streakCount: 10, lastPlayedDate: '2026-12-01', spirit: 1000, fame: 100, buffs: { tay_tuy_dan: NOON + 1000 } };
    assert.deepEqual(P.restoreStreakPlan(broken, 'study', NOON), { set: { streakRestorePending: true } });
    assert.deepEqual(P.restoreStreakPlan(broken, 'dismiss', NOON), { set: { streakCount: 0 } });
    assert.deepEqual(P.restoreStreakPlan(broken, 'spirit', NOON), { set: { spirit: 800, lastPlayedDate: '2026-12-03' } });
    assert.deepEqual(P.restoreStreakPlan(broken, 'fame', NOON), { set: { fame: 50, lastPlayedDate: '2026-12-03' } });
    assert.deepEqual(P.restoreStreakPlan(broken, 'shield', NOON), { set: { lastPlayedDate: '2026-12-03', buffs: { tay_tuy_dan: 0 } } });
    assert.equal(P.restoreCost('spirit', 500), 2000); assert.equal(P.restoreCost('fame', 500), 500);
    assert.match(P.restoreStreakPlan({ ...broken, spirit: 100 }, 'spirit', NOON).error, /Linh Thạch/);
    assert.match(P.restoreStreakPlan({ ...broken, buffs: {} }, 'shield', NOON).error, /Tẩy Tủy/);
    for (const last of ['2026-12-04', '2026-12-03']) assert.ok(P.restoreStreakPlan({ ...broken, lastPlayedDate: last }, 'study', NOON).error, 'chuỗi còn sống: không khôi phục');
    assert.ok(P.restoreStreakPlan({ ...broken, streakRestorePending: true }, 'study', NOON).error);
    assert.ok(P.restoreStreakPlan(broken, 'hack', NOON).error);
});
test('BXH: lọc người đủ số buổi học, xếp theo điểm mùa giảm dần; tab Danh Vọng; giới hạn số dòng', () => {
    const us = [{ uid: 'a', seasonScore: 50, seasonLessons: 5, fame: 1 }, { uid: 'b', seasonScore: 90, seasonLessons: 3, fame: 9 }, { uid: 'c', seasonScore: 99, seasonLessons: 2, fame: 5 }, { uid: 'd', seasonScore: 0, seasonLessons: 9, fame: 7 }];
    assert.deepEqual(P.rankBoard(us, 'season').map(u => u.uid), ['b', 'a']);
    assert.deepEqual(P.rankBoard(us, 'fame').map(u => u.uid), ['b', 'd', 'c', 'a']);
    assert.equal(P.rankBoard(us, 'fame', 2).length, 2);
});

test('chuỗi hiển thị: đứt thì về 0; đang chờ khôi phục thì giữ số; hôm qua vẫn còn sống', async () => {
    const { liveStreak, isStreakBroken, presenceTickApplies } = await import('./economyPlans.js');
    const now = Date.parse('2026-12-04T05:00:00Z');
    const u = (lastPlayedDate, extra = {}) => ({ streakCount: 9, lastPlayedDate, ...extra });
    assert.equal(liveStreak(u('2026-12-04'), now), 9); assert.equal(liveStreak(u('2026-12-03'), now), 9);
    assert.equal(liveStreak(u('2026-12-02'), now), 0); assert.equal(isStreakBroken(u('2026-12-02'), now), true);
    assert.equal(liveStreak(u('2026-11-01', { streakRestorePending: true }), now), 9);
    assert.equal(presenceTickApplies(u('2026-12-03'), now), true);
    assert.equal(presenceTickApplies(u('2026-12-04'), now), false);
    assert.equal(presenceTickApplies(u('2026-12-02'), now), false);
    assert.equal(presenceTickApplies(u('2026-11-01', { streakRestorePending: true }), now), false);
    assert.equal(presenceTickApplies({ streakCount: 0, lastPlayedDate: '' }, now), true);
});
