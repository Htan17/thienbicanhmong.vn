// 📐 HỌC NGỮ PHÁP (tab trong AI Sư Phụ) — nối thẳng với Đại Lộ (Tu Luyện Chi Lộ):
// • lấy điểm ngữ pháp của từng bài giáo trình đã nạp, KHỬ TRÙNG LẶP (trong bài, giữa các phần (1/3..), giữa các bài) — xem lib/scan/grammarDedupe.js
// • hiện cấu trúc + giải thích + ví dụ có phiên âm/nghĩa; 🤖 AI giải thích / bổ sung nghĩa cho sách cũ chưa có
// • 🎮 LUYỆN: ghép nối, sắp xếp câu, chọn câu đúng (lib/grammarQuiz.js)
// • "đã nắm" và lời AI giải thích đồng bộ Firestore (SRS.gram → users/{uid}/srs/gram), dùng chung điện thoại ↔ máy tính.
import { geminiGenerateContent, GeminiPool } from '../../lib/gemini.js';
import { speak as ttsSpeak, ttsOk } from '../../lib/tts.js';
import { langCodeOf } from '../../lib/srsTyping.js';
import { SRS } from '../../lib/srs.js';
import { grammarKey, dedupeGrammar, sameGrammar, mergeGrammarInto } from '../../lib/scan/grammarDedupe.js';
import { buildSession } from '../../lib/grammarQuiz.js';
const { useState, useEffect } = React;

const stemOf = n => String(n.title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
const cntG = n => { const l = n.lesson || {}; return (l.counts && l.counts.g != null) ? l.counts.g : (l.gram ? l.gram.length : (l.grammar ? l.grammar.length : 0)); };
// Chuẩn hoá điểm ngữ pháp của nhiều dạng dữ liệu: {title,note,examples,pattern,exd} (sách scan) hoặc chuỗi (AI soạn).
export const normGrammar = (lesson) => { const l = lesson || {};
    if (Array.isArray(l.gram) && l.gram.length) return l.gram.map(g => ({ title: String(g.title || '').trim(), note: String(g.note || '').trim(), pattern: String(g.pattern || '').trim(), examples: (g.examples || []).map(x => String(x)), exd: Array.isArray(g.exd) ? g.exd.map(d => ({ zh: String(d.zh || ''), py: String(d.py || ''), vi: String(d.vi || '') })) : [] })).filter(g => g.title || g.note);
    return (l.grammar || []).map(s => { const t = String(s || '').trim(); const i = t.search(/[:：—–]/); return i > 0 && i < 60 ? { title: t.slice(0, i).trim(), note: t.slice(i + 1).trim(), pattern: '', examples: [], exd: [] } : { title: t, note: '', pattern: '', examples: [], exd: [] }; }).filter(g => g.title); };
// Cầu nối với dạng của grammarDedupe.js (hanzi/pinyin/meaningVi/structure/explanationVi)
const toD = g => ({ ...g, structure: g.pattern, explanationVi: g.note, exampleDetails: (g.exd || []).map(d => ({ hanzi: d.zh, pinyin: d.py, meaningVi: d.vi })) });
const fromD = d => ({ title: d.title, pattern: d.structure || '', note: d.explanationVi || '', examples: d.examples || [], exd: (d.exampleDetails || []).map(x => ({ zh: x.hanzi, py: x.pinyin || '', vi: x.meaningVi || '' })), ...(d.also ? { also: d.also } : {}) });
// Khử trùng trong 1 bài (gộp mọi phần 1/3, 2/3...)
export const dedupeStem = (list) => dedupeGrammar(list.map(toD)).list.map(fromD);
// Khử trùng GIỮA các bài: điểm xuất hiện lại ở bài sau được gộp vào bài đầu (ghi chú "cũng gặp ở Bài X"). Trả { [stem]: points[] }.
export const dedupeAcross = (order, byStem) => { const seen = [], out = {};
    order.forEach(stem => { out[stem] = []; (byStem[stem] || []).forEach(g => { const d = toD(g), hit = seen.find(x => sameGrammar(x.d, d)); if (hit) { mergeGrammarInto(hit.d, d); hit.d.also = [...new Set([...(hit.d.also || []), stem])]; } else { seen.push({ d, stem, g }); } }); });
    seen.forEach(x => { out[x.stem].push(x.d); }); order.forEach(stem => { out[stem] = (out[stem] || []).map(fromD); });
    return out; };
const keyOf = (ck, g) => ck + '|' + (grammarKey(g.title || g.pattern) || String(g.note).slice(0, 20));
const LEGACY_DONE = (uid, ck) => 'tkbc_gram_v1_' + uid + '_' + ck;
const loadLegacy = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };

const KINDS = [['MIX', '🎲 Trộn'], ['MATCH', '🔗 Ghép nối'], ['ORDER', '🧩 Sắp xếp câu'], ['PICK', '✅ Chọn câu đúng']];
const SCOPES = [['sel', 'Bài đang chọn'], ['todo', 'Điểm chưa nắm'], ['all', 'Tất cả đã nạp']];

