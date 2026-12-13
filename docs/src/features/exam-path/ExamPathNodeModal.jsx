import { speak, ttsOk } from '../../lib/tts.js';
import { pageRangeLabel } from '../../lib/textbookPages.js';
const { useState, useEffect, useRef } = React;

// Mã giọng đọc theo ngôn ngữ giáo trình (lang do app nhận diện hoặc tên tiếng Việt)
const ttsLang = (lang) => { const l = String(lang || '').toLowerCase(); if (/trung|zh|chinese|hán|hanzi/.test(l)) return 'zh-CN'; if (/nhật|ja|japan/.test(l)) return 'ja-JP'; if (/hàn|ko|korea/.test(l)) return 'ko-KR'; if (/pháp|fr/.test(l)) return 'fr-FR'; if (/đức|de|german/.test(l)) return 'de-DE'; if (/tây ban nha|es|spanish/.test(l)) return 'es-ES'; if (/anh|en|english/.test(l)) return 'en-US'; return undefined; };

// ---------- CỘT TRÁI: ảnh trang sách của ngày học ----------
function PageViewer({ lesson, exampath }) {
    const { loadPageUrl } = exampath;
    const [from, to] = lesson.pages; const [cur, setCur] = useState(from); const [url, setUrl] = useState(undefined); const [big, setBig] = useState(false);
    useEffect(() => { setCur(from); }, [lesson.pageToken, from]);
    useEffect(() => { let dead = false, made = null; setUrl(undefined); loadPageUrl(lesson.pageToken, cur).then(u => { made = u; if (!dead) setUrl(u); else if (u) URL.revokeObjectURL(u); }); return () => { dead = true; if (made) URL.revokeObjectURL(made); }; }, [lesson.pageToken, cur]);
    return (
        <div className="bg-black/50 border border-zinc-800">
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-b border-zinc-800">
                <span className="text-[10px] font-black text-sky-300 uppercase">📖 Sách · {pageRangeLabel(lesson.pages)}</span>
                <div className="flex items-center gap-1">
                    <button type="button" disabled={cur <= from} onClick={() => setCur(c => Math.max(from, c - 1))} className="w-9 h-9 border border-zinc-700 text-zinc-200 disabled:opacity-30" aria-label="Trang trước">◀</button>
                    <span className="text-[10px] text-zinc-300 w-16 text-center">Trang {cur}</span>
                    <button type="button" disabled={cur >= to} onClick={() => setCur(c => Math.min(to, c + 1))} className="w-9 h-9 border border-zinc-700 text-zinc-200 disabled:opacity-30" aria-label="Trang sau">▶</button>
                    <button type="button" onClick={() => setBig(b => !b)} className="h-9 px-2 border border-zinc-700 text-zinc-200 text-[10px] font-black" aria-pressed={big}>{big ? '🔍−' : '🔍+'}</button>
                </div>
            </div>
            <div className="max-h-[46vh] overflow-auto custom-scrollbar bg-zinc-950 flex justify-center">
                {url === undefined ? <p className="text-[10px] text-zinc-500 p-6">Đang tải trang…</p>
                    : url ? <img src={url} alt={'Trang sách ' + cur} style={{ width: big ? '170%' : '100%', maxWidth: 'none', background: '#fff' }} className="block" />
                        : <p className="text-[10px] text-orange-400 italic p-6 text-center">Ảnh trang sách nằm trên thiết bị khác (ảnh lưu trên máy đã tải PDF). Hãy tạo lại Đạo Lộ từ PDF ở máy này để xem.</p>}
            </div>
        </div>
    );
}

