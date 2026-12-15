// ============================================================
// 📖 KHUNG TU LUYỆN (học 1 ngày của giáo trình).
//   TRÁI : ảnh trang sách gốc + nút phát audio của chính trang đó (mã audio in trên trang, vd 1-4) và audio cả ngày.
//   PHẢI : từ vựng (phiên âm, loại từ, nghĩa) + câu bài khoá/ví dụ kèm bản dịch + ngữ pháp; mỗi mục có nút nghe.
// Điện thoại: xếp dọc (ảnh trên, nội dung dưới). Audio lấy từ kho trên máy (IndexedDB); không có file thì dùng giọng đọc của máy (TTS).
// ============================================================
import { StudyPractice, PRACTICE_MODES } from './StudyPractice.jsx';
import { ExercisePanel, exKey } from './ExercisePanel.jsx';
import { speechRuns, fitRuns } from './audioSplit.js';
const { useState, useEffect, useRef } = React;

export function ExamPathStudyFrame({ exampath, quiz, apiKey, uid }) {
    const { examPathStudyNode, setExamPathStudyNode, examPath, loadPageUrl, loadAudioUrl, saveNodeVocabDeck, setExamPathViewNode, attachAudioFiles, hydrateLesson } = exampath;
    const base = examPathStudyNode;
    const stem = (n) => String(n.title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
    const sibs = ((examPath && examPath.nodes) || []).filter(n => n.type === 'lesson' && stem(n) === stem(base)); // các ngày cùng 1 bài
    const node = (examPath && examPath.nodes && examPath.nodes.find(n => n.id === base.id)) || base;   // bản mới nhất (audio vừa gắn)
    const [whole, setWhole] = useState(true), [others, setOthers] = useState([]), [view, setView] = useState(() => { const v = window.__tkStudyView || 'vocab'; window.__tkStudyView = ''; return v; });
    const [full, setFull] = useState(null);   // nội dung đầy đủ (sách scan: từ vựng/câu/ngữ pháp nằm ở tài liệu riêng, tải khi mở Ải)
    useEffect(() => { let dead = false; setFull(null); hydrateLesson(node).then(l => { if (!dead) setFull(l); }).catch(() => { if (!dead) setFull({ ...(node.lesson || {}), missing: true }); }); return () => { dead = true; }; }, [base.id]);
    const lesson = full || node.lesson || {}, pages = whole && others.length > 1 ? [...new Set(others.flatMap(l => l.pages || []))].sort((a, b) => a - b) : (lesson.pages || []), audio = [...new Map([node, ...sibs].flatMap(n => n.audio || []).map(a => [a.id, a])).values()], loadingBody = lesson.ref !== undefined && !full;
    const [pi, setPi] = useState(0), [zoom, setZoom] = useState(false), [showTr, setShowTr] = useState(true), [cropOn, setCropOn] = useState(true), [nat, setNat] = useState(null);
    const [imgUrl, setImgUrl] = useState(null), [imgState, setImgState] = useState('loading'), [playing, setPlaying] = useState(''), [msg, setMsg] = useState('');
    const [tab, setTab] = useState('text'); // điện thoại: xem 1 khung mỗi lần
    useEffect(() => { document.body.classList.add('tk-hide-header'); return () => document.body.classList.remove('tk-hide-header'); }, []);
    const [now, setNow] = useState(''), [practice, setPractice] = useState(''); // dòng đang đọc / dạng luyện đang mở
    const paneRef = useRef(null);
    useEffect(() => { const box = paneRef.current, el = now && box && box.querySelector('[data-k="' + now + '"]'); if (!el) return; const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollBy({ top: a.top - b.top - b.height / 2 + a.height / 2, behavior: 'smooth' }); }, [now, view]);
    useEffect(() => { let dead = false; Promise.all(sibs.map(n => hydrateLesson(n).catch(() => n.lesson || {}))).then(l => { if (!dead) setOthers(l); }); return () => { dead = true; }; }, [base.id]);
    const runsRef = useRef({}), stopAt = useRef(0);
    const [ready, setReady] = useState(0), [skips, setSkips] = useState(() => { try { return JSON.parse(localStorage.getItem('tkbc_audio_skip')) || {}; } catch (e) { return {}; } });
    // Chỉ phân tích file audio khi người học thực sự bấm nghe (mở khung không phải giải mã cả loạt file).
    const decodeRuns = async (a) => {
        if (runsRef.current[a.id]) return;
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = new AC();
        try { let u = urls.current[a.id]; if (!u) { u = await loadAudioUrl(a.id); if (!u) return; urls.current[a.id] = u; }
            const buf = await ctx.decodeAudioData(await (await fetch(u)).arrayBuffer()); runsRef.current[a.id] = speechRuns(buf.getChannelData(0), buf.sampleRate); setReady(x => x + 1); }
        catch (e) {} finally { ctx.close(); }
    };
    const fitCache = useRef({});
    const audioEl = useRef(null), urls = useRef({}), queueRef = useRef([]);

    useEffect(() => { let dead = false, made = null; setImgUrl(null); setImgState('loading');
        if (!pages.length) { setImgState('none'); return; }
        loadPageUrl(pages[Math.min(pi, pages.length - 1)]).then(u => { if (dead) { if (u) URL.revokeObjectURL(u); return; } made = u; setImgUrl(u); setImgState(u ? 'ok' : 'missing'); }).catch(() => !dead && setImgState('missing'));
        return () => { dead = true; if (made) URL.revokeObjectURL(made); }; }, [pi, base.id, pages.join(',')]);
    useEffect(() => { if (!imgUrl) { setNat(null); return; } const im = new Image(); im.onload = () => setNat({ w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.src = imgUrl; }, [imgUrl]);
    useEffect(() => () => { Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)); }, []);

    const close = () => { queueRef.current = []; if (audioEl.current) audioEl.current.pause(); setExamPathStudyNode(null); };
    const playEntry = async (a) => {
        decodeRuns(a); // chạy nền để chữ chạy theo tiếng
        stopAt.current = 0;
        try {
            let u = urls.current[a.id]; if (!u) { u = await loadAudioUrl(a.id); if (!u) { setMsg('Audio "' + a.name + '" nằm ở thiết bị khác - hãy gắn lại tệp ở máy này.'); return; } urls.current[a.id] = u; }
            const el = audioEl.current; if (playing === a.id && !el.paused) { el.pause(); return; }
            el.src = u; await el.play(); setPlaying(a.id); setMsg('');
        } catch (e) { setMsg('Không phát được audio này.'); }
    };
    const trackKey = (a) => String(a.track || a.name || '').split(/[^0-9]+/).filter(Boolean).map(Number);
    const sortedAudio = [...audio].sort((a, b) => { const x = trackKey(a), y = trackKey(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; });
    const playAll = () => { if (playing) { queueRef.current = []; audioEl.current && audioEl.current.pause(); return; } if (!sortedAudio.length) return; queueRef.current = sortedAudio.slice(1); playEntry(sortedAudio[0]); };
    const entryOf = (track) => audio.find(a => a.track === track);
    // Nút nghe: có file audio đúng mã -> phát file; không thì giọng đọc của máy.
    const Play = ({ track, label }) => { const e = track ? entryOf(track) : null;
        return <button onClick={() => e && playEntry(e)} disabled={!e} title={e ? 'Phát audio ' + track : 'Chưa gắn audio'} className={`flex-shrink-0 px-2 py-1 text-[10px] font-black border ${e ? (playing === e.id ? 'border-pink-400 bg-pink-600 text-white' : 'border-pink-600 text-pink-300') : 'border-zinc-700 text-zinc-400'}`}>{playing === (e && e.id) ? '⏸' : '▶'}{label ? ' ' + label : ''}</button>; };

    const TrackRow = ({ list, what }) => list.length === 0 ? null : <span className="inline-flex flex-wrap gap-1 ml-2 align-middle">{list.map(t => entryOf(t) ? <Play key={t} track={t} label={'Nghe cả ' + what + ' ' + t} /> : <span key={t} title={'Chưa gắn file audio ' + t} className="px-2 py-1 text-[9px] font-black border border-zinc-800 text-zinc-600">🔇 {t}</span>)}</span>;
    const here = pages.length ? pages[Math.min(pi, pages.length - 1)] : null;
    const tracksHere = (here != null && lesson.pt && lesson.pt[here] && lesson.pt[here].length) ? lesson.pt[here] : [];
    const dayTracks = lesson.tracks || [];
    // ✂ Khung AI cắt: lesson.pr[trang] = [[loại v/t/g, x, y, w, h]] (0-1000). Sách đọc từ bản cũ chưa có -> hiện cả trang.
    const regions = (here != null && lesson.pr && lesson.pr[here]) || [], cropping = cropOn && regions.length > 0 && !!nat;
    const KIND = { v: '📝 Từ mới', t: '💬 Bài khoá', g: '📐 Ngữ pháp' };
    const loose = audio.filter(a => !a.track);
    const merged = whole && others.length > 1;
    const vocab = merged ? [...new Map(others.flatMap(l => l.vocab || []).map(v => [v.original, v])).values()] : (lesson.vocab || []), sents = merged ? others.flatMap(l => l.sentences || []) : (lesson.sentences || []), gram = lesson.gram || [];
    useEffect(() => { const a = audio.find(x => x.id === playing); if (!a || !a.track) return;
        const maps = [lesson, ...others].map(l => l.pt || {}), p = pages.findIndex(pg => maps.some(m => (m[pg] || []).includes(a.track)));
        if (p >= 0) setPi(p); }, [playing]);
    const [marking, setMarking] = useState(null); // canh nhịp bằng tay: {id, track, times}
    const [marks, setMarks] = useState(() => { try { return JSON.parse(localStorage.getItem('tkbc_audio_marks')) || {}; } catch (e) { return {}; } });
    const startMark = (a) => { const el = audioEl.current; if (!el) return; queueRef.current = []; stopAt.current = 0; el.pause(); el.src = urls.current[a.id]; setMarking({ id: a.id, track: a.track, times: [] }); el.play().then(() => setPlaying(a.id)).catch(() => {}); };
    const tapMark = () => { const times = [...marking.times, audioEl.current.currentTime], rows = rowsOf(marking.track); setNow(rows[times.length - 1].k);
        if (times.length < rows.length) return setMarking({ ...marking, times });
        const next = { ...marks, [marking.id]: times }; setMarks(next); try { localStorage.setItem('tkbc_audio_marks', JSON.stringify(next)); } catch (e) {} setMarking(null); };
    const rowsOf = (t) => [...vocab.map((v, i) => ({ k: 'v' + i, t: v.track })), ...sents.map((x, i) => ({ k: 's' + i, t: x.track }))].filter(r => r.t === t);
    const cachedFit = (id, n, skip) => { const runs = runsRef.current[id]; if (!runs) return null; const k = id + ':' + n + ':' + skip; if (!(k in fitCache.current)) fitCache.current[k] = fitRuns(runs, n, skip); return fitCache.current[k]; };
    const segsOf = (a) => a && marks[a.id] && marks[a.id].length === rowsOf(a.track).length ? marks[a.id].map((t, i, m) => [t, i + 1 < m.length ? m[i + 1] - 0.15 : t + 8]) : a && a.track ? cachedFit(a.id, rowsOf(a.track).length, skips[a.id] || 0) : null;
    const follow = () => {
        const el = audioEl.current, a = audio.find(x => x.id === playing); if (!el) return;
        if (stopAt.current && el.currentTime >= stopAt.current) { stopAt.current = 0; el.pause(); return; }
        const segs = marking ? null : segsOf(a); if (!segs) return;
        let i = -1; segs.forEach((g, n) => { if (el.currentTime >= g[0] - 0.05) i = n; });
        const hit = i >= 0 && rowsOf(a.track)[i]; if (hit && hit.k !== now) setNow(hit.k);
    };
    const clip = (k, track) => { const a = entryOf(track), segs = segsOf(a); const g = segs && segs[rowsOf(track).findIndex(r => r.k === k)]; return g ? { a, g } : null; };
    const say = async (k, track) => { const e = entryOf(track), el = audioEl.current; if (!e || !el) return; await decodeRuns(e); const c = clip(k, track); if (!c) return playEntry(e); queueRef.current = []; el.pause(); el.src = urls.current[c.a.id]; el.currentTime = Math.max(0, c.g[0] - 0.08); stopAt.current = c.g[1] + 0.12; setNow(k); try { await el.play(); setPlaying(c.a.id); } catch (e) {} };
    const playWord = (w) => { const i = vocab.findIndex(v => v.original === w); if (i >= 0) say('v' + i, vocab[i].track); };
    const Say = ({ k, track }) => <button onClick={() => say(k, track)} disabled={!entryOf(track)} title={entryOf(track) ? 'Nghe đúng đoạn trong audio của sách' : 'Chưa có audio cho dòng này'} className="flex-shrink-0 px-2 py-1 text-[10px] font-black border border-pink-700 text-pink-300 disabled:border-zinc-800 disabled:text-zinc-700">▶</button>;
    const shiftSkip = (a) => { const next = { ...skips, [a.id]: ((skips[a.id] || 0) + 1) % 4 }; setSkips(next); try { localStorage.setItem('tkbc_audio_skip', JSON.stringify(next)); } catch (e) {} };
    const hasImg = pages.length > 0;

    return (
        <div className="tk-study safe-top absolute inset-0 bg-black/95 z-[260] flex flex-col animate-fadeIn" onClick={e => e.stopPropagation()}>
            <audio ref={audioEl} onEnded={() => { setPlaying(''); const nx = queueRef.current.shift(); if (nx) playEntry(nx); }} onTimeUpdate={follow} onPause={() => { setPlaying(''); setNow(''); }} className="hidden" />
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-emerald-800 bg-zinc-900">
                <div className="min-w-0"><p className="text-[9px] text-zinc-500 font-black uppercase">📖 Khung Tu Luyện · Ngày {node.day}</p><h3 className="text-sm font-black text-emerald-400 uppercase truncate">{node.title}</h3></div>
                <div className="flex gap-2 flex-shrink-0">
                    {sortedAudio.length > 0 && <button onClick={playAll} className="border border-pink-600 text-pink-300 px-3 py-2 text-[10px] font-black uppercase">{playing ? '⏸' : '🎧'}<span className="tk-pc-only">{playing ? ' Dừng' : ' Nghe cả bài'}</span></button>}
                    {quiz && node.type === 'lesson' && <button onClick={() => { const n = node; close(); quiz.startExamPathNode(n); }} className="bg-emerald-600 text-black px-3 py-2 text-[10px] font-black uppercase">⚔ Quiz</button>}
                    <button onClick={() => { const n = node; close(); setExamPathViewNode(n); }} className="tk-pc-only border border-zinc-600 text-zinc-300 px-3 py-2 text-[10px] font-black uppercase">Ải</button>
                    <button onClick={close} className="bg-zinc-800 text-zinc-300 px-3 py-2 text-[10px] font-black uppercase">✕<span className="tk-pc-only"> Đóng</span></button>
                </div>
            </div>
            {practice && <StudyPractice key={practice} mode={practice} vocab={vocab} sents={sents} gram={gram} play={playWord} onClose={() => setPractice('')} />}
            {hasImg && <div className="tk-phone-only tk-tabs">{[['page', '📖 Trang sách'], ['text', '📝 Nội dung']].map(([k, n]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={'flex-1 py-2 text-[11px] font-black uppercase border-b-2 ' + (tab === k ? 'border-emerald-400 text-emerald-300' : 'border-zinc-800 text-zinc-500')}>{n}</button>)}</div>}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                {hasImg && (
                    <div className={(tab === 'page' ? '' : 'tk-m-hide ') + "md:w-1/2 flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-zinc-800"} style={{ flex: '1 1 45%' }}>
                        <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-zinc-900/80">
                            <button disabled={pi <= 0} onClick={() => setPi(pi - 1)} className="px-3 py-1 border border-zinc-600 text-zinc-300 text-[11px] font-black disabled:opacity-30">◀</button>
                            <span className="text-[10px] text-zinc-400 font-bold">Trang sách {here} · {Math.min(pi, pages.length - 1) + 1}/{pages.length}</span>
                            <div className="flex gap-1">{regions.length > 0 && <button onClick={() => setCropOn(v => !v)} title="AI cắt phần học chính của trang" className="px-2 py-1 border border-emerald-700 text-emerald-300 text-[10px] font-black">{cropOn ? '✂ Cả trang' : '✂ Phần AI cắt'}</button>}<button onClick={() => setZoom(z => !z)} className="px-2 py-1 border border-zinc-600 text-zinc-300 text-[10px] font-black">{zoom ? '🔍 Vừa khung' : '🔍 Phóng to'}</button>
                                <button disabled={pi >= pages.length - 1} onClick={() => setPi(pi + 1)} className="px-3 py-1 border border-zinc-600 text-zinc-300 text-[11px] font-black disabled:opacity-30">▶</button></div>
                        </div>
                        <div className="flex-1 min-h-0 overflow-auto custom-scrollbar bg-zinc-950 p-1">
                            {imgState === 'ok' && cropping && regions.map((r, i) => { const [k, x, y, w, h] = r; return (
                                <div key={i} className="mb-2" style={{ width: zoom ? '190%' : '100%', margin: '0 auto 8px' }}>
                                    <p className="text-[9px] text-emerald-400 font-black uppercase mb-0.5">{KIND[k] || 'Nội dung'}</p>
                                    <div className="border border-zinc-700 bg-black" style={{ position: 'relative', width: '100%', aspectRatio: String((w * nat.w) / (h * nat.h)), overflow: 'hidden' }}>
                                        <img src={imgUrl} alt="" draggable={false} style={{ position: 'absolute', maxWidth: 'none', width: (100000 / w) + '%', left: (-x * 100 / w) + '%', top: (-y * 100 / h) + '%' }} />
                                    </div>
                                </div>); })}
                            {imgState === 'ok' && !cropping && <img src={imgUrl} alt={'Trang sách ' + here} style={{ width: zoom ? '190%' : '100%', maxWidth: zoom ? 'none' : '100%', height: 'auto', display: 'block', margin: '0 auto' }} />}
                            {imgState === 'loading' && <p className="text-[10px] text-zinc-500 animate-pulse p-4 text-center">Đang tải trang…</p>}
                            {imgState === 'missing' && <p className="text-[10px] text-orange-400 p-4 text-center">Ảnh trang này nằm trên thiết bị khác. Hãy mở lại Khai Mở Đạo Lộ ở máy này và chọn cùng tệp PDF để tạo lại ảnh trang (không cần AI đọc lại).</p>}
                        </div>
                        <div className="px-2 py-2 bg-zinc-900/80 border-t border-zinc-800 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[9px] text-pink-400 font-black uppercase">🎧 {tracksHere.length ? 'Audio trang này' : 'Audio của ngày'}</span>
                                {(tracksHere.length ? tracksHere : dayTracks).map(t => entryOf(t)
                                    ? <Play key={t} track={t} label={t} />
                                    : <span key={t} title={'Chưa gắn file audio ' + t} className="tk-pc-only px-2 py-1 text-[10px] font-black border border-zinc-800 text-zinc-600">🔇 {t}</span>)}
                                {!(tracksHere.length ? tracksHere : dayTracks).length && <span className="text-[9px] text-zinc-500">Trang này không có mã audio.</span>}
                            </div>
                            {loose.length > 0 && <div className="flex flex-wrap gap-1.5">{loose.map(a => <button key={a.id} onClick={() => playEntry(a)} className={`px-2 py-1 text-[10px] font-black border max-w-full truncate ${playing === a.id ? 'border-pink-400 bg-pink-600 text-white' : 'border-pink-700 text-pink-300'}`}>{playing === a.id ? '⏸' : '▶'} {a.name}</button>)}</div>}
                            <label className="tk-pc-only inline-block border border-pink-800 text-pink-300 px-2 py-1 text-[9px] font-black uppercase cursor-pointer">+ Gắn audio / ZIP<input type="file" accept="audio/*,.mp3,.m4a,.wav,.zip,application/zip" multiple className="hidden" onChange={e => { const fl = e.target.files; attachAudioFiles(fl, node.id); e.target.value = ''; }} /></label>
                            {msg && <p className="text-[9px] text-orange-400">{msg}</p>}
                        </div>
                    </div>
                )}
                <div className={(hasImg && tab !== 'text' ? 'tk-m-hide ' : '') + "flex-1 min-h-0 flex flex-col"} style={{ flex: hasImg ? '1 1 55%' : '1 1 100%' }}>
                    <div className="flex bg-zinc-900 border-b border-zinc-800 tk-tabrow">{[['vocab', 'Từ vựng (' + vocab.length + ')'], ['text', 'Bài khoá & NP'], ['drill', '🎯 Luyện tập'], ['ex', '✍️ Bài tập']].map(([k, n]) => <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={'flex-1 py-3 text-[11px] font-black uppercase border-b-2 ' + (view === k ? 'border-yellow-400 text-yellow-300' : 'border-transparent text-zinc-500')}>{n}</button>)}</div>
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-zinc-800">
                        {sibs.length > 1 && <button onClick={() => setWhole(!whole)} className="border border-emerald-600 text-emerald-300 px-3 py-1.5 text-[10px] font-black uppercase">{whole ? '📚 Đang xem cả bài' : '📅 Đang xem hôm nay'} · đổi</button>}
                        <button onClick={() => setShowTr(v => !v)} className="border border-zinc-600 text-zinc-300 px-3 py-1.5 text-[10px] font-black uppercase">{showTr ? '🙈 Ẩn pinyin & dịch' : '👁 Hiện pinyin & dịch'}</button>
                        {vocab.length > 0 && <button onClick={() => saveNodeVocabDeck(node)} className="tk-pc-only border border-sky-700 text-sky-300 px-3 py-1.5 text-[10px] font-black uppercase">📇 Flashcard</button>}
                        {audio.filter(x => segsOf(x)).map(x => <button key={x.id} onClick={() => shiftSkip(x)} title="Nếu tiếng bị lệch dòng, bấm để bỏ qua đoạn mở đầu của file" className="border border-zinc-700 text-zinc-400 px-2 py-1.5 text-[10px] font-black">⇥ Chỉnh lệch {x.track}: {skips[x.id] || 0}</button>)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 px-3 py-1">
                        {view !== 'ex' && audio.filter(a => a.track && rowsOf(a.track).length).map(a => <button key={a.id} onClick={() => startMark(a)} className="border border-zinc-700 text-zinc-300 px-2 py-1 text-[10px] font-black">🎯 Canh nhịp {a.track}{marks[a.id] ? ' ✓' : ''}</button>)}
                        {marking && <><button onClick={tapMark} className="w-full bg-yellow-500 text-black py-3 text-xs font-black">BẤM khi bắt đầu dòng {marking.times.length + 1}/{rowsOf(marking.track).length}</button><button onClick={() => { setMarking(null); audioEl.current.pause(); }} className="text-[10px] text-zinc-400 underline">Huỷ</button></>}
                    </div>
                    <div ref={paneRef} key={view} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 space-y-4">
                    {view === 'ex' && <ExercisePanel uid={uid} storeKey={exKey(examPath && examPath.contentKey, base.title)} pages={pages} audio={audio} loadPageUrl={loadPageUrl} loadAudioUrl={loadAudioUrl} apiKey={apiKey}
                        onStart={async (s, extra) => { const list = audio.filter(a => !s.track || a.track === s.track); window.__tkQuizAudio = (await Promise.all(list.map(async a => ({ name: a.name, url: await loadAudioUrl(a.id) })))).filter(a => a.url).concat(extra); close(); quiz.handleEnterQuiz(s.questions); }} />}
                    {view === 'drill' && <div className="grid grid-cols-2 gap-2">{PRACTICE_MODES.map(([k, n]) => <button key={k} onClick={() => { if (audioEl.current) audioEl.current.pause(); setPractice(k); }} className="border-2 border-yellow-700 bg-zinc-900 text-yellow-300 py-6 text-xs font-black uppercase">{n}</button>)}</div>}
                    {view === 'vocab' && vocab.length > 0 && (
                        <section>
                            <p className="text-[10px] text-yellow-500 font-black uppercase mb-1.5">Từ mới ({vocab.length})<TrackRow list={[...new Set(vocab.map(v => v.track).filter(Boolean))]} what="bảng" /></p>
                            <div className="tk-vocab">
                                {vocab.map((v, i) => (
                                    <div key={i} data-k={'v' + i} className={'flex items-center gap-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1' + (now === 'v' + i ? ' tk-now' : '')}>
                                        <Say k={'v' + i} track={v.track} />
                                        <div className="min-w-0 flex-1"><p className="leading-tight"><b className="text-sm text-white">{v.original}</b>{showTr && <span className="text-[11px] text-cyan-300 ml-2">{v.pinyin}</span>}{v.pos && <span className="text-[9px] text-zinc-500 ml-2">{v.pos}</span>}</p>
                                            {showTr && <p className="text-[11px] text-zinc-300">{v.translated}</p>}
                                            {v.example && <div className="mt-1 border-l-2 border-sky-700 pl-2"><p className="text-[11px] text-zinc-100 leading-snug">{v.example} </p>{showTr && v.exampleTranslated && <p className="text-[10.5px] text-emerald-300/90 italic leading-snug">↳ {v.exampleTranslated}</p>}</div>}</div>
                                    </div>))}
                            </div>
                        </section>
                    )}
                    {view === 'text' && sents.length > 0 && (
                        <section>
                            <p className="text-[10px] text-emerald-400 font-black uppercase mb-1.5">Bài khoá & ví dụ ({sents.length} câu)<TrackRow list={[...new Set(sents.map(x => x.track).filter(Boolean))]} what="bài" /></p>
                            <div className="space-y-1.5">
                                {sents.map((s, i) => (
                                    <div key={i} data-k={'s' + i} className={'flex gap-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5' + (now === 's' + i ? ' tk-now' : '')}>
                                        <Say k={'s' + i} track={s.track} />
                                        <div className="min-w-0 flex-1">{s.sp && <span className="text-[9px] text-orange-300 font-black mr-1">{s.sp}:</span>}<span className="text-sm text-white">{s.zh}</span>
                                            {showTr && s.pinyin && <p className="text-[10px] text-cyan-300">{s.pinyin}</p>}{showTr && s.vi && <p className="text-[11px] text-zinc-300">{s.vi}</p>}</div>
                                    </div>))}
                            </div>
                        </section>
                    )}
                    {view === 'text' && (gram.length > 0 || (lesson.grammar || []).length > 0) && (
                        <section>
                            <p className="text-[10px] text-cyan-400 font-black uppercase mb-1.5">Ngữ pháp</p>
                            {gram.length > 0 ? gram.map((g, i) => <div key={i} className="mb-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5"><p className="text-[11px] text-white font-bold">{g.title}</p>{g.note && <p className="text-[11px] text-zinc-300">{g.note}</p>}{(g.examples || []).map((x, k) => <p key={k} className="text-[11px] text-emerald-300">• {x}</p>)}</div>)
                                : lesson.grammar.map((g, i) => <p key={i} className="text-[11px] text-zinc-300 mb-1">• {g}</p>)}
                        </section>
                    )}
                    {(view === 'vocab' || view === 'text') && !vocab.length && !sents.length && !gram.length && <p className="text-[11px] text-zinc-500 text-center py-6">{loadingBody ? 'Đang tải nội dung bài…' : lesson.missing ? 'Không tải được nội dung bài (có thể mất mạng). Kiểm tra kết nối rồi mở lại Ải.' : 'Ngày này chưa nhận diện được nội dung chữ. Xem ảnh trang sách bên cạnh để học.'}</p>}                    </div>

                </div>
            </div>
        </div>
    );
}
