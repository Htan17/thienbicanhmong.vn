import { useKeptState } from '../../lib/keptState.js';
import { firestore } from '../../config/firebase.js';
import { isContentBlocked } from '../../lib/contentFilter.js';
import { T, useLang } from '../../lib/i18n.js';
import { subscribeHidden } from '../../lib/moderation.js';
import { fetchPublicPrefs } from '../../lib/profileStats.js';
import { COMMUNITY_PAGE, COMMUNITY_SUBJECTS, COMMUNITY_TYPES, deletePost, fetchLikers, fetchPosts, filterPosts, hasLiked, likePost, loadTitleForCode, publishPost, readLikedCache, readPostsCache, relTime, resolveLiked, sortPosts, validatePost, writeLikedCache, writePostsCache } from '../../lib/community.js';

const { useState, useEffect, useMemo, useRef } = React;
const TYPE_META = { deck: { icon: '🗂️', vi: 'Bộ thẻ từ vựng', en: 'Vocab deck', cls: 'border-emerald-600 text-emerald-300 bg-emerald-900/20' }, quiz: { icon: '📜', vi: 'Bí Tịch trắc nghiệm', en: 'Quiz', cls: 'border-yellow-600 text-yellow-300 bg-yellow-900/20' }, video: { icon: '📹', vi: 'Bài học video', en: 'Video lesson', cls: 'border-cyan-600 text-cyan-300 bg-cyan-900/20' } };