// ---------- CỘT TRÁI: nút phát audio liên quan bài đọc ----------
function AudioPanel({ node, exampath }) {
    const { loadAudioUrl, removeNodeAudio, attachAudioFiles } = exampath;
    const list = node.audio || [];
    const [urls, setUrls] = useState({}); const [playing, setPlaying] = useState(null); const [rate, setRate] = useState(1);
    const au = useRef(null);
    useEffect(() => { let dead = false; const made = []; (async () => { const m = {}; for (const a of list) { try { const u = await loadAudioUrl(a.id); if (u) { m[a.id] = u; made.push(u); } } catch (e) {} } if (!dead) setUrls(m); })(); return () => { dead = true; made.forEach(u => URL.revokeObjectURL(u)); if (au.current) { au.current.pause(); } }; }, [list.map(a => a.id).join(',')]);
    useEffect(() => { if (au.current) au.current.playbackRate = rate; }, [rate, playing]);
    const toggle = (a) => {
        const el = au.current; if (!el || !urls[a.id]) return;
        if (playing === a.id) { el.pause(); setPlaying(null); return; }
        el.src = urls[a.id]; el.playbackRate = rate; el.play().then(() => setPlaying(a.id)).catch(() => setPlaying(null));
    };
    return (
        <div className="bg-black/40 border border-zinc-800 p-2 space-y-1.5">
            <div className="flex items-center justify-between"><p className="text-[10px] text-pink-300 font-black uppercase">🎧 Audio bài đọc / bài nghe ({list.length})</p>
                {list.length > 0 && <button type="button" onClick={() => setRate(r => r === 1 ? 0.75 : r === 0.75 ? 1.25 : 1)} className="text-[10px] font-black border border-zinc-600 text-zinc-200 px-2 h-7" aria-label="Tốc độ phát">{rate}x</button>}</div>
            <audio ref={au} onEnded={() => setPlaying(null)} onPause={() => { if (au.current && au.current.ended) setPlaying(null); }} preload="none" className="hidden" />
            {list.map(a => (
                <div key={a.id} className="flex items-center gap-2">
                    <button type="button" disabled={!urls[a.id]} onClick={() => toggle(a)} className={'w-11 h-11 flex-shrink-0 border text-base font-black disabled:opacity-40 ' + (playing === a.id ? 'bg-pink-600 border-pink-300 text-white' : 'bg-zinc-900 border-pink-700 text-pink-200')} aria-label={(playing === a.id ? 'Tạm dừng ' : 'Phát ') + a.name}>{playing === a.id ? '⏸' : '▶'}</button>
                    <div className="min-w-0 flex-1"><p className="text-[11px] text-zinc-200 truncate">{a.name}</p>{!urls[a.id] && <p className="text-[9px] text-orange-400 italic">Audio nằm trên thiết bị khác — gắn lại tệp ở máy này.</p>}</div>
                    <button type="button" onClick={() => removeNodeAudio(node, a.id)} className="w-8 h-8 text-red-400 text-xs font-black flex-shrink-0" aria-label={'Gỡ ' + a.name}>✕</button>
                </div>
            ))}
            <label className="block w-full border border-pink-800 text-pink-300 py-2.5 text-[10px] font-black uppercase text-center cursor-pointer">+ Gắn audio cho ngày này<input type="file" accept="audio/*,.mp3,.m4a,.wav" multiple className="hidden" onChange={e => { const fl = e.target.files; attachAudioFiles(fl, node.id); e.target.value = ''; }} /></label>
        </div>
    );
}

// ---------- CỘT PHẢI: từ vựng + ví dụ từng câu + bản dịch ----------
function VocabColumn({ node, lesson, exampath }) {
    const lang = ttsLang(exampath.examPathLang);
    return (
        <div className="space-y-3">
            {lesson.summary && <p className="text-[11px] text-zinc-300 leading-relaxed bg-black/40 border border-zinc-800 p-2">{lesson.summary}</p>}
            {lesson.vocab?.length > 0 && <div>
                <p className="text-[10px] text-yellow-400 font-black uppercase mb-1.5">Từ vựng ({lesson.vocab.length}) · ví dụ & bản dịch</p>
                <div className="space-y-2">{lesson.vocab.map((v, i) => (
                    <div key={i} className="bg-black/40 border border-zinc-800 p-2">
                        <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm text-white font-black break-words">{v.original}{v.pinyin && <span className="text-[11px] text-cyan-300 font-semibold ml-2">{v.pinyin}</span>}</p>
                            {ttsOk() && <button type="button" onClick={() => speak(v.original, lang)} className="w-8 h-8 border border-zinc-700 text-zinc-300 text-xs flex-shrink-0" aria-label={'Đọc ' + v.original}>🔊</button>}
                        </div>
                        <p className="text-[12px] text-yellow-300 font-bold">{v.translated}</p>
                        {v.example && <div className="mt-1.5 border-l-2 border-sky-600 pl-2">
                            <p className="text-[11px] text-zinc-100 leading-snug">{v.example} {ttsOk() && <button type="button" onClick={() => speak(v.example, lang)} className="text-[11px] text-zinc-400 hover:text-white align-middle" aria-label="Đọc câu ví dụ">🔊</button>}</p>
                            {v.exampleTranslated && <p className="text-[10.5px] text-emerald-300/90 italic leading-snug mt-0.5">↳ {v.exampleTranslated}</p>}
                        </div>}
                    </div>))}
                </div>
            </div>}
            {lesson.grammar?.length > 0 && <div><p className="text-[10px] text-cyan-400 font-black uppercase mb-1">Ngữ pháp</p>{lesson.grammar.map((g, i) => <p key={i} className="text-[11px] text-zinc-300 mb-1">• {g}</p>)}</div>}
            {lesson.vocab?.length > 0 && <button type="button" onClick={() => exampath.saveNodeVocabDeck(node)} className="w-full border border-sky-700 text-sky-300 py-2.5 text-[10px] font-black uppercase">📇 Lưu từ vựng ngày này thành bộ thẻ</button>}
        </div>
    );
}

