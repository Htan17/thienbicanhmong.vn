import { T, useLang } from '../../lib/i18n.js';
import { NOTIF_GROUPS } from '../personalization/prefsModel.js';
import { relTime } from '../../lib/community.js';
import { APP_UPDATES, hasNewUpdate, markUpdatesSeen } from './appUpdates.js';

const { useState, useEffect } = React;

export function NotificationCenter({ notifs, onBack, onOpen, playSfx }) {
    useLang(); const [f, setF] = useState('all'); const [busy, setBusy] = useState(false);
    const [updNew, setUpdNew] = useState(() => hasNewUpdate()); const [updOpen, setUpdOpen] = useState(false);   // KHÔNG tự bung "Có gì mới" nữa (gây phiền): chỉ mở khi bấm
    const [updGone, setUpdGone] = useState(() => { try { return localStorage.getItem('tkbc_upd_dismissed') === (APP_UPDATES[0] && APP_UPDATES[0].id); } catch (e) { return false; } });
    useEffect(() => { if (updOpen) { const t = setTimeout(() => { markUpdatesSeen(); setUpdNew(false); }, 1500); return () => clearTimeout(t); } }, [updOpen]);
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const { items, unread, more, loading, error, loadMore, markRead, markAllRead, remove } = notifs;
    const meta = Object.fromEntries(NOTIF_GROUPS.map(g => [g.id, g]));
    const shown = items.filter(n => f === 'all' || (f === 'unread' ? !n.read : n.group === f));
    const usedGroups = NOTIF_GROUPS.filter(g => items.some(n => n.group === g.id));
    const chip = (on) => 'shrink-0 px-3 py-2 min-h-[40px] text-[10px] font-black border ' + (on ? 'bg-yellow-500 text-black border-yellow-400' : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-white');
    return <div className="w-full max-w-lg h-[85vh] flex flex-col p-3 animate-fadeIn">
        <div className="flex items-center justify-between border-b border-yellow-700/50 pb-2 mb-2 gap-2">
            <h2 className="text-xl font-black text-yellow-500 uppercase italic font-playfair">{T('Thông báo', 'Notifications')}{unread > 0 && <span className="ml-2 text-[11px] not-italic bg-red-600 text-white rounded-full px-2 py-0.5 align-middle">{unread > 99 ? '99+' : unread}</span>}</h2>
            <button onClick={() => { sfx('CLOSE'); onBack(); }} className="text-[10px] font-black text-zinc-400 hover:text-white border border-zinc-700 px-3 py-2 min-h-[40px]">← {T('Quay lại', 'Back')}</button>
        </div>
        <div className="flex gap-1 mb-2 overflow-x-auto custom-scrollbar pb-1">
            <button onClick={() => setF('all')} aria-pressed={f === 'all'} className={chip(f === 'all')}>{T('Tất cả', 'All')}</button>
            <button onClick={() => setF('unread')} aria-pressed={f === 'unread'} className={chip(f === 'unread')}>{T('Chưa đọc', 'Unread')}</button>
            {usedGroups.map(g => <button key={g.id} onClick={() => setF(g.id)} aria-pressed={f === g.id} className={chip(f === g.id)}>{g.icon} {T(g.vi, g.en)}</button>)}
        </div>
        <div className="flex justify-end gap-2 mb-2"><button disabled={busy || shown.length === 0} onClick={async () => { if (!window.confirm(T('Xoá ' + shown.length + ' thông báo đang hiện?', 'Delete ' + shown.length + ' shown notifications?'))) return; setBusy(true); sfx('DELETE'); for (const n of shown.slice()) { try { await remove(n.id); } catch (e) {} } setBusy(false); }} className="text-[10px] font-black uppercase border border-red-800 text-red-300 px-3 py-2 min-h-[40px] disabled:opacity-40">🗑 {T('Xoá tất cả', 'Delete all')}</button><button disabled={busy || unread === 0} onClick={async () => { setBusy(true); sfx('TOGGLE'); await markAllRead(); setBusy(false); }} className="text-[10px] font-black uppercase border border-cyan-800 text-cyan-300 px-3 py-2 min-h-[40px] disabled:opacity-40">✓ {T('Đánh dấu tất cả đã đọc', 'Mark all as read')}</button></div>
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1 pr-1 pb-16">
            {!updGone && <div className={'tkbc-upd border relative ' + (updNew ? 'tkbc-upd-new' : 'border-zinc-700')}>
                <button onClick={() => { sfx('DELETE'); markUpdatesSeen(); setUpdNew(false); try { localStorage.setItem('tkbc_upd_dismissed', (APP_UPDATES[0] && APP_UPDATES[0].id) || ''); } catch (e) {} setUpdGone(true); }} aria-label={T('Ẩn thẻ Có gì mới', 'Hide What\'s new')} className="absolute top-1 right-1 z-10 w-8 h-8 text-xs text-zinc-400 hover:text-red-400">✕</button>
                <button onClick={() => { sfx(updOpen ? 'CLOSE' : 'OPEN'); setUpdOpen(o => !o); }} aria-expanded={updOpen} className="w-full flex items-center gap-2 p-3 text-left min-h-[48px]">
                    <span className="text-xl" aria-hidden="true">📣</span><span className="flex-1 text-xs font-black text-cyan-300 uppercase">{T('Có gì mới', "What's new")}</span>
                    {updNew && <span className="text-[9px] bg-red-600 text-white rounded-full px-2 py-0.5 font-black">NEW</span>}<span className="text-zinc-500 text-xs">{updOpen ? '▲' : '▼'}</span>
                </button>
                {updOpen && <div className="px-3 pb-3 space-y-3">{APP_UPDATES.map(u => <div key={u.id}><p className="text-[11px] font-black text-white">{u.title} <span className="text-zinc-500 font-normal">· {u.date}</span></p><ul className="mt-1 space-y-1">{u.items.map((it, i) => <li key={i} className="text-[11px] text-zinc-300 leading-snug flex gap-2"><span className="text-cyan-400">✦</span><span>{it}</span></li>)}</ul></div>)}</div>}
            </div>}
            {loading && <p className="text-center text-xs text-zinc-500 py-8 italic">{T('Đang tải…', 'Loading…')}</p>}
            {error && <p className="text-[11px] border border-red-600 bg-red-900/30 text-red-300 p-3">{error === 'rules' ? T('Chưa đọc được thông báo: cần deploy Firestore Rules REV13.', 'Cannot read notifications: deploy the REV13 Firestore Rules.') : T('Không tải được thông báo.', 'Could not load notifications.')}</p>}
            {!loading && !error && shown.length === 0 && <div className="text-center py-12 text-zinc-500 text-xs"><p className="text-3xl mb-2">🔔</p>{items.length === 0 ? T('Chưa có thông báo nào. Khi có người thích bài đăng hay theo dõi bạn, thông báo sẽ hiện ở đây.', 'No notifications yet. Likes on your posts and new followers will show up here.') : T('Không có thông báo phù hợp bộ lọc.', 'Nothing matches this filter.')}</div>}
            {shown.map(n => <div key={n.id} className={'flex items-stretch border ' + (n.read ? 'border-zinc-800 bg-zinc-900/60' : 'border-yellow-700 bg-yellow-900/10')}>
                <button onClick={() => { sfx('OPEN'); if (!n.read) markRead(n.id); onOpen && onOpen(n); }} className="flex-1 min-w-0 text-left p-3 min-h-[64px] hover:bg-zinc-800/50 flex gap-3">
                    <span className="text-xl shrink-0" aria-hidden="true">{(meta[n.group] && meta[n.group].icon) || '🔔'}</span>
                    <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className={'text-xs break-words ' + (n.read ? 'font-bold text-zinc-300' : 'font-black text-white')}>{n.title}</span>{!n.read && <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" aria-label={T('Chưa đọc', 'Unread')} />}</span>
                        <span className="block text-[11px] text-zinc-400 break-words mt-0.5">{n.body}</span><span className="block text-[9px] text-zinc-600 mt-1">{n._ts ? relTime(n._ts) : T('vừa xong', 'just now')}</span></span>
                </button>
                <div className="flex flex-col border-l border-zinc-800">
                    <button onClick={() => { sfx('TOGGLE'); markRead(n.id, !n.read); }} aria-label={n.read ? T('Đánh dấu chưa đọc', 'Mark unread') : T('Đánh dấu đã đọc', 'Mark read')} title={n.read ? T('Đánh dấu chưa đọc', 'Mark unread') : T('Đánh dấu đã đọc', 'Mark read')} className="flex-1 px-3 min-h-[32px] text-[11px] text-zinc-400 hover:text-cyan-300">{n.read ? '○' : '✓'}</button>
                    <button onClick={() => { sfx('DELETE'); remove(n.id); }} aria-label={T('Xoá thông báo', 'Delete')} className="flex-1 px-3 min-h-[32px] text-[11px] text-red-400 hover:bg-red-900/30 border-t border-zinc-800">🗑</button>
                </div>
            </div>)}
            {more && !loading && <button onClick={loadMore} className="w-full min-h-[44px] text-[10px] font-black uppercase border border-zinc-700 text-zinc-300 hover:text-white">{T('Tải thêm', 'Load more')}</button>}
        </div>
    </div>;
}