export function CommunityScreen({ user, isAdmin, playSfx, onBack, onUseCode, allUsers, onReport, onViewProfile }) {
    useLang();
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const [tab, setTab] = useKeptState('community.tab', 'BROWSE');
    const [posts, setPosts] = useState(() => { const c = readPostsCache(); return c ? c.posts : null; });   // có bản đệm: hiện ngay, tải mới ở nền
    const [err, setErr] = useState(''); const [refreshing, setRefreshing] = useState(false);
    const [typeF, setTypeF] = useState('all'), [subjF, setSubjF] = useState('all'), [q, setQ] = useState(''), [sort, setSort] = useState('new');
    const [liked, setLiked] = useState(() => readLikedCache(user.uid)); 
    const [hiddenDocs, setHiddenDocs] = useState({}); // bài bị quản trị viên ẩn (hiddenContent/{type__code}) -> không hiển thị
    const [likers, setLikers] = useState(null); // { post, list: [{uid, at}] | null, err }
    useEffect(() => subscribeHidden((_, docs) => setHiddenDocs(docs || {})), []);
    const usersById = useMemo(() => { const m = new Map(); (allUsers || []).forEach(u => m.set(u.uid, u)); return m; }, [allUsers]);   // tra cứu O(1) thay vì .find() cho mỗi bài mỗi lần vẽ
    const userOf = (uid) => usersById.get(uid);
    const openProfile = (uid) => { const u = userOf(uid); if (!u) return say(T('Không tìm thấy hồ sơ người này.', 'Profile not found.')); sfx('OPEN'); onViewProfile && onViewProfile(u); };
    const showLikers = async (p) => {
        sfx('OPEN'); setLikers({ post: p, list: null, err: '' });
        try { const raw = await fetchLikers(firestore, p.id, 100); const prefs = await Promise.all(raw.map(l => fetchPublicPrefs(l.uid))); const list = raw.map((l, i) => ({ ...l, anon: !isAdmin && prefs[i].showActivity === false })); setLikers({ post: p, list, err: '' }); }
        catch (e) { setLikers({ post: p, list: [], err: T('Không tải được danh sách (cần cập nhật Firestore Rules).', 'Could not load the list (Firestore Rules need updating).') }); }
    };
    const [toast, setToast] = useState(''); const toastT = useRef(0);
    const [f, setF] = useState({ type: 'quiz', code: '', title: '', desc: '', subject: 'Khác', count: 0 }); const [checked, setChecked] = useState(false); const [posting, setPosting] = useState(false);
    const say = (m) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 3500); };
    const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);   // (StrictMode: gắn lại thì bật lại)
    const load = async () => {
        setErr(''); setRefreshing(true);
        try { const list = await fetchPosts(firestore, COMMUNITY_PAGE); if (!alive.current) return; setPosts(list); writePostsCache(list);
            const known = readLikedCache(user.uid); setLiked(l => ({ ...known, ...l }));
            const map = await resolveLiked(firestore, user.uid, list, known, 12);   // chỉ hỏi các bài chưa biết, tối đa 12 (trước đây 30 lần đọc mỗi lần mở)
            if (!alive.current) return; setLiked(l => ({ ...l, ...map })); writeLikedCache(user.uid, map);
        } catch (e) { if (!alive.current) return; setPosts(p => p || []); setErr(T('Không tải được Cộng đồng: ', 'Could not load Community: ') + String((e && e.message) || '').slice(0, 100)); sfx('ERROR'); }
        if (alive.current) setRefreshing(false);
    };
    useEffect(() => { load(); }, []);
    const shown = useMemo(() => sortPosts(filterPosts(posts || [], { type: typeF, subject: subjF, q, hidden: hiddenDocs }), sort), [posts, typeF, subjF, q, sort, hiddenDocs]);
    const sending = useRef(new Set()); // bài đang gửi lượt thích (không chặn các bài khác)
    const bumpLikes = (id, n) => setPosts(l => l.map(x => x.id === id ? { ...x, likes: Math.max(0, (x.likes || 0) + n) } : x));
    const rememberLiked = (id) => writeLikedCache(user.uid, { ...readLikedCache(user.uid), [id]: true });
    const like = async (p) => {
        if (liked[p.id] || sending.current.has(p.id)) return; sending.current.add(p.id);
        setLiked(m => ({ ...m, [p.id]: true })); bumpLikes(p.id, 1); sfx('LIKE'); // hiện NGAY, không chờ máy chủ
        try { await likePost(firestore, user.uid, p.id); rememberLiked(p.id); }
        catch (e) {
            bumpLikes(p.id, -1);
            // Đã thích từ trước (vd trên máy khác) thì máy chủ từ chối lần 2: giữ tim đỏ, không báo lỗi
            if (await hasLiked(firestore, user.uid, p.id).catch(() => false)) rememberLiked(p.id);
            else { setLiked(m => ({ ...m, [p.id]: false })); sfx('ERROR'); say(T('Chưa thích được, thử lại nhé.', 'Could not like, try again.')); }
        }
        sending.current.delete(p.id);
    };
    const copy = async (p) => { try { await navigator.clipboard.writeText(p.code); sfx('COPIED'); say(T('Đã chép mã ' + p.code, 'Copied code ' + p.code)); } catch (e) { say(T('Mã: ', 'Code: ') + p.code); } };
    const use = (p) => { sfx('OPEN'); onUseCode && onUseCode(p.type, p.code); };
    const del = async (p) => { if (!window.confirm(T('Gỡ bài đăng này khỏi Cộng đồng?', 'Remove this post from Community?'))) return; try { await deletePost(firestore, p.id); setPosts(l => l.filter(x => x.id !== p.id)); sfx('DELETE'); } catch (e) { sfx('ERROR'); say(T('Không gỡ được.', 'Could not remove.')); } };
    const check = async () => {
        setPosting(true);
        try { const r = await loadTitleForCode(firestore, f.type, f.code, user.uid); setF(x => ({ ...x, code: r.code, title: x.title || r.title.slice(0, 80), count: r.count })); setChecked(true); sfx('BLOOM'); say(T('Mã hợp lệ ✔ (' + r.count + (f.type === 'quiz' ? ' câu' : ' từ') + ')', 'Valid code ✔ (' + r.count + (f.type === 'quiz' ? ' questions' : ' words') + ')')); }
        catch (e) { setChecked(false); sfx('ERROR'); say(String((e && e.message) || 'Lỗi')); }
        setPosting(false);
    };
    const submit = async () => {
        const v = validatePost(f, isContentBlocked); if (!v.ok) { sfx('ERROR'); return say(v.error); }
        setPosting(true);
        try { await publishPost(firestore, user, v.post); sfx('POST'); say(T('Đã đăng lên Cộng đồng!', 'Posted to Community!')); setF({ type: f.type, code: '', title: '', desc: '', subject: 'Khác', count: 0 }); setChecked(false); setTab('BROWSE'); load(); }
        catch (e) { sfx('ERROR'); say(e && e.code === 'exists' ? T('Mã này đã được đăng rồi.', 'This code is already posted.') : T('Đăng thất bại: ', 'Post failed: ') + String((e && e.message) || '').slice(0, 80)); }
        setPosting(false);
    };
    const chip = (on) => 'px-3 py-2 min-h-[40px] text-[10px] font-black border ' + (on ? 'bg-yellow-500 text-black border-yellow-400' : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-white');
    return <div className="tkd-community w-full max-w-lg h-[85vh] flex flex-col p-3 animate-fadeIn">
        <div className="flex items-center justify-between border-b border-yellow-700/50 pb-2 mb-2">
            <h2 className="text-xl font-black text-yellow-500 uppercase italic font-playfair">{T('Cộng Đồng', 'Community')}</h2>
            <button onClick={() => { sfx('CLOSE'); onBack(); }} className="text-[10px] font-black text-zinc-400 hover:text-white border border-zinc-700 px-3 py-2 min-h-[40px]">← {T('Quay lại', 'Back')}</button>
        </div>
        <div className="flex gap-1 mb-2 tk-tabrow" role="tablist">{[['BROWSE', T('Khám phá', 'Browse')], ['POST', T('Đăng mã', 'Share a code')]].map(([k, n]) =>
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { sfx('TAB'); setTab(k); }} className={'flex-1 py-3 text-[11px] font-black border ' + (tab === k ? 'bg-yellow-500 text-black border-yellow-400' : 'bg-zinc-900 text-zinc-400 border-zinc-700')}>{n}</button>)}</div>
        {toast && <div role="status" className="mb-2 p-2 text-[11px] font-bold border border-emerald-600 bg-emerald-900/30 text-emerald-300 break-words">{toast}</div>}
        {tab === 'BROWSE' && <div className="tkd-posts flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1 pb-16">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={T('Tìm theo tên, mô tả, tác giả…', 'Search title, description, author…')} className="w-full bg-zinc-900 border border-zinc-700 p-3 text-xs text-white outline-none focus:border-yellow-500" />
            <div className="flex flex-wrap gap-1">{['all', ...COMMUNITY_TYPES].map(t => <button key={t} onClick={() => { sfx('TOGGLE'); setTypeF(t); }} aria-pressed={typeF === t} className={chip(typeF === t)}>{t === 'all' ? T('Tất cả', 'All') : TYPE_META[t].icon + ' ' + T(TYPE_META[t].vi, TYPE_META[t].en)}</button>)}
                <button onClick={() => { sfx('TOGGLE'); setSort(sort === 'new' ? 'hot' : 'new'); }} className={chip(false) + ' ml-auto'}>{sort === 'new' ? '🕒 ' + T('Mới nhất', 'Newest') : '🔥 ' + T('Nhiều tim', 'Most liked')}</button></div>
            <select value={subjF} onChange={e => setSubjF(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 p-2 text-[11px] text-white"><option value="all">{T('Mọi môn', 'All subjects')}</option>{COMMUNITY_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}</select>
            {posts === null && <div className="space-y-2" aria-busy="true" role="status" aria-label={T('Đang tải…', 'Loading…')}>{[0, 1, 2].map(k => <div key={k} className="bg-zinc-900 border border-zinc-800 p-3 space-y-2 animate-pulse"><div className="h-3 w-20 bg-zinc-800" /><div className="h-4 w-3/4 bg-zinc-800" /><div className="h-3 w-1/2 bg-zinc-800" /><div className="h-11 w-full bg-zinc-800" /></div>)}</div>}
            {posts !== null && refreshing && <p className="text-center text-[10px] text-zinc-500" role="status">⟳ {T('Đang cập nhật…', 'Updating…')}</p>}
            {err && <div className="p-3 text-[11px] border border-red-600 bg-red-900/30 text-red-300 break-words">{err} <button onClick={load} className="underline font-black">{T('Thử lại', 'Retry')}</button></div>}
            {posts && !err && shown.length === 0 && <div className="text-center py-10 text-zinc-500 text-xs"><p className="text-3xl mb-2">🌱</p>{T('Chưa có bài nào phù hợp. Hãy là người đầu tiên đăng mã!', 'Nothing here yet. Be the first to share a code!')}<br /><button onClick={() => { sfx('TAB'); setTab('POST'); }} className="mt-3 bg-yellow-600 text-black px-4 py-2 font-black text-[11px]">{T('Đăng mã', 'Share a code')}</button></div>}
            {shown.map(p => { const m = TYPE_META[p.type] || TYPE_META.quiz; return <div key={p.id} className="tkd-post bg-zinc-900 border border-zinc-800 p-3 space-y-2 hover:border-yellow-700 transition-colors">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><span className={'inline-block text-[9px] font-black border px-2 py-0.5 mb-1 ' + m.cls}>{m.icon} {T(m.vi, m.en)}</span><h3 className="text-sm font-black text-white break-words">{p.title}</h3></div>
                    <button onClick={() => like(p)} disabled={!!liked[p.id]} aria-label={T('Thích', 'Like')} className={'shrink-0 min-w-[52px] min-h-[44px] text-xs font-black border ' + (liked[p.id] ? 'border-pink-500 text-pink-300 bg-pink-900/20' : 'border-zinc-700 text-zinc-400 hover:text-pink-300')}>{liked[p.id] ? '❤' : '♡'} {p.likes || 0}</button></div>
                {p.desc && <p className="text-[11px] text-zinc-400 break-words">{p.desc}</p>}
                <p className="text-[10px] text-zinc-500">{p.subject || 'Khác'} · {p.count || 0} {p.type === 'quiz' ? T('câu', 'questions') : T('từ', 'words')} · {T('bởi', 'by')} {p.authorUid && userOf(p.authorUid) ? <button onClick={() => openProfile(p.authorUid)} className="font-black text-cyan-400 hover:underline">{p.authorName || '—'}</button> : (p.authorName || '—')} · {relTime(p.createdAt)}</p>
                {(p.authorUid === user.uid || isAdmin) && (p.likes || 0) > 0 && <button onClick={() => showLikers(p)} className="text-[10px] font-black text-pink-300 border border-pink-900 px-2 py-1 hover:bg-pink-900/20">👥 {T('Ai đã thích', 'Who liked this')} ({p.likes})</button>}
                <div className="flex gap-1"><button onClick={() => use(p)} className="flex-1 bg-yellow-600 hover:bg-yellow-500 text-black py-3 min-h-[44px] text-[11px] font-black">{T('DÙNG MÃ', 'USE CODE')} <span className="font-mono">{p.code}</span></button>
                    <button onClick={() => copy(p)} className="px-3 min-h-[44px] border border-zinc-700 text-zinc-300 text-[10px] font-black hover:text-white">{T('Chép', 'Copy')}</button>
                    {p.authorUid !== user.uid && <button onClick={() => { sfx('OPEN'); onReport && onReport({ type: p.type, id: p.code, label: p.title }); }} aria-label={T('Báo cáo bài đăng', 'Report post')} title={T('Báo cáo cho quản trị viên', 'Report to admins')} className="px-3 min-h-[44px] border border-zinc-700 text-zinc-400 text-[10px] font-black hover:text-red-400 hover:border-red-800">🚩</button>}
                    {(p.authorUid === user.uid || isAdmin) && <button onClick={() => del(p)} aria-label={T('Gỡ bài', 'Remove')} className="px-3 min-h-[44px] border border-red-800 text-red-400 text-[10px] font-black hover:bg-red-900/30">🗑</button>}</div>
            </div>; })}
        </div>}
        {tab === 'POST' && <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1 pb-16">
            <p className="text-[11px] text-zinc-400 leading-relaxed">{T('Đăng MÃ chia sẻ để mọi người cùng học. Bí Tịch: lấy mã ở Tàng Kinh Các (chỉ chủ nhân được đăng). Bộ thẻ từ vựng: ở Sư Phụ → bộ từ → Chia sẻ, rồi bấm “Đăng lên Cộng đồng” (hoặc dán mã ở đây). Video: lấy mã ở mục Học Qua Video → Chia sẻ.', 'Share a code so others can study it. Quiz: get the code in your Library (owners only). Vocab deck: share it from your decks, then tap “Post to Community” (or paste the code here). Video: use Share in Video Learn.')}</p>
            <div className="grid grid-cols-3 gap-1">{COMMUNITY_TYPES.map(t => <button key={t} onClick={() => { sfx('TOGGLE'); setF({ ...f, type: t, code: '', title: '', count: 0 }); setChecked(false); }} aria-pressed={f.type === t} className={chip(f.type === t) + ' py-3'}>{TYPE_META[t].icon} {T(TYPE_META[t].vi, TYPE_META[t].en)}</button>)}</div>
            <div className="flex gap-1"><input value={f.code} onChange={e => { setF({ ...f, code: e.target.value.toUpperCase() }); setChecked(false); }} placeholder={T('Mã chia sẻ (8 ký tự)', 'Share code (8 chars)')} maxLength={14} className="flex-1 bg-zinc-900 border border-zinc-700 p-3 text-sm font-mono text-white outline-none focus:border-yellow-500" />
                <button onClick={check} disabled={posting || !f.code.trim()} className="px-4 min-h-[44px] bg-cyan-700 hover:bg-cyan-700 disabled:opacity-40 text-white text-[11px] font-black">{posting ? '…' : T('KIỂM TRA', 'CHECK')}</button></div>
            <input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} maxLength={80} placeholder={T('Tiêu đề (3-80 ký tự)', 'Title (3-80 chars)')} className="w-full bg-zinc-900 border border-zinc-700 p-3 text-sm text-white outline-none focus:border-yellow-500" />
            <textarea value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} maxLength={200} rows={3} placeholder={T('Mô tả ngắn (tuỳ chọn, tối đa 200 ký tự)', 'Short description (optional, max 200 chars)')} className="w-full bg-zinc-900 border border-zinc-700 p-3 text-xs text-white outline-none focus:border-yellow-500" />
            <select value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} className="w-full bg-zinc-900 border border-zinc-700 p-3 text-xs text-white">{COMMUNITY_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}</select>
            <button onClick={submit} disabled={posting || !checked || f.title.trim().length < 3} className="w-full bg-emerald-700 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white py-4 font-black text-xs tracking-widest">{posting ? '…' : T('ĐĂNG LÊN CỘNG ĐỒNG', 'POST TO COMMUNITY')}</button>
            {!checked && <p className="text-[10px] text-zinc-500 text-center">{T('Bấm KIỂM TRA trước để xác nhận mã hợp lệ.', 'Press CHECK first to verify the code.')}</p>}
            <p className="text-[10px] text-zinc-600">{T('Nội dung vi phạm sẽ bị gỡ. Không đăng thông tin cá nhân.', 'Violating posts will be removed. Do not post personal info.')}</p>
        </div>}
        {likers && <div className="fixed inset-0 bg-black/90 z-[300] flex items-center justify-center p-4 animate-fadeIn" onClick={e => { if (e.target === e.currentTarget) setLikers(null); }}>
            <div className="bg-zinc-900 border border-pink-800 p-4 w-full max-w-sm max-h-[80vh] flex flex-col">
                <h3 className="text-sm font-black text-pink-300 uppercase tracking-widest mb-1">❤ {T('Người đã thích', 'Liked by')}</h3>
                <p className="text-[10px] text-zinc-400 mb-3 break-words">{likers.post.title}</p>
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1">
                    {likers.list === null && <p className="text-center text-xs text-zinc-500 py-6 italic">{T('Đang tải…', 'Loading…')}</p>}
                    {likers.err && <p className="text-[11px] text-red-400">{likers.err}</p>}
                    {likers.list && !likers.err && likers.list.length === 0 && <p className="text-center text-xs text-zinc-500 py-6">{T('Chưa có ai thích.', 'No likes yet.')}</p>}
                    {likers.list && likers.list.map(l => { const u = l.anon ? null : userOf(l.uid); return <button key={l.uid} disabled={!u} onClick={() => { setLikers(null); openProfile(l.uid); }} className="w-full flex items-center gap-3 p-2 border border-zinc-800 bg-black text-left hover:border-cyan-600 disabled:opacity-60">
                        {u && u.photo ? <img src={u.photo} alt="" className="w-9 h-9 object-cover border border-zinc-700" /> : <span className="w-9 h-9 flex items-center justify-center bg-zinc-800 text-zinc-500">?</span>}
                        <span className="min-w-0 flex-1"><span className="block text-xs font-black text-white truncate">{u ? u.name : l.anon ? T('Người dùng ẩn danh', 'Anonymous user') : T('Tài khoản đã xoá', 'Deleted account')}</span><span className="block text-[9px] text-zinc-500">{relTime(l.at)}</span></span>
                        {u && <span className="text-[9px] font-black text-cyan-400 uppercase">{T('Xem hồ sơ', 'Profile')} ›</span>}
                    </button>; })}
                </div>
                <button onClick={() => setLikers(null)} className="mt-3 bg-zinc-800 text-white py-2 text-[10px] font-black uppercase border border-zinc-700">{T('Đóng', 'Close')}</button>
            </div>
        </div>}
    </div>;
}
