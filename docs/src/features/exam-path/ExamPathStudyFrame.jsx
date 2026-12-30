// ============================================================
// 📖 KHUNG TU LUYỆN (học 1 ngày của giáo trình).
//   TRÁI : ảnh trang sách gốc (+ khung AI nhận diện) + nút phát audio của trang và audio cả ngày.
//   PHẢI : từ vựng (bảng sửa/xoá/thêm, dấu 🤖/✏/＋, tiến độ thành thạo) + câu bài khoá + ngữ pháp + luyện tập.
// Điện thoại: xếp dọc, chuyển tab. Âm thanh: phát NGAY trong cú chạm (iOS/Android không cho phát sau khi await),
// không có tệp audio trên máy này thì dùng giọng đọc của máy (TTS).
// ============================================================
import { dedupeStem } from './GrammarStudy.jsx';
import { StudyPractice, PRACTICE_MODES } from './StudyPractice.jsx';
import { ExercisePanel, exKey } from './ExercisePanel.jsx';
import { VocabPanel } from './VocabPanel.jsx';
import { speechRuns, alignRuns, clipBounds, textWeight } from './audioSplit.js';
import { armUnlock, decodeForSplit, speakLine, canSpeak, isPhone, playClip, stopClip, clipPlaying } from './studyAudio.js';
import { rereadVocab, mergeVocab } from './vocabReread.js';
import { missingItems, countMissingVi, translateItems, applyTranslations } from '../../lib/scan/fillTranslations.js';
import { SRS } from '../../lib/srs.js';
import { pageGet } from '../../lib/bookStore.js';
import { geminiGenerateContent } from '../../lib/gemini.js';
const { useState, useEffect, useRef } = React;

const SRC_INFO = {
    scan: { ai: true, icon: '🤖', label: 'AI đọc ảnh trang sách', badge: '🤖 AI đọc ảnh trang sách' },
    ai: { ai: true, icon: '🤖', label: 'AI soạn từ giáo trình', badge: '🤖 AI soạn từ giáo trình' },
    local: { ai: false, icon: '⚙️', label: 'Nhận diện tại chỗ', badge: '⚙️ Nhận diện tại chỗ (không dùng AI)' },
    text: { ai: false, icon: '📘', label: 'Giáo trình chữ', badge: '📘 Giáo trình chữ' },
};
const KIND = { v: '📝 Từ mới', t: '💬 Bài khoá', g: '📐 Ngữ pháp' };
const KIND_COLOR = { v: '#facc15', t: '#34d399', g: '#22d3ee' };

