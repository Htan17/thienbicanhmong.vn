import { firestore } from '../config/firebase.js';
import { deletePost, postId } from '../lib/community.js';
import { REASON_LABEL, TARGET_TYPES, dismissReports, fetchOpenReports, groupReports, hideTarget, subscribeHidden, unhideTarget } from '../lib/moderation.js';

const PAGE = 20;
/** Bảng quản trị: duyệt báo cáo, ẩn / khôi phục nội dung. Chỉ hiện với tài khoản có admins/{uid}.
 *  Tối ưu: tìm kiếm, lọc loại, sắp xếp, chọn nhiều + bỏ qua hàng loạt, phân trang, thông báo gọn (không alert), rộng hơn trên máy tính. */
export const ModerationPanel = ({ adminUid, onBack, playSfx, embedded }) => {
    const { useState, useEffect, useCallback, useMemo } = React;
    const [tab, setTab] = useState('OPEN');
    const [groups, setGroups] = useState([]);
    const [hiddenDocs, setHiddenDocs] = useState({});
    const [loading, setLoading] = useState(true);
    const [busyKey, setBusyKey] = useState('');
    const [err, setErr] = useState('');
    const [toast, setToast] = useState('');
    const [q, setQ] = useState(''), [type, setType] = useState('ALL'), [sort, setSort] = useState('count'), [limit, setLimit] = useState(PAGE), [sel, setSel] = useState({});
    const note = (m) => { setToast(m); setTimeout(() => setToast(t => (t === m ? '' : t)), 3500); };

    const load = useCallback(async () => {
        setLoading(true); setErr(''); setSel({});
        try { setGroups(groupReports(await fetchOpenReports())); }
        catch (e) { setErr('Không tải được báo cáo: ' + ((e && e.message) || 'lỗi không rõ') + ' (kiểm tra Firestore Rules và quyền admins/{uid}).'); }
        setLoading(false);
    }, []);
    useEffect(() => { load(); }, [load]);
    useEffect(() => subscribeHidden((_, docs) => setHiddenDocs(docs)), []);
    useEffect(() => { setLimit(PAGE); }, [q, type, sort, tab]);

    const run = async (key, fn, okMsg) => {
        if (busyKey) return;
        setBusyKey(key);
        try { await fn(); if (playSfx) playSfx('SUCCESS'); if (okMsg) note('✅ ' + okMsg); await load(); }
        catch (e) { if (playSfx) playSfx('WRONG'); note('⚠️ Thao tác thất bại: ' + ((e && e.message) || 'lỗi không rõ')); }
        setBusyKey('');
    };
    const onHide = async (g) => { if (await askConfirm(`ẨN ${TARGET_TYPES[g.type]} "${g.label || g.id}"?\nNội dung sẽ bị che với mọi người dùng.`)) run(g.key, () => hideTarget(adminUid, g, Object.keys(g.reasons).sort((a, b) => g.reasons[b] - g.reasons[a])[0]), 'Đã ẩn nội dung.'); };
    const onDismiss = async (g) => { if (await askConfirm(`Bỏ qua ${g.count} báo cáo về "${g.label || g.id}"?`)) run(g.key, () => dismissReports(adminUid, g), 'Đã bỏ qua báo cáo.'); };
    // Xoá bài đăng Cộng đồng (id bài = loại__mã). Chỉ gỡ BÀI; mã chia sẻ gốc vẫn dùng được (muốn chặn cả mã -> bấm "Ẩn nội dung").
    const onDeletePost = async (g) => { if (await askConfirm(`XOÁ bài đăng "${g.label || g.id}" khỏi Cộng đồng?\nMã chia sẻ gốc không bị ảnh hưởng.`)) run(g.key, async () => { await deletePost(firestore, postId(g.type, g.id)); await dismissReports(adminUid, g); }, 'Đã xoá bài đăng và đóng báo cáo.'); };
    const onUnhide = async (key) => { if (await askConfirm('Khôi phục hiển thị nội dung này?')) run(key, () => unhideTarget(key), 'Đã khôi phục.'); };

    const types = useMemo(() => [...new Set(groups.map(g => g.type))], [groups]);
    const shown = useMemo(() => {
        const t = q.trim().toLowerCase();
        const list = groups.filter(g => (type === 'ALL' || g.type === type) && (!t || [g.label, g.id, ...(g.notes || [])].some(x => String(x || '').toLowerCase().includes(t))));
        return list.sort((a, b) => sort === 'count' ? (b.count - a.count) : sort === 'type' ? String(a.type).localeCompare(String(b.type)) || (b.count - a.count) : String(a.label || a.id).localeCompare(String(b.label || b.id)));
    }, [groups, q, type, sort]);
    const picked = shown.filter(g => sel[g.key]);
    const dismissPicked = async () => {
        if (!picked.length || busyKey) return;
        if (!(await askConfirm(`Bỏ qua ${picked.length} nhóm báo cáo đã chọn?`))) return;
        setBusyKey('bulk'); let ok = 0;
        for (const g of picked) { try { await dismissReports(adminUid, g); ok++; } catch (e) { /* tiếp tục các nhóm còn lại */ } }
        if (playSfx) playSfx(ok ? 'SUCCESS' : 'WRONG'); note(ok === picked.length ? '✅ Đã bỏ qua ' + ok + ' nhóm báo cáo.' : '⚠️ Bỏ qua được ' + ok + '/' + picked.length + ' nhóm.');
        await load(); setBusyKey('');
    };

    const hiddenAll = Object.entries(hiddenDocs);
    const hiddenList = useMemo(() => { const t = q.trim().toLowerCase(); return hiddenAll.filter(([k, d]) => !t || [d.targetId, d.targetType, d.reason].some(x => String(x || '').toLowerCase().includes(t))); }, [hiddenDocs, q]);
    const chip = (on) => `px-2 py-1 text-[10px] font-black uppercase border ${on ? 'bg-red-800 text-white border-red-500' : 'bg-black text-zinc-400 border-zinc-700'}`;
    return (
        <div className="w-full bg-zinc-900 border border-red-900/60 p-4 text-left animate-fadeIn" style={{ maxWidth: 760 }}>
            {!embedded && <h2 className="text-base font-black text-red-400 uppercase tracking-widest text-center mb-3">🛡️ Bảng Quản Trị</h2>}
            <div className="grid grid-cols-2 gap-2 mb-3">
                <button onClick={() => setTab('OPEN')} className={`py-2 text-[10px] font-black uppercase border ${tab === 'OPEN' ? 'bg-red-800 text-white border-red-500' : 'bg-black text-zinc-400 border-zinc-700'}`}>Báo cáo chờ ({groups.length})</button>
                <button onClick={() => setTab('HIDDEN')} className={`py-2 text-[10px] font-black uppercase border ${tab === 'HIDDEN' ? 'bg-red-800 text-white border-red-500' : 'bg-black text-zinc-400 border-zinc-700'}`}>Đã ẩn ({hiddenAll.length})</button>
            </div>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 Tìm theo tên, ID, ghi chú…" className="w-full bg-black border border-zinc-700 text-white text-[12px] px-3 py-2 mb-2 outline-none focus:border-red-500" />
            {tab === 'OPEN' && groups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <button onClick={() => setType('ALL')} className={chip(type === 'ALL')}>Tất cả</button>
                    {types.map(t => <button key={t} onClick={() => setType(t)} className={chip(type === t)}>{TARGET_TYPES[t] || t}</button>)}
                    <select value={sort} onChange={e => setSort(e.target.value)} className="ml-auto bg-black border border-zinc-700 text-zinc-300 text-[10px] px-2 py-1" aria-label="Sắp xếp">
                        <option value="count">Nhiều báo cáo nhất</option><option value="type">Theo loại</option><option value="name">Theo tên</option>
                    </select>
                </div>
            )}
            {toast && <p role="status" className="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-900 px-2 py-1 mb-2">{toast}</p>}
            {err && <p className="text-[11px] text-red-400 mb-2">{err}</p>}
            {tab === 'OPEN' && (loading ? <p className="text-center text-zinc-500 text-[11px] py-6">Đang tải...</p> : groups.length === 0 ? <p className="text-center text-zinc-500 text-[11px] py-6">Không có báo cáo nào đang chờ. 🎉</p> : shown.length === 0 ? <p className="text-center text-zinc-500 text-[11px] py-6">Không có nhóm nào khớp bộ lọc.</p> : (
                <div>
                    <div className="flex items-center justify-between gap-2 mb-2 text-[10px] text-zinc-400">
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={picked.length > 0 && picked.length === shown.length} onChange={e => setSel(e.target.checked ? Object.fromEntries(shown.map(g => [g.key, true])) : {})} />Chọn tất cả ({shown.length})</label>
                        {picked.length > 0 && <button disabled={!!busyKey} onClick={dismissPicked} className="bg-zinc-700 text-white px-3 py-1.5 text-[10px] font-black uppercase disabled:opacity-50">Bỏ qua {picked.length} nhóm đã chọn</button>}
                    </div>
                    <div className="space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
                        {shown.slice(0, limit).map(g => (
                            <div key={g.key} className={'bg-black border p-3 ' + (sel[g.key] ? 'border-red-600' : 'border-zinc-700')}>
                                <div className="flex justify-between items-start gap-2">
                                    <input type="checkbox" className="mt-1 shrink-0" checked={!!sel[g.key]} onChange={e => setSel(s => ({ ...s, [g.key]: e.target.checked }))} aria-label="Chọn" />
                                    <div className="min-w-0 flex-1"><p className="text-[9px] text-zinc-500 uppercase font-black">{TARGET_TYPES[g.type] || g.type}</p><p className="text-[12px] text-white font-bold break-all">{g.label || g.id}</p><p className="text-[9px] text-zinc-500 break-all">ID: {g.id}</p></div>
                                    <span className="bg-red-900/60 text-red-200 text-[10px] font-black px-2 py-1 shrink-0">{g.count} báo cáo</span>
                                </div>
                                <p className="text-[10px] text-yellow-500 mt-2">{Object.entries(g.reasons).map(([k, n]) => `${REASON_LABEL[k] || k} ×${n}`).join(' · ')}</p>
                                {g.notes.slice(0, 3).map((n, i) => <p key={i} className="text-[10px] text-zinc-400 italic mt-1 break-words">“{n}”</p>)}
                                {g.notes.length > 3 && <p className="text-[9px] text-zinc-500 mt-1">…và {g.notes.length - 3} ghi chú khác</p>}
                                <div className={'grid gap-2 mt-3 ' + ((g.type === 'quiz' || g.type === 'video') ? 'grid-cols-3' : 'grid-cols-2')}>
                                    <button disabled={!!busyKey} onClick={() => onDismiss(g)} className="bg-zinc-800 text-zinc-300 py-2 text-[10px] font-black uppercase border border-zinc-700 disabled:opacity-50">Bỏ qua</button>
                                    {(g.type === 'quiz' || g.type === 'video') && <button disabled={!!busyKey} onClick={() => onDeletePost(g)} className="bg-orange-700 text-white py-2 text-[10px] font-black uppercase disabled:opacity-50">Xoá bài</button>}
                                    <button disabled={!!busyKey} onClick={() => onHide(g)} className="bg-red-700 text-white py-2 text-[10px] font-black uppercase disabled:opacity-50">Ẩn nội dung</button>
                                </div>
                            </div>
                        ))}
                        {shown.length > limit && <button onClick={() => setLimit(l => l + PAGE)} className="w-full py-2 text-[10px] font-black uppercase border border-zinc-700 text-zinc-300">Xem thêm ({shown.length - limit})</button>}
                    </div>
                </div>
            ))}
            {tab === 'HIDDEN' && (hiddenList.length === 0 ? <p className="text-center text-zinc-500 text-[11px] py-6">{hiddenAll.length ? 'Không có mục nào khớp tìm kiếm.' : 'Chưa có nội dung nào bị ẩn.'}</p> : (
                <div className="space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
                    {hiddenList.slice(0, limit).map(([key, d]) => (
                        <div key={key} className="bg-black border border-zinc-700 p-3 flex justify-between items-center gap-2">
                            <div className="min-w-0"><p className="text-[9px] text-zinc-500 uppercase font-black">{TARGET_TYPES[d.targetType] || d.targetType}</p><p className="text-[12px] text-white font-bold break-all">{d.targetId}</p><p className="text-[9px] text-zinc-500">{REASON_LABEL[d.reason] || d.reason || ''}</p></div>
                            <button disabled={!!busyKey} onClick={() => onUnhide(key)} className="bg-green-800 text-white px-3 py-2 text-[10px] font-black uppercase shrink-0 disabled:opacity-50">Khôi phục</button>
                        </div>
                    ))}
                    {hiddenList.length > limit && <button onClick={() => setLimit(l => l + PAGE)} className="w-full py-2 text-[10px] font-black uppercase border border-zinc-700 text-zinc-300">Xem thêm ({hiddenList.length - limit})</button>}
                </div>
            ))}
            <div className="grid grid-cols-2 gap-2 mt-4">
                <button onClick={load} className="bg-zinc-800 text-zinc-300 py-2 text-[10px] font-black uppercase border border-zinc-700">Tải lại</button>
                <button onClick={onBack} className="bg-zinc-800 text-white py-2 text-[10px] font-black uppercase border border-zinc-700">Đóng</button>
            </div>
        </div>
    );
};
