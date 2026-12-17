// ============================================================
// 🏆 THÀNH THẠO TỪ VỰNG = làm ĐÚNG 15-20 lần TRONG 1 NGÀY, rồi GẶP LẠI sau 2-3 ngày.   THUẦN HÀM (không chạm DOM/Firestore), test ở vocabMastery.test.mjs.
//
// Vì sao: trước đây phần Luyện tập trong Khung Tu Luyện "chỉ để ôn" nên làm đúng bao nhiêu lần cũng KHÔNG được ghi vào thẻ,
// còn "Thành thạo" của AI Sư Phụ phải chờ 7 lần ôn cách quãng (cả tháng). Nay mọi câu trả lời luyện từ đều được đếm theo ngày:
//   - Mỗi ngày mỗi từ có bộ đếm { d: ngày, ok: số lần đúng, bad: số lần sai }; sang ngày mới đếm lại từ 0.
//   - Đạt `target` lần ĐÚNG trong ngày  => từ "Thành thạo" (card.mastered = 1), hẹn gặp lại sau 2 ngày.
//     target = 15 (mặc định, chỉnh được 15-20). Từ hôm nay sai từ 2 lần trở lên là "từ khó" => cần đủ 20 lần.
//   - Gặp lại (đến hạn): trả lời ĐÚNG => giữ thành thạo, hẹn xa hơn theo thang 2 -> 3 -> 7 -> 14 -> 30 ngày.
//                        trả lời SAI  => mất thành thạo, quay về "Đang học" và phải cày lại 15-20 lần.
//   - Trả lời sai khi từ CHƯA đến hạn gặp lại thì không bị phạt (chỉ ghi nhận), tránh mất thành thạo oan lúc đang luyện lan man.
// ============================================================
export const MASTERY = Object.freeze({ min: 15, max: 20, hardBad: 2, gapsDays: Object.freeze([2, 3, 7, 14, 30]) });
const DAY = 864e5;

// Ngày theo giờ Việt Nam (khớp dk() của srs.js) để "1 ngày" không lệch theo múi giờ máy.
export const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(t));
export const clampTarget = (n) => Math.max(MASTERY.min, Math.min(MASTERY.max, Math.round(+n) || MASTERY.min));

// Bộ đếm của hôm nay (không sửa thẻ): { d, ok, bad }
export const todayCount = (c, now = Date.now()) => { const d = dayKey(now), dc = c && c.dc; return dc && dc.d === d ? { d, ok: dc.ok | 0, bad: dc.bad | 0 } : { d, ok: 0, bad: 0 }; };
// Số lần đúng cần có hôm nay: pref (15-20), từ khó hôm nay (sai >= 2) luôn cần mức cao nhất.
export const targetFor = (c, pref = MASTERY.min, now = Date.now()) => (todayCount(c, now).bad >= MASTERY.hardBad ? MASTERY.max : clampTarget(pref));
export const gapDays = (stage) => MASTERY.gapsDays[Math.max(0, Math.min(MASTERY.gapsDays.length - 1, stage | 0))];
export const isMastered = (c) => !!c && (c.mastered === 1 || c.mastered === true);
export const dueAgain = (c, now = Date.now()) => isMastered(c) && (c.nextReviewAt || 0) <= now;
// Tóm tắt để vẽ giao diện: { n, target, pct, mastered, due, dueAt, stage }
export const masteryInfo = (c, pref = MASTERY.min, now = Date.now()) => {
    if (!c) return { n: 0, target: clampTarget(pref), pct: 0, mastered: false, due: false, dueAt: 0, stage: 0 };
    const t = todayCount(c, now), target = targetFor(c, pref, now), m = isMastered(c);
    return { n: t.ok, bad: t.bad, target, pct: m ? 100 : Math.min(100, Math.round(t.ok / target * 100)), mastered: m, due: dueAgain(c, now), dueAt: m ? (c.nextReviewAt || 0) : 0, stage: c.mStage | 0 };
};
// "còn 2 ngày" / "hôm nay" / "quá hạn"
export const dueLabel = (dueAt, now = Date.now()) => { if (!dueAt) return ''; const left = Math.ceil((dueAt - now) / DAY); return left <= 0 ? 'đến hạn gặp lại' : 'gặp lại sau ' + left + ' ngày'; };

const lose = (c, now) => { c.mastered = 0; c.mStage = 0; c.lapses = (c.lapses | 0) + 1; c.reviewLevel = Math.min(c.reviewLevel | 0, 3); c.ls = Math.min(c.ls | 0, 3); c.nextReviewAt = now + 10 * 60e3; c.prio = (c.prio | 0) + 2; c.dc = { d: dayKey(now), ok: 0, bad: (todayCount(c, now).bad) }; };
const promote = (c, now) => { c.mastered = 1; c.mAt = now; c.mStage = 0; c.reviewLevel = 7; c.ls = Math.max(c.ls | 0, 4); c.reps = Math.max(c.reps | 0, 1); c.learned = 1; c.nextReviewAt = now + gapDays(0) * DAY; };

/**
 * Ghi 1 câu trả lời luyện từ vào thẻ (SỬA TRỰC TIẾP đối tượng thẻ). Trả kết quả để giao diện báo:
 *   { n, target, newlyMastered, lost, advanced, dueAt }
 */
export function applyDrill(c, ok, now = Date.now(), pref = MASTERY.min) {
    const t = todayCount(c, now); c.dc = { d: t.d, ok: t.ok, bad: t.bad };
    if (ok) c.dc.ok++; else c.dc.bad++;
    const res = { n: c.dc.ok, target: targetFor(c, pref, now), newlyMastered: false, lost: false, advanced: false, dueAt: 0 };
    if (!(c.reps > 0)) { c.reps = 1; c.nextReviewAt = Math.max(c.nextReviewAt || 0, now + DAY); }   // đã luyện = đã học; hẹn ôn lại từ ngày mai, không đẩy vào "Cần ôn" ngay
    c.learned = 1;
    if (isMastered(c)) {
        if ((c.nextReviewAt || 0) <= now) {   // ĐẾN HẠN GẶP LẠI
            if (ok) { c.mStage = Math.min((c.mStage | 0) + 1, MASTERY.gapsDays.length - 1); c.nextReviewAt = now + gapDays(c.mStage) * DAY; res.advanced = true; }
            else { lose(c, now); res.lost = true; }
        }
    } else if (ok && c.dc.ok >= res.target) { promote(c, now); res.newlyMastered = true; }
    res.dueAt = isMastered(c) ? c.nextReviewAt : 0; res.target = targetFor(c, pref, now);
    c.state = isMastered(c) ? 'Mastered' : c.state === 'New' ? 'Learning' : c.state; c.updAt = now;
    return res;
}

/** Chấm 1 lần ôn lịch SRS (SuPhuHub) cho từ đã thành thạo: đúng => lên bậc 2-3-7-14-30 ngày; sai => mất thành thạo. Trả true nếu đã xử lý. */
export function remeetGrade(c, ok, now = Date.now()) {
    if (!isMastered(c)) return false;
    if (ok) { c.mStage = Math.min((c.mStage | 0) + 1, MASTERY.gapsDays.length - 1); c.nextReviewAt = now + gapDays(c.mStage) * DAY; c.reps = (c.reps | 0) + 1; c.reviewLevel = 7; }
    else { lose(c, now); c.reps = (c.reps | 0) + 1; }
    c.state = isMastered(c) ? 'Mastered' : 'Learning'; c.updAt = now; return true;
}