export function ExamPathNodeModal({ exampath, quiz }) {
    const { examPathViewNode, setExamPathViewNode } = exampath;
    const node = examPathViewNode; const lesson = node.lesson; const { startExamPathNode } = quiz;
    const isLesson = node.type === 'lesson' && !!lesson;
    const hasPages = isLesson && lesson.pageToken && Array.isArray(lesson.pages) && lesson.pages.length === 2;
    const meta = (
        <>
            <h3 className="text-lg font-black text-emerald-400 mb-1 uppercase">{node.title}</h3>
            <p className="text-[9px] text-zinc-500 font-bold uppercase mb-3">{node.type === 'boss' ? '👹 Ải Boss Tổng Kết' : node.type === 'review' ? '🔁 Ải Ôn Tập' : '📖 Ải Thường'} · {node.questions.length} câu{node.bestScore != null ? ' · Điểm tốt nhất: ' + node.bestScore + '%' : ''}</p>
            {node.topics?.length > 0 && <div className={'flex flex-wrap gap-1 mb-3 ' + (isLesson ? '' : 'justify-center')}>{node.topics.map(t => <span key={t} className="text-[8px] bg-zinc-800 text-zinc-400 px-2 py-1">{t}</span>)}</div>}
        </>
    );
    const actions = (
        <div className="flex gap-2 mt-4">
            <button onClick={() => setExamPathViewNode(null)} className="flex-1 bg-zinc-800 text-zinc-300 py-3 text-[10px] font-black uppercase min-h-[44px]">Đóng</button>
            <button onClick={() => { const n = node; setExamPathViewNode(null); startExamPathNode(n); }} className="flex-1 bg-emerald-600 text-black py-3 text-[10px] font-black uppercase min-h-[44px]">VÀO ẢI</button>
        </div>
    );
    return (
        <div className="absolute inset-0 bg-black/90 z-[250] flex items-center justify-center p-2 sm:p-4 animate-fadeIn" onClick={() => setExamPathViewNode(null)}>
            <div className={'bg-zinc-900 border-2 border-emerald-600 p-4 sm:p-5 w-full max-h-[94vh] overflow-y-auto custom-scrollbar ' + (isLesson ? 'max-w-5xl text-left' : 'max-w-sm text-center')} onClick={e => e.stopPropagation()} role="dialog" aria-label={node.title}>
                {meta}
                {isLesson ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                        <div className="space-y-3 md:sticky md:top-0">
                            {hasPages ? <PageViewer lesson={lesson} exampath={exampath} /> : <p className="text-[10px] text-zinc-500 bg-black/30 border border-zinc-800 p-2">Ngày này chưa có ảnh trang sách (chỉ có khi tạo Đạo Lộ từ <b>file PDF</b>).</p>}
                            <AudioPanel node={node} exampath={exampath} />
                        </div>
                        <VocabColumn node={node} lesson={lesson} exampath={exampath} />
                    </div>
                ) : null}
                {actions}
            </div>
        </div>
    );
}
