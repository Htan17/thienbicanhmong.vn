// Giao diện DỤNG CỤ HỌC TẬP (chỉ dùng ở chế độ Học tập). Logic ở src/lib/studyTools.js.
import { STUDY_TOOLS, studyTools as T } from '../../lib/studyTools.js';

const { useState, useEffect, useReducer } = React;
const useTick = (on, ms = 1000) => { const [, bump] = useReducer((x) => x + 1, 0); useEffect(() => { if (!on) return undefined; const t = setInterval(bump, ms); return () => clearInterval(t); }, [on, ms]); return bump; };
const btn = 'px-2 py-1 text-[10px] font-black border min-h-[32px]';

// ---------- Đồng hồ tập trung (dùng cả trong thanh công cụ và Sổ Học Tập) ----------
export function StudyTimer({ uid, playSfx }) {
    const bump = useTick(true);
    const s = T.timerState(uid);
    useEffect(() => { if (s.phase === 'finished-focus') { T.finishTimer(uid); try { playSfx && playSfx('VICTORY'); } catch (e) { /* âm thanh lỗi không ảnh hưởng */ } bump(); } else if (s.phase === 'finished-rest') { T.finishTimer(uid); bump(); } }, [s.phase]);
    if (s.phase === 'focus' || s.phase === 'rest') return (
        <div className="flex items-center gap-2 text-[11px] font-black" data-testid="study-timer-running">
            <span className={s.phase === 'focus' ? 'text-emerald-400' : 'text-sky-400'}>{s.phase === 'focus' ? '🎯 Tập trung' : '☕ Nghỉ'} {T.fmtClock(s.left)}</span>
            <button className={btn + ' border-red-500/60 text-red-300'} onClick={() => { T.stopTimer(uid); bump(); }}>Dừng</button>
        </div>);
    return (
        <div className="flex flex-wrap items-center gap-1" data-testid="study-timer-idle">
            <span className="text-[10px] text-zinc-400 font-bold">Đã xong {s.done} phiên</span>
            {T.PRESETS.map(p => <button key={p.id} className={btn + ' border-emerald-500/60 text-emerald-300'} onClick={() => { T.startTimer(uid, p.id); bump(); }}>▶ {p.label}</button>)}
        </div>);
}

// ---------- Phần Shop của chế độ Học tập ----------
export function StudyShopSection({ uid, playSfx, onOpenNotebook }) {
    const [, force] = useReducer((x) => x + 1, 0);
    const eq = T.equipped(uid), sm = T.summary(uid);
    return (
        <div data-testid="study-shop">
            <p className="text-[11px] text-emerald-500 font-black border-l-4 border-emerald-500 pl-2 mb-3 uppercase tracking-widest">Dụng Cụ Học Tập (miễn phí)</p>
            <p className="text-[10px] text-zinc-500 mb-2 leading-snug">Bật dụng cụ nào, nó xuất hiện ngay trong lúc làm bài. Dữ liệu lưu trên thiết bị này, không tốn điểm thưởng.</p>
            {STUDY_TOOLS.map(t => { const on = eq.includes(t.id); return (
                <div key={t.id} className="bg-black border border-zinc-800 p-3 mb-2 flex justify-between items-center gap-2">
                    <div className="min-w-0"><p className="text-[12px] font-black text-white">{t.icon} {t.name}</p><p className="text-[9px] text-zinc-500 italic leading-snug">{t.desc}</p></div>
                    <button data-testid={'study-equip-' + t.id} onClick={() => { playSfx && playSfx(on ? 'CLICK' : 'EQUIP'); T.setEquipped(uid, t.id, !on); force(); }} className={on ? 'bg-red-900 text-red-200 border border-red-500 px-3 py-1 text-[9px] font-black flex-shrink-0' : 'bg-emerald-600 text-white px-3 py-1 text-[9px] font-black flex-shrink-0'}>{on ? 'Gỡ' : 'Trang bị'}</button>
                </div>); })}
            <button onClick={() => { playSfx && playSfx('CLICK'); onOpenNotebook(); }} className="w-full border border-emerald-500/60 text-emerald-300 py-2 text-[10px] font-black uppercase mt-1">📚 Mở Sổ Học Tập ({sm.wrong} câu sai · {sm.flags} đánh dấu · {sm.notes} ghi chú · {sm.words} từ{sm.due ? ' · ' + sm.due + ' cần ôn' : ''})</button>
        </div>);
}

