import { RANKS } from '../../config/gameData.js';
import { UserName } from '../../components/common.jsx';
import { PassLevelBadge } from './PassLevelBadge.jsx';
import { ProfileAchievements } from './ProfileAchievements.jsx';
import { liveStreak } from '../../lib/economyPlans.js';
import { ProfileStats } from './ProfileStats.jsx';
import { isFollowing, setFollow, fetchPublicPrefs } from '../../lib/profileStats.js';
import { viewUser } from '../../lib/studyTools.js';
import { copyText } from '../../lib/copyText.js';

const { useState, useEffect } = React;

export function ViewProfileScreen({ core, nav, social }) {
    const { setReportTarget, user, viewingUser } = core;
    const { changeAppState } = nav;
    const { sendFriendReqToUser } = social;
    const isSelf = !viewingUser.uid || viewingUser.uid === user?.uid;
    const [pub, setPub] = useState({ showStats: true, allowFollow: true }); // quyền riêng tư công khai của người đang xem (Cá nhân hóa → Quyền riêng tư)
    useEffect(() => { let alive = true; setPub({ showStats: true, allowFollow: true }); if (viewingUser.uid && viewingUser.uid !== (user && user.uid)) fetchPublicPrefs(viewingUser.uid).then(v => { if (alive) setPub(v); }); return () => { alive = false; }; }, [viewingUser.uid]);
    const [following, setFollowing] = useState(false); const [fBusy, setFBusy] = useState(false); const [statsKey, setStatsKey] = useState(0);
    useEffect(() => { let alive = true; setFollowing(false); if (!isSelf && user) isFollowing(user.uid, viewingUser.uid).then(v => { if (alive) setFollowing(v); }).catch(() => {}); return () => { alive = false; }; }, [viewingUser.uid, user && user.uid]);
    const toggleFollow = async () => {
        if (fBusy || isSelf) return; setFBusy(true);
        try { await setFollow(user.uid, viewingUser.uid, !following); setFollowing(!following); setStatsKey(k => k + 1); }
        catch (e) { alert('Không thực hiện được: ' + String((e && e.message) || '').slice(0, 100)); }
        setFBusy(false);
    };
    const backTo = viewingUser._from || 'DASHBOARD'; // mở từ Cộng đồng thì đóng lại về Cộng đồng
    return (
                    <div className="vp-card w-full max-w-xs max-h-full overflow-y-auto custom-scrollbar bg-zinc-900 border border-yellow-500/50 p-6 text-center shadow-2xl animate-fadeIn">
                      <div className="vp-grid"><div className="vp-left">
                        <img src={viewingUser.photo} className={`w-28 h-28 mx-auto object-cover mb-4 ${viewUser(viewingUser).frame ? 'frame-'+viewingUser.frame : 'border-2 border-yellow-500'} ${viewUser(viewingUser).aura||''}`} alt="avatar" />
                        <div className="inline-block bg-black px-3 py-1 border border-yellow-500 text-yellow-500 text-[10px] font-black uppercase mb-4 shadow-[0_0_5px_rgba(234,179,8,0.2)]">{RANKS.find(r => r.id === viewingUser.rank)?.name || 'Vô Danh'}</div>
                        <div><UserName u={viewingUser} cls="text-2xl tracking-wider drop-shadow-[0_0_5px_currentColor]" /></div>
                        <div className="flex items-center justify-center gap-2 mt-3">
                            <span className="text-[10px] text-zinc-400 font-black bg-black px-3 py-2 border border-cyan-900 uppercase">ID: <span className="text-cyan-400">{viewingUser.gameId || viewingUser.uid}</span></span>
                            <button onClick={()=>copyText(viewingUser.gameId || viewingUser.uid, "Đã chép ID!")} className="text-[10px] font-black bg-zinc-800 text-white px-3 py-2 uppercase">Chép</button>
                        </div>
                        {viewingUser.guild && <div className="text-[11px] text-cyan-400 font-black mt-3 uppercase tracking-widest">🏯 Bang Phái: {viewingUser.guild}</div>}
                        <div className="bg-black border border-zinc-800 p-3 mt-5 text-left shadow-inner">
                            <p className="text-[10px] text-yellow-500 font-black mb-2 uppercase">Di Ngôn:</p>
                            <p className="text-[12px] text-zinc-400 italic font-playfair">"{viewingUser.bio || 'Kẻ vô danh.'}"</p>
                        </div>
                      </div><div className="vp-right">
                        <div className="grid grid-cols-2 gap-3 mt-5 text-[11px] font-black text-left">
                            <div className="bg-black p-3 border border-zinc-800 shadow-md"><span className="text-zinc-500 block text-[9px] uppercase mb-1">Linh Thạch</span><span className="text-white">💎 {viewingUser.spirit || 0}</span></div>
                            <div className="bg-black p-3 border border-zinc-800 shadow-md"><span className="text-zinc-500 block text-[9px] uppercase mb-1">Danh Vọng</span><span className="text-yellow-500">⭐ {viewingUser.fame || 0}</span></div>
                            <div className="bg-black p-3 border border-zinc-800 shadow-md"><span className="text-zinc-500 block text-[9px] uppercase mb-1">Xếp Hạng</span><span className="text-green-400">🏆 {viewingUser.seasonScore || 0}</span></div>
                            <div className="bg-black p-3 border border-zinc-800 shadow-md"><span className="text-zinc-500 block text-[9px] uppercase mb-1">Đăng Nhập</span><span className="streak-fire">🔥 {liveStreak(viewingUser, Date.now())}</span></div>
                        </div>
                        {viewingUser.uid && <PassLevelBadge uid={viewingUser.uid} isSelf={viewingUser.uid === user?.uid} publicLevel={viewingUser.passLevel} publicTitle={viewingUser.passTitle} />}<ProfileAchievements u={viewingUser} /><ProfileStats uid={viewingUser.uid} refreshKey={statsKey} hidden={!isSelf && pub.showStats === false} />
                        {!isSelf && pub.allowFollow === false && !following && <p className="mt-5 text-center text-[10px] text-zinc-500 border border-zinc-800 py-3">🔒 Người này không nhận theo dõi mới.</p>}
                        {!isSelf && (pub.allowFollow !== false || following) && <button onClick={toggleFollow} disabled={fBusy} aria-pressed={following} className={'w-full mt-5 py-3 text-[10px] font-black uppercase border disabled:opacity-50 ' + (following ? 'bg-cyan-900/40 text-cyan-300 border-cyan-600' : 'bg-cyan-700 text-white border-cyan-500')}>{following ? '✓ Đang theo dõi · Bỏ theo dõi' : '➕ Theo dõi'}</button>}
                        <div className="grid grid-cols-2 gap-3 mt-3">
                            <button onClick={() => sendFriendReqToUser(viewingUser)} className="bg-yellow-600 text-black py-3 text-[10px] font-black uppercase transition-colors">Kết Giao</button>
                            <button onClick={() => changeAppState(backTo)} className="bg-zinc-800 text-white py-3 text-[10px] font-black uppercase border border-zinc-700">ĐÓNG LẠI</button>
                        </div>
                        {viewingUser.uid && viewingUser.uid !== user?.uid && <button onClick={() => setReportTarget({ type: 'user', id: viewingUser.uid, label: viewingUser.name })} className="w-full mt-3 text-[10px] text-red-500 font-bold uppercase py-2 border border-red-900/50">🚩 Báo cáo đạo hữu này</button>}
                      </div></div>
                    </div>
    );
}
