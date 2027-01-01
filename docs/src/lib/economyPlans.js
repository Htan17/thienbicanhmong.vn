// ============================================================================
// economyPlans — HÀM THUẦN (không phụ thuộc Firebase) tính kế hoạch ghi cho các giao dịch xử lý TRỰC TIẾP ở client qua Firestore Transaction:
// mua vật phẩm, kích hoạt bùa, đột phá cảnh giới, thưởng học, điểm danh/giữ chuỗi/khôi phục chuỗi.
// Công thức port từ functions/lib/economy.js (giữ nguyên source Cloud Functions, không xóa). firestore.rules kiểm tra lại cùng các ràng buộc này:
// client chỉ được ghi giá trị mà Rules chấp nhận (đúng giá, đúng số dư, đúng ngày VN, trần thưởng/ngày). Test: src/lib/economyPlans.test.mjs, tests/rules/economy.rules.test.mjs.
// MÚI GIỜ: mọi "ngày" là ngày lịch Asia/Ho_Chi_Minh (UTC+7, không DST) dạng YYYY-MM-DD; Rules tính cùng ngày đó từ request.time (đồng hồ máy chủ).
// ============================================================================
import { BUFF_DAILY_LIMIT, BUFF_DEFS, BUFF_MAX_STACK_MS, RANKS, isLbRanked } from '../config/gameData.js';

export const X2_DAILY_LIMIT = 2;
export const X2_DURATION_MS = 2 * 3600e3;
export const DAILY_CAPS = { spirit: 30000, fame: 1500, season: 1500, exam: 1200 }; // trần/ngày VN: Linh Thạch, Danh Vọng, điểm mùa (BXH), điểm Đạo Hữu (phút). Rules ép bằng users.dailyReward
export const SEASON_PER_WRITE_MAX = 400;                    // trần điểm mùa cộng trong MỘT lần ghi (Rules ép)
export const EXAM_SCORE_PER_WRITE_MAX = 6000;
export const MAX_QUESTIONS = 300;
export const TIME_TOLERANCE_MS = 5 * 60e3;                  // Rules cho phép lệch đồng hồ máy khách ≤ 5 phút khi đặt hạn bùa

export const vnDate = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(ms));
export const vnYesterday = (ms) => vnDate(ms - 86400e3);

// (Mua vật phẩm: planPurchase + purchaseItem trong firebaseDataService.js)

// ---- Kích hoạt bùa trong túi đồ ----
export function activatePlan(u, itemId, now) {
    const isX2 = itemId === 'x2_card';
    if (!BUFF_DEFS[itemId] && !isX2) return { error: 'Vật phẩm không kích hoạt được' };
    const inv = [...(Array.isArray(u && u.inventory) ? u.inventory : [])];
    const i = inv.indexOf(itemId); if (i < 0) return { error: 'Bạn chưa sở hữu vật phẩm này' };
    inv.splice(i, 1);
    if (isX2) { if (u.x2BoostExpiresAt && now < u.x2BoostExpiresAt) return { error: 'Bùa Nhân Đôi đang có hiệu lực' }; return { inventory: inv, x2BoostExpiresAt: now + X2_DURATION_MS }; }
    const cur = (u.buffs && u.buffs[itemId]) || 0;
    if (Math.max(cur, now) - now >= BUFF_MAX_STACK_MS) return { error: 'Hiệu lực đã đạt tối đa 48 giờ' };
    const until = Math.min(Math.max(cur, now) + BUFF_DEFS[itemId].hours * 3600e3, now + BUFF_MAX_STACK_MS);
    return { inventory: inv, buffs: { ...(u.buffs || {}), [itemId]: until }, buffId: itemId, until };
}

// ---- Đột phá cảnh giới (tuần tự): trừ Linh Thạch = price, Danh Vọng = fame - reqFame + 100 (đúng công thức cũ) ----
export function rankPlan(u, rankId) {
    const target = RANKS.find(r => r.id === rankId), cur = RANKS.find(r => r.id === u.rank) || RANKS[0];
    if (!target || target.level !== cur.level + 1) return { error: 'Chỉ được đột phá lên cảnh giới kế tiếp' };
    if ((u.spirit || 0) < target.price) return { error: 'Không đủ Linh Thạch' };
    if ((u.fame || 0) < target.reqFame) return { error: 'Không đủ Danh Vọng' };
    return { rank: rankId, spirit: (u.spirit || 0) - target.price, fame: (u.fame || 0) - target.reqFame + 100 };
}

