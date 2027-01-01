import { fmtStudyTime, spiritPeakOf } from '../../lib/profileTotals.js';
import { SEASONS } from '../../lib/studyPass.js';
import { liveStreak, vnDate } from '../../lib/economyPlans.js';

/** Dải thành tích trong hồ sơ: tổng giờ học · đỉnh Linh Thạch · điểm mùa · chuỗi ngày. Số liệu công khai trên users/{uid}. */
export function ProfileAchievements({ u, own }) {
    if (!u) return null;
    const now = Date.now(); const days = liveStreak(u, now);
    const streakNote = !own ? 'ngày liên tiếp còn hiệu lực' : u.streakRestorePending ? 'học 1 Ải để khôi phục' : u.lastPlayedDate === vnDate(now) ? 'hôm nay đã tính ✓' : 'hôm nay: ôn/học một lượt hoặc mở app 5 phút';
    const cell = (icon, label, val, cls, sub) => <div className="tk-ach-cell bg-black p-3 border border-zinc-800 text-left shadow-md">
        <span className="text-zinc-500 block text-[9px] uppercase mb-1">{icon} {label}</span><span className={'font-black text-[13px] ' + cls}>{val}</span>{sub && <span className="block text-[9px] text-zinc-500 mt-0.5">{sub}</span>}</div>;
    return <div className="tk-ach mt-4" aria-label="Thành tích">
        <p className="text-[10px] text-yellow-500 font-black uppercase tracking-widest mb-2">🏅 Thành tích</p>
        <div className="grid grid-cols-2 gap-2">
            {cell('⏱️', 'Tổng giờ học', fmtStudyTime(u.studySecTotal), 'text-emerald-300', Number(u.studySecTotal) > 0 ? 'tính từ khi có bộ đếm giờ' : 'chưa có dữ liệu')}
            {cell('💎', 'Đỉnh Linh Thạch', spiritPeakOf(u).toLocaleString('vi-VN'), 'text-cyan-300', 'cao nhất từng đạt')}
            {cell('🏆', 'Điểm mùa', (u.seasonScore || 0).toLocaleString('vi-VN'), 'text-green-400', 'mùa hiện tại')}
            {cell('🔥', 'Chuỗi ngày', days + ' ngày', 'text-orange-300', streakNote)}
        </div>
    </div>;
}