export function ExamPathStudyFrame({ exampath, quiz, apiKey, uid }) {
    const { examPathStudyNode, setExamPathStudyNode, examPath, loadPageUrl, loadAudioUrl, saveNodeVocabDeck, setExamPathViewNode, attachAudioFiles, hydrateLesson, saveLessonVocab, saveLessonSentences } = exampath;
    const base = examPathStudyNode;
    const stem = (n) => String(n.title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
    const sibs = ((examPath && examPath.nodes) || []).filter(n => n.type === 'lesson' && stem(n) === stem(base)); // các ngày cùng 1 bài
    const node = (examPath && examPath.nodes && examPath.nodes.find(n => n.id === base.id)) || base;   // bản mới nhất (audio vừa gắn)
    const [whole, setWhole] = useState(true), [others, setOthers] = useState([]), [view, setView] = useState(() => { const v = window.__tkStudyView || 'vocab'; window.__tkStudyView = ''; return v; });
    const [full, setFull] = useState(null);   // nội dung đầy đủ (sách scan: từ vựng/câu/ngữ pháp nằm ở tài liệu riêng)
    const [rev, setRev] = useState(0);        // tăng lên = tải lại nội dung (nút "Tải lại" khi mất mạng)
    useEffect(() => { let dead = false; setFull(null); hydrateLesson(node).then(l => { if (!dead) setFull(l); }).catch(() => { if (!dead) setFull({ ...(node.lesson || {}), missing: true }); }); return () => { dead = true; }; }, [base.id, rev]);
    const lesson = full || node.lesson || {};
    const otherLs = others.map(o => o.l);
    const merged = whole && others.length > 1;
    const pages = merged ? [...new Set(otherLs.flatMap(l => l.pages || []))].sort((a, b) => a - b) : (lesson.pages || []);
    const audio = [...new Map([node, ...sibs].flatMap(n => n.audio || []).map(a => [a.id, a])).values()], loadingBody = lesson.ref !== undefined && !full;
    const [pi, setPi] = useState(0), [zoom, setZoom] = useState(false), [showTr, setShowTr] = useState(true), [cropOn, setCropOn] = useState(true), [nat, setNat] = useState(null), [aiMarks, setAiMarks] = useState(true);
    const [imgUrl, setImgUrl] = useState(null), [imgState, setImgState] = useState('loading'), [playing, setPlaying] = useState(''), [msg, setMsg] = useState('');
    const [tab, setTab] = useState('text'); // điện thoại: xem 1 khung mỗi lần
    useEffect(() => { document.body.classList.add('tk-hide-header'); return () => document.body.classList.remove('tk-hide-header'); }, []);
    const [now, setNow] = useState(''), [practice, setPractice] = useState(''); // dòng đang đọc / dạng luyện đang mở
    const paneRef = useRef(null);
    useEffect(() => { const box = paneRef.current, el = now && box && box.querySelector('[data-k="' + now + '"]'); if (!el) return; const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollBy({ top: a.top - b.top - b.height / 2 + a.height / 2, behavior: 'smooth' }); }, [now, view]);
    useEffect(() => { let dead = false; Promise.all(sibs.map(n => hydrateLesson(n).then(l => ({ id: n.id, l })).catch(() => ({ id: n.id, l: { ...(n.lesson || {}), missing: true } })))).then(l => { if (!dead) setOthers(l); }); return () => { dead = true; }; }, [base.id, rev]);

    // ---- tiến độ thành thạo: cập nhật khi SRS đổi ----
    const [mtick, setMtick] = useState(0);
    useEffect(() => SRS.subscribe(() => setMtick(x => x + 1)), []);

    // ---- âm thanh ----
    const runsRef = useRef({}), decRef = useRef({}), sayTok = useRef(0), keepNow = useRef(0), stopAt = useRef(0), decoding = useRef({}), pendRef = useRef(null);
    const [, setReady] = useState(0), [skips, setSkips] = useState(() => { try { return JSON.parse(localStorage.getItem('tkbc_audio_skip')) || {}; } catch (e) { return {}; } });
    const audioEl = useRef(null), urls = useRef({}), queueRef = useRef([]);
    const [urlTick, setUrlTick] = useState(0), [gone, setGone] = useState({});   // gone: id audio KHÔNG có trên máy này
    useEffect(() => armUnlock(() => audioEl.current), []);   // mở khoá âm thanh ở cú chạm đầu tiên (iOS/Android)
    // Nạp sẵn URL các tệp audio (KHÔNG await trong lúc bấm nghe -> điện thoại mới chịu phát).
    useEffect(() => { let dead = false; audio.forEach(a => { if (urls.current[a.id] || gone[a.id]) return;
        Promise.resolve(loadAudioUrl(a.id, a.name)).then(u => { if (dead) { if (u) URL.revokeObjectURL(u); return; } if (u) urls.current[a.id] = u; else setGone(g => ({ ...g, [a.id]: 1 })); setUrlTick(x => x + 1); }).catch(() => { if (!dead) setGone(g => ({ ...g, [a.id]: 1 })); }); });
        return () => { dead = true; }; }, [audio.map(a => a.id).join(','), examPath && examPath.createdAt]);
    useEffect(() => () => { Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)); }, []);
    const hasUrl = (a) => !!(a && urls.current[a.id]);
    // Phân tích khoảng lặng để cắt từng dòng. Trả Promise<true nếu có dữ liệu>; tệp quá lớn/không giải mã được -> false (phát nguyên tệp / TTS).
    const decodeRuns = (a) => {
        if (!a || runsRef.current[a.id]) return Promise.resolve(true);
        if (decoding.current[a.id]) return decoding.current[a.id];
        const u = urls.current[a.id]; if (!u) return Promise.resolve(false);
        decoding.current[a.id] = (async () => {
            try { const size = (await (await fetch(u)).blob()).size, r = await decodeForSplit(u, size); if (!r) return false; runsRef.current[a.id] = speechRuns(r.data, r.rate); if (r.data.length <= r.rate * 1200) decRef.current[a.id] = r; setReady(x => x + 1); return true; }
            catch (e) { return false; } finally { delete decoding.current[a.id]; }
        })();
        return decoding.current[a.id];
    };
    const fitCache = useRef({});

    useEffect(() => { let dead = false, made = null; setImgUrl(null); setImgState('loading');
        if (!pages.length) { setImgState('none'); return; }
        loadPageUrl(pages[Math.min(pi, pages.length - 1)]).then(u => { if (dead) { if (u) URL.revokeObjectURL(u); return; } made = u; setImgUrl(u); setImgState(u ? 'ok' : 'missing'); }).catch(() => !dead && setImgState('missing'));
        return () => { dead = true; if (made) URL.revokeObjectURL(made); }; }, [pi, base.id, pages.join(',')]);
    useEffect(() => { if (!imgUrl) { setNat(null); return; } const im = new Image(); im.onload = () => setNat({ w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.src = imgUrl; }, [imgUrl]);

    const close = () => { stopClip(); sayTok.current++; queueRef.current = []; pendRef.current = null; if (audioEl.current) audioEl.current.pause(); try { speechSynthesis.cancel(); } catch (e) {} setExamPathStudyNode(null); };
    const errMsg = (e) => e && e.name === 'NotAllowedError' ? 'Điện thoại chặn tự phát. Hãy bấm nút ▶ thêm một lần nữa.' : e && e.name === 'NotSupportedError' ? 'Điện thoại không đọc được định dạng audio này (thử tệp .mp3 / .m4a).' : 'Không phát được audio này.';
    // Phát ĐỒNG BỘ ngay trong cú chạm: không có await nào đứng trước el.play().
    const startPlay = (a, from, mute) => {
        const el = audioEl.current, u = a && urls.current[a.id]; if (!el || !u) return false;
        try { if (el.getAttribute('src') !== u) el.src = u; el.muted = !!mute;
            const seek = () => { try { el.currentTime = from || 0; } catch (e) {} };
            if (from > 0) { if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true }); }
            const p = el.play(); if (p && p.then) p.then(() => { setPlaying(a.id); setMsg(''); }).catch(e => setMsg(errMsg(e))); else setPlaying(a.id);
            return true; } catch (e) { setMsg(errMsg(e)); return false; }
    };
    const playEntry = (a, silent) => {
        const el = audioEl.current; stopAt.current = 0; pendRef.current = null; stopClip(); sayTok.current++;
        try { speechSynthesis.cancel(); } catch (e) {}
        if (!hasUrl(a)) { setMsg('Audio "' + a.name + '" nằm ở thiết bị khác - hãy gắn lại tệp ở máy này.'); return false; }
        if (el && playing === a.id && !el.paused && !silent) { el.pause(); return true; }
        decodeRuns(a);   // chạy nền để chữ chạy theo tiếng
        return startPlay(a, 0, false);
    };
    const trackKey = (a) => String(a.track || a.name || '').split(/[^0-9]+/).filter(Boolean).map(Number);
    const sortedAudio = [...audio].sort((a, b) => { const x = trackKey(a), y = trackKey(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; });
    const playAll = () => { if (playing) { queueRef.current = []; audioEl.current && audioEl.current.pause(); return; } const ok = sortedAudio.filter(hasUrl); if (!ok.length) return setMsg('Chưa có tệp audio trên máy này. Bấm "+ Gắn audio / ZIP" để gắn, hoặc bấm 🔊 cạnh từng dòng để nghe giọng đọc của máy.'); queueRef.current = ok.slice(1); playEntry(ok[0]); };
    const entryOf = (track) => audio.find(a => a.track === track);
    const Play = ({ track, label }) => { const e = track ? entryOf(track) : null, ok = hasUrl(e);
        return <button onClick={() => e && playEntry(e)} disabled={!ok} title={ok ? 'Phát audio ' + track : e ? 'Tệp audio nằm ở thiết bị khác' : 'Chưa gắn audio'} className={`flex-shrink-0 px-2 py-1 min-h-[32px] text-[10px] font-black border ${ok ? (playing === e.id ? 'border-pink-400 bg-pink-600 text-white' : 'border-pink-600 text-pink-300') : 'border-zinc-700 text-zinc-400'}`}>{playing === (e && e.id) ? '⏸' : '▶'}{label ? ' ' + label : ''}</button>; };
    const TrackRow = ({ list, what }) => list.length === 0 ? null : <span className="inline-flex flex-wrap gap-1 ml-2 align-middle">{list.map(t => hasUrl(entryOf(t)) ? <Play key={t} track={t} label={'Nghe cả ' + what + ' ' + t} /> : <span key={t} title={'Chưa có file audio ' + t + ' trên máy này'} className="px-2 py-1 text-[9px] font-black border border-zinc-800 text-zinc-600">🔇 {t}</span>)}</span>;

    const here = pages.length ? pages[Math.min(pi, pages.length - 1)] : null;
    const tracksHere = (here != null && lesson.pt && lesson.pt[here] && lesson.pt[here].length) ? lesson.pt[here] : [];
    const dayTracks = lesson.tracks || [];
    // ✂ Khung AI cắt: lesson.pr[trang] = [[loại v/t/g, x, y, w, h]] (0-1000).
    const regions = (here != null && lesson.pr && lesson.pr[here]) || [], cropping = cropOn && regions.length > 0 && !!nat;
    const loose = audio.filter(a => !a.track);

    // ---- nội dung ----
    const vocabOfNode = (nid) => nid === node.id ? (lesson.vocab || []) : ((others.find(o => o.id === nid) || { l: {} }).l.vocab || []);
    const vrows = merged ? (() => { const seen = new Set(), out = []; others.forEach(o => (o.l.vocab || []).forEach((v, i) => { if (v && !seen.has(v.original)) { seen.add(v.original); out.push({ v, nid: o.id, i }); } })); return out; })()
        : (lesson.vocab || []).map((v, i) => ({ v, nid: node.id, i }));
    const vocab = vrows.map(r => r.v);
    const sents = merged ? otherLs.flatMap(l => l.sentences || []) : (lesson.sentences || []), gram = dedupeStem(lesson.gram || []);
    const panelRows = vrows.map((r, idx) => ({ ...r, k: 'v' + idx }));
    const src = lesson.src || (lesson.pages && lesson.pages.length ? 'scan' : 'text'), srcInfo = SRC_INFO[src] || SRC_INFO.text;
    const editedN = vocab.filter(v => v.ed || v.nw).length, aiN = vocab.filter(v => v.ai).length;

    useEffect(() => { const a = audio.find(x => x.id === playing); if (!a || !a.track) return;
        const maps = [lesson, ...otherLs].map(l => l.pt || {}), p = pages.findIndex(pg => maps.some(m => (m[pg] || []).includes(a.track)));
        if (p >= 0) setPi(p); }, [playing]);
    const [marking, setMarking] = useState(null); // canh nhịp bằng tay: {id, track, times}
    const [marks, setMarks] = useState(() => { try { return JSON.parse(localStorage.getItem('tkbc_audio_marks')) || {}; } catch (e) { return {}; } });
    const startMark = (a) => { const el = audioEl.current; if (!el || !hasUrl(a)) return; queueRef.current = []; stopAt.current = 0; pendRef.current = null; el.pause(); setMarking({ id: a.id, track: a.track, times: [] }); startPlay(a, 0, false); };
    const rowsOf = (t) => [...vocab.map((v, i) => ({ k: 'v' + i, t: v.track, text: v.original })), ...sents.map((x, i) => ({ k: 's' + i, t: x.track, text: x.zh }))].filter(r => r.t === t);
    const tapMark = () => { const times = [...marking.times, audioEl.current.currentTime], rows = rowsOf(marking.track); setNow(rows[times.length - 1].k);
        if (times.length < rows.length) return setMarking({ ...marking, times });
        const next = { ...marks, [marking.id]: times }; setMarks(next); try { localStorage.setItem('tkbc_audio_marks', JSON.stringify(next)); } catch (e) {} setMarking(null); };
    // Căn đoạn audio vào từng dòng: tay (Canh nhịp) > tự động (DP theo khoảng lặng + số chữ). Trả { segs, conf, manual? } hoặc null.
    const alignOf = (a) => {
        if (!a || !a.track) return null;
        const rows = rowsOf(a.track), m = marks[a.id];
        if (m && m.length === rows.length) { const avg = m.length > 1 ? Math.min(6, Math.max(0.8, (m[m.length - 1] - m[0]) / (m.length - 1) * 0.8)) : 1.5; return { segs: m.map((t, i) => [t, i + 1 < m.length ? Math.max(t + 0.1, m[i + 1] - 0.15) : t + avg]), conf: 1, manual: true }; }
        const runs = runsRef.current[a.id]; if (!runs || !rows.length) return null;
        const sk = skips[a.id] || 0, ws = rows.map(r => textWeight(r.text)), key = a.id + ':' + sk + ':' + ws.join(',');
        if (!(key in fitCache.current)) fitCache.current[key] = alignRuns(runs, ws, sk);
        return fitCache.current[key];
    };
    const segsOf = (a) => { const al = alignOf(a); return al ? al.segs : null; };
    const follow = () => {
        const el = audioEl.current, a = audio.find(x => x.id === playing); if (!el) return;
        if (stopAt.current && el.currentTime >= stopAt.current) { stopAt.current = 0; el.pause(); return; }
        const segs = marking ? null : segsOf(a); if (!segs) return;
        let i = -1; segs.forEach((g, n) => { if (el.currentTime >= g[0] - 0.05) i = n; });
        const hit = i >= 0 && rowsOf(a.track)[i]; if (hit && hit.k !== now) setNow(hit.k);
    };
    const followRef = useRef(null); followRef.current = follow;
    useEffect(() => { if (!playing) return; let raf = 0; const loop = () => { if (followRef.current) followRef.current(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [playing]);   // ~60 lần/giây thay vì ~4 lần/giây của timeupdate
    const clip = (k, track) => { const a = entryOf(track), al = alignOf(a); if (!al) return null; const idx = rowsOf(track).findIndex(r => r.k === k), g = al.segs[idx]; if (!g) return null;
        const dec = decRef.current[a.id], total = dec ? dec.data.length / dec.rate : Infinity;
        return { a, g, b: clipBounds(al.segs, total)[idx], conf: al.conf, manual: !!al.manual, dec }; };
    const tts = (k, text) => { if (!text || !canSpeak()) { setMsg('Chưa có tệp audio cho dòng này và máy không có giọng đọc. Hãy gắn tệp audio (nút "+ Gắn audio / ZIP").'); return false; }
        queueRef.current = []; pendRef.current = null; stopAt.current = 0; if (audioEl.current) audioEl.current.pause(); setNow(k); setMsg(''); speakLine(text, examPath && examPath.lang); return true; };
    // Nghe 1 dòng: có tệp -> phát ĐÚNG đoạn của dòng đó (Web Audio, chính xác từng mẫu); căn chưa chắc chắn / không có tệp -> giọng đọc của máy.
    const LOW_CONF = 0.5;
    const say = (k, track, text) => {
        const e = track ? entryOf(track) : null, el = audioEl.current, tok = ++sayTok.current; keepNow.current = Date.now() + 600;
        try { speechSynthesis.cancel(); } catch (x) {} stopClip();
        if (!e || !hasUrl(e) || !el) return tts(k, text);
        queueRef.current = []; stopAt.current = 0; pendRef.current = null; if (!el.paused) el.pause();
        const fallbackVoice = (why) => { if (text && canSpeak()) { setMsg(why); return tts(k, text); } return false; };
        const go = (afterDecode) => {
            if (tok !== sayTok.current) return false;
            const c = clip(k, track);
            if (c && !c.manual && c.conf < LOW_CONF) { const r = fallbackVoice('Audio ' + e.track + ' chưa căn chắc chắn nên dùng giọng đọc của máy. Bấm "🎯 Canh nhịp ' + e.track + '" để dùng đúng tiếng trong sách.'); if (r) return true; }
            if (c && c.dec) { setNow(k); setMsg(''); if (playClip(c.dec, c.b[0], c.b[1], () => setNow(n => n === k ? '' : n))) return true; }
            if (c) { setNow(k); stopAt.current = c.b[1]; return startPlay(e, c.b[0], false); }   // tệp quá lớn để giải mã: phát bằng <audio>, dừng bằng rAF
            if (afterDecode || runsRef.current[e.id]) return fallbackVoice('Không cắt được đoạn audio cho dòng này nên dùng giọng đọc của máy.') || playEntry(e, true);
            return null;
        };
        const r = go(false); if (r !== null) return r;
        setNow(k); setMsg('⏳ Đang phân tích audio…'); keepNow.current = Date.now() + 60000;
        decodeRuns(e).then(ok => { if (tok !== sayTok.current) return; keepNow.current = 0; setMsg(''); if (ok) go(true); else if (!fallbackVoice('Tệp audio quá lớn để cắt từng đoạn nên dùng giọng đọc của máy.')) playEntry(e, true); });
        return true;
    };
    const Say = ({ k, track, text }) => { const e = track ? entryOf(track) : null, file = hasUrl(e), voice = !file && !!text && canSpeak();
        return <button onClick={() => say(k, track, text)} disabled={!file && !voice} title={file ? 'Nghe đúng đoạn trong audio của sách' : voice ? 'Nghe giọng đọc của máy' : 'Chưa có audio cho dòng này'} aria-label="Nghe" className="flex-shrink-0 w-9 min-h-[36px] text-[11px] font-black border border-pink-700 text-pink-300 disabled:border-zinc-800 disabled:text-zinc-700">{file ? '▶' : '🔊'}</button>; };
    const playWord = (w) => { const i = vocab.findIndex(v => v.original === w); if (i >= 0) say('v' + i, vocab[i].track, vocab[i].original); };
    const shiftSkip = (a) => { const next = { ...skips, [a.id]: ((skips[a.id] || 0) + 1) % 4 }; setSkips(next); try { localStorage.setItem('tkbc_audio_skip', JSON.stringify(next)); } catch (e) {} };
    // Nghe thử sẵn (lúc rảnh) để lần bấm đầu tiên đã có đoạn cắt.
    useEffect(() => { if (view !== 'vocab' && view !== 'text') return; const id = setTimeout(() => { audio.filter(a => a.track && hasUrl(a)).forEach(a => decodeRuns(a)); }, 1200); return () => clearTimeout(id); }, [view, urlTick, audio.length]);
    const hasImg = pages.length > 0;
    const missingAudio = audio.filter(a => gone[a.id]);

    // ---- lưu từ vựng (sửa / thêm / xoá) ----
    const [rereadBusy, setRereadBusy] = useState(false), [rereadMsg, setRereadMsg] = useState('');
    const persist = async (nid, next) => {
        await saveLessonVocab(nid, next);
        if (nid === node.id) setFull(f => ({ ...(f || node.lesson || {}), vocab: next }));
        setOthers(os => os.map(o => o.id === nid ? { ...o, l: { ...o.l, vocab: next } } : o));
    };
    const onSave = async ({ type, nid, i, item }) => {
        const cur = vocabOfNode(nid).slice();
        if (type === 'add') cur.push(item); else if (type === 'edit') { const old = cur[i]; cur[i] = { ...old, ...item }; if (old && old.original === item.original) { try { const c = SRS.findByOriginal(item.original); if (c) SRS.editCard(c.id, { translated: item.translated, pinyin: item.pinyin, partOfSpeech: item.pos, example: item.example }); } catch (e) {} } }
        else if (type === 'del') cur.splice(i, 1);
        await persist(nid, cur);
    };
    const canReread = !!(examPath && examPath.bookId) && pages.length > 0;
    const onReread = async () => {
        if (rereadBusy) return; if (!apiKey) return setRereadMsg('Cần nhập khoá Gemini trong phần Cài đặt để dùng AI đọc lại.');
        setRereadBusy(true); setRereadMsg('🤖 AI đang đọc lại các trang sách…');
        try {
            const r = await rereadVocab({ pages, getBlob: (n) => pageGet(examPath.bookId, n), callGemini: async (parts) => { const d = await geminiGenerateContent(apiKey, parts); return d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts && d.candidates[0].content.parts[0] ? d.candidates[0].content.parts[0].text : ''; } });
            if (!r.used.length) setRereadMsg('Ảnh các trang này nằm ở thiết bị khác. Hãy mở lại Khai Mở Đạo Lộ ở máy này và chọn cùng tệp PDF.');
            else if (!r.vocab.length) setRereadMsg('AI không thấy bảng từ mới ở trang ' + r.used.join(', ') + '. Bạn có thể bấm "Thêm từ" để nhập tay.');
            else { const m = mergeVocab(vocabOfNode(node.id), r.vocab); await persist(node.id, m.list); setRereadMsg('✅ Đã thêm ' + m.added + ' từ (gắn dấu 🤖).' + (r.missing.length ? '\nThiếu ảnh trang ' + r.missing.join(', ') + ' trên máy này.' : '')); }
        } catch (e) { setRereadMsg('AI đọc lại thất bại: ' + ((e && e.message) || 'lỗi không rõ') + '. Thử lại sau.'); }
        setRereadBusy(false);
    };
    // ---- 🌐 dịch nghĩa từ + câu còn thiếu (sách không in bản dịch) ----
    const [trBusy, setTrBusy] = useState(false), [trMsg, setTrMsg] = useState('');
    const missN = (merged ? otherLs : [lesson]).reduce((a, l) => a + countMissingVi(l), 0);
    const askGemini = async (prompt) => { const d = await geminiGenerateContent(apiKey, [{ text: prompt }], false, { temperature: 0.2, responseMimeType: 'application/json' }); const c = d && d.candidates && d.candidates[0]; return c && c.content && c.content.parts && c.content.parts[0] ? c.content.parts[0].text : ''; };
    const persistSents = async (nid, next) => {
        await saveLessonSentences(nid, next);
        if (nid === node.id) setFull(f => ({ ...(f || node.lesson || {}), sentences: next }));
        setOthers(os => os.map(o => o.id === nid ? { ...o, l: { ...o.l, sentences: next } } : o));
    };
    const onTranslate = async () => {
        if (trBusy) return; if (!apiKey) return setTrMsg('Cần nhập khoá Gemini trong phần Cài đặt để AI dịch.');
        setTrBusy(true); setTrMsg('🌐 AI đang dịch…');
        try {
            const targets = merged ? others.map(o => ({ id: o.id, l: o.l })) : [{ id: node.id, l: lesson }]; let filled = 0, failed = 0;
            for (const t of targets) {
                const items = missingItems(t.l); if (!items.length) continue;
                const { map, errors } = await translateItems(items, askGemini, { onProgress: (d, n) => setTrMsg('🌐 AI đang dịch… ' + d + '/' + n) }); failed += errors.length;
                const r = applyTranslations(t.l, map); if (!r.filled) continue; filled += r.filled;
                if (r.vocab.some((v, i) => v !== (t.l.vocab || [])[i])) await persist(t.id, r.vocab);
                if (r.sentences.some((v, i) => v !== (t.l.sentences || [])[i])) await persistSents(t.id, r.sentences);
            }
            setTrMsg(filled ? '✅ Đã dịch bổ sung ' + filled + ' mục (gắn dấu 🤖).' + (failed ? ' Một số lô bị lỗi, bấm lại để dịch tiếp.' : '') : failed ? 'AI dịch thất bại (mạng/khoá/hết lượt). Thử lại sau.' : 'Không có mục nào cần dịch thêm.');
        } catch (e) { setTrMsg('Dịch thất bại: ' + ((e && e.message) || 'lỗi không rõ') + '. Dữ liệu cũ vẫn nguyên vẹn.'); }
        setTrBusy(false);
    };
    const mstats = (() => { let done = 0, due = 0; vocab.forEach(v => { const m = SRS.drillInfo(v.original); if (m && m.mastered) done++; if (m && m.due) due++; }); return { done, due }; })();
    const [target, setTarget] = useState(() => SRS.masteryTarget());
    const lightWords = (node.lesson && node.lesson.words) || null;

    return (
        <div className="tk-study safe-top absolute inset-0 bg-black/95 z-[260] flex flex-col animate-fadeIn" onClick={e => e.stopPropagation()}>
            <audio ref={audioEl} preload="auto" playsInline onError={(e) => { const el = e.currentTarget; if (el.getAttribute('src') && !String(el.getAttribute('src')).startsWith('data:')) setMsg('Không đọc được tệp audio này trên máy (định dạng không hỗ trợ?).'); }} onEnded={() => { setPlaying(''); const nx = queueRef.current.shift(); if (nx) playEntry(nx, true); }} onTimeUpdate={follow} onPause={() => { setPlaying(''); setNow(n => (clipPlaying() || Date.now() < keepNow.current) ? n : ''); }} className="hidden" />
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-emerald-800 bg-zinc-900">
                <div className="min-w-0"><p className="text-[9px] text-zinc-500 font-black uppercase">📖 Khung Tu Luyện · Ngày {node.day}</p><h3 className="text-sm font-black text-emerald-400 uppercase truncate">{node.title}</h3>
                    <p className="flex flex-wrap gap-x-2 text-[9px] text-zinc-400" data-testid="ai-badge"><span title={srcInfo.label}>{srcInfo.badge}</span><span>{vocab.length} từ · {sents.length} câu · {gram.length} ngữ pháp</span>{editedN > 0 && <span className="text-yellow-300">✏ {editedN} sửa tay</span>}{aiN > 0 && <span className="text-sky-300">🤖 {aiN} từ do AI</span>}<span className="text-yellow-200">🏆 {mstats.done}/{vocab.length}{mstats.due > 0 ? ' · 🔁 ' + mstats.due : ''}</span></p></div>
                <div className="flex gap-2 flex-shrink-0">
                    {sortedAudio.length > 0 && <button onClick={playAll} className="border border-pink-600 text-pink-300 px-3 py-2 text-[10px] font-black uppercase">{playing ? '⏸' : '🎧'}<span className="tk-pc-only">{playing ? ' Dừng' : ' Nghe cả bài'}</span></button>}
                    {quiz && node.type === 'lesson' && <button onClick={() => { const n = node; close(); quiz.startExamPathNode(n); }} className="bg-emerald-600 text-black px-3 py-2 text-[10px] font-black uppercase">⚔ Quiz</button>}
                    <button onClick={() => { const n = node; close(); setExamPathViewNode(n); }} className="tk-pc-only border border-zinc-600 text-zinc-300 px-3 py-2 text-[10px] font-black uppercase">Ải</button>
                    <button onClick={close} className="bg-zinc-800 text-zinc-300 px-3 py-2 text-[10px] font-black uppercase">✕<span className="tk-pc-only"> Đóng</span></button>
                </div>
            </div>
            {practice && <StudyPractice key={practice} mode={practice} vocab={vocab} sents={sents} gram={gram} lang={examPath && examPath.lang} play={playWord} onClose={() => setPractice('')} />}
            {hasImg && <div className="tk-phone-only tk-tabs">{[['page', '📖 Trang sách'], ['text', '📝 Nội dung']].map(([k, n]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={'flex-1 py-2 text-[11px] font-black uppercase border-b-2 ' + (tab === k ? 'border-emerald-400 text-emerald-300' : 'border-zinc-800 text-zinc-500')}>{n}</button>)}</div>}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                {hasImg && (
                    <div className={(tab === 'page' ? '' : 'tk-m-hide ') + "md:w-1/2 flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-zinc-800"} style={{ flex: '1 1 45%' }}>
                        <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-zinc-900/80">
                            <button disabled={pi <= 0} onClick={() => setPi(pi - 1)} className="px-3 py-1 border border-zinc-600 text-zinc-300 text-[11px] font-black disabled:opacity-30">◀</button>
                            <span className="text-[10px] text-zinc-400 font-bold">Trang sách {here} · {Math.min(pi, pages.length - 1) + 1}/{pages.length}</span>
                            <div className="flex gap-1">{regions.length > 0 && <button onClick={() => setCropOn(v => !v)} title="AI cắt phần học chính của trang" className="px-2 py-1 border border-emerald-700 text-emerald-300 text-[10px] font-black">{cropOn ? '✂ Cả trang' : '✂ Phần AI cắt'}</button>}{regions.length > 0 && !cropping && <button onClick={() => setAiMarks(v => !v)} data-testid="ai-marks-toggle" title="Hiện/ẩn khung AI đã nhận diện trên trang" className={'px-2 py-1 border text-[10px] font-black ' + (aiMarks ? 'border-sky-500 text-sky-300' : 'border-zinc-600 text-zinc-400')}>🤖 Dấu AI</button>}<button onClick={() => setZoom(z => !z)} className="px-2 py-1 border border-zinc-600 text-zinc-300 text-[10px] font-black">{zoom ? '🔍 Vừa khung' : '🔍 Phóng to'}</button>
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
                            {imgState === 'ok' && !cropping && <div style={{ position: 'relative', width: zoom ? '190%' : '100%', margin: '0 auto' }}>
                                <img src={imgUrl} alt={'Trang sách ' + here} style={{ width: '100%', height: 'auto', display: 'block' }} />
                                {aiMarks && regions.map((r, i) => { const [k, x, y, w, h] = r, col = KIND_COLOR[k] || '#a1a1aa'; return (
                                    <div key={i} data-testid="ai-region" title={'AI nhận diện: ' + (KIND[k] || 'Nội dung')} style={{ position: 'absolute', left: x / 10 + '%', top: y / 10 + '%', width: w / 10 + '%', height: h / 10 + '%', border: '2px solid ' + col, background: col + '1a', pointerEvents: 'none' }}>
                                        <span style={{ position: 'absolute', top: 0, left: 0, background: col, color: '#000', fontSize: 9, fontWeight: 900, padding: '0 4px' }}>🤖 {KIND[k] || 'Nội dung'}</span>
                                    </div>); })}
                            </div>}
                            {imgState === 'loading' && <p className="text-[10px] text-zinc-500 animate-pulse p-4 text-center">Đang tải trang…</p>}
                            {imgState === 'missing' && <p className="text-[10px] text-orange-400 p-4 text-center">Ảnh trang này nằm trên thiết bị khác. Hãy mở lại Khai Mở Đạo Lộ ở máy này và chọn cùng tệp PDF để tạo lại ảnh trang (không cần AI đọc lại).</p>}
                        </div>
                        <div className="px-2 py-2 bg-zinc-900/80 border-t border-zinc-800 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[9px] text-pink-400 font-black uppercase">🎧 {tracksHere.length ? 'Audio trang này' : 'Audio của ngày'}</span>
                                {(tracksHere.length ? tracksHere : dayTracks).map(t => hasUrl(entryOf(t))
                                    ? <Play key={t} track={t} label={t} />
                                    : <span key={t} title={'Chưa có file audio ' + t + ' trên máy này'} className="px-2 py-1 text-[10px] font-black border border-zinc-800 text-zinc-600">🔇 {t}</span>)}
                                {!(tracksHere.length ? tracksHere : dayTracks).length && <span className="text-[9px] text-zinc-500">Trang này không có mã audio.</span>}
                            </div>
                            {loose.length > 0 && <div className="flex flex-wrap gap-1.5">{loose.map(a => <button key={a.id} onClick={() => playEntry(a)} disabled={!hasUrl(a)} className={`px-2 py-1 text-[10px] font-black border max-w-full truncate disabled:opacity-40 ${playing === a.id ? 'border-pink-400 bg-pink-600 text-white' : 'border-pink-700 text-pink-300'}`}>{playing === a.id ? '⏸' : '▶'} {a.name}</button>)}</div>}
                            <AttachAudio node={node} attachAudioFiles={attachAudioFiles} />
                            {msg && <p className="text-[9px] text-orange-400">{msg}</p>}
                        </div>
                    </div>
                )}
                <div className={(hasImg && tab !== 'text' ? 'tk-m-hide ' : '') + "flex-1 min-h-0 flex flex-col"} style={{ flex: hasImg ? '1 1 55%' : '1 1 100%' }}>
                    <div className="flex bg-zinc-900 border-b border-zinc-800 tk-tabrow">{[['vocab', 'Từ vựng (' + vocab.length + ')'], ['text', 'Bài khoá & NP'], ['drill', '🎯 Luyện tập'], ['ex', '✍️ Bài tập']].map(([k, n]) => <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={'flex-1 py-3 text-[11px] font-black uppercase border-b-2 ' + (view === k ? 'border-yellow-400 text-yellow-300' : 'border-transparent text-zinc-500')}>{n}</button>)}</div>
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-zinc-800">
                        {sibs.length > 1 && <button onClick={() => setWhole(!whole)} className="border border-emerald-600 text-emerald-300 px-3 py-1.5 text-[10px] font-black uppercase">{whole ? '📚 Đang xem cả bài' : '📅 Đang xem hôm nay'} · đổi</button>}
                        <button onClick={() => setShowTr(v => !v)} className="border border-zinc-600 text-zinc-300 px-3 py-1.5 text-[10px] font-black uppercase">{showTr ? '🙈 Ẩn pinyin & dịch' : '👁 Hiện pinyin & dịch'}</button>
                        {!hasImg && <AttachAudio node={node} attachAudioFiles={attachAudioFiles} />}
                        {missN > 0 && <button onClick={onTranslate} disabled={trBusy} data-testid="translate-missing" title="Sách không in bản dịch: AI dịch sang tiếng Việt cho các từ/câu còn trống" className="border border-pink-600 text-pink-300 px-3 py-1.5 text-[10px] font-black uppercase disabled:opacity-50">{trBusy ? '🌐 Đang dịch…' : '🌐 Dịch nghĩa còn thiếu (' + missN + ')'}</button>}
                        {vocab.length > 0 && <button onClick={() => saveNodeVocabDeck(node)} className="tk-pc-only border border-sky-700 text-sky-300 px-3 py-1.5 text-[10px] font-black uppercase">📇 Flashcard</button>}
                        {audio.filter(x => alignOf(x)).map(x => { const al = alignOf(x), low = !al.manual && al.conf < LOW_CONF; return <button key={x.id} onClick={() => shiftSkip(x)} title={low ? 'Căn đoạn chưa chắc chắn (' + Math.round(al.conf * 100) + '%). Bấm để thử bỏ qua đoạn mở đầu, hoặc dùng 🎯 Canh nhịp.' : 'Nếu tiếng bị lệch dòng, bấm để bỏ qua đoạn mở đầu của file'} className={'border px-2 py-1.5 text-[10px] font-black ' + (low ? 'border-orange-600 text-orange-300' : 'border-zinc-700 text-zinc-400')}>{low ? '⚠ ' : '⇥ '}Chỉnh lệch {x.track}: {skips[x.id] || 0}</button>; })}
                    </div>
                    {trMsg && <p className="px-3 py-1 text-[10px] text-sky-300 border-b border-zinc-800" role="status">{trMsg}</p>}
                    {missingAudio.length > 0 && <p className="px-3 py-1 text-[10px] text-orange-300 bg-orange-950/30 border-b border-orange-900" data-testid="audio-elsewhere">🎧 {missingAudio.length} tệp audio đang ở thiết bị khác — hãy gắn lại tệp ở máy này (nút "+ Gắn audio / ZIP"), hoặc bấm 🔊 để nghe giọng đọc của máy.</p>}
                    <div className="flex flex-wrap items-center gap-1 px-3 py-1">
                        {view !== 'ex' && audio.filter(a => a.track && hasUrl(a) && rowsOf(a.track).length).map(a => <button key={a.id} onClick={() => startMark(a)} className="border border-zinc-700 text-zinc-300 px-2 py-1 text-[10px] font-black">🎯 Canh nhịp {a.track}{marks[a.id] ? ' ✓' : ''}</button>)}
                        {marking && <><button onClick={tapMark} className="w-full bg-yellow-500 text-black py-3 text-xs font-black">BẤM khi bắt đầu dòng {marking.times.length + 1}/{rowsOf(marking.track).length}</button><button onClick={() => { setMarking(null); audioEl.current.pause(); }} className="text-[10px] text-zinc-400 underline">Huỷ</button></>}
                    </div>
                    <div ref={paneRef} key={view} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 space-y-4">
                    {view === 'ex' && <ExercisePanel uid={uid} storeKey={exKey(examPath && examPath.contentKey, base.title)} pages={pages} audio={audio} loadPageUrl={loadPageUrl} loadAudioUrl={loadAudioUrl} apiKey={apiKey}
                        onStart={async (s, extra) => { const list = audio.filter(a => !s.track || a.track === s.track); window.__tkQuizAudio = (await Promise.all(list.map(async a => ({ name: a.name, url: await loadAudioUrl(a.id, a.name) })))).filter(a => a.url).concat(extra); close(); quiz.handleEnterQuiz(s.questions); }} />}
                    {view === 'drill' && <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-300" data-testid="drill-head">
                            <span className="font-black uppercase text-yellow-400">🎯 Mục tiêu thành thạo:</span>
                            {[15, 18, 20].map(n => <button key={n} onClick={() => setTarget(SRS.setMasteryTarget(n))} aria-pressed={target === n} className={'min-h-[36px] px-3 border font-black ' + (target === n ? 'border-yellow-400 bg-yellow-500 text-black' : 'border-zinc-600 text-zinc-300')}>{n} lần/ngày</button>)}
                        </div>
                        <p className="text-[10px] text-zinc-400 leading-snug">Làm đúng {target} lần trong 1 ngày → từ được ghi là 🏆 thành thạo, sau đó app nhắc bạn gặp lại sau 2–3 ngày. Đã thành thạo {mstats.done}/{vocab.length} từ{mstats.due > 0 ? ' · ' + mstats.due + ' từ đến hạn gặp lại' : ''}.</p>
                        <div className="grid grid-cols-2 gap-2">{PRACTICE_MODES.map(([k, n]) => { const off = (k === 'again' && !mstats.due) || (!vocab.length && (k === 'grind' || k === 'again')); return <button key={k} disabled={off} onClick={() => { if (audioEl.current) audioEl.current.pause(); setPractice(k); }} title={off ? (k === 'again' ? 'Chưa có từ nào đến hạn gặp lại' : 'Bài này chưa có từ vựng') : ''} className="border-2 border-yellow-700 bg-zinc-900 text-yellow-300 py-6 text-xs font-black uppercase disabled:opacity-30">{n}{k === 'again' && mstats.due > 0 ? ' (' + mstats.due + ')' : ''}</button>; })}</div>
                    </div>}
                    {view === 'vocab' && <VocabPanel rows={panelRows} showTr={showTr} nowKey={now} tick={mtick + urlTick} defaultNid={node.id} info={(w) => SRS.drillInfo(w) || {}} Say={({ k, track, text }) => <Say k={k} track={track} text={text} />}
                        onSave={onSave} onRetry={() => setRev(x => x + 1)} onReread={onReread} rereadBusy={rereadBusy} rereadMsg={rereadMsg} loadingBody={loadingBody} missing={!!lesson.missing} lightWords={Array.isArray(lightWords) ? lightWords.slice(0, 20) : null} srcInfo={srcInfo} hasKey={!!apiKey} canReread={canReread} />}
                    {view === 'text' && sents.length > 0 && (
                        <section>
                            <p className="text-[10px] text-emerald-400 font-black uppercase mb-1.5">Bài khoá & ví dụ ({sents.length} câu)<TrackRow list={[...new Set(sents.map(x => x.track).filter(Boolean))]} what="bài" /></p>
                            <div className="space-y-1.5">
                                {sents.map((s, i) => (
                                    <div key={i} data-k={'s' + i} className={'flex gap-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5' + (now === 's' + i ? ' tk-now' : '')}>
                                        <Say k={'s' + i} track={s.track} text={s.zh} />
                                        <div className="min-w-0 flex-1">{s.sp && <span className="text-[9px] text-orange-300 font-black mr-1">{s.sp}:</span>}<span className="text-sm text-white">{s.zh}</span>
                                            {showTr && s.pinyin && <p className="text-[10px] text-cyan-300">{s.pinyin}</p>}{showTr && (s.vi ? <p className="text-[11px] text-zinc-300">{s.vi}{s.ai ? <span title="AI dịch bổ sung" className="text-[9px] ml-1">🤖</span> : null}</p> : <p className="text-[10px] text-orange-300/80 italic">chưa có bản dịch · bấm 🌐 Dịch nghĩa còn thiếu</p>)}</div>
                                    </div>))}
                            </div>
                        </section>
                    )}
                    {view === 'text' && (gram.length > 0 || (lesson.grammar || []).length > 0) && (
                        <section>
                            <p className="text-[10px] text-cyan-400 font-black uppercase mb-1.5">Ngữ pháp</p>
                            {gram.length > 0 ? gram.map((g, i) => <div key={i} className="mb-2 bg-zinc-900/70 border border-zinc-800 px-2 py-1.5"><p className="text-[11px] text-white font-bold">{g.title}</p>{g.pattern && <p className="text-[11px] text-yellow-200 font-bold">📐 {g.pattern}</p>}{g.note && <p className="text-[11px] text-zinc-300">{g.note}</p>}{(g.exd && g.exd.length ? g.exd : (g.examples || []).map(x => ({ zh: x, py: '', vi: '' }))).map((d, k) => <div key={k}><p className="text-[11px] text-emerald-300">• {d.zh}</p>{d.py && <p className="text-[10px] text-zinc-400">{d.py}</p>}{d.vi && <p className="text-[10px] text-zinc-200">{d.vi}</p>}</div>)}</div>)
                                : lesson.grammar.map((g, i) => <p key={i} className="text-[11px] text-zinc-300 mb-1">• {g}</p>)}
                        </section>
                    )}
                    {view === 'text' && !sents.length && !gram.length && !(lesson.grammar || []).length && <p className="text-[11px] text-zinc-500 text-center py-6">{loadingBody ? 'Đang tải nội dung bài…' : lesson.missing ? <>Không tải được nội dung bài (có thể mất mạng). <button onClick={() => setRev(x => x + 1)} className="underline text-emerald-300">Tải lại</button></> : 'Ngày này chưa nhận diện được bài khoá hay ngữ pháp. Xem ảnh trang sách bên cạnh để học.'}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}

// Nút gắn audio (hiện cả trên điện thoại: trước đây bị ẩn nên điện thoại không có cách nào gắn tệp).
function AttachAudio({ node, attachAudioFiles }) {
    return <label className="inline-flex items-center min-h-[36px] border border-pink-800 text-pink-300 px-3 py-1 text-[10px] font-black uppercase cursor-pointer" data-testid="attach-audio">+ Gắn audio / ZIP<input type="file" accept="audio/*,.mp3,.m4a,.wav,.zip,application/zip" multiple className="hidden" onChange={e => { const fl = e.target.files; attachAudioFiles(fl, node.id); e.target.value = ''; }} /></label>;
}
