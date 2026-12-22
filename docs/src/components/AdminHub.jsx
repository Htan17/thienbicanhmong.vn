import { ModerationPanel, ResearchDashboard } from '../app/lazyScreens.jsx';

/** BẢNG QUẢN TRỊ GỘP: một màn duy nhất, hai tab.
 *  🛡️ Kiểm duyệt (canModerate = admin) · 📊 Thống kê (canResearch = admin hoặc tài khoản nghiên cứu).
 *  Chỉ có một quyền thì không hiện thanh tab. Tab đã mở được GIỮ (ẩn chứ không huỷ) để chuyển qua lại không phải tải lại số liệu;
 *  tab chưa mở thì chưa tải gì (không tốn lượt đọc Firestore). Quyền thật vẫn do Firestore Rules kiểm tra, ở đây chỉ chọn cái được vẽ. */
export const AdminHub = ({ adminUid, users, guilds, canModerate, canResearch, initialTab, onBack, playSfx }) => {
    const { useState } = React;
    const first = canModerate && !(initialTab === 'STATS' && canResearch) ? 'MOD' : 'STATS';
    const [tab, setTab] = useState(first);
    const [seen, setSeen] = useState({ [first]: true });
    if (!adminUid || (!canModerate && !canResearch)) return null;
    const tabs = [['MOD', '🛡️ Kiểm duyệt', 'Báo cáo & nội dung ẩn'], ['STATS', '📊 Thống kê', 'Số liệu ẩn danh']].filter(([k]) => (k === 'MOD' ? canModerate : canResearch));
    const go = (k) => { if (playSfx) playSfx('TAB'); setTab(k); setSeen(s => (s[k] ? s : { ...s, [k]: true })); };
    return (
        <div className="w-[calc(100%-1rem)] max-w-6xl text-left animate-fadeIn">
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 mb-3 bg-gradient-to-r from-sky-600/30 via-violet-600/30 to-pink-600/30 border border-violet-500/40 p-2.5">
                <button onClick={() => { if (playSfx) playSfx('CLICK'); if (onBack) onBack(); }} className="text-[10px] text-zinc-300 hover:text-white font-bold uppercase shrink-0">← Hồ sơ</button>
                <h2 className="flex-1 min-w-[200px] text-sm sm:text-base font-black uppercase tracking-widest text-white">🛡️ Bảng Quản Trị</h2>
            </div>
            {tabs.length > 1 && (
                <div className="flex gap-1.5 mb-3 tk-tabrow" role="tablist" aria-label="Bảng quản trị">
                    {tabs.map(([k, a, b]) => (
                        <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)} className={`flex-1 py-2.5 text-[11px] font-black uppercase border min-h-[44px] ${tab === k ? 'bg-sky-600 text-white border-sky-400' : 'bg-black text-zinc-400 border-zinc-700 hover:text-white'}`}>{a} <span className="font-bold normal-case opacity-80">· {b}</span></button>
                    ))}
                </div>
            )}
            {canModerate && seen.MOD && (
                <div role="tabpanel" style={{ display: tab === 'MOD' ? 'block' : 'none' }}>
                    <div style={{ margin: '0 auto', maxWidth: 760 }}><ModerationPanel embedded adminUid={adminUid} onBack={onBack} playSfx={playSfx} /></div>
                </div>
            )}
            {canResearch && seen.STATS && (
                <div role="tabpanel" style={{ display: tab === 'STATS' ? 'block' : 'none' }}>
                    <ResearchDashboard embedded adminUid={adminUid} users={users} guilds={guilds} onBack={onBack} playSfx={playSfx} />
                </div>
            )}
        </div>
    );
};
