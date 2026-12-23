import { fmtStudyTime, spiritPeakOf } from '../../lib/profileTotals.js';
import { SEASONS } from '../../lib/studyPass.js';

/** Dải thành tích trong hồ sơ: tổng giờ học · đỉnh Linh Thạch · điểm mùa · chuỗi ngày. Số liệu công khai trên users/{uid}. */
export function ProfileAchievements({ u }) {
    if (!u) return null;
    const cell = (icon, label, val, cls, sub) => <div className="tk-ach-cell bg-black p-3 border border-zinc-800 text-left shadow-md">
        <span className="text-zinc-500 block text-[9px] uppercase mb-1">{icon} {label}</span><span className={'font-black text-[13px] ' + cls}>{val}</span>{sub && <span className="block text-[9px] text-zinc-500 mt-0.5">{sub}</span>}</div>;
    return <div className="tk-ach mt-4" aria-label="Thành tích">
        <p className="text-[10px] text-yellow-500 font-black uppercase tracking-widest mb-2">🏅 Thành tích</p>
        <div className="grid grid-cols-2 gap-2">
            {cell('⏱️', 'Tổng giờ học', fmtStudyTime(u.studySecTotal), 'text-emerald-300', Number(u.studySecTotal) > 0 ? 'tính từ khi có bộ đếm giờ' : 'chưa có dữ liệu')}
            {cell('💎', 'Đỉnh Linh Thạch', spiritPeakOf(u).toLocaleString('vi-VN'), 'text-cyan-300', 'cao nhất từng đạt')}
            {cell('🏆', 'Điểm mùa', (u.seasonScore || 0).toLocaleString('vi-VN'), 'text-green-400', 'mùa hiện tại')}
            {cell('🔥', 'Chuỗi ngày', (u.streakCount || 0) + ' ngày', 'text-orange-300', 'đăng nhập liên tiếp')}
        </div>
    </div>;
}