function MatchQ({ q, onDone, playSfx }) {
    const [sel, setSel] = useState(''), [ok, setOk] = useState({}), [bad, setBad] = useState(''), [miss, setMiss] = useState({}), done = Object.keys(ok).length === q.pairs.length;
    const pickR = (r) => { if (!sel || ok[r.id]) return; if (r.id === sel) { setOk(o => ({ ...o, [r.id]: 1 })); setSel(''); playSfx && playSfx('SUCCESS'); }
        else { setMiss(m => ({ ...m, [sel]: 1 })); setBad(r.id); playSfx && playSfx('WRONG'); setTimeout(() => setBad(''), 450); } };
    return <div className="space-y-2"><p className="text-[11px] text-cyan-300 font-black">{q.title} — chạm 1 ô bên trái rồi chạm ô tương ứng bên phải</p>
        <div className="grid grid-cols-2 gap-1.5"><div className="space-y-1.5">{q.left.map(l => <button key={l.id} disabled={!!ok[l.id]} onClick={() => { setSel(l.id); playSfx && playSfx('CLICK'); }} className={'w-full text-left border p-2 min-h-[48px] text-[12px] break-words leading-snug ' + (ok[l.id] ? 'border-emerald-700 bg-emerald-950/30 text-emerald-300 opacity-70' : sel === l.id ? 'border-yellow-400 bg-yellow-950/30 text-white' : 'border-zinc-600 bg-zinc-900/70 text-zinc-100')}>{l.text}</button>)}</div>
            <div className="space-y-1.5">{q.right.map(r => <button key={r.id} disabled={!!ok[r.id]} onClick={() => pickR(r)} className={'w-full text-left border p-2 min-h-[48px] text-[12px] break-words leading-snug ' + (ok[r.id] ? 'border-emerald-700 bg-emerald-950/30 text-emerald-300 opacity-70' : bad === r.id ? 'border-red-500 bg-red-950/40 text-red-200 animate-pulse' : 'border-zinc-600 bg-zinc-900/70 text-zinc-100')}>{r.text}</button>)}</div></div>
        {done && <button onClick={() => onDone(q.pairs.map(p => ({ pid: p.pid, ok: !miss[p.id] })))} className="w-full min-h-[44px] bg-emerald-600 text-black text-[11px] font-black">TIẾP TỤC ▶</button>}</div>;
}
function OrderQ({ q, lc, onDone, playSfx }) {
    const [ch, setCh] = useState([]), [res, setRes] = useState(null), txt = id => q.pieces.find(p => p.id === id).text, sepZh = q.answer.some(x => /[\u3400-\u9fff\u3040-\u30ff]/.test(x)) ? '' : ' ';
    const check = (list) => { const right = list.map(txt).join(sepZh) === q.answer.join(sepZh); setRes(right ? 'ok' : 'bad'); playSfx && playSfx(right ? 'SUCCESS' : 'WRONG'); };
    const add = (id) => { if (res || ch.includes(id)) return; const n = [...ch, id]; setCh(n); playSfx && playSfx('CLICK'); if (n.length === q.pieces.length) check(n); };
    return <div className="space-y-2"><p className="text-[11px] text-cyan-300 font-black">🧩 Sắp xếp các mảnh thành câu đúng</p>
        {q.hint ? <p className="text-sm text-white font-black leading-snug">{q.hint}</p> : <p className="text-[11px] text-zinc-400">{q.title}{q.pattern ? ' · ' + q.pattern : ''}</p>}
        <div className={'min-h-[56px] border p-2 flex flex-wrap gap-1.5 items-center ' + (res === 'ok' ? 'border-emerald-500 bg-emerald-950/20' : res === 'bad' ? 'border-red-500 bg-red-950/20' : 'border-zinc-600 bg-black/40')}>{ch.length === 0 && <span className="text-[11px] text-zinc-500">Chạm các mảnh bên dưới theo thứ tự…</span>}{ch.map(id => <button key={id} disabled={!!res} onClick={() => setCh(ch.filter(x => x !== id))} className="px-2.5 min-h-[40px] border border-yellow-500 bg-yellow-950/30 text-yellow-100 text-base font-black">{txt(id)}</button>)}</div>
        <div className="flex flex-wrap gap-1.5">{q.pieces.map(p => <button key={p.id} disabled={!!res || ch.includes(p.id)} onClick={() => add(p.id)} className={'px-2.5 min-h-[40px] border text-base font-black ' + (ch.includes(p.id) ? 'border-zinc-800 text-zinc-700' : 'border-zinc-500 bg-zinc-900 text-white')}>{p.text}</button>)}</div>
        {!res && <div className="grid grid-cols-2 gap-1"><button onClick={() => setCh([])} className="min-h-[40px] border border-zinc-600 text-zinc-300 text-[10px] font-black">↺ LÀM LẠI</button><button disabled={ch.length < 2} onClick={() => check(ch)} className="min-h-[40px] bg-blue-600 text-white text-[10px] font-black disabled:opacity-40">KIỂM TRA</button></div>}
        {res && <div className={'border p-2 space-y-1 ' + (res === 'ok' ? 'border-emerald-700' : 'border-red-700')}><p className={'text-xs font-black ' + (res === 'ok' ? 'text-emerald-300' : 'text-red-300')}>{res === 'ok' ? '✅ Chính xác!' : '❌ Chưa đúng — đáp án:'}</p><p className="text-base text-white font-black break-words">{q.zh} {ttsOk() && <button onClick={() => ttsSpeak(q.zh, lc, {})} aria-label="Nghe câu" className="ml-1 px-1.5 border border-cyan-800 text-cyan-300 text-[10px]">🔊</button>}</p>{q.py && <p className="text-[11px] text-zinc-400">{q.py}</p>}
            <button onClick={() => onDone([{ pid: q.pid, ok: res === 'ok' }])} className="w-full min-h-[44px] bg-emerald-600 text-black text-[11px] font-black">TIẾP TỤC ▶</button></div>}</div>;
}
function PickQ({ q, lc, onDone, playSfx }) {
    const [pick, setPick] = useState('');
    const choose = (o) => { if (pick) return; setPick(o.id); playSfx && playSfx(o.id === q.answer ? 'SUCCESS' : 'WRONG'); };
    return <div className="space-y-2"><p className="text-[11px] text-cyan-300 font-black">✅ {q.hasVi ? 'Chọn câu tiếng Trung ĐÚNG với nghĩa:' : 'Chọn câu đúng trật tự với điểm ngữ pháp:'}</p>
        <p className="text-sm text-white font-black leading-snug">{q.prompt}{!q.hasVi && q.pattern ? ' · ' + q.pattern : ''}</p>
        <div className="space-y-1.5">{q.options.map(o => <button key={o.id} disabled={!!pick} onClick={() => choose(o)} className={'w-full text-left border p-2.5 min-h-[48px] text-base break-words ' + (pick ? (o.id === q.answer ? 'border-emerald-500 bg-emerald-950/30 text-emerald-200' : o.id === pick ? 'border-red-500 bg-red-950/30 text-red-200' : 'border-zinc-800 text-zinc-500') : 'border-zinc-600 bg-zinc-900/70 text-white')}>{o.text}</button>)}</div>
        {pick && <div className={'border p-2 space-y-1 ' + (pick === q.answer ? 'border-emerald-700' : 'border-red-700')}><p className={'text-xs font-black ' + (pick === q.answer ? 'text-emerald-300' : 'text-red-300')}>{pick === q.answer ? '✅ Chính xác!' : '❌ Chưa đúng — câu đúng: ' + q.zh}</p>{q.py && <p className="text-[11px] text-zinc-400">{q.py}</p>}
            <p className="text-[10px] text-zinc-400">Điểm ngữ pháp: {q.title}{q.pattern ? ' · ' + q.pattern : ''} {ttsOk() && <button onClick={() => ttsSpeak(q.zh, lc, {})} aria-label="Nghe câu" className="ml-1 px-1.5 border border-cyan-800 text-cyan-300">🔊</button>}</p>
            <button onClick={() => onDone([{ pid: q.pid, ok: pick === q.answer }])} className="w-full min-h-[44px] bg-emerald-600 text-black text-[11px] font-black">TIẾP TỤC ▶</button></div>}</div>;
}

