// ============================================================
// 📖 KHUNG TU LUYỆN (học 1 ngày của giáo trình).
//   TRÁI : ảnh trang sách gốc + nút phát audio của chính trang đó (mã audio in trên trang, vd 1-4) và audio cả ngày.
//   PHẢI : từ vựng (phiên âm, loại từ, nghĩa) + câu bài khoá/ví dụ kèm bản dịch + ngữ pháp; mỗi mục có nút nghe.
// Điện thoại: xếp dọc (ảnh trên, nội dung dưới). Audio lấy từ kho trên máy (IndexedDB); không có file thì dùng giọng đọc của máy (TTS).
// ============================================================
import { StudyPractice, PRACTICE_MODES } from './StudyPractice.jsx';
import { speak as ttsSpeak, ttsOk } from '../../lib/tts.js';
const { useState, useEffect, useRef } = React;

export function ExamPathStudyFrame({ exampath, quiz }) {
    const { examPathStudyNode, setExamPathStudyNode, examPath, loadPageUrl, loadAudioUrl, saveNodeVocabDeck, setExamPathViewNode, attachAudioFiles, hydrateLesson } = exampath;
    const base = examPathStudyNode;
    const node = (examPath && examPath.nodes && examPath.nodes.find(n => n.id === base.id)) || base;   // bản mới nhất (audio vừa gắn)
    const [full, setFull] = useState(null);   // nội dung đầy đủ (sách scan: từ vựng/câu/ngữ pháp nằm ở tài liệu riêng, tải khi mở Ải)
    useEffect(() => { let dead = false; setFull(null); hydrateLesson(node).then(l => { if (!dead) setFull(l); }).catch(() => { if (!dead) setFull({ ...(node.lesson || {}), missing: true }); }); return () => { dead = true; }; }, [base.id]);
    const lesson = full || node.lesson || {}, pages = lesson.pages || [], audio = node.audio || [], loadingBody = lesson.ref !== undefined && !full;
    const [pi, setPi] = useState(0), [zoom, setZoom] = useState(false), [showTr, setShowTr] = useState(true), [cropOn, setCropOn] = useState(true), [nat, setNat] = useState(null);
    const [imgUrl, setImgUrl] = useState(null), [imgState, setImgState] = useState('loading'), [playing, setPlaying] = useState(''), [msg, setMsg] = useState('');
    const [tab, setTab] = useState('text'); // điện thoại: xem 1 khung mỗi lần
    useEffect(() => { document.body.classList.add('tk-hide-header'); return () => document.body.classList.remove('tk-hide-header'); }, []);
    const [now, setNow] = useState(''), [practice, setPractice] = useState(''); // dòng đang đọc / dạng luyện đang mở
    const paneRef = useRef(null);
    useEffect(() => { const box = paneRef.current, el = now && box && box.querySelector('[data-k="' + now + '"]'); if (!el) return; const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollBy({ top: a.top - b.top - b.height / 2 + a.height / 2, behavior: 'smooth' }); }, [now]);
    const audioEl = useRef(null), urls = useRef({}), queueRef = useRef([]);

    useEffect(() => { let dead = false, made = null; setImgUrl(null); setImgState('loading');
        if (!pages.length) { setImgState('none'); return; }
        loadPageUrl(pages[Math.min(pi, pages.length - 1)]).then(u => { if (dead) { if (u) URL.revokeObjectURL(u); return; } made = u; setImgUrl(u); setImgState(u ? 'ok' : 'missing'); }).catch(() => !dead && setImgState('missing'));
        return () => { dead = true; if (made) URL.revokeObjectURL(made); }; }, [pi, base.id, pages.join(',')]);
    useEffect(() => { if (!imgUrl) { setNat(null); return; } const im = new Image(); im.onload = () => setNat({ w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.src = imgUrl; }, [imgUrl]);
    useEffect(() => () => { Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)); }, []);

    const close = () => { queueRef.current = []; if (audioEl.current) audioEl.current.pause(); setExamPathStudyNode(null); };
    const playEntry = async (a) => {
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
    const tts = (t) => { if (!ttsOk() || !ttsSpeak(t, 'zh-CN')) setMsg('Máy này không có giọng đọc tiếng Trung.'); };
    // Nút nghe: có file audio đúng mã -> phát file; không thì giọng đọc của máy.
    const Play = ({ track, text, label }) => { const e = track ? entryOf(track) : null;
        return <button onClick={() => e ? playEntry(e) : tts(text)} title={e ? 'Phát audio ' + track : 'Đọc bằng giọng máy'} className={`flex-shrink-0 px-2 py-1 text-[10px] font-black border ${e ? (playing === e.id ? 'border-pink-400 bg-pink-600 text-white' : 'border-pink-600 text-pink-300') : 'border-zinc-700 text-zinc-400'}`}>{playing === (e && e.id) ? '⏸' : '▶'}{label ? ' ' + label : ''}</button>; };

    // Nút nghe từng từ/câu = giọng máy; file audio của sách (mã 1-4...) là audio CẢ bảng từ/cả đoạn nên đặt ở đầu mỗi phần.
    const Say = ({ text, k }) => <button onClick={() => { if (audioEl.current) audioEl.current.pause(); setNow(k); tts(text); }} title="Đọc bằng giọng máy" className="flex-shrink-0 px-2 py-1 text-[10px] font-black border border-zinc-700 text-zinc-400">▶</button>;
    const TrackRow = ({ list, what }) => list.length === 0 ? null : <span className="inline-flex flex-wrap gap-1 ml-2 align-middle">{list.map(t => entryOf(t) ? <Play key={t} track={t} label={'Nghe cả ' + what + ' ' + t} /> : <span key={t} title={'Chưa gắn file audio ' + t} className="px-2 py-1 text-[9px] font-black border border-zinc-800 text-zinc-600">🔇 {t}</span>)}</span>;
    const here = pages.length ? pages[Math.min(pi, pages.length - 1)] : null;
    const tracksHere = (here != null && lesson.pt && lesson.pt[here] && lesson.pt[here].length) ? lesson.pt[here] : [];
    const dayTracks = lesson.tracks || [];
    // ✂ Khung AI cắt: lesson.pr[trang] = [[loại v/t/g, x, y, w, h]] (0-1000). Sách đọc từ bản cũ chưa có -> hiện cả trang.
    const regions = (here != null && lesson.pr && lesson.pr[here]) || [], cropping = cropOn && regions.length > 0 && !!nat;
    const KIND = { v: '📝 Từ mới', t: '💬 Bài khoá', g: '📐 Ngữ pháp' };
    // Audio là file cả đoạn, không có mốc thời gian -> ước lượng dòng đang đọc theo độ dài chữ.
    const follow = () => {
        const el = audioEl.current, a = audio.find(x => x.id === playing);
        if (!a || !a.track || !el || !el.duration || !isFinite(el.duration)) return;
        const rows = [...(lesson.vocab || []).map((v, i) => ({ k: 'v' + i, t: v.track, w: String(v.original || '').length + 2 })), ...(lesson.sents || lesson.sentences || []).map((x, i) => ({ k: 's' + i, t: x.track, w: String(x.zh || '').length + 3 }))].filter(r => r.t === a.track);
        let left = (el.currentTime / el.duration) * rows.reduce((n, r) => n + r.w, 0);
        const hit = rows.find(r => (left -= r.w) <= 0) || rows[rows.length - 1];
        if (hit && hit.k !== now) setNow(hit.k);
    };
    const loose = audio.filter(a => !a.track);
    const vocab = lesson.vocab || [], sents = lesson.sentences || [], gram = lesson.gram || [];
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
            {practice && <StudyPractice key={practice} mode={practice} vocab={vocab} sents={sents} gram={gram} speak={tts} onClose={() => setPractice('')} />}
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
                <div ref={paneRef} className={(hasImg && tab !== 'text' ? 'tk-m-hide ' : '') + "flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 space-y-4"} style={{ flex: hasImg ? '1 1 55%' : '1 1 100%' }}>
                    {lesson.summary && <p className="text-[11px] text-zinc-400">{lesson.summary}</p>}
                    <div className="flex flex-wrap gap-2">
                        <button onClick={() => setShowTr(v => !v)} className="border border-zinc-600 text-zinc-300 px-3 py-1.5 text-[10px] font-black uppercase">{showTr ? '🙈 Ẩn phiên âm & dịch (tự kiểm tra)' : '👁 Hiện phiên âm & dịch'}</button>
                        {vocab.length > 0 && <button onClick={() => saveNodeVocabDeck(node)} className="border border-sky-700 text-sky-300 px-3 py-1.5 text-[10px] font-black uppercase">📇 Đẩy từ vựng sang Flashcard</button>}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">{PRACTICE_MODES.map(([k, n]) => <button key={k} onClick={() => { if (audioEl.current) audioEl.current.pause(); setPractice(k); }} className="border border-yellow-600 text-yellow-400 py-2 text-[11px] font-black uppercase">{n}</button>)}</div>
                    {vocab.length > 0 && (
                        <section>
                            <p className="text-[10px] text-yellow-500 font-black uppercase mb-1.5">Từ mới ({vocab.length})<TrackRow list={[...new Set(vocab.map(v => v.track).filter(Boolean))]} what="bảng" /></p>
                            <div className="tk-vocab">
                                {vocab.map((v, i) => (
                                    <div key={i} data-k={'v' + i} className={'flex items-center gap-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1' + (now === 'v' + i ? ' tk-now' : '')}>
                                        <Say text={v.original} k={'v' + i} />
                                        <div className="min-w-0 flex-1"><p className="leading-tight"><b className="text-sm text-white">{v.original}</b>{showTr && <span className="text-[11px] text-cyan-300 ml-2">{v.pinyin}</span>}{v.pos && <span className="text-[9px] text-zinc-500 ml-2">{v.pos}</span>}</p>
                                            {showTr && <p className="text-[11px] text-zinc-300">{v.translated}</p>}
                                            {v.example && <div className="mt-1 border-l-2 border-sky-700 pl-2"><p className="text-[11px] text-zinc-100 leading-snug">{v.example} <button onClick={() => tts(v.example)} title="Đọc bằng giọng máy" className="text-zinc-500 hover:text-white align-middle" aria-label="Đọc câu ví dụ">🔊</button></p>{showTr && v.exampleTranslated && <p className="text-[10.5px] text-emerald-300/90 italic leading-snug">↳ {v.exampleTranslated}</p>}</div>}</div>
                                    </div>))}
                            </div>
                        </section>
                    )}
                    {sents.length > 0 && (
                        <section>
                            <p className="text-[10px] text-emerald-400 font-black uppercase mb-1.5">Bài khoá & ví dụ ({sents.length} câu)<TrackRow list={[...new Set(sents.map(x => x.track).filter(Boolean))]} what="bài" /></p>
                            <div className="space-y-1.5">
                                {sents.map((s, i) => (
                                    <div key={i} data-k={'s' + i} className={'flex gap-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5' + (now === 's' + i ? ' tk-now' : '')}>
                                        <Say text={s.zh} k={'s' + i} />
                                        <div className="min-w-0 flex-1">{s.sp && <span className="text-[9px] text-orange-300 font-black mr-1">{s.sp}:</span>}<span className="text-sm text-white">{s.zh}</span>
                                            {showTr && s.pinyin && <p className="text-[10px] text-cyan-300">{s.pinyin}</p>}{showTr && s.vi && <p className="text-[11px] text-zinc-300">{s.vi}</p>}</div>
                                    </div>))}
                            </div>
                        </section>
                    )}
                    {(gram.length > 0 || (lesson.grammar || []).length > 0) && (
                        <section>
                            <p className="text-[10px] text-cyan-400 font-black uppercase mb-1.5">Ngữ pháp</p>
                            {gram.length > 0 ? gram.map((g, i) => <div key={i} className="mb-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5"><p className="text-[11px] text-white font-bold">{g.title}</p>{g.note && <p className="text-[11px] text-zinc-300">{g.note}</p>}{(g.examples || []).map((x, k) => <p key={k} className="text-[11px] text-emerald-300">• {x}</p>)}</div>)
                                : lesson.grammar.map((g, i) => <p key={i} className="text-[11px] text-zinc-300 mb-1">• {g}</p>)}
                        </section>
                    )}
                    {!vocab.length && !sents.length && !gram.length && <p className="text-[11px] text-zinc-500 text-center py-6">{loadingBody ? 'Đang tải nội dung bài…' : lesson.missing ? 'Không tải được nội dung bài (có thể mất mạng). Kiểm tra kết nối rồi mở lại Ải.' : 'Ngày này chưa nhận diện được nội dung chữ. Xem ảnh trang sách bên cạnh để học.'}</p>}
                </div>
            </div>
        </div>
    );
}
