/**
 * RESEARCH_DASHBOARD - Bảng điều khiển nghiên cứu KHKT (CHỈ ĐỌC).
 *
 * Nguồn số liệu (ưu tiên theo thứ tự):
 *  1) Cloud Function callable `getResearchStats` (máy chủ tự kiểm tra admins/{uid}, trả số liệu tổng hợp ẩn danh).
 *  2) Chế độ dự phòng: nếu function CHƯA triển khai / không gọi được (ví dụ dự án đang ở gói Spark, không deploy được
 *     Cloud Functions) thì tính từ danh sách `users`, `guilds` mà App.jsx ĐÃ tải sẵn (không thêm lượt đọc Firestore).
 *     Chế độ này không có số Bí Tịch/Video chia sẻ vì rules chặn client liệt kê quizShares/videoShares.
 *
 * - Chỉ admin thấy màn này (App.jsx kiểm tra isAdmin). Không có thao tác ghi dữ liệu nào trong file này.
 * - Biểu đồ vẽ bằng SVG/CSS thuần, không cần thư viện ngoài.
 */

import { FUNCTIONS_REGION } from '../config/functionsConfig.js'; // region dùng chung với backend
import { firestore } from '../config/firebase.js';
import { loadResearchLogs, summarizeLogs } from '../lib/researchLog.js'; // nhật ký ẩn danh: researchSnapshots + activityLogs
// Thông điệp lỗi gọn cho bảng quản trị (trước đây hàm này được gọi nhưng CHƯA được khai báo -> ReferenceError che mất lỗi thật khi tải thống kê thất bại).
const errMessage = (e) => String((e && (e.message || e.code)) || 'Lỗi không xác định').replace(/^FirebaseError:\s*/i, '').slice(0, 200);
const DAY = 86400000;
const PERIODS = [7, 14, 30];
const LEARNER_MAX = 300;   // bảng học viên ẩn danh: tối đa 300 dòng (đủ cho nghiên cứu, không nặng máy)

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const nf = (v) => Math.round(num(v)).toLocaleString('vi-VN');
const fmtDuration = (sec) => {
    sec = Math.max(0, Math.round(num(sec)));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${nf(h)} giờ ${m} phút` : `${m} phút`;
};
const pct = (a, b) => (b > 0 ? Math.round((num(a) / b) * 100) : 0);

// Bảng màu riêng cho Dashboard (mỗi nhóm số liệu một màu để dễ phân biệt)
const COLORS = {
    sky: { bar: '#38bdf8', text: 'text-sky-300', bg: 'from-sky-500/25 to-sky-900/10', border: 'border-sky-500/50' },
    emerald: { bar: '#34d399', text: 'text-emerald-300', bg: 'from-emerald-500/25 to-emerald-900/10', border: 'border-emerald-500/50' },
    violet: { bar: '#a78bfa', text: 'text-violet-300', bg: 'from-violet-500/25 to-violet-900/10', border: 'border-violet-500/50' },
    amber: { bar: '#fbbf24', text: 'text-amber-300', bg: 'from-amber-500/25 to-amber-900/10', border: 'border-amber-500/50' },
    rose: { bar: '#fb7185', text: 'text-rose-300', bg: 'from-rose-500/25 to-rose-900/10', border: 'border-rose-500/50' },
    orange: { bar: '#fb923c', text: 'text-orange-300', bg: 'from-orange-500/25 to-orange-900/10', border: 'border-orange-500/50' },
    teal: { bar: '#2dd4bf', text: 'text-teal-300', bg: 'from-teal-500/25 to-teal-900/10', border: 'border-teal-500/50' },
    pink: { bar: '#f472b6', text: 'text-pink-300', bg: 'from-pink-500/25 to-pink-900/10', border: 'border-pink-500/50' }
};
const MEDAL = ['#fbbf24', '#cbd5e1', '#fb923c'];

// ---------- Chế độ dự phòng: tính từ dữ liệu app đã tải ----------
const hashCode = (uid) => {
    let h = 2166136261;
    const s = 'rs:' + String(uid);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'HS-' + (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
};
const computeLocal = (users, guilds) => {
    const list = Array.isArray(users) ? users.filter(u => u && u.uid) : [];
    const now = Date.now();
    const sum = (f) => list.reduce((s, u) => s + num(f(u)), 0);
    const top = (key) => list.filter(u => num(u[key]) > 0).sort((a, b) => num(b[key]) - num(a[key])).slice(0, 10).map(u => ({ code: hashCode(u.uid), value: num(u[key]) }));
    const learners = list.filter(u => num(u.studySeconds) > 0).length;
    const totalStudy = sum(u => u.studySeconds);
    const periods = {};
    PERIODS.forEach(d => {
        const a = list.filter(u => num(u.lastActive) >= now - d * DAY).length;
        periods[d] = { days: d, activeUsers: a, inactiveUsers: Math.max(0, list.length - a), newQuizShares: null, newVideoShares: null };
    });
    return {
        generatedAt: now, activeWindowDays: 30, totalUsers: list.length, totalStudySeconds: totalStudy,
        averageStudySeconds: learners ? Math.round(totalStudy / learners) : 0, learnersCount: learners,
        totalSpirit: sum(u => u.spirit), totalFame: sum(u => u.fame), totalSeasonScore: sum(u => u.seasonScore), totalStreak: sum(u => u.streakCount),
        totalQuizShares: null, totalVideoShares: null, totalGuilds: guilds ? (Array.isArray(guilds) ? guilds.length : Object.keys(guilds).length) : 0,
        activeUsers: periods[30].activeUsers, inactiveUsers: periods[30].inactiveUsers, periods,
        learnerRows: list.map(u => ({ code: hashCode(u.uid), study: num(u.studySeconds), streak: num(u.streakCount), season: num(u.seasonScore), last: num(u.lastActive) })).sort((a, b) => b.study - a.study).slice(0, LEARNER_MAX),
        topStudyUsers: top('studySeconds'), topStreakUsers: top('streakCount'), topSeasonUsers: top('seasonScore'),
        unavailable: [
            { key: 'dailyStudySeconds', missing: 'Chưa có lịch sử thời gian học theo ngày (studySeconds chỉ là số tích lũy)' },
            { key: 'modeUsage', missing: 'Chưa có trường hoặc log ghi Chế độ Học tập / Bí Tịch' },
            { key: 'lessonCompletionRate', missing: 'Chưa có số bài bắt đầu và hoàn thành (seasonLessons bị đặt lại mỗi mùa)' }
        ]
    };
};

// ---------- Thành phần giao diện ----------
const memo = (c) => (typeof React !== 'undefined' && React.memo ? React.memo(c) : c); // tránh vẽ lại các khối không đổi
const CardRaw = ({ color = 'sky', icon, label, value, sub }) => {
    const c = COLORS[color];
    return (
        <div className={`bg-gradient-to-br ${c.bg} border ${c.border} p-3 min-w-0`}>
            <p className={`text-[9px] font-black uppercase tracking-wide truncate ${c.text}`}>{icon} {label}</p>
            <p className="text-lg font-black text-white mt-1 break-words leading-tight">{value}</p>
            {sub && <p className="text-[9px] text-zinc-400 mt-0.5 leading-snug">{sub}</p>}
        </div>
    );
};

const SectionRaw = ({ color = 'sky', icon, title, note, children }) => {
    const c = COLORS[color];
    return (
        <section className="mb-5">
            <div className={`flex items-center gap-2 border-l-4 pl-2 mb-3`} style={{ borderColor: c.bar }}>
                <span className="text-base">{icon}</span>
                <div className="min-w-0">
                    <h3 className={`text-[11px] font-black uppercase tracking-widest ${c.text}`}>{title}</h3>
                    {note && <p className="text-[9px] text-zinc-500 leading-snug">{note}</p>}
                </div>
            </div>
            {children}
        </section>
    );
};

const PanelRaw = ({ title, note, children }) => (
    <div className="bg-black/60 border border-zinc-800 p-3">
        {title && <p className="text-[10px] font-black uppercase tracking-wider text-zinc-200 mb-1">{title}</p>}
        {note && <p className="text-[9px] text-zinc-500 mb-2 leading-snug">{note}</p>}
        {children}
    </div>
);

const NoDataRaw = ({ title, why, need }) => (
    <div className="border border-dashed border-zinc-700 bg-zinc-950/60 p-3">
        <p className="text-[10px] font-black uppercase tracking-wider text-zinc-300">{title}</p>
        <p className="text-[11px] text-zinc-400 font-bold mt-1">Chưa đủ dữ liệu để thống kê</p>
        {why && <p className="text-[9px] text-zinc-500 mt-1 leading-snug">Thiếu: {why}</p>}
        {need && <p className="text-[9px] text-zinc-600 mt-0.5 leading-snug">Cần bổ sung: {need}</p>}
    </div>
);

/** Top N cột ngang có huy chương */
const RankBarsRaw = ({ rows, color, fmt }) => {
    if (!rows.length) return <p className="text-center text-[11px] text-zinc-600 py-4">Chưa có dữ liệu</p>;
    const max = Math.max(1, ...rows.map(r => r.value));
    return (
        <div className="space-y-1.5">
            {rows.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                    <span className="w-5 h-5 shrink-0 flex items-center justify-center text-[9px] font-black rounded-sm" style={{ background: MEDAL[i] || '#27272a', color: i < 3 ? '#18181b' : '#a1a1aa' }}>{i + 1}</span>
                    <span className="w-[72px] text-[10px] text-zinc-300 font-mono shrink-0 truncate">{r.code}</span>
                    <div className="flex-1 bg-zinc-900 h-4 overflow-hidden">
                        <div className="h-full" style={{ width: `${Math.max(3, (r.value / max) * 100)}%`, background: `linear-gradient(90deg, ${color}66, ${color})` }} />
                    </div>
                    <span className="w-16 text-[9px] text-zinc-200 font-bold text-right shrink-0">{fmt(r.value)}</span>
                </div>
            ))}
        </div>
    );
};

/** Vòng tròn phần trăm */
const RingRaw = ({ value, total, color, label }) => {
    const R = 38, C2 = 2 * Math.PI * R, p = total > 0 ? Math.min(1, value / total) : 0;
    return (
        <div className="flex flex-col items-center">
            <svg viewBox="0 0 100 100" className="w-24 h-24" role="img" aria-label={label}>
                <circle cx="50" cy="50" r={R} fill="none" stroke="#27272a" strokeWidth="12" />
                <circle cx="50" cy="50" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="butt" strokeDasharray={`${p * C2} ${C2}`} transform="rotate(-90 50 50)" />
                <text x="50" y="55" textAnchor="middle" fontSize="20" fontWeight="800" fill="#f4f4f5">{Math.round(p * 100)}%</text>
            </svg>
            <p className="text-[9px] text-zinc-400 mt-1 text-center">{label}</p>
        </div>
    );
};

/** So sánh các kỳ 7 / 14 / 30 ngày bằng cột dọc */
const PeriodBarsRaw = ({ periods, selected, onPick, total, field, color, unit }) => {
    const vals = PERIODS.map(d => ({ d, v: periods && periods[d] ? periods[d][field] : null }));
    const max = Math.max(1, ...vals.map(x => num(x.v)));
    return (
        <div className="flex items-end justify-around gap-3 h-36 pt-2">
            {vals.map(({ d, v }) => {
                const on = d === selected;
                return (
                    <button key={d} onClick={() => onPick(d)} className="flex-1 flex flex-col items-center justify-end h-full group">
                        <span className="text-[11px] font-black text-white mb-1">{v == null ? '—' : nf(v)}</span>
                        <div className="w-full max-w-[64px] transition-all" style={{ height: `${v == null ? 4 : Math.max(6, (num(v) / max) * 100)}%`, background: on ? `linear-gradient(180deg, ${color}, ${color}99)` : `${color}55`, border: on ? `1px solid ${color}` : '1px solid transparent' }} />
                        <span className={`text-[10px] mt-1 font-black ${on ? 'text-white' : 'text-zinc-500'}`}>{d} ngày</span>
                        {total > 0 && v != null && <span className="text-[8px] text-zinc-500">{pct(v, total)}% {unit}</span>}
                    </button>
                );
            })}
        </div>
    );
};


/** Bảng học viên ẨN DANH: tìm theo mã, bấm tiêu đề cột để sắp xếp, phân trang, xuất CSV. Không có tên/email/uid. */
const LearnerTableRaw = ({ rows, scope }) => {
    const { useState, useMemo } = React;
    const [q, setQ] = useState(''), [col, setCol] = useState(scope === 'CONTINENT' ? 'season' : 'study'), [dir, setDir] = useState(-1), [limit, setLimit] = useState(25);
    const cols = scope === 'ALL' ? [['code', 'Mã'], ['study', 'Giờ học'], ['season', 'Điểm mùa'], ['streak', 'Streak'], ['last', 'Hoạt động gần nhất']] : scope === 'STUDY' ? [['code', 'Mã'], ['study', 'Giờ học'], ['streak', 'Streak'], ['last', 'Hoạt động gần nhất']] : [['code', 'Mã'], ['season', 'Điểm mùa'], ['streak', 'Streak'], ['last', 'Hoạt động gần nhất']];
    const fmtCell = (k, v) => k === 'study' ? (v / 3600).toFixed(1) : k === 'last' ? (v ? new Date(v).toLocaleDateString('vi-VN') : '—') : k === 'code' ? v : nf(v);
    const list = useMemo(() => { const t = q.trim().toLowerCase(); return rows.filter(r => !t || r.code.toLowerCase().includes(t)).sort((a, b) => (col === 'code' ? a.code.localeCompare(b.code) : num(a[col]) - num(b[col])) * dir); }, [rows, q, col, dir]);
    const pick = (k) => { if (k === col) setDir(d => -d); else { setCol(k); setDir(k === 'code' ? 1 : -1); } setLimit(25); };
    const exportCsv = () => {
        const head = cols.map(c => c[1]).join(','), body = list.map(r => cols.map(([k]) => k === 'last' ? (r.last ? new Date(r.last).toISOString().slice(0, 10) : '') : k === 'study' ? (r.study / 3600).toFixed(2) : r[k]).join(',')).join('\n');
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' })); a.download = 'hoc-vien-an-danh.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } catch (e) {}
    };
    return (
        <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
                <input value={q} onChange={e => { setQ(e.target.value); setLimit(25); }} placeholder="🔎 Tìm theo mã HS-…" style={{ minWidth: 160 }} className="flex-1 bg-black border border-zinc-700 text-white text-[11px] px-2 py-1.5 outline-none" />
                <span className="text-[9px] text-zinc-500">{nf(list.length)}/{nf(rows.length)} dòng</span>
                <button onClick={exportCsv} className="text-[10px] text-sky-300 font-bold uppercase border border-sky-700/60 px-2 py-1.5">⬇ CSV</button>
            </div>
            <div className="overflow-x-auto custom-scrollbar overflow-y-auto" style={{ maxHeight: '50vh' }}>
                <table className="w-full text-[11px] border-collapse">
                    <thead className="sticky top-0 bg-zinc-900"><tr>{cols.map(([k, n]) => <th key={k} onClick={() => pick(k)} aria-sort={k === col ? (dir > 0 ? 'ascending' : 'descending') : 'none'} className="text-left px-2 py-1.5 text-[9px] font-black uppercase text-zinc-400 border-b border-zinc-700 cursor-pointer select-none whitespace-nowrap">{n}{k === col ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>)}</tr></thead>
                    <tbody>{list.slice(0, limit).map(r => <tr key={r.code} className="border-b border-zinc-800">{cols.map(([k]) => <td key={k} className={'px-2 py-1 ' + (k === 'code' ? 'font-mono text-zinc-300' : 'text-zinc-100')}>{fmtCell(k, r[k])}</td>)}</tr>)}</tbody>
                </table>
            </div>
            {list.length === 0 && <p className="text-center text-[11px] text-zinc-600 py-4">Không có dòng nào khớp.</p>}
            {list.length > limit && <button onClick={() => setLimit(l => l + 50)} className="mt-2 w-full py-1.5 text-[10px] font-black uppercase border border-zinc-700 text-zinc-300">Xem thêm ({list.length - limit})</button>}
        </div>
    );
};

const LearnerTable = memo(LearnerTableRaw);
const Card = memo(CardRaw);
const Section = memo(SectionRaw);
const Panel = memo(PanelRaw);
const NoData = memo(NoDataRaw);
const RankBars = memo(RankBarsRaw);
const Ring = memo(RingRaw);
const PeriodBars = memo(PeriodBarsRaw);

const DAY_MODE = { STUDY: 'study', CONTINENT: 'thienkieu' };
const MODE_NAME = { study: 'Chế độ Học tập', thienkieu: 'Bí Tịch' };
/** Khối "Nhật ký nghiên cứu": giờ học theo ngày, tỉ lệ chế độ, tỉ lệ hoàn thành bài. Chỉ chỉ-đọc; thiếu dữ liệu -> khung "Chưa đủ dữ liệu" như cũ. */
export const ResearchLogSection = ({ d, scope, period, why }) => {
    const rs = d.research || null;
    const modes = scope === 'ALL' ? ['study', 'thienkieu'] : [DAY_MODE[scope] || 'study'];   // ALL = hiện cả 2 chế độ
    const since = Date.now() - period * DAY;
    const daily = rs && Array.isArray(rs.daily) ? rs.daily.slice(-period) : [];
    const sum = rs ? summarizeLogs(rs.logs, since) : null;
    const hasMode = !!(sum && sum.hasData), hasLessons = !!(sum && sum.hasLessons);
    const noteErr = rs && rs.err ? (/permission/i.test(rs.err) ? 'Rules chưa cho admin đọc nhật ký: hãy deploy firestore.rules mới.' : 'Không đọc được nhật ký (' + rs.err + ').') : '';
    const views = modes.map(mode => {
        const dayVal = (r) => (mode === 'study' ? r.secStudy : r.secThienkieu);
        return { mode, dayVal, hasDaily: daily.some(r => dayVal(r) > 0), maxSec: Math.max(1, ...daily.map(dayVal)), totSec: daily.reduce((a, r) => a + dayVal(r), 0), totUsers: daily.reduce((a, r) => a + r.users, 0), lm: sum ? sum.modes[mode] : null };
    });
    const dailyViews = views.filter(v => v.hasDaily);
    const doneViews = views.filter(v => hasLessons && v.lm && v.lm.start + v.lm.done > 0);
    const ready = dailyViews.length > 0 || hasMode;
    return (
        <Section color="violet" icon={ready ? '🧭' : '🧪'} title={ready ? 'Nhật ký nghiên cứu' : 'Chưa đủ dữ liệu'} note={ready ? `${period} ngày gần nhất · ẩn danh (mã băm, không uid/email) · số liệu bắt đầu tích lũy từ lúc bản cập nhật này chạy.` : 'Các chỉ tiêu này cần Firestore lưu thêm lịch sử; hệ thống không suy đoán số liệu.'}>
            {noteErr && <p className="text-[10px] text-amber-300 mb-2" data-testid="rs-log-err">⚠️ {noteErr}</p>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {dailyViews.length > 0 ? dailyViews.map(({ mode, dayVal, maxSec, totSec, totUsers }) => (
                    <Panel key={'daily-' + mode} title={'Thời gian học theo ngày · ' + MODE_NAME[mode]} note="Giờ học thật: tab đang mở và có thao tác (không tính treo máy).">
                        <div className="flex items-end gap-[3px] h-28" data-testid="rs-daily">
                            {daily.map(r => { const v = dayVal(r); return (
                                <div key={r.day} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full" title={`${r.day}: ${Math.round(v / 60)} phút · ${r.users} người`}>
                                    <div style={{ height: `${v > 0 ? Math.max(6, (v / maxSec) * 100) : 2}%`, background: v > 0 ? COLORS.sky.bar : '#3f3f46' }} className="w-full" />
                                    <span className="text-[7px] text-zinc-500 mt-0.5">{r.day.slice(8)}/{r.day.slice(5, 7)}</span>
                                </div>); })}
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-2">Tổng <b className="text-white">{fmtDuration(totSec)}</b> · TB <b className="text-white">{fmtDuration(daily.length ? totSec / daily.length : 0)}</b>/ngày · {nf(totUsers)} lượt người hoạt động</p>
                    </Panel>
                )) : (scope === 'STUDY' || scope === 'ALL' || rs) && <NoData title="Thời gian học theo ngày" why={why('dailyStudySeconds')} need="researchSnapshots/{yyyy-mm-dd}: mỗi ngày ghi tổng thời gian học và số người hoạt động (lưu thẳng Firestore)" />}
                {hasMode ? (
                    <Panel title="Tỉ lệ Chế độ Học / Bí Tịch" note="Theo số lượt hoạt động đã ghi (phiên + bài).">
                        {['study', 'thienkieu'].map(m => { const x = sum.modes[m]; const p = pct(x.events, sum.totalEvents); return (
                            <div key={m} className="mb-2" data-testid={'rs-mode-' + m}>
                                <div className="flex justify-between text-[10px] text-zinc-300"><span>{MODE_NAME[m]}</span><span className="font-black text-white">{p}% · {nf(x.events)} lượt · {nf(x.users)} người</span></div>
                                <div className="h-2 bg-zinc-800"><div style={{ width: p + '%', background: m === 'study' ? COLORS.emerald.bar : COLORS.violet.bar }} className="h-full" /></div>
                            </div>); })}
                    </Panel>
                ) : <NoData title="Tỉ lệ Chế độ Học / Bí Tịch" why={why('modeUsage')} need="activityLogs/{id} {uidHash, mode, ts}" />}
                {doneViews.length > 0 ? doneViews.map(({ mode, lm }) => (
                    <Panel key={'done-' + mode} title={'Tỉ lệ hoàn thành bài · ' + MODE_NAME[mode]} note="Bài hoàn thành / bài bắt đầu (lượt quiz nhận thưởng).">
                        <div className="flex items-center justify-center" data-testid="rs-completion"><Ring value={Math.min(lm.done, Math.max(lm.start, lm.done))} total={Math.max(lm.start, lm.done)} color={COLORS.emerald.bar} label={`${nf(lm.done)} hoàn thành / ${nf(lm.start)} bắt đầu`} /></div>
                    </Panel>
                )) : <NoData title="Tỉ lệ hoàn thành bài" why={why('lessonCompletionRate')} need="activityLogs với type lesson_start / lesson_done" />}
            </div>
        </Section>
    );
};

export const ResearchDashboard = ({ adminUid, users, guilds, onBack, playSfx, embedded }) => {
    const { useState, useEffect, useCallback, useRef, useMemo } = React;
    const [state, setState] = useState({ status: 'loading', data: null, error: '', denied: false, source: 'server' });
    const [period, setPeriod] = useState(7);
    const scope = 'ALL';   // GỘP: trước đây chuyển tab STUDY (toàn server · chế độ Học) / CONTINENT (toàn đại lục · Bí Tịch); nay hiện cả hai trong một bảng (các hàm con vẫn nhận 'STUDY'/'CONTINENT' để tương thích)
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

    const usersRef = useRef(users); usersRef.current = users;
    const guildsRef = useRef(guilds); guildsRef.current = guilds;

    // Số liệu lấy THẲNG từ Firestore (users + guilds) rồi tính tại máy admin - KHÔNG phụ thuộc Cloud Functions (thư mục functions vẫn giữ nguyên).
    const load = useCallback(async () => {
        setState(s => ({ ...s, status: 'loading', error: '', denied: false }));
        try {
            // ĐỌC THẲNG FIRESTORE (không phụ thuộc Cloud Functions): dùng dữ liệu app đã tải; chưa có thì tải trực tiếp users/guilds (Rules cho admin đọc).
            let u = usersRef.current, g = guildsRef.current;
            if (!Array.isArray(u) || u.length === 0) { const sn = await firestore.collection('users').limit(5000).get(); u = sn.docs.map(dc => ({ id: dc.id, uid: dc.id, ...dc.data() })); }
            if (!Array.isArray(g) || g.length === 0) { try { const sn = await firestore.collection('guilds').limit(1000).get(); g = sn.docs.map(dc => ({ id: dc.id, ...dc.data() })); } catch (e2) { g = []; } }
            const data = computeLocal(u, g);
            // Nhật ký nghiên cứu (giờ học theo ngày, chế độ, bài bắt đầu/hoàn thành): lỗi quyền/chưa có -> giữ khối "Chưa đủ dữ liệu"
            try { const rs = await loadResearchLogs(firestore, 30); data.research = { daily: rs.daily, logs: rs.logs, err: rs.err ? String(rs.err.code || rs.err.message || rs.err) : '' }; } catch (e4) { data.research = null; }
            // Chia sẻ công khai (bảng community: nhẹ, cho phép liệt kê ≤100 bản mới nhất) → đếm Bí Tịch / Video / Bộ từ mới theo kỳ, đọc thẳng Firestore
            try {
                const cs = await firestore.collection('community').orderBy('createdAt', 'desc').limit(100).get(); const rows = cs.docs.map(dc => dc.data() || {});
                const ts = (r) => { const c = r.createdAt; return c && c.toMillis ? c.toMillis() : (typeof c === 'number' ? c : 0); }; const now = Date.now();
                const cnt = (type, days) => rows.filter(r => r.type === type && ts(r) >= now - days * DAY).length;
                PERIODS.forEach(dd => { data.periods[dd].newQuizShares = cnt('quiz', dd); data.periods[dd].newVideoShares = cnt('video', dd); data.periods[dd].newDeckShares = cnt('deck', dd); });
                data.totalQuizShares = rows.filter(r => r.type === 'quiz').length; data.totalVideoShares = rows.filter(r => r.type === 'video').length; data.totalDeckShares = rows.filter(r => r.type === 'deck').length; data.sharesNote = rows.length >= 100 ? '100 bản mới nhất' : 'tất cả';
            } catch (e3) { /* rules chưa cho: giữ "—" */ }
            if (alive.current) setState({ status: 'ready', data, error: '', denied: false, source: 'firestore' });
        } catch (e) {
            const code = String((e && e.code) || '').replace('functions/', '');
            if (alive.current) setState({ status: 'error', data: null, error: errMessage(e), denied: code === 'permission-denied', source: 'firestore' });
        }
    }, []);
    // Quyền thật được kiểm tra trong Cloud Function; adminUid chỉ để chắc chắn component không vẽ khi thiếu phiên đăng nhập.
    useEffect(() => { if (adminUid) load(); }, [adminUid, load]);

    const { status, data, error, denied, source } = state;
    const d = data || {};
    const P = d.periods || {};
    const cur = P[period] || {};
    const missing = Array.isArray(d.unavailable) ? d.unavailable : [];
    const why = (key) => (missing.find(m => m.key === key) || {}).missing;
    const toRows = (arr) => (Array.isArray(arr) ? arr : []).map(r => ({ code: r.code, value: num(r.value) }));
    // Các danh sách Top chỉ tính lại khi dữ liệu đổi (không tính lại khi bấm đổi kỳ 7/14/30)
    const rowsStudy = useMemo(() => toRows(d.topStudyUsers), [data]);
    const rowsStreak = useMemo(() => toRows(d.topStreakUsers), [data]);
    const rowsSeason = useMemo(() => toRows(d.topSeasonUsers), [data]);
    const onPickPeriod = useCallback((p) => { if (playSfx) playSfx('CLICK'); setPeriod(p); }, [playSfx]);
    if (!adminUid) return null;
    const isEmpty = status === 'ready' && num(d.totalUsers) === 0;
    const activePct = pct(cur.activeUsers, d.totalUsers);

    return (
        <div className={(embedded ? 'w-full' : 'w-[calc(100%-1rem)]') + ' max-w-6xl bg-zinc-900 border border-sky-900/60 p-3 sm:p-4 text-left animate-fadeIn max-h-[calc(100vh-5.5rem)] overflow-y-auto custom-scrollbar'} style={embedded ? { maxHeight: 'calc(100vh - 9rem)' } : undefined}>
            {/* Thanh đầu: nút quay lại | tiêu đề + nguồn | tải lại — nằm ngang */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 mb-3 bg-gradient-to-r from-sky-600/30 via-violet-600/30 to-pink-600/30 border border-violet-500/40 p-2.5">
                {!embedded && <button onClick={() => { if (playSfx) playSfx('CLICK'); if (onBack) onBack(); }} className="text-[10px] text-zinc-300 hover:text-white font-bold uppercase shrink-0">← Hồ sơ</button>}
                <div className="flex-1 min-w-[200px]">
                    {embedded ? <h2 className="text-sm sm:text-base font-black uppercase tracking-widest text-white">📊 Thống kê <span className="text-[9px] font-bold text-zinc-300 normal-case tracking-normal">· chỉ xem · số liệu tổng hợp ẩn danh</span></h2> : <h2 className="text-sm sm:text-base font-black uppercase tracking-widest text-white">📊 Bảng Quản Trị <span className="text-[9px] font-bold text-zinc-300 normal-case tracking-normal">· chỉ xem · số liệu tổng hợp ẩn danh</span></h2>}
                    {status === 'ready' && (
                        <p className="mt-1 inline-block text-[9px] font-bold px-2 py-0.5" style={{ background: '#064e3b', color: '#6ee7b7' }}>
                            🔥 Nguồn: Firestore (đọc trực tiếp, không cần Cloud Functions)
                            {d.generatedAt ? ` · ${new Date(d.generatedAt).toLocaleTimeString('vi-VN')}` : ''}
                        </p>
                    )}
                </div>
                <button onClick={() => { if (playSfx) playSfx('CLICK'); load(); }} disabled={status === 'loading'} className="text-[10px] text-sky-300 font-bold uppercase border border-sky-700/60 px-2 py-1 disabled:opacity-40 shrink-0">{status === 'loading' ? 'Đang tải…' : 'Tải lại số liệu'}</button>
            </div>

            {status === 'loading' && <p className="text-center text-zinc-500 text-[11px] py-10">Đang tải số liệu…</p>}

            {status === 'error' && (
                <div className="text-center py-8">
                    <p className={`text-[12px] font-bold ${denied ? 'text-rose-400' : 'text-orange-300'}`}>{error}</p>
                    {!denied && <button onClick={load} className="mt-3 text-[10px] text-sky-300 font-bold uppercase border border-sky-700/60 px-3 py-1.5">Thử lại</button>}
                </div>
            )}

            {isEmpty && <p className="text-center text-zinc-500 text-[11px] py-10">Chưa có người dùng nào để thống kê.</p>}

            {status === 'ready' && !isEmpty && (<>
                {/* Dải số liệu tổng quan: 1 hàng ngang, tự xuống dòng theo bề rộng màn hình */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
                    <Card color="sky" icon="👤" label="Người dùng" value={nf(d.totalUsers)} sub={`${nf(d.learnersCount)} người đã học`} />
                    <Card color="emerald" icon="✅" label={`Hoạt động ${period} ngày`} value={nf(cur.activeUsers)} sub={`${activePct}% tổng số người dùng`} />
                    <>
                        <Card color="violet" icon="⏱️" label="Tổng thời gian học" value={fmtDuration(d.totalStudySeconds)} sub="Toàn server" />
                        <Card color="teal" icon="⏰" label="Học trung bình" value={fmtDuration(d.averageStudySeconds)} sub={`Trên ${nf(d.learnersCount)} người đã học`} />
                        <Card color="rose" icon="🔥" label="Tổng streak" value={nf(d.totalStreak)} />
                        <Card color="orange" icon="🎥" label="Video đã chia sẻ" value={d.totalVideoShares == null ? '—' : nf(d.totalVideoShares)} sub={d.sharesNote ? 'Cộng đồng · ' + d.sharesNote : ''} />
                        <Card color="emerald" icon="🗂️" label="Bộ từ đã chia sẻ" value={d.totalDeckShares == null ? '—' : nf(d.totalDeckShares)} sub={d.sharesNote ? 'Cộng đồng · ' + d.sharesNote : ''} />
                        <Card color="amber" icon="🏆" label="Tổng điểm mùa" value={nf(d.totalSeasonScore)} sub="Bí Tịch · toàn đại lục" />
                        <Card color="sky" icon="💎" label="Tổng Linh Thạch" value={nf(d.totalSpirit)} sub="Toàn đại lục" />
                        <Card color="amber" icon="⭐" label="Tổng Danh Vọng" value={nf(d.totalFame)} sub="Toàn đại lục" />
                        <Card color="violet" icon="🏯" label="Tông Môn" value={nf(d.totalGuilds)} sub="Toàn đại lục" />
                        <Card color="pink" icon="📚" label="Bí Tịch đã chia sẻ" value={d.totalQuizShares == null ? '—' : nf(d.totalQuizShares)} sub={d.sharesNote ? 'Cộng đồng · ' + d.sharesNote : ''} />
                    </>
                </div>

                <Section color="emerald" icon="📅" title="Hoạt động theo kỳ" note="Số người có lần hoạt động gần nhất nằm trong kỳ. Bấm một cột hoặc nút kỳ để đổi kỳ cho toàn bảng.">
                    <div className="flex gap-1.5 mb-3 max-w-md">
                        {PERIODS.map(p => (
                            <button key={p} onClick={() => onPickPeriod(p)} className={`flex-1 py-1.5 text-[10px] font-black uppercase border ${period === p ? 'bg-emerald-700 text-white border-emerald-300' : 'bg-black text-zinc-400 border-zinc-700 hover:border-emerald-700'}`}>{p} ngày</button>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                        <Panel title="Người dùng hoạt động" note="So sánh 7 / 14 / 30 ngày gần nhất">
                            <PeriodBars periods={P} selected={period} onPick={onPickPeriod} total={num(d.totalUsers)} field="activeUsers" color={COLORS.emerald.bar} unit="tổng" />
                        </Panel>
                        <Panel title={`Tỉ lệ hoạt động / không hoạt động (${period} ngày)`}>
                            <div className="flex items-center justify-around h-full min-h-[9rem]">
                                <Ring value={num(cur.activeUsers)} total={num(d.totalUsers)} color={COLORS.emerald.bar} label="Hoạt động" />
                                <div className="space-y-1.5 text-[10px]">
                                    <p className="text-emerald-300 font-bold">● Hoạt động: {nf(cur.activeUsers)}</p>
                                    <p className="text-zinc-400 font-bold">● Không hoạt động: {nf(cur.inactiveUsers)}</p>
                                </div>
                            </div>
                        </Panel>
                        {cur.newQuizShares != null ? (
                            <Panel title="Chia sẻ mới theo kỳ" note="Tính từ ngày tạo mã chia sẻ (createdAt)">
                                <div className="grid grid-cols-2 gap-2">
                                    <Card color="pink" icon="📚" label={`Bí Tịch mới · ${period} ngày`} value={nf(cur.newQuizShares)} />
                                    <Card color="orange" icon="🎥" label={`Video mới · ${period} ngày`} value={nf(cur.newVideoShares)} />
                                    <Card color="emerald" icon="🗂️" label={`Bộ từ mới · ${period} ngày`} value={nf(cur.newDeckShares)} />
                                </div>
                            </Panel>
                        ) : (
                            <NoData title="Chia sẻ mới theo kỳ" why="Không đọc được bảng community (Rules)" need="Cho phép admin liệt kê collection community" />
                        )}
                    </div>
                </Section>

                <Section color="amber" icon="🏅" title="Bảng xếp hạng ẩn danh" note="Mã HS-xxxxxx không suy ngược được ra tài khoản.">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                        <Panel title="Top 10 thời gian học" note="Chế độ Học · tổng thời gian tích lũy">
                            <RankBars rows={rowsStudy} color={COLORS.sky.bar} fmt={v => (v / 3600).toFixed(1) + ' giờ'} />
                        </Panel>
                        <Panel title="Top 10 streak" note="Số ngày liên tiếp">
                            <RankBars rows={rowsStreak} color={COLORS.rose.bar} fmt={v => nf(v) + ' ngày'} />
                        </Panel>
                        <Panel title="Top 10 điểm mùa" note="Bí Tịch · seasonScore hiện tại">
                            <RankBars rows={rowsSeason} color={COLORS.amber.bar} fmt={v => nf(v)} />
                        </Panel>
                    </div>
                </Section>

                <Section color="sky" icon="🧑‍🎓" title="Bảng học viên ẩn danh" note={`Tối đa ${LEARNER_MAX} học viên học nhiều nhất · mã HS-xxxxxx, không có tên/email.`}>
                    <Panel><LearnerTable rows={Array.isArray(d.learnerRows) ? d.learnerRows : []} scope={scope} /></Panel>
                </Section>

                <ResearchLogSection d={d} scope={scope} period={period} why={why} />
            </>)}
        </div>
    );
};
