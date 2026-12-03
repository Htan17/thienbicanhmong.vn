import { fetchProfileStats } from '../../lib/profileStats.js';
import { T, useLang } from '../../lib/i18n.js';

const { useState, useEffect } = React;

/** Ba ô thống kê hồ sơ: bài đăng · lượt thích nhận được · người theo dõi. `refreshKey` đổi -> tải lại (vd. sau khi bấm Theo dõi). */
export function ProfileStats({ uid, refreshKey }) {
    useLang();
    const [s, setS] = useState(null);
    useEffect(() => {
        let alive = true; setS(null);
        if (uid) fetchProfileStats(uid).then(r => { if (alive) setS(r); }).catch(() => { if (alive) setS({ posts: null, likes: null, followers: null }); });
        return () => { alive = false; };
    }, [uid, refreshKey]);
    const val = (v) => s === null ? '…' : (v == null ? '—' : v);
    const cell = (label, v, cls) => <div className="bg-black p-3 border border-zinc-800 text-center"><span className="text-zinc-500 block text-[9px] uppercase mb-1">{label}</span><span className={cls}>{v}</span></div>;
    return <div className="grid grid-cols-3 gap-2 mt-4 text-[11px] font-black" aria-label={T('Thống kê hồ sơ', 'Profile stats')}>
        {cell(T('Bài đăng', 'Posts'), '📜 ' + val(s && s.posts), 'text-yellow-400')}
        {cell(T('Lượt thích', 'Likes'), '❤ ' + val(s && s.likes), 'text-pink-300')}
        {cell(T('Theo dõi', 'Followers'), '👥 ' + val(s && s.followers), 'text-cyan-300')}
    </div>;
}
