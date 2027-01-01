import { T, useLang } from '../../lib/i18n.js';
import { NOTIF_GROUPS } from '../personalization/prefsModel.js';
import { relTime } from '../../lib/community.js';
import { APP_UPDATES, markUpdatesSeen } from './appUpdates.js';

const { useState } = React;

const loadIds = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };

// Mỗi bản cập nhật là 1 khung riêng: đã đọc / xoá được, nhớ trên máy này.
function UpdateCards({ filter, sfx }) {
    const [read, setRead] = useState(() => loadIds('tkbc_upd_read')), [gone, setGone] = useState(() => loadIds('tkbc_upd_del')), [open, setOpen] = useState('');
    if (filter !== 'all' && filter !== 'unread') return null;
    const save = (k, set, v) => { set(v); try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} markUpdatesSeen(); };
    const mark = (ids) => save('tkbc_upd_read', setRead, [...new Set([...read, ...ids])]);
    const del = (ids) => save('tkbc_upd_del', setGone, [...new Set([...gone, ...ids])]);
    const list = APP_UPDATES.filter(u => !gone.includes(u.id) && (filter === 'all' || !read.includes(u.id)));
    if (!list.length) return <p className="text-center text-xs text-zinc-500 py-10">{T('Không còn bản cập nhật nào.', 'No updates left.')}</p>;
    const btn = 'px-3 min-h-[36px] text-[10px] font-black border ';
    return <div className="space-y-1 pb-2">
        <div className="flex items-center gap-1"><p className="flex-1 text-[11px] font-black text-cyan-300 uppercase">📣 {T('Cập nhật ứng dụng', 'App updates')}</p>
            <button onClick={() => { sfx('TOGGLE'); mark(list.map(u => u.id)); }} className={btn + 'border-zinc-700 text-zinc-300'}>✓ {T('Đọc hết', 'Read all')}</button>
            <button onClick={() => { if (window.confirm(T('Xoá ' + list.length + ' bản cập nhật?', 'Delete ' + list.length + ' updates?'))) { sfx('DELETE'); del(list.map(u => u.id)); } }} className={btn + 'border-red-900 text-red-400'}>🗑 {T('Xoá hết', 'Delete all')}</button></div>
        {list.map(u => { const seen = read.includes(u.id), on = open === u.id; return <div key={u.id} className={'tkbc-upd border p-3 ' + (seen ? 'border-cyan-900' : 'tkbc-upd-new')}>
            <button onClick={() => { sfx(on ? 'CLOSE' : 'OPEN'); setOpen(on ? '' : u.id); if (!seen) mark([u.id]); }} aria-expanded={on} className="w-full text-left min-h-[40px]"><span className={'block text-xs break-words ' + (seen ? 'font-bold text-zinc-300' : 'font-black text-white')}>💎 {T(u.title, u.titleEn || u.title)}</span><span className="text-[9px] text-zinc-500">{u.date} {on ? '▲' : '▼'}</span></button>
            {on && <ul className="my-1 space-y-1">{u.items.map((t, i) => <li key={i} className="text-[11px] text-zinc-400">• {T(t, (u.itemsEn && u.itemsEn[i]) || t)}</li>)}</ul>}
            <div className="flex justify-end gap-1">{!seen && <button onClick={() => { sfx('TOGGLE'); mark([u.id]); }} className={btn + 'border-zinc-700 text-zinc-300'}>✓ {T('Đã đọc', 'Read')}</button>}<button onClick={() => { sfx('DELETE'); del([u.id]); }} className={btn + 'border-red-900 text-red-400'}>🗑 {T('Xoá', 'Delete')}</button></div>
        </div>; })}
    </div>;
}

export function NotificationCenter({ notifs, onBack, onOpen, playSfx }) {
    useLang(); const [f, setF] = useState('all'); const [busy, setBusy] = useState(false); const [src, setSrc] = useState(() => (notifs.unread > 0 ? 'me' : 'upd'));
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
        <div className="grid grid-cols-2 gap-2 mb-2">{[['upd', '💎 ' + T('Cập nhật app', 'App updates'), 'from-cyan-600 to-blue-700'], ['me', '🔔 ' + T('Của bạn', 'Yours') + (unread ? ' (' + unread + ')' : ''), 'from-amber-500 to-orange-600']].map(([k, l, c]) => <button key={k} onClick={() => { sfx('TAB'); setSrc(k); }} aria-pressed={src === k} className={'py-3 text-[11px] font-black uppercase rounded-xl border ' + (src === k ? 'bg-gradient-to-br text-white border-white/40 ' + c : 'bg-zinc-900 text-zinc-400 border-zinc-700')}>{l}</button>)}</div>
        <div className={(src === 'me' ? 'flex' : 'hidden') + " gap-1 mb-2 overflow-x-auto custom-scrollbar pb-1"}>
            <button onClick={() => setF('all')} aria-pressed={f === 'all'} className={chip(f === 'all')}>{T('Tất cả', 'All')}</button>
            <button onClick={() => setF('unread')} aria-pressed={f === 'unread'} className={chip(f === 'unread')}>{T('Chưa đọc', 'Unread')}</button>
            {usedGroups.map(g => <button key={g.id} onClick={() => setF(g.id)} aria-pressed={f === g.id} className={chip(f === g.id)}>{g.icon} {T(g.vi, g.en)}</button>)}
        </div>
        <div className={(src === 'me' ? 'flex' : 'hidden') + " justify-end gap-2 mb-2"}><button disabled={busy || shown.length === 0} onClick={async () => { if (!window.confirm(T('Xoá ' + shown.length + ' thông báo đang hiện?', 'Delete ' + shown.length + ' shown notifications?'))) return; setBusy(true); sfx('DELETE'); for (const n of shown.slice()) { try { await remove(n.id); } catch (e) {} } setBusy(false); }} className="text-[10px] font-black uppercase border border-red-800 text-red-300 px-3 py-2 min-h-[40px] disabled:opacity-40">🗑 {T('Xoá tất cả', 'Delete all')}</button><button disabled={busy || unread === 0} onClick={async () => { setBusy(true); sfx('TOGGLE'); await markAllRead(); setBusy(false); }} className="text-[10px] font-black uppercase border border-cyan-800 text-cyan-300 px-3 py-2 min-h-[40px] disabled:opacity-40">✓ {T('Đánh dấu tất cả đã đọc', 'Mark all as read')}</button></div>
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1 pr-1 pb-16">
            {src === 'upd' && <UpdateCards filter="all" sfx={sfx} />}
            {src === 'me' && <>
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
            </>}
        </div>
    </div>;
}