// ---------- Thanh công cụ trong lúc làm bài ----------
export function StudyToolbar({ uid, q, src, playSfx, onOpenNotebook }) {
    const [, force] = useReducer((x) => x + 1, 0);
    const [panel, setPanel] = useState('');
    const [noteDraft, setNoteDraft] = useState('');
    const [word, setWord] = useState(''); const [meaning, setMeaning] = useState('');
    const eq = T.equipped(uid);
    useEffect(() => { setPanel(''); setNoteDraft(T.getNote(uid, q)); setWord(''); setMeaning(''); }, [q && q.q]);
    if (!eq.length || !q) return null;
    const flagged = T.isFlagged(uid, q), hit = eq.includes('st_dict') ? T.wordsIn(uid, q.q + ' ' + (q.o || []).join(' ')) : [];
    const found = panel === 'dict' && word ? T.lookup(uid, word) : null;
    return (
        <div className="mb-3 border border-emerald-500/40 bg-black/50 p-2" data-testid="study-toolbar">
            <div className="flex flex-wrap gap-1 items-center">
                {eq.includes('st_flag') && <button data-testid="study-flag" aria-pressed={flagged} onClick={() => { playSfx && playSfx('CLICK'); T.toggleFlag(uid, q, src); force(); }} className={btn + (flagged ? ' bg-amber-500 text-black border-amber-300' : ' border-amber-500/60 text-amber-300')}>🚩 {flagged ? 'Đã đánh dấu' : 'Đánh dấu'}</button>}
                {eq.includes('st_note') && <button data-testid="study-note-btn" onClick={() => setPanel(panel === 'note' ? '' : 'note')} className={btn + ' border-sky-500/60 text-sky-300'}>📝 Ghi chú{T.getNote(uid, q) ? ' •' : ''}</button>}
                {eq.includes('st_dict') && <button data-testid="study-dict-btn" onClick={() => setPanel(panel === 'dict' ? '' : 'dict')} className={btn + ' border-violet-500/60 text-violet-300'}>🔎 Tra từ{hit.length ? ' (' + hit.length + ')' : ''}</button>}
                <button onClick={onOpenNotebook} className={btn + ' border-zinc-500 text-zinc-200'}>📚 Sổ</button>
            </div>
            {eq.includes('st_timer') && <div className="mt-2"><StudyTimer uid={uid} playSfx={playSfx} /></div>}
            {eq.includes('st_wrongbook') && <p className="text-[9px] text-zinc-500 mt-1">📕 Câu sai sẽ tự được lưu vào Sổ.</p>}
            {panel === 'note' && (
                <div className="mt-2"><textarea data-testid="study-note-input" value={noteDraft} onChange={e => setNoteDraft(e.target.value)} rows={3} maxLength={2000} placeholder="Ghi chú cho câu này..." className="w-full bg-black text-white text-[12px] border border-sky-500/40 p-2 outline-none" />
                    <button data-testid="study-note-save" onClick={() => { T.setNote(uid, q, noteDraft); playSfx && playSfx('CLICK'); setPanel(''); force(); }} className={btn + ' bg-sky-600 text-white border-sky-400 mt-1'}>Lưu ghi chú</button></div>)}
            {panel === 'dict' && (
                <div className="mt-2 space-y-1">
                    {hit.length > 0 && <div className="text-[10px] text-violet-200">{hit.map(h => <p key={h.word}><b>{h.word}</b>: {h.meaning}</p>)}</div>}
                    <input data-testid="study-dict-word" value={word} onChange={e => setWord(e.target.value)} placeholder="Từ cần tra / thêm" className="w-full bg-black text-white text-[12px] border border-violet-500/40 p-2 outline-none" />
                    {found ? <p className="text-[11px] text-violet-100" data-testid="study-dict-found"><b>{found.word}</b>: {found.meaning}{found.example ? ' — ' + found.example : ''}</p> : (word && <p className="text-[10px] text-zinc-500">Chưa có trong sổ từ. Nhập nghĩa bên dưới để thêm.</p>)}
                    {!found && word && <div className="flex gap-1"><input data-testid="study-dict-meaning" value={meaning} onChange={e => setMeaning(e.target.value)} placeholder="Nghĩa" className="flex-1 bg-black text-white text-[12px] border border-violet-500/40 p-2 outline-none" />
                        <button data-testid="study-dict-add" onClick={() => { if (T.addWord(uid, word, meaning)) { setMeaning(''); playSfx && playSfx('CLICK'); force(); } }} className={btn + ' bg-violet-600 text-white border-violet-400'}>Thêm</button></div>}
                </div>)}
        </div>);
}

