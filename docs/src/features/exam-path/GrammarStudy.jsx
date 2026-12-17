// 📐 HỌC NGỮ PHÁP (tab trong AI Sư Phụ) — nối thẳng với Đại Lộ (Tu Luyện Chi Lộ):
// lấy các điểm ngữ pháp của từng bài giáo trình đã nạp, học theo ô bài (lưới gọn), đánh dấu "đã nắm", nhờ AI giải thích thêm,
// và mở đúng bài đó trong khung Tu Luyện (ảnh trang sách + audio) khi cần đối chiếu.
import { geminiGenerateContent, GeminiPool } from '../../lib/gemini.js';
import { speak as ttsSpeak, ttsOk } from '../../lib/tts.js';
import { langCodeOf } from '../../lib/srsTyping.js';
const { useState, useEffect, useRef } = React;

const stemOf = n => String(n.title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
const cntG = n => { const l = n.lesson || {}; return (l.counts && l.counts.g != null) ? l.counts.g : (l.gram ? l.gram.length : (l.grammar ? l.grammar.length : 0)); };
// Chuẩn hoá điểm ngữ pháp của nhiều dạng dữ liệu: {title,note,examples} (sách scan) hoặc chuỗi (AI soạn).
export const normGrammar = (lesson) => { const l = lesson || {};
    if (Array.isArray(l.gram) && l.gram.length) return l.gram.map(g => ({ title: String(g.title || '').trim(), note: String(g.note || '').trim(), examples: (g.examples || []).map(x => String(x)) })).filter(g => g.title || g.note);
    return (l.grammar || []).map(s => { const t = String(s || '').trim(); const i = t.search(/[:：—–]/); return i > 0 && i < 60 ? { title: t.slice(0, i).trim(), note: t.slice(i + 1).trim(), examples: [] } : { title: t, note: '', examples: [] }; }).filter(g => g.title); };
export const pointId = (stem, g, i) => stem + '#' + i + ':' + String(g.title).slice(0, 24);
const DONE_KEY = uid => 'tkbc_gram_v1_' + uid;
const loadMap = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
const AI_KEY = 'tkbc_gram_ai_v1';
const loadAi = () => loadMap(AI_KEY);
const saveAi = (o) => { try { const ks = Object.keys(o); if (ks.length > 80) ks.slice(0, ks.length - 80).forEach(k => delete o[k]); localStorage.setItem(AI_KEY, JSON.stringify(o)); } catch (e) {} };

export function GrammarStudy({ user, exampath, playSfx, Bar, SegBar }) {
    const ep = user.examPath, uid = user.uid;
    const nodes = ((ep && ep.nodes) || []).filter(n => n.type === 'lesson' && n.lesson);
    const stems = []; const by = {}; nodes.forEach(n => { const s = stemOf(n); if (!by[s]) { by[s] = []; stems.push(s); } by[s].push(n); });
    const ck = (ep && ep.contentKey) || (ep && ep.title) || 'ep';
    const key = DONE_KEY(uid) + '_' + ck;
    const [done, setDone] = useState(() => loadMap(key)), [sel, setSel] = useState(''), [tab, setTab] = useState('pick'), [pts, setPts] = useState({}), [busy, setBusy] = useState(''), [ai, setAi] = useState(loadAi), [aiBusy, setAiBusy] = useState(''), [msg, setMsg] = useState('');
    useEffect(() => { setDone(loadMap(key)); }, [key]);
    const persist = (m) => { setDone(m); try { localStorage.setItem(key, JSON.stringify(m)); } catch (e) {} };
    const lc = langCodeOf((ep && ep.lang) || 'Tiếng Trung');
    const hydrate = async (stem) => { if (pts[stem] || busy === stem) return; setBusy(stem);
        try { const ls = await Promise.all(by[stem].map(n => exampath.hydrateLesson(n).catch(() => n.lesson || {})));
            const seen = new Set(), list = []; ls.forEach(l => normGrammar(l).forEach(g => { const k = g.title + '|' + g.note.slice(0, 30); if (!seen.has(k)) { seen.add(k); list.push(g); } }));
            setPts(o => ({ ...o, [stem]: list })); } catch (e) { setPts(o => ({ ...o, [stem]: [] })); }
        setBusy(''); };
    useEffect(() => { if (sel) hydrate(sel); }, [sel]);
    const total = stem => pts[stem] ? pts[stem].length : by[stem].reduce((a, n) => a + cntG(n), 0);
    const doneN = stem => Object.keys(done).filter(k => k.indexOf(stem + '#') === 0 && done[k]).length;
    const rows = stems.map(s => ({ s, t: total(s), d: Math.min(doneN(s), total(s) || 1e9) })).filter(r => r.t > 0 || r.s === sel);
    const T0 = rows.reduce((a, r) => a + r.t, 0), D0 = rows.reduce((a, r) => a + r.d, 0);
    const next = rows.find(r => r.d < r.t);
    const toggle = (stem, g, i) => { const id = pointId(stem, g, i), m = { ...done }; if (m[id]) delete m[id]; else m[id] = 1; persist(m); playSfx && playSfx(m[id] ? 'SUCCESS' : 'CLICK'); };
    const allDone = (stem, on) => { const m = { ...done }; (pts[stem] || []).forEach((g, i) => { const id = pointId(stem, g, i); if (on) m[id] = 1; else delete m[id]; }); persist(m); playSfx && playSfx(on ? 'REWARD' : 'CLICK'); };
    const openInPath = (stem) => { try { window.__tkStudyView = 'text'; } catch (e) {} exampath.setExamPathStudyNode(by[stem][0]); };
    const explain = async (stem, g, i) => { const id = pointId(stem, g, i); if (aiBusy) return; setMsg('');
        const k = (() => { try { return localStorage.getItem('geminiApiKey') || ''; } catch (e) { return ''; } })();
        if (!GeminiPool.list(k).length) { playSfx && playSfx('DENY'); return setMsg('Cần API Key Gemini (miễn phí): nhập ở Hồ Sơ → 🔑 API Key Gemini.'); }
        setAiBusy(id);
        try { const prompt = 'Bạn là giáo viên ' + ((ep && ep.lang) || 'ngoại ngữ') + ' cho người Việt. Giải thích ngắn gọn điểm ngữ pháp sau bằng TIẾNG VIỆT (tối đa 4 dòng: cấu trúc, cách dùng, lỗi hay gặp), rồi đưa ĐÚNG 2 câu ví dụ mới, mỗi câu kèm phiên âm (nếu có) và nghĩa tiếng Việt. Không dùng markdown, không mở đầu dài dòng.\nĐiểm ngữ pháp: ' + g.title + (g.note ? '\nGhi chú trong giáo trình: ' + g.note : '') + (g.examples.length ? '\nVí dụ trong sách: ' + g.examples.slice(0, 2).join(' | ') : '');
            const data = await geminiGenerateContent(k, [{ text: prompt }]);
            const txt = String(data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '').replace(/[*#`]/g, '').trim().slice(0, 1200);
            if (!txt) { playSfx && playSfx('WRONG'); setMsg('AI chưa trả lời được, bấm thử lại nhé.'); } else { const o = { ...ai, [id]: txt }; setAi(o); saveAi(o); playSfx && playSfx('MAGIC'); }
        } catch (e) { playSfx && playSfx('ERROR'); setMsg('AI đang bận hoặc lỗi: ' + String((e && e.message) || '').slice(0, 80)); }
        setAiBusy(''); };
    if (!ep || !ep.active || !stems.length) return <div className="border border-zinc-800 bg-black/40 p-4 text-center space-y-2"><p className="text-sm font-black text-cyan-300">📐 Học ngữ pháp</p>
        <p className="text-[11px] text-zinc-400 leading-relaxed">Chưa có bài giáo trình nào trong Đại Lộ. Vào <b className="text-emerald-300">Tu Luyện Chi Lộ</b>, tải giáo trình (VD: HSK 3 bản 3.0) để tạo lộ trình — các điểm ngữ pháp của từng bài sẽ hiện ở đây để bạn học và đánh dấu “đã nắm”.</p></div>;
    const selPts = sel ? pts[sel] : null;
    return <div className="space-y-2">
        <div className="border border-cyan-900/60 bg-black/40 p-2.5 space-y-1.5">
            <p className="text-[10px] font-black text-cyan-300 uppercase">📐 Ngữ pháp · {ep.title}</p>
            <Bar pct={T0 ? D0 / T0 * 100 : 0} color="#22d3ee" h={7} label="Điểm ngữ pháp đã nắm" right={D0 + '/' + T0 + ' điểm · ' + rows.filter(r => r.t && r.d >= r.t).length + '/' + rows.length + ' bài'} /></div>
        <div className="grid grid-cols-2 gap-1">{[['pick', '📚 Chọn bài'], ['sum', '📊 Tổng kết']].map(([k, n]) => <button key={k} onClick={() => { setTab(k); playSfx && playSfx('TAB'); }} aria-pressed={tab === k} className={'py-2 min-h-[40px] text-[11px] font-black border ' + (tab === k ? 'bg-cyan-600 text-black border-cyan-400' : 'border-zinc-700 text-zinc-400')}>{n}</button>)}</div>
        <button disabled={!next} onClick={() => { setSel(next.s); setTab('pick'); playSfx && playSfx('CLICK'); }} className={'w-full py-3 min-h-[48px] text-[11px] font-black ' + (next ? 'bg-blue-600 text-white' : 'border border-emerald-700 text-emerald-300')}>{next ? '▶ HỌC NGỮ PHÁP: ' + next.s.toUpperCase() + ' (' + (next.t - next.d) + ' ĐIỂM)' : '🏆 ĐÃ NẮM HẾT NGỮ PHÁP ĐÃ NẠP'}</button>
        {tab === 'pick' && <>
            <div className="grid grid-cols-3 gap-1">{rows.map(r => { const on = sel === r.s, full = r.t > 0 && r.d >= r.t;
                return <button key={r.s} onClick={() => { setSel(on ? '' : r.s); playSfx && playSfx('CLICK'); }} aria-pressed={on} className={'text-left border p-1.5 min-w-0 space-y-0.5 ' + (on ? 'border-yellow-400 bg-yellow-950/20' : 'border-blue-900/70 bg-black/50')}>
                    <p className="flex justify-between gap-1 text-[11px] font-black text-white"><span className="truncate">{r.s}</span><span className="text-emerald-400">{full ? '✓' : ''}</span></p>
                    <p className="text-[10px] text-zinc-400">{r.t} điểm · nắm {r.d}</p>
                    <SegBar sb={[Math.max(0, r.t - r.d), 0, 0, r.d]} total={r.t} h={3} /></button>; })}</div>
            {sel && <div className="border-t border-yellow-700/50 pt-2 space-y-2">
                <div className="flex gap-1"><button onClick={() => openInPath(sel)} className="flex-1 min-h-[44px] border border-emerald-600 text-emerald-300 text-[10px] font-black">📖 MỞ BÀI TRONG ĐẠI LỘ</button>
                    {selPts && selPts.length > 0 && <button onClick={() => allDone(sel, doneN(sel) < selPts.length)} className="flex-1 min-h-[44px] border border-cyan-600 text-cyan-300 text-[10px] font-black">{doneN(sel) < selPts.length ? '✅ NẮM HẾT BÀI NÀY' : '↺ ĐẶT LẠI CHƯA NẮM'}</button>}</div>
                {busy === sel && <p className="text-[11px] text-cyan-300 animate-pulse">Đang tải ngữ pháp của bài…</p>}
                {selPts && selPts.length === 0 && <p className="text-[11px] text-zinc-500 text-center py-3">Bài này chưa nhận diện được điểm ngữ pháp. Bấm “Mở bài trong Đại Lộ” để xem ảnh trang sách.</p>}
                {msg && <p className="text-[10px] text-orange-300" role="status">{msg}</p>}
                {(selPts || []).map((g, i) => { const id = pointId(sel, g, i), ok = !!done[id];
                    return <div key={id} className={'border p-2 space-y-1 ' + (ok ? 'border-emerald-700 bg-emerald-950/10' : 'border-zinc-700 bg-zinc-900/60')}>
                        <p className="text-xs font-black text-white break-words">{i + 1}. {g.title}</p>
                        {g.note && <p className="text-[11px] text-zinc-300 leading-relaxed break-words">{g.note}</p>}
                        {g.examples.map((x, k) => <p key={k} className="text-[11px] text-emerald-300 break-words">• {x} {ttsOk() && <button onClick={() => ttsSpeak(x, lc, {})} aria-label="Nghe câu" className="ml-1 px-1.5 border border-cyan-800 text-cyan-300 text-[10px]">🔊</button>}</p>)}
                        {ai[id] && <div className="border border-fuchsia-800 bg-fuchsia-950/20 p-1.5"><p className="text-[9px] text-fuchsia-300 font-black uppercase">🤖 AI giải thích</p><p className="text-[11px] text-zinc-100 whitespace-pre-line leading-relaxed break-words">{ai[id]}</p></div>}
                        <div className="grid grid-cols-2 gap-1 pt-0.5">
                            <button disabled={!!aiBusy} onClick={() => explain(sel, g, i)} className="min-h-[40px] text-[10px] font-black border border-fuchsia-600 text-fuchsia-300 disabled:opacity-50">{aiBusy === id ? '🤖 ĐANG VIẾT...' : ai[id] ? '🔄 GIẢI THÍCH LẠI' : '🤖 AI GIẢI THÍCH'}</button>
                            <button onClick={() => toggle(sel, g, i)} aria-pressed={ok} className={'min-h-[40px] text-[10px] font-black border ' + (ok ? 'bg-emerald-600 text-black border-emerald-400' : 'border-zinc-600 text-zinc-300')}>{ok ? '✅ ĐÃ NẮM · bấm để bỏ' : '📌 CHƯA NẮM · bấm khi đã hiểu'}</button></div>
                    </div>; })}
            </div>}
        </>}
        {tab === 'sum' && <div className="space-y-1.5"><div className="overflow-x-auto"><table className="w-full text-[10px] text-left border-collapse min-w-[260px]">
            <thead><tr className="text-zinc-500 uppercase border-b border-zinc-700"><th className="py-1 pr-1">Bài</th><th className="px-1 text-right">Điểm</th><th className="px-1 text-right text-emerald-400">Nắm</th><th className="px-1 text-right">%</th><th className="pl-1">Mức</th></tr></thead>
            <tbody>{rows.map(r => { const p = r.t ? Math.round(r.d / r.t * 100) : 0, lv = p >= 100 ? ['Đã nắm', 'text-emerald-400'] : p >= 50 ? ['Khá', 'text-cyan-300'] : p > 0 ? ['Đang học', 'text-amber-300'] : ['Chưa học', 'text-zinc-400'];
                return <tr key={r.s} onClick={() => { setSel(r.s); setTab('pick'); }} className="border-b border-zinc-800/80 cursor-pointer active:bg-zinc-800/60"><td className="py-1.5 pr-1 font-black text-white">{r.s}</td><td className="px-1 text-right text-zinc-300">{r.t}</td><td className="px-1 text-right text-emerald-300">{r.d}</td><td className="px-1 text-right text-zinc-300">{p}%</td><td className={'pl-1 font-black whitespace-nowrap ' + lv[1]}>{lv[0]}</td></tr>; })}</tbody>
            <tfoot><tr className="font-black text-white"><td className="py-1.5">Tổng</td><td className="px-1 text-right">{T0}</td><td className="px-1 text-right">{D0}</td><td className="px-1 text-right">{T0 ? Math.round(D0 / T0 * 100) : 0}%</td><td /></tr></tfoot></table></div>
            <p className="text-[9px] text-zinc-500">Số điểm của bài chưa mở được tính theo dữ liệu Đại Lộ; mở bài để tải đầy đủ. Đánh dấu “đã nắm” lưu trên máy này.</p></div>}
    </div>;
}