// ---- Thưởng học ----
const rankBonus = (rank) => (RANKS.find(r => r.id === rank) || {}).bonusPercent || 0;
const buffOn = (u, id, now) => !!(u && u.buffs && u.buffs[id] > now);
const buffMultAt = (u, kind, now) => Object.keys(BUFF_DEFS).reduce((m, id) => (BUFF_DEFS[id].kind === kind && buffOn(u, id, now) ? m * BUFF_DEFS[id].mult : m), 1);
const x2On = (u, now) => !!(u && u.x2BoostExpiresAt && now < u.x2BoostExpiresAt);
export function quizReward(u, correct, total, now) {
    let stones = 0, fame = 0;
    if (correct > 0) {
        stones = correct * 50; fame = correct === total ? 50 : 0;
        const rb = rankBonus(u.rank); if (rb > 0) stones = Math.round(stones * (1 + rb / 100));
        if (x2On(u, now)) stones *= 2;
        stones = Math.round(stones * buffMultAt(u, 'spirit', now)); fame = Math.round(fame * buffMultAt(u, 'fame', now));
    }
    const season = Math.round((correct + (correct === total && total >= 5 ? 5 : 0)) * buffMultAt(u, 'season', now));
    return { stones, fame, season, lesson: correct > 0 ? 1 : 0 };
}
// Trần theo ngày VN: dr = users.dailyReward {date, spirit, fame, season, exam}. want = {spirit, fame, season, exam}. Trả phần thực nhận + dailyReward mới.
export function applyDailyCap(dr, now, want) {
    const date = vnDate(now); const cur = { spirit: 0, fame: 0, season: 0, exam: 0, ...(dr && dr.date === date ? dr : {}), date };
    const take = (k, mult = 1) => { const w = Math.max(0, Math.round((Number(want[k]) || 0) * mult) / mult); return Math.max(0, Math.min(w, DAILY_CAPS[k] - cur[k])); };
    const got = { spirit: take('spirit'), fame: take('fame'), season: take('season'), exam: take('exam', 10) };
    return { ...got, s: got.spirit, f: got.fame, next: { date, spirit: cur.spirit + got.spirit, fame: cur.fame + got.fame, season: cur.season + got.season, exam: Math.round((cur.exam + got.exam) * 10) / 10 } };
}
// Chuỗi điểm danh (cùng quy tắc calculateStreak/streakUpdate cũ): trả streakCount, lastPlayedDate, clearPending
export function streakUpdate(u, now) {
    const today = vnDate(now);
    if (u.streakRestorePending) return { streakCount: (u.streakCount || 0) + 1, lastPlayedDate: today, clearPending: true };
    if (u.lastPlayedDate === today) return { streakCount: u.streakCount || 0, lastPlayedDate: today };
    return { streakCount: u.lastPlayedDate === vnYesterday(now) ? (u.streakCount || 0) + 1 : 1, lastPlayedDate: today };
}
// Đã bỏ lỡ hơn một ngày mà chưa khôi phục → chuỗi đang đứt.
export function isStreakBroken(u, now) {
    return !!u && (u.streakCount || 0) > 0 && !!u.lastPlayedDate && !u.streakRestorePending && u.lastPlayedDate !== vnDate(now) && u.lastPlayedDate !== vnYesterday(now);
}
// Chuỗi để HIỂN THỊ: số lưu trên hồ sơ chỉ được viết lại khi có hoạt động mới, nên bỏ học lâu vẫn còn số cũ → đứt thì tính là 0.
export const liveStreak = (u, now) => (!u || isStreakBroken(u, now)) ? 0 : (u.streakCount || 0);
// Điểm danh bằng thời gian mở app có áp dụng không? Không, khi: hôm nay đã tính; chuỗi đang đứt (chờ bảng khôi phục);
// hoặc đang chờ "Học 1 Ải để khôi phục" (phải học thật, mở app không đủ).
export const presenceTickApplies = (u, now) => !!u && u.lastPlayedDate !== vnDate(now) && !u.streakRestorePending && !isStreakBroken(u, now);
// Nguồn XP (studyXp) được coi là "hôm nay có học" => tính ngày cho chuỗi, không cần đủ 5 phút mở app.
// Không tính: tra từ, thu hoạch cây, nhận thưởng nhiệm vụ.
export const STREAK_STUDY_SOURCES = Object.freeze(['quiz', 'srs', 'video', 'match', 'fox']);
// Kế hoạch ghi sau một lượt Vượt Ải. total >= 1; 0 <= correct <= total.
export function quizClaimPlan(u, { correct, total, examPath = false, startedAt = 0 }, now) {
    if (!Number.isInteger(total) || total < 1 || total > MAX_QUESTIONS) return { error: 'Số câu không hợp lệ' };
    if (!Number.isInteger(correct) || correct < 0 || correct > total) return { error: 'Số câu đúng không hợp lệ' };
    const r = quizReward(u, correct, total, now);
    let examMin = 0, examCounted = null;
    if (examPath && u.examPath) { // Đạo Hữu Bảng: khung 4h–23h VN; điểm = số phút (0.2 .. total*2), làm tròn 0.1
        const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', hour12: false }).format(new Date(now))) % 24;
        examCounted = h >= 4 && h < 23;
        if (examCounted) examMin = Math.round(Math.max(0.2, Math.min((now - (startedAt || now)) / 60000, total * 2)) * 10) / 10;
    }
    const cap = applyDailyCap(u.dailyReward, now, { spirit: r.stones, fame: r.fame, season: Math.min(r.season, SEASON_PER_WRITE_MAX), exam: examMin });
    const upd = { spirit: (u.spirit || 0) + cap.spirit, fame: (u.fame || 0) + cap.fame, seasonScore: (u.seasonScore || 0) + cap.season, dailyReward: cap.next };
    let streak = { streakCount: u.streakCount || 0 }, clearPending = false;
    if (r.lesson) {
        upd.seasonLessons = (u.seasonLessons || 0) + 1;
        streak = streakUpdate(u, now); upd.streakCount = streak.streakCount; upd.lastPlayedDate = streak.lastPlayedDate; clearPending = !!streak.clearPending;
    }
    if (cap.exam > 0) upd.examPathDailyScore = Math.round(((u.examPathDailyScore || 0) + cap.exam) * 10) / 10;
    return { upd, clearPending, result: { stones: cap.spirit, fame: cap.fame, season: cap.season, streakCount: streak.streakCount, examPathCounted: examCounted, verified: false } };
}
// Thưởng rời (video lưu bài, ôn video, SRS): chỉ spirit/fame, chịu cùng trần/ngày.
export function simpleRewardPlan(u, { spirit = 0, fame = 0 }, now) {
    const cap = applyDailyCap(u.dailyReward, now, { spirit, fame });
    return { upd: { spirit: (u.spirit || 0) + cap.s, fame: (u.fame || 0) + cap.f, dailyReward: cap.next }, result: { stones: cap.s, spirit: cap.s, fame: cap.f } };
}
export function videoSaveAmount(u, now) { let g = 100; if (x2On(u, now)) g *= 2; return Math.round(g * buffMultAt(u, 'spirit', now)); }