// ---------- Sổ Học Tập (câu sai · đánh dấu · ghi chú · từ vựng · ôn tập · đồng hồ) ----------
export function StudyNotebookModal({ uid, playSfx, onClose }) {
    const [, force] = useReducer((x) => x + 1, 0);
    const eq = T.equipped(uid);
    const tabs = [['review', '🔁 Ôn tập', 'st_review'], ['wrong', '📕 Câu sai', 'st_wrongbook'], ['flags', '🚩 Đánh dấu', 'st_flag'], ['notes', '📝 Ghi chú', 'st_note'], ['vocab', '🔎 Từ vựng', 'st_dict'], ['timer', '⏱️ Hẹn giờ', 'st_timer']].filter(t => eq.includes(t[2]));
    const [tab, setTab] = useState(tabs.length ? tabs[0][0] : ''); const [shown, setShown] = useState(false);
    const cur = tabs.find(t => t[0] === tab) ? tab : (tabs[0] && tabs[0][0]);
    const due = cur === 'review' ? T.dueItems(uid) : [];
    const Item = ({ x, kind }) => (<div className="border border-zinc-700 bg-black/60 p-2 mb-2"><p className="text-[12px] text-white whitespace-pre-wrap break-words">{x.q}</p>{x.a && <p className="text-[11px] text-emerald-300 mt-1">Đáp án: {x.a}</p>}{x.text && <p className="text-[11px] text-sky-200 mt-1 whitespace-pre-wrap">{x.text}</p>}
        <div className="flex justify-between items-center mt-1"><span className="text-[9px] text-zinc-500">{x.src || ''}{x.times > 1 ? ' · sai ' + x.times + ' lần' : ''}</span><button onClick={() => { T.removeEntry(uid, kind, x.id); force(); }} className="text-[9px] text-red-400 font-black">Xoá</button></div></div>);
    return (
        <div className="fixed inset-0 z-[300] bg-black/80 flex items-center justify-center p-3" role="dialog" aria-label="Sổ Học Tập" data-testid="study-notebook">
            <div className="w-full max-w-md max-h-[88vh] bg-zinc-900 border border-emerald-600/60 p-4 flex flex-col">
                <div className="flex justify-between items-center mb-2"><h3 className="text-emerald-400 font-black text-lg">📚 Sổ Học Tập</h3><button onClick={onClose} className="text-zinc-400 text-xl px-2" aria-label="Đóng">✕</button></div>
                {!tabs.length ? <p className="text-[12px] text-zinc-400">Chưa trang bị dụng cụ nào. Vào Cửa hàng → Dụng Cụ Học Tập để bật.</p> : (<>
                    <div className="flex flex-wrap gap-1 mb-2">{tabs.map(([id, lb]) => <button key={id} onClick={() => { setTab(id); setShown(false); }} className={btn + (cur === id ? ' bg-emerald-600 text-white border-emerald-400' : ' border-zinc-600 text-zinc-300')}>{lb}</button>)}</div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">
                        {cur === 'review' && (due.length ? (<div data-testid="study-review-card" className="border border-emerald-500/40 p-3"><p className="text-[10px] text-zinc-500 mb-1">Còn {due.length} mục cần ôn · {due[0].kind === 'wrong' ? 'câu sai' : 'đã đánh dấu'}</p><p className="text-[13px] text-white whitespace-pre-wrap break-words">{due[0].q}</p>
                            {shown ? (<><p className="text-[12px] text-emerald-300 mt-2">Đáp án: {due[0].a || '(không có)'}</p><div className="flex gap-2 mt-3"><button data-testid="study-review-forgot" onClick={() => { T.gradeReview(uid, due[0].kind, due[0].id, false); setShown(false); force(); }} className={btn + ' flex-1 border-red-500 text-red-300'}>Chưa nhớ</button><button data-testid="study-review-ok" onClick={() => { T.gradeReview(uid, due[0].kind, due[0].id, true); setShown(false); playSfx && playSfx('CORRECT'); force(); }} className={btn + ' flex-1 bg-emerald-600 text-white border-emerald-400'}>Đã nhớ</button></div></>) : <button data-testid="study-review-show" onClick={() => setShown(true)} className={btn + ' w-full mt-3 border-emerald-500 text-emerald-300'}>Hiện đáp án</button>}</div>) : <p className="text-[12px] text-zinc-400" data-testid="study-review-empty">Hôm nay không còn mục nào cần ôn. 🎉</p>)}
                        {cur === 'wrong' && (T.wrongList(uid).length ? T.wrongList(uid).map(x => <Item key={x.id} x={x} kind="wrong" />) : <p className="text-[12px] text-zinc-400">Chưa có câu sai nào.</p>)}
                        {cur === 'flags' && (T.flagList(uid).length ? T.flagList(uid).map(x => <Item key={x.id} x={x} kind="flags" />) : <p className="text-[12px] text-zinc-400">Chưa đánh dấu câu nào.</p>)}
                        {cur === 'notes' && (T.noteList(uid).length ? T.noteList(uid).map(x => <Item key={x.id} x={x} kind="notes" />) : <p className="text-[12px] text-zinc-400">Chưa có ghi chú nào.</p>)}
                        {cur === 'vocab' && (T.vocabList(uid).length ? T.vocabList(uid).map(v => <div key={v.word} className="border border-zinc-700 bg-black/60 p-2 mb-2 flex justify-between gap-2"><p className="text-[12px] text-white"><b>{v.word}</b>: {v.meaning}</p><button onClick={() => { T.removeWord(uid, v.word); force(); }} className="text-[9px] text-red-400 font-black">Xoá</button></div>) : <p className="text-[12px] text-zinc-400">Sổ từ trống. Thêm từ bằng nút 🔎 Tra từ trong lúc làm bài.</p>)}
                        {cur === 'timer' && <StudyTimer uid={uid} playSfx={playSfx} />}
                    </div></>)}
            </div>
        </div>);
}