export function GrammarStudy({ user, exampath, playSfx, Bar, SegBar }) {
    const ep = user.examPath, uid = user.uid;
    const nodes = ((ep && ep.nodes) || []).filter(n => n.type === 'lesson' && n.lesson);
    const stems = []; const by = {}; nodes.forEach(n => { const s = stemOf(n); if (!by[s]) { by[s] = []; stems.push(s); } by[s].push(n); });
    const ck = (ep && ep.contentKey) || (ep && ep.title) || 'ep';
    const [, rerender] = useState(0); useEffect(() => SRS.subscribe(() => rerender(x => x + 1)), []);
    const [sel, setSel] = useState(''), [tab, setTab] = useState('pick'), [raw, setRaw] = useState({}), [loadN, setLoadN] = useState(0), [aiBusy, setAiBusy] = useState(''), [msg, setMsg] = useState(''), [enrBusy, setEnrBusy] = useState('');
    const [qz, setQz] = useState(null), [kind, setKind] = useState('MIX'), [scope, setScope] = useState('sel'), [qMsg, setQMsg] = useState('');
    const lc = langCodeOf((ep && ep.lang) || 'Tiếng Trung');
    // Tải ngữ pháp của TẤT CẢ bài (tuần tự, có cache theo mảnh) để khử trùng lặp giữa các bài và biết số điểm thật.
    useEffect(() => { if (!stems.length) return undefined; let dead = false; setRaw({}); setLoadN(0);
        (async () => { for (const stem of stems) { if (dead) return; try { const ls = await Promise.all(by[stem].map(n => exampath.hydrateLesson(n).catch(() => n.lesson || {}))); const list = []; ls.forEach(l => normGrammar(l).forEach(g => list.push(g))); if (!dead) setRaw(o => ({ ...o, [stem]: list })); } catch (e) { if (!dead) setRaw(o => ({ ...o, [stem]: [] })); } if (!dead) setLoadN(n => n + 1); } })();
        return () => { dead = true; }; }, [ck, stems.length]);
    const loaded = stems.every(s => raw[s]);
    // bản bổ sung AI (nghĩa/phiên âm/cấu trúc cho sách cũ) lưu trong SRS.gram.a['E|'+key]
    const enrOf = (g) => { try { const t = SRS.gramAiGet('E|' + keyOf(ck, g)); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
    const applyEnr = (g) => { const e = enrOf(g); if (!e) return g; const exd = (g.exd && g.exd.length ? g.exd : (e.exd || [])); return { ...g, pattern: g.pattern || e.pattern || '', exd, examples: g.examples.length ? g.examples : exd.map(d => d.zh) }; };
    const dd = {}; stems.forEach(s => { if (raw[s]) dd[s] = dedupeStem(raw[s]); });
    const done0 = stems.filter(s => dd[s]); const ptsBy = dedupeAcross(done0, dd);
    const pts = {}; Object.keys(ptsBy).forEach(s => { pts[s] = ptsBy[s].map(applyEnr); });
    // chuyển dấu "đã nắm" cũ (localStorage, khoá theo số thứ tự) sang khoá ổn định đồng bộ Firestore — chạy 1 lần sau khi tải xong
    useEffect(() => { if (!loaded) return; const flag = 'tkbc_gram_mig_' + uid + '_' + ck; try { if (localStorage.getItem(flag)) return; } catch (e) {}
        const old = loadLegacy(LEGACY_DONE(uid, ck)), keys = [];
        Object.keys(old).forEach(k => { if (!old[k]) return; const m = k.match(/^(.*)#\d+:(.*)$/); if (!m) return; const arr = pts[m[1]] || []; const hit = arr.find(g => String(g.title).slice(0, 24) === m[2]); if (hit) keys.push(keyOf(ck, hit)); });
        if (keys.length && SRS.ready()) SRS.gramMark(keys, true); try { localStorage.setItem(flag, '1'); } catch (e) {} }, [loaded]);
    const isDone = g => SRS.gramDone(keyOf(ck, g));
    const total = stem => pts[stem] ? pts[stem].length : by[stem].reduce((a, n) => a + cntG(n), 0);
    const doneN = stem => (pts[stem] || []).filter(isDone).length;
    const rows = stems.map(s => ({ s, t: total(s), d: Math.min(doneN(s), total(s) || 1e9) })).filter(r => r.t > 0 || r.s === sel);
    const T0 = rows.reduce((a, r) => a + r.t, 0), D0 = rows.reduce((a, r) => a + r.d, 0);
    const next = rows.find(r => r.d < r.t);
    const toggle = (g) => { const k = keyOf(ck, g), on = !SRS.gramDone(k); SRS.gramMark(k, on); playSfx && playSfx(on ? 'SUCCESS' : 'CLICK'); };
    const allDone = (stem, on) => { SRS.gramMark((pts[stem] || []).map(g => keyOf(ck, g)), on); playSfx && playSfx(on ? 'REWARD' : 'CLICK'); };
    const openInPath = (stem) => { try { window.__tkStudyView = 'text'; } catch (e) {} exampath.setExamPathStudyNode(by[stem][0]); };
    const geminiKey = () => { try { return localStorage.getItem('geminiApiKey') || ''; } catch (e) { return ''; } };
    const needKey = () => { if (!GeminiPool.list(geminiKey()).length) { playSfx && playSfx('DENY'); setMsg('Cần API Key Gemini (miễn phí): nhập ở Hồ Sơ → 🔑 API Key Gemini.'); return true; } return false; };
    const textOf = (data) => String(data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '');
    const explain = async (g) => { const id = 'X|' + keyOf(ck, g); if (aiBusy) return; setMsg(''); if (needKey()) return; setAiBusy(id);
        try { const prompt = 'Bạn là giáo viên ' + ((ep && ep.lang) || 'ngoại ngữ') + ' cho người Việt. Giải thích ngắn gọn điểm ngữ pháp sau bằng TIẾNG VIỆT (tối đa 4 dòng: cấu trúc, cách dùng, lỗi hay gặp), rồi đưa ĐÚNG 2 câu ví dụ mới, mỗi câu kèm phiên âm (nếu có) và nghĩa tiếng Việt. Không dùng markdown, không mở đầu dài dòng.\nĐiểm ngữ pháp: ' + g.title + (g.pattern ? '\nCấu trúc: ' + g.pattern : '') + (g.note ? '\nGhi chú trong giáo trình: ' + g.note : '') + (g.examples.length ? '\nVí dụ trong sách: ' + g.examples.slice(0, 2).join(' | ') : '');
            const txt = textOf(await geminiGenerateContent(geminiKey(), [{ text: prompt }])).replace(/[*#`]/g, '').trim().slice(0, 1200);
            if (!txt) { playSfx && playSfx('WRONG'); setMsg('AI chưa trả lời được, bấm thử lại nhé.'); } else { SRS.gramAiSet(id, txt); playSfx && playSfx('MAGIC'); }
        } catch (e) { playSfx && playSfx('ERROR'); setMsg('AI đang bận hoặc lỗi: ' + String((e && e.message) || '').slice(0, 80)); }
        setAiBusy(''); };
    // 🤖 Bổ sung cho sách cũ: dịch + phiên âm các câu ví dụ đã có, ghi cấu trúc nếu thiếu (không bịa câu mới ngoài ví dụ của sách; điểm chưa có ví dụ nào thì AI viết 2 câu).
    const enrich = async (stem) => { if (enrBusy) return; setMsg(''); if (needKey()) return; const need = (pts[stem] || []).filter(g => !(g.exd && g.exd.length) || !g.pattern); if (!need.length) { setMsg('Bài này đã đủ nghĩa/phiên âm cho mọi điểm.'); return; }
        setEnrBusy(stem);
        try { const payload = need.map((g, i) => ({ i, title: g.title, note: g.note.slice(0, 200), examples: g.examples.slice(0, 4) }));
            const prompt = 'Bạn là giáo viên ' + ((ep && ep.lang) || 'tiếng Trung') + ' cho người Việt. Với MỖI điểm ngữ pháp trong JSON dưới đây: (1) pattern = công thức cấu trúc ngắn gọn (VD "S + 把 + O + V"); (2) exd = với MỖI câu trong examples (giữ NGUYÊN câu gốc, không sửa) trả {zh, py (phiên âm có dấu thanh), vi (nghĩa tiếng Việt tự nhiên)}; nếu examples rỗng thì tự viết 2 câu ví dụ đúng ngữ pháp, ngắn, thường dùng. Chỉ trả JSON dạng [{"i":0,"pattern":"...","exd":[{"zh":"","py":"","vi":""}]}], không thêm chữ nào khác.\n' + JSON.stringify(payload);
            const data = await geminiGenerateContent(geminiKey(), [{ text: prompt }], false, { responseMimeType: 'application/json', maxOutputTokens: 8192 });
            const arr = JSON.parse(textOf(data).replace(/```json|```/g, '').trim()); let n = 0;
            (Array.isArray(arr) ? arr : []).forEach(r => { const g = need[r && r.i]; if (!g) return; const exd = (r.exd || []).map(d => ({ zh: String(d.zh || '').slice(0, 160), py: String(d.py || '').slice(0, 200), vi: String(d.vi || '').slice(0, 200) })).filter(d => d.zh).slice(0, 6); if (!exd.length && !r.pattern) return;
                SRS.gramAiSet('E|' + keyOf(ck, g), JSON.stringify({ pattern: String(r.pattern || '').slice(0, 120), exd })); n++; });
            playSfx && playSfx(n ? 'MAGIC' : 'WRONG'); setMsg(n ? '🤖 Đã bổ sung nghĩa/phiên âm cho ' + n + ' điểm.' : 'AI chưa trả kết quả dùng được, thử lại nhé.');
        } catch (e) { playSfx && playSfx('ERROR'); setMsg('AI đang bận hoặc lỗi: ' + String((e && e.message) || '').slice(0, 80)); }
        setEnrBusy(''); };

    // ---- LUYỆN ----
    const poolFor = (sc) => { const base = sc === 'all' ? stems.flatMap(s => pts[s] || []) : (sel ? (pts[sel] || []) : []); return (sc === 'todo' ? stems.flatMap(s => pts[s] || []).filter(g => !isDone(g)) : base).map(g => ({ id: keyOf(ck, g), title: g.title, pattern: g.pattern, note: g.note, examples: g.examples, exd: g.exd })); };
    const startQuiz = (points, k) => { const pool = points || poolFor(scope); setQMsg('');
        if (!loaded) { setQMsg('Đang tải ngữ pháp của các bài… đợi vài giây rồi bấm lại.'); return; }
        if (scope === 'sel' && !sel && !points) { setQMsg('Chọn 1 bài ở tab “Chọn bài” trước, hoặc đổi phạm vi sang “Tất cả đã nạp”.'); return; }
        const qs = buildSession(pool, k || kind, { lang: lc, count: 8 });
        if (!qs.length) { setQMsg('Chưa đủ câu ví dụ để tạo quiz (mỗi điểm cần ít nhất 1 câu ví dụ). Bấm “🤖 AI bổ sung nghĩa & ví dụ” ở bài rồi thử lại.'); return; }
        setQz({ qs, i: 0, res: [], pool, k: k || kind }); playSfx && playSfx('CLICK'); };
    const onAnswer = (rs) => { setQz(z => ({ ...z, res: [...z.res, ...rs], i: z.i + 1 })); };
    const summary = (z) => { const m = {}; z.res.forEach(r => { const o = m[r.pid] || (m[r.pid] = { ok: 0, bad: 0 }); if (r.ok) o.ok++; else o.bad++; }); const wrong = Object.keys(m).filter(k => m[k].bad > 0), good = Object.keys(m).filter(k => m[k].bad === 0); const tot = z.res.length, ok = z.res.filter(r => r.ok).length; return { m, wrong, good, tot, ok }; };

    if (!ep || !ep.active || !stems.length) return <div className="border border-zinc-800 bg-black/40 p-4 text-center space-y-2"><p className="text-sm font-black text-cyan-300">📐 Học ngữ pháp</p>
        <p className="text-[11px] text-zinc-400 leading-relaxed">Chưa có bài giáo trình nào trong Đại Lộ. Vào <b className="text-emerald-300">Tu Luyện Chi Lộ</b>, tải giáo trình (VD: HSK 3 bản 3.0) để tạo lộ trình — các điểm ngữ pháp của từng bài sẽ hiện ở đây để bạn học, luyện quiz và đánh dấu “đã nắm”.</p></div>;
    const selPts = sel ? pts[sel] : null, sy = SRS.syncState();
    const QView = () => { if (!qz) return null; const q = qz.qs[qz.i];
        if (!q) { const sm = summary(qz), pct = sm.tot ? Math.round(sm.ok / sm.tot * 100) : 0, titleOf = pid => { const p = qz.pool.find(x => x.id === pid); return p ? p.title : pid; };
            return <div className="space-y-2 border border-yellow-700/50 p-2.5"><p className="text-sm font-black text-yellow-300">🏁 Kết quả: {sm.ok}/{sm.tot} ({pct}%)</p><Bar pct={pct} color={pct >= 80 ? '#34d399' : pct >= 50 ? '#facc15' : '#f87171'} h={7} />
                {sm.wrong.length > 0 && <div><p className="text-[10px] font-black text-red-300 uppercase">Cần ôn lại ({sm.wrong.length})</p>{sm.wrong.map(pid => <p key={pid} className="text-[11px] text-zinc-200">• {titleOf(pid)}</p>)}</div>}
                {sm.good.length > 0 && <div><p className="text-[10px] font-black text-emerald-300 uppercase">Làm đúng hết ({sm.good.length})</p>{sm.good.map(pid => <p key={pid} className="text-[11px] text-zinc-300">• {titleOf(pid)}</p>)}</div>}
                <div className="grid grid-cols-2 gap-1">{sm.wrong.length > 0 && <button onClick={() => startQuiz(qz.pool.filter(p => sm.wrong.includes(p.id)), qz.k)} className="min-h-[44px] bg-red-700 text-white text-[10px] font-black">🔁 ÔN LẠI ĐIỂM SAI</button>}
                    {sm.good.length > 0 && <button onClick={() => { SRS.gramMark(sm.good, true); playSfx && playSfx('REWARD'); setQMsg('Đã đánh dấu “đã nắm” ' + sm.good.length + ' điểm làm đúng hết.'); }} className="min-h-[44px] border border-emerald-600 text-emerald-300 text-[10px] font-black">✅ NẮM {sm.good.length} ĐIỂM ĐÚNG</button>}
                    <button onClick={() => startQuiz(qz.pool, qz.k)} className="min-h-[44px] border border-cyan-600 text-cyan-300 text-[10px] font-black">🎲 BỘ MỚI</button><button onClick={() => setQz(null)} className="min-h-[44px] border border-zinc-600 text-zinc-300 text-[10px] font-black">THOÁT</button></div></div>; }
        return <div className="space-y-2 border border-cyan-800/60 bg-black/40 p-2.5"><div className="flex items-center justify-between"><p className="text-[10px] font-black text-zinc-400">Câu {qz.i + 1}/{qz.qs.length}</p><button onClick={() => setQz(null)} className="text-[10px] text-zinc-400 border border-zinc-700 px-2 min-h-[32px]">✕ THOÁT</button></div>
            <Bar pct={qz.i / qz.qs.length * 100} color="#22d3ee" h={4} />
            {q.type === 'MATCH' ? <MatchQ key={qz.i} q={q} onDone={onAnswer} playSfx={playSfx} /> : q.type === 'ORDER' ? <OrderQ key={qz.i} q={q} lc={lc} onDone={onAnswer} playSfx={playSfx} /> : <PickQ key={qz.i} q={q} lc={lc} onDone={onAnswer} playSfx={playSfx} />}</div>; };
    return <div className="space-y-2">
        <div className="border border-cyan-900/60 bg-black/40 p-2.5 space-y-1.5">
            <p className="text-[10px] font-black text-cyan-300 uppercase flex justify-between gap-2"><span>📐 Ngữ pháp · {ep.title}</span>{!loaded && <span className="text-zinc-500 normal-case animate-pulse">tải {loadN}/{stems.length} bài…</span>}</p>
            <Bar pct={T0 ? D0 / T0 * 100 : 0} color="#22d3ee" h={7} label="Điểm ngữ pháp đã nắm" right={D0 + '/' + T0 + ' điểm · ' + rows.filter(r => r.t && r.d >= r.t).length + '/' + rows.length + ' bài'} />
            <p className="text-[9px] text-zinc-500">{sy.state === 'error' ? '⚠ Chưa lưu lên Firestore — bấm ☁ ở đầu trang để thử lại.' : '☁ Đã nắm & lời AI giải thích tự đồng bộ giữa điện thoại và máy tính.'}</p></div>
        <div className="grid grid-cols-3 gap-1">{[['pick', '📚 Chọn bài'], ['quiz', '🎮 Luyện'], ['sum', '📊 Tổng kết']].map(([k, n]) => <button key={k} onClick={() => { setTab(k); playSfx && playSfx('TAB'); }} aria-pressed={tab === k} className={'py-2 min-h-[40px] text-[11px] font-black border ' + (tab === k ? 'bg-cyan-600 text-black border-cyan-400' : 'border-zinc-700 text-zinc-400')}>{n}</button>)}</div>
        {tab !== 'quiz' && <button disabled={!next} onClick={() => { setSel(next.s); setTab('pick'); playSfx && playSfx('CLICK'); }} className={'w-full py-3 min-h-[48px] text-[11px] font-black ' + (next ? 'bg-blue-600 text-white' : 'border border-emerald-700 text-emerald-300')}>{next ? '▶ HỌC NGỮ PHÁP: ' + next.s.toUpperCase() + ' (' + (next.t - next.d) + ' ĐIỂM)' : '🏆 ĐÃ NẮM HẾT NGỮ PHÁP ĐÃ NẠP'}</button>}
        {tab === 'pick' && <>
            <div className="grid grid-cols-3 gap-1">{rows.map(r => { const on = sel === r.s, full = r.t > 0 && r.d >= r.t;
                return <button key={r.s} onClick={() => { setSel(on ? '' : r.s); playSfx && playSfx('CLICK'); }} aria-pressed={on} className={'text-left border p-1.5 min-w-0 space-y-0.5 ' + (on ? 'border-yellow-400 bg-yellow-950/20' : 'border-blue-900/70 bg-black/50')}>
                    <p className="flex justify-between gap-1 text-[11px] font-black text-white"><span className="truncate">{r.s}</span><span className="text-emerald-400">{full ? '✓' : ''}</span></p>
                    <p className="text-[10px] text-zinc-400">{r.t} điểm · nắm {r.d}</p>
                    <SegBar sb={[Math.max(0, r.t - r.d), 0, 0, r.d]} total={r.t} h={3} /></button>; })}</div>
            {sel && <div className="border-t border-yellow-700/50 pt-2 space-y-2">
                <div className="grid grid-cols-2 gap-1"><button onClick={() => openInPath(sel)} className="min-h-[44px] border border-emerald-600 text-emerald-300 text-[10px] font-black">📖 MỞ BÀI TRONG ĐẠI LỘ</button>
                    {selPts && selPts.length > 0 && <button onClick={() => allDone(sel, doneN(sel) < selPts.length)} className="min-h-[44px] border border-cyan-600 text-cyan-300 text-[10px] font-black">{doneN(sel) < selPts.length ? '✅ NẮM HẾT BÀI NÀY' : '↺ ĐẶT LẠI CHƯA NẮM'}</button>}
                    {selPts && selPts.length > 0 && <button disabled={!!enrBusy} onClick={() => enrich(sel)} className="min-h-[44px] border border-fuchsia-600 text-fuchsia-300 text-[10px] font-black disabled:opacity-50">{enrBusy === sel ? '🤖 ĐANG BỔ SUNG...' : '🤖 AI BỔ SUNG NGHĨA & VÍ DỤ'}</button>}
                    {selPts && selPts.length > 0 && <button onClick={() => { setScope('sel'); setTab('quiz'); }} className="min-h-[44px] bg-yellow-500 text-black text-[10px] font-black">🎮 LUYỆN QUIZ BÀI NÀY</button>}</div>
                {!pts[sel] && <p className="text-[11px] text-cyan-300 animate-pulse">Đang tải ngữ pháp của bài…</p>}
                {selPts && selPts.length === 0 && <p className="text-[11px] text-zinc-500 text-center py-3">Bài này chưa có điểm ngữ pháp riêng (có thể đã gộp vào bài trước vì trùng). Bấm “Mở bài trong Đại Lộ” để xem ảnh trang sách.</p>}
                {msg && <p className="text-[10px] text-orange-300" role="status">{msg}</p>}
                {(selPts || []).map((g, i) => { const id = 'X|' + keyOf(ck, g), ok = isDone(g), aiTxt = SRS.gramAiGet(id);
                    return <div key={id} className={'border p-2 space-y-1 ' + (ok ? 'border-emerald-700 bg-emerald-950/10' : 'border-zinc-700 bg-zinc-900/60')}>
                        <p className="text-xs font-black text-white break-words">{i + 1}. {g.title}</p>
                        {g.pattern && <p className="text-[12px] text-yellow-200 bg-yellow-950/30 border border-yellow-800/60 px-2 py-1 font-black break-words">📐 {g.pattern}</p>}
                        {g.note && <p className="text-[11px] text-zinc-300 leading-relaxed break-words whitespace-pre-line">{g.note}</p>}
                        {g.also && g.also.length > 0 && <p className="text-[9px] text-zinc-500">↪ Cũng xuất hiện ở: {g.also.join(', ')} (đã gộp, không lặp)</p>}
                        {(g.exd && g.exd.length ? g.exd : g.examples.map(x => ({ zh: x, py: '', vi: '' }))).map((d, k) => <div key={k} className="border-l-2 border-emerald-800 pl-2"><p className="text-[12px] text-emerald-300 break-words">• {d.zh} {ttsOk() && <button onClick={() => ttsSpeak(d.zh, lc, {})} aria-label="Nghe câu" className="ml-1 px-1.5 border border-cyan-800 text-cyan-300 text-[10px]">🔊</button>}</p>{d.py && <p className="text-[10px] text-zinc-400 break-words">{d.py}</p>}{d.vi && <p className="text-[11px] text-zinc-200 break-words">{d.vi}</p>}</div>)}
                        {aiTxt && <div className="border border-fuchsia-800 bg-fuchsia-950/20 p-1.5"><p className="text-[9px] text-fuchsia-300 font-black uppercase">🤖 AI giải thích</p><p className="text-[11px] text-zinc-100 whitespace-pre-line leading-relaxed break-words">{aiTxt}</p></div>}
                        <div className="grid grid-cols-2 gap-1 pt-0.5">
                            <button disabled={!!aiBusy} onClick={() => explain(g)} className="min-h-[40px] text-[10px] font-black border border-fuchsia-600 text-fuchsia-300 disabled:opacity-50">{aiBusy === id ? '🤖 ĐANG VIẾT...' : aiTxt ? '🔄 GIẢI THÍCH LẠI' : '🤖 AI GIẢI THÍCH'}</button>
                            <button onClick={() => toggle(g)} aria-pressed={ok} className={'min-h-[40px] text-[10px] font-black border ' + (ok ? 'bg-emerald-600 text-black border-emerald-400' : 'border-zinc-600 text-zinc-300')}>{ok ? '✅ ĐÃ NẮM · bấm để bỏ' : '📌 CHƯA NẮM · bấm khi đã hiểu'}</button></div>
                    </div>; })}
            </div>}
        </>}
        {tab === 'quiz' && <div className="space-y-2">
            {!qz && <div className="border border-zinc-800 bg-black/40 p-2.5 space-y-2">
                <p className="text-[11px] text-zinc-300 leading-relaxed">Luyện bằng cách <b className="text-yellow-300">làm</b>: ghép điểm ngữ pháp với câu, tự sắp xếp các từ thành câu đúng, chọn câu đúng trật tự — dễ nhớ cấu trúc hơn chỉ đọc.</p>
                <p className="text-[10px] font-black text-cyan-300 uppercase">Dạng bài</p><div className="grid grid-cols-2 gap-1">{KINDS.map(([k, n]) => <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={'min-h-[44px] text-[11px] font-black border ' + (kind === k ? 'bg-yellow-500 text-black border-yellow-400' : 'border-zinc-700 text-zinc-300')}>{n}</button>)}</div>
                <p className="text-[10px] font-black text-cyan-300 uppercase">Phạm vi</p><div className="grid grid-cols-3 gap-1">{SCOPES.map(([k, n]) => <button key={k} onClick={() => setScope(k)} aria-pressed={scope === k} className={'min-h-[44px] text-[10px] font-black border ' + (scope === k ? 'bg-cyan-600 text-black border-cyan-400' : 'border-zinc-700 text-zinc-300')}>{n}{k === 'sel' && sel ? ' · ' + sel : ''}</button>)}</div>
                <button onClick={() => startQuiz()} className="w-full min-h-[48px] bg-blue-600 text-white text-[11px] font-black">▶ BẮT ĐẦU LUYỆN</button>
                {qMsg && <p className="text-[10px] text-orange-300" role="status">{qMsg}</p>}</div>}
            {qz && QView()}
            {qz && qMsg && <p className="text-[10px] text-emerald-300" role="status">{qMsg}</p>}
        </div>}
        {tab === 'sum' && <div className="space-y-1.5"><div className="overflow-x-auto"><table className="w-full text-[10px] text-left border-collapse min-w-[260px]">
            <thead><tr className="text-zinc-500 uppercase border-b border-zinc-700"><th className="py-1 pr-1">Bài</th><th className="px-1 text-right">Điểm</th><th className="px-1 text-right text-emerald-400">Nắm</th><th className="px-1 text-right">%</th><th className="pl-1">Mức</th></tr></thead>
            <tbody>{rows.map(r => { const p = r.t ? Math.round(r.d / r.t * 100) : 0, lv = p >= 100 ? ['Đã nắm', 'text-emerald-400'] : p >= 50 ? ['Khá', 'text-cyan-300'] : p > 0 ? ['Đang học', 'text-amber-300'] : ['Chưa học', 'text-zinc-400'];
                return <tr key={r.s} onClick={() => { setSel(r.s); setTab('pick'); }} className="border-b border-zinc-800/80 cursor-pointer active:bg-zinc-800/60"><td className="py-1.5 pr-1 font-black text-white">{r.s}</td><td className="px-1 text-right text-zinc-300">{r.t}</td><td className="px-1 text-right text-emerald-300">{r.d}</td><td className="px-1 text-right text-zinc-300">{p}%</td><td className={'pl-1 font-black whitespace-nowrap ' + lv[1]}>{lv[0]}</td></tr>; })}</tbody>
            <tfoot><tr className="font-black text-white"><td className="py-1.5">Tổng</td><td className="px-1 text-right">{T0}</td><td className="px-1 text-right">{D0}</td><td className="px-1 text-right">{T0 ? Math.round(D0 / T0 * 100) : 0}%</td><td /></tr></tfoot></table></div>
            <p className="text-[9px] text-zinc-500">{loaded ? 'Số điểm đã khử trùng lặp (điểm lặp giữa các phần/bài được gộp một lần).' : 'Đang tải đầy đủ nội dung các bài — số điểm có thể thay đổi nhẹ khi tải xong.'} Đánh dấu “đã nắm” đồng bộ Firestore.</p></div>}
    </div>;
}
