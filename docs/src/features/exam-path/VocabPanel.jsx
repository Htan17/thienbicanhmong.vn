// ============================================================
// 📝 TAB TỪ VỰNG trong Khung Tu Luyện: tìm kiếm + lọc theo mức thành thạo, SỬA/XOÁ/THÊM từ ngay tại chỗ,
// dấu nhận biết nguồn từ (🤖 AI đọc · ✏ đã sửa · ＋ tự thêm), thanh tiến độ "đúng n/15 lần hôm nay" và hẹn gặp lại 2-3 ngày.
// Không bao giờ để trống im lặng: luôn nói rõ vì sao trống và có nút xử lý (tải lại / AI đọc lại / thêm tay).
// ============================================================
import { dueLabel } from '../../lib/vocabMastery.js';
const { useState, useMemo } = React;

const FIELDS = [['original', 'Chữ gốc', 80], ['pinyin', 'Phiên âm', 80], ['pos', 'Loại từ', 40], ['translated', 'Nghĩa tiếng Việt', 200], ['example', 'Câu ví dụ', 240], ['exampleTranslated', 'Dịch câu ví dụ', 240]];
const FILTERS = [['all', 'Tất cả'], ['todo', 'Chưa thuộc'], ['done', '🏆 Thành thạo'], ['due', '🔁 Cần gặp lại']];
const inp = 'mt-0.5 w-full bg-black border border-yellow-700/70 p-2 text-base text-white outline-none focus:border-yellow-400';