// ---- Khôi phục chuỗi điểm danh ----
export const restoreCost = (method, oldStreak) => method === 'spirit' ? Math.min(oldStreak * 20, 2000) : method === 'fame' ? Math.min(oldStreak * 5, 500) : 0;
export function restoreStreakPlan(u, method, now) {
    const today = vnDate(now), yesterday = vnYesterday(now);
    if (!u.lastPlayedDate || !(u.streakCount > 0) || u.streakRestorePending || u.lastPlayedDate === today || u.lastPlayedDate === yesterday) return { error: 'Chuỗi không cần/không thể khôi phục' };
    const old = u.streakCount;
    if (method === 'study') return { set: { streakRestorePending: true } };
    if (method === 'dismiss') return { set: { streakCount: 0 } };
    if (method === 'shield') return buffOn(u, 'tay_tuy_dan', now) ? { set: { lastPlayedDate: yesterday, buffs: { ...(u.buffs || {}), tay_tuy_dan: 0 } } } : { error: 'Không có Tẩy Tủy Đan đang hiệu lực' };
    if (method === 'spirit') { const c = restoreCost('spirit', old); return (u.spirit || 0) >= c ? { set: { spirit: (u.spirit || 0) - c, lastPlayedDate: yesterday } } : { error: 'Không đủ Linh Thạch' }; }
    if (method === 'fame') { const c = restoreCost('fame', old); return (u.fame || 0) >= c ? { set: { fame: (u.fame || 0) - c, lastPlayedDate: yesterday } } : { error: 'Không đủ Danh Vọng' }; }
    return { error: 'Phương án không hợp lệ' };
}

// ---- Bảng xếp hạng: lọc + sắp xếp thuần (dùng chung giao diện và test) ----
export function rankBoard(users, kind = 'season', limit = 100) {
    const list = (users || []).filter(Boolean);
    if (kind === 'fame') return [...list].sort((a, b) => (b.fame || 0) - (a.fame || 0)).slice(0, limit);
    return list.filter(isLbRanked).sort((a, b) => (b.seasonScore || 0) - (a.seasonScore || 0)).slice(0, limit);
}
