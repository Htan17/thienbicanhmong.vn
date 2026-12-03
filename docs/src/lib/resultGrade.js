// 🏅 Xếp hạng cuối mỗi ải: số sao (0-3), hạng chữ, lời khen & âm thanh phù hợp. THUẦN HÀM -> test được.
export function gradeFor(correct, total) {
    const t = Math.max(0, Number(total) || 0), c = Math.max(0, Math.min(t, Number(correct) || 0));
    const pct = t ? Math.round((c / t) * 100) : 0;
    let g;
    if (t && c === t) g = { stars: 3, rank: 'S', title: 'Hoàn Hảo', msg: 'Không sai một câu nào. Quá đỉnh!', tone: 'gold', sfx: 'FANFARE' };
    else if (pct >= 85) g = { stars: 3, rank: 'A', title: 'Xuất Sắc', msg: 'Gần như tuyệt đối, chỉ cần soát lại vài câu.', tone: 'gold', sfx: 'VICTORY' };
    else if (pct >= 65) g = { stars: 2, rank: 'B', title: 'Khá Tốt', msg: 'Nắm chắc phần lớn, ôn thêm các câu sai là lên hạng.', tone: 'green', sfx: 'SUCCESS' };
    else if (pct >= 40) g = { stars: 1, rank: 'C', title: 'Cần Cố Gắng', msg: 'Đã có nền, hãy luyện lại ải này để chắc hơn.', tone: 'orange', sfx: 'REWARD' };
    else g = { stars: 0, rank: 'D', title: 'Đừng Nản', msg: 'Ai cũng khởi đầu từ đây. Xem lại bài rồi thử lần nữa nhé!', tone: 'red', sfx: 'FAIL' };
    return { ...g, pct, correct: c, total: t };
}
export const TONES = { gold: ['#eab308', 'rgba(234,179,8,.35)'], green: ['#22c55e', 'rgba(34,197,94,.3)'], orange: ['#f97316', 'rgba(249,115,22,.3)'], red: ['#ef4444', 'rgba(239,68,68,.3)'] };