export function VocabPanel({ rows, showTr, nowKey, tick, defaultNid, Say, info, onSave, onRetry, onReread, rereadBusy, rereadMsg, loadingBody, missing, lightWords, srcInfo, hasKey, canReread }) {
    const [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [ed, setEd] = useState(null), [busy, setBusy] = useState(false), [limit, setLimit] = useState(60);
    const list = useMemo(() => {
        const t = q.trim().toLowerCase();
        return rows.filter(r => {
            const m = info(r.v.original);
            if (flt === 'todo' && m.mastered) return false; if (flt === 'done' && !m.mastered) return false; if (flt === 'due' && !m.due) return false;
            return !t || [r.v.original, r.v.pinyin, r.v.translated, r.v.pos].some(x => String(x || '').toLowerCase().includes(t));
        });
    }, [rows, q, flt, tick]);
    const counts = useMemo(() => { let done = 0, due = 0; rows.forEach(r => { const m = info(r.v.original); if (m.mastered) done++; if (m.due) due++; }); return { done, due }; }, [rows, tick]);

    const open = (r) => setEd({ nid: r.nid, i: r.i, isNew: false, f: { original: '', pinyin: '', pos: '', translated: '', example: '', exampleTranslated: '', ...r.v }, err: '' });
    const openNew = () => setEd({ nid: defaultNid, i: -1, isNew: true, f: { original: '', pinyin: '', pos: '', translated: '', example: '', exampleTranslated: '' }, err: '' });
    const run = async (action) => { setBusy(true); try { await onSave(action); setEd(null); } catch (e) { setEd(s => s && { ...s, err: 'Không lưu được: ' + String((e && e.message) || e).slice(0, 120) }); } setBusy(false); };
    const save = () => {
        const f = ed.f, o = String(f.original || '').trim(), t = String(f.translated || '').trim();
        if (!o) return setEd({ ...ed, err: 'Chữ gốc không được để trống.' });
        if (!t) return setEd({ ...ed, err: 'Nghĩa không được để trống.' });
        if (ed.isNew && rows.some(r => r.v.original === o)) return setEd({ ...ed, err: 'Từ này đã có trong bài.' });
        run({ type: ed.isNew ? 'add' : 'edit', nid: ed.nid, i: ed.i, item: { ...f, original: o, translated: t, ...(ed.isNew ? { nw: 1 } : { ed: 1 }) } });
    };
    const del = () => { if (!ed || ed.isNew) return; if (!window.confirm('Xoá từ "' + ed.f.original + '" khỏi bài này?')) return; run({ type: 'del', nid: ed.nid, i: ed.i, item: ed.f }); };
    const editor = ed && (
        <div className="border border-yellow-600 bg-yellow-950/20 p-2 space-y-1.5" style={{ gridColumn: '1 / -1' }} data-testid="vocab-editor">
            <p className="text-[10px] font-black text-yellow-400 uppercase break-words">{ed.isNew ? '＋ Thêm từ mới' : '✏️ Sửa từ: ' + ed.f.original}</p>
            <div className="grid grid-cols-2 gap-1.5">{FIELDS.map(([k, lb, mx]) => (
                <label key={k} className={'block text-[10px] text-zinc-400' + (k === 'translated' || k === 'example' || k === 'exampleTranslated' ? ' col-span-2' : '')}>{lb}
                    <input value={ed.f[k] || ''} maxLength={mx} onChange={e => setEd({ ...ed, f: { ...ed.f, [k]: e.target.value }, err: '' })} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); save(); } }} data-sfx="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} className={inp} data-testid={'vocab-f-' + k} /></label>))}</div>
            {ed.err && <p className="text-[10px] text-orange-300" role="alert">{ed.err}</p>}
            <div className="grid grid-cols-3 gap-1">
                <button disabled={busy} onClick={save} data-testid="vocab-save" className="min-h-[44px] bg-yellow-500 text-black text-[11px] font-black disabled:opacity-50">{busy ? 'ĐANG LƯU…' : '💾 LƯU'}</button>
                <button disabled={busy} onClick={() => setEd(null)} className="min-h-[44px] border border-zinc-600 text-zinc-300 text-[11px] font-black">HUỶ</button>
                {!ed.isNew ? <button disabled={busy} onClick={del} data-testid="vocab-del" className="min-h-[44px] border border-red-800 text-red-300 text-[11px] font-black disabled:opacity-50">🗑 XOÁ</button> : <span />}
            </div>
        </div>);

    // ----- trống: luôn giải thích + có nút xử lý -----
    if (!rows.length) return (
        <section data-testid="vocab-empty" className="space-y-3">
            {ed && <div className="tk-vocab">{editor}</div>}
            <div className="border border-dashed border-zinc-600 bg-zinc-900/60 p-4 text-center space-y-2">
                {loadingBody ? <p className="text-[12px] text-zinc-300 animate-pulse">Đang tải từ vựng của bài…</p> : <>
                    <p className="text-sm font-black text-yellow-300">📝 Chưa có từ vựng cho ngày này</p>
                    <p className="text-[11px] text-zinc-400 leading-snug">{missing ? 'Không tải được nội dung bài (có thể đang mất mạng hoặc dữ liệu chưa đồng bộ về máy này). Kiểm tra kết nối rồi thử tải lại.' : 'Lần AI đọc đầu tiên chưa tìm thấy bảng từ mới ở các trang của ngày này (hoặc trang này không có từ mới).'}</p>
                    {lightWords && lightWords.length > 0 && <p className="text-[11px] text-cyan-200 break-words">Từ AI đã nhận ra: {lightWords.join(' · ')}</p>}
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                        {missing && <button onClick={onRetry} data-testid="vocab-retry" className="min-h-[44px] px-4 border border-emerald-600 text-emerald-300 text-[11px] font-black uppercase">🔄 Tải lại</button>}
                        {canReread && <button disabled={rereadBusy} onClick={onReread} data-testid="vocab-reread" className="min-h-[44px] px-4 bg-pink-600 text-white text-[11px] font-black uppercase disabled:opacity-50">{rereadBusy ? 'AI đang đọc…' : '🤖 Nhờ AI đọc lại từ vựng'}</button>}
                        <button onClick={openNew} data-testid="vocab-add" className="min-h-[44px] px-4 border border-yellow-600 text-yellow-300 text-[11px] font-black uppercase">＋ Thêm từ tay</button>
                    </div>
                    {canReread && !hasKey && <p className="text-[10px] text-orange-300">Cần API Key Gemini (mục Học Qua Video) để AI đọc lại.</p>}
                    {rereadMsg && <p className="text-[10px] text-sky-300 whitespace-pre-line" role="status">{rereadMsg}</p>}
                </>}
            </div>
        </section>);

    return (
        <section data-testid="vocab-panel">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <input value={q} onChange={e => { setQ(e.target.value); setLimit(60); }} placeholder="🔍 Tìm từ, phiên âm, nghĩa…" data-sfx="off" aria-label="Tìm từ vựng" style={{ minWidth: 140 }} className="flex-1 bg-black border border-zinc-700 px-2 py-2 text-[12px] text-white outline-none focus:border-yellow-500" />
                <button onClick={openNew} data-testid="vocab-add" className="min-h-[40px] px-3 border border-yellow-600 text-yellow-300 text-[10px] font-black uppercase">＋ Thêm từ</button>
            </div>
            <div className="flex flex-wrap gap-1 mb-2" role="tablist" aria-label="Lọc từ vựng">{FILTERS.map(([k, n]) => <button key={k} role="tab" aria-selected={flt === k} onClick={() => { setFlt(k); setLimit(60); }} className={'px-2.5 py-1.5 text-[10px] font-black border ' + (flt === k ? 'border-yellow-400 bg-yellow-500 text-black' : 'border-zinc-700 text-zinc-400')}>{n}{k === 'done' ? ' ' + counts.done : k === 'due' ? ' ' + counts.due : ''}</button>)}</div>
            <p className="text-[10px] text-yellow-500 font-black uppercase mb-1.5">Từ mới ({list.length}{list.length !== rows.length ? '/' + rows.length : ''}) · <span className="text-zinc-400 normal-case font-bold">đúng 15-20 lần/ngày = 🏆 thành thạo, gặp lại sau 2-3 ngày</span></p>
            {ed && ed.isNew && <div className="tk-vocab mb-2">{editor}</div>}
            {!list.length && <p className="text-[11px] text-zinc-500 text-center py-6">Không có từ nào khớp bộ lọc.</p>}
            <div className="tk-vocab">
                {list.slice(0, limit).map((r) => { const v = r.v, m = info(v.original), editing = ed && !ed.isNew && ed.nid === r.nid && ed.i === r.i;
                    if (editing) return <React.Fragment key={r.nid + ':' + r.i}>{editor}</React.Fragment>;
                    return (
                        <div key={r.nid + ':' + r.i} data-k={r.k} className={'flex items-center gap-2 bg-zinc-900/70 border px-2 py-1 ' + (m.mastered ? (m.due ? 'border-orange-600' : 'border-emerald-700') : 'border-zinc-800') + (nowKey === r.k ? ' tk-now' : '')}>
                            <Say k={r.k} track={v.track} text={v.original} />
                            <div className="min-w-0 flex-1">
                                <p className="leading-tight"><b className="text-sm text-white">{v.original}</b>
                                    {v.nw ? <span title="Bạn tự thêm" className="text-[9px] text-sky-300 ml-1">＋</span> : v.ed ? <span title="Bạn đã sửa" className="text-[9px] text-yellow-300 ml-1">✏</span> : srcInfo.ai ? <span title={srcInfo.label} className="text-[9px] ml-1" aria-label="AI nhận diện">🤖</span> : null}
                                    {showTr && <span className="text-[11px] text-cyan-300 ml-2">{v.pinyin}</span>}{v.pos && <span className="text-[9px] text-zinc-500 ml-2">{v.pos}</span>}</p>
                                {showTr && (v.translated ? <p className="text-[11px] text-zinc-300">{v.translated}</p> : <p className="text-[10px] text-orange-300/80 italic">chưa có nghĩa · bấm 🌐 Dịch nghĩa còn thiếu</p>)}
                                {v.example && <div className="mt-1 border-l-2 border-sky-700 pl-2"><p className="text-[11px] text-zinc-100 leading-snug">{v.example}</p>{showTr && v.exampleTranslated && <p className="text-[10.5px] text-emerald-300/90 italic leading-snug">↳ {v.exampleTranslated}</p>}</div>}
                                {(m.mastered || m.n > 0) && <div className="mt-1 flex items-center gap-1.5" data-testid="vocab-mastery">
                                    {m.mastered ? <span className={'text-[9px] font-black ' + (m.due ? 'text-orange-300' : 'text-emerald-300')}>{m.due ? '🔁 ' : '🏆 Thành thạo · '}{dueLabel(m.dueAt)}</span>
                                        : <><span className="flex-1 h-1.5 bg-zinc-800" style={{ maxWidth: 110 }}><span className="block h-full bg-yellow-500" style={{ width: m.pct + '%' }} /></span><span className="text-[9px] font-black text-yellow-300">🎯 {m.n}/{m.target}</span></>}
                                </div>}
                            </div>
                            <button onClick={() => open(r)} aria-label={'Sửa từ ' + v.original} data-testid="vocab-edit" className="flex-shrink-0 px-2 min-h-[36px] min-w-[36px] border border-yellow-700 text-yellow-300 text-sm">✏️</button>
                        </div>); })}
            </div>
            {list.length > limit && <button onClick={() => setLimit(l => l + 60)} className="w-full mt-2 py-2 min-h-[44px] border border-zinc-600 text-zinc-300 text-[11px] font-black uppercase">Xem thêm {Math.min(60, list.length - limit)} từ (còn {list.length - limit})</button>}
        </section>);
}
