// Đề lớn (PART / Passage / Question) lưu trên máy, chia mỗi PART thành 1 Ải. Ải nào mở mới nhờ AI giải ải đó.
import { solveExam, buildExams } from '../../lib/examParse.js';
const { useState, useEffect } = React;

const KEY = (uid) => 'tkbc_units_' + uid;
// Đề lớn lặp rất nhiều chữ (đoạn văn, đáp án) nên nén bằng LZString trước khi lưu: nhỏ hơn nhiều lần, chứa được nhiều Unit hơn trong bộ nhớ trình duyệt. Đọc được cả dữ liệu cũ chưa nén.
const LZ = () => (typeof window !== 'undefined' && window.LZString) || (typeof LZString !== 'undefined' ? LZString : null);
export const loadUnits = (uid) => {
    try { const raw = localStorage.getItem(KEY(uid)); if (!raw) return []; const lz = LZ(); return JSON.parse(raw.startsWith('lz:') ? (lz ? lz.decompressFromUTF16(raw.slice(3)) : '[]') : raw) || []; } catch (e) { return []; }
};
export function saveUnits(uid, units) {
    const json = JSON.stringify(units), lz = LZ();
    localStorage.setItem(KEY(uid), lz ? 'lz:' + lz.compressToUTF16(json) : json);
    window.dispatchEvent(new Event('tkbc-units'));
}
export function addUnit(uid, name, parts) { saveUnits(uid, [...loadUnits(uid).filter(u => u.name !== name), { name, gates: parts.map(p => ({ part: p, done: null })) }]); }

export function UnitGates({ uid, apiKey, onStart }) {
    const [mode, setMode] = useState('exam'), [units, setUnits] = useState(() => loadUnits(uid)), [open, setOpen] = useState(''), [busy, setBusy] = useState('');
    useEffect(() => { const f = () => setUnits(loadUnits(uid)); f(); window.addEventListener('tkbc-units', f); return () => window.removeEventListener('tkbc-units', f); }, [uid]);
    const enter = async (name, i) => {
        if (busy) return;
        const gate = (loadUnits(uid).find(u => u.name === name) || { gates: [] }).gates[i]; if (!gate) return;
        let qs = gate.done;
        const needGram = /GRAMMAR|NGỮ PHÁP/i.test(gate.part.title) && !!qs && !qs.some(q => q.gram); // đã giải từ bản cũ, chưa có cấu trúc
        // Ải còn câu chưa giải (lần trước lỗi giữa chừng) thì giải lại.
        if (!qs || needGram || qs.length < gate.part.questions.length) {
            if (!apiKey) return alert('Hãy nhập API Key Gemini (mục HỌC QUA VIDEO TIÊN ÂM) để AI giải đáp án ải này.');
            setBusy(name + i);
            const r = await solveExam(apiKey, [gate.part]).catch(e => ({ sets: [], error: e }));
            setBusy('');
            const got = (r.sets[0] && r.sets[0].questions) || [];
            if (got.length > (qs || []).length || (needGram && got.length === qs.length)) {
                qs = got;
                try { saveUnits(uid, loadUnits(uid).map(u => u.name !== name ? u : { ...u, gates: u.gates.map((g, j) => j === i ? { ...g, done: got } : g) })); } catch (e) { /* bộ nhớ đầy: vẫn làm bài lượt này */ }
            }
            if (!qs || !qs.length) return alert('Chưa giải được ải này: ' + ((r.error && r.error.message) || 'AI không trả lời') + '. Bấm lại để thử.');
        }
        start(qs, name, 'G' + i);
    };
    // Mở quiz và nhận điểm khi làm xong (điểm cao nhất + số lần làm, lưu trên máy).
    const start = (qs, name, key) => {
        window.__tkOnQuizDone = ({ correct, total }) => { try { saveUnits(uid, loadUnits(uid).map(u => { if (u.name !== name) return u; const o = (u.scores || {})[key] || { b: 0, t: total, n: 0 }; return { ...u, scores: { ...(u.scores || {}), [key]: { b: Math.max(o.b / o.t > correct / total ? o.b : correct, 0), t: o.b / o.t > correct / total ? o.t : total, n: o.n + 1 } } }; })); } catch (e) { /* bộ nhớ đầy */ } };
        onStart(qs);
    };
    const mark = (u, key) => { const s = (u.scores || {})[key]; return s ? '🏅 ' + s.b + '/' + s.t + ' · ' + s.n + ' lần' : ''; };
    // Chế độ chọn đề: mỗi đề 10 câu từ vựng + phần còn lại chia đều; chỉ giải câu của đề được chọn.
    const enterExam = async (name, k) => {
        if (busy) return;
        const unit = loadUnits(uid).find(u => u.name === name); if (!unit) return;
        const parts = buildExams(unit.gates.map(g => g.part), 10)[k], total = parts.reduce((n, x) => n + x.questions.length, 0);
        let qs = (unit.exams || {})[k];
        if (!qs || qs.length < total) {
            if (!apiKey) return alert('Hãy nhập API Key Gemini (mục HỌC QUA VIDEO TIÊN ÂM) để AI giải đáp án đề này.');
            setBusy(name + 'E' + k);
            const r = await solveExam(apiKey, parts).catch(e => ({ sets: [], error: e }));
            setBusy('');
            const got = r.sets.flatMap(x => x.questions);
            if (got.length > (qs || []).length) { qs = got; try { saveUnits(uid, loadUnits(uid).map(u => u.name !== name ? u : { ...u, exams: { ...(u.exams || {}), [k]: got } })); } catch (e) {} }
            if (!qs || !qs.length) return alert('Chưa giải được đề này: ' + ((r.error && r.error.message) || 'AI không trả lời') + '. Bấm lại để thử.');
        }
        start(qs, name, 'E' + k);
    };
    if (!units.length) return null;
    return (
        <div className="border border-emerald-700 bg-zinc-900/80 p-3 space-y-2 mb-3">
            <div className="flex items-center gap-1"><p className="flex-1 text-[11px] font-black text-emerald-400 uppercase">🏯 Đề chia ải (lưu trên máy này)</p>
                <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ tkbc: 1, units: loadUnits(uid) })], { type: 'application/json' })); a.download = 'de-chia-ai-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }} className="border border-zinc-700 text-zinc-300 px-3 min-h-[36px] text-[10px] font-black">⬇ Sao lưu</button>
                <label className="border border-zinc-700 text-zinc-300 px-3 min-h-[36px] flex items-center text-[10px] font-black cursor-pointer">⬆ Khôi phục<input type="file" accept=".json,application/json" className="hidden" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.units)) throw new Error('Không phải file sao lưu của app'); const keep = loadUnits(uid).filter(x => !d.units.some(n => n.name === x.name)); saveUnits(uid, [...keep, ...d.units]); alert('Đã khôi phục ' + d.units.length + ' đề.'); } catch (err) { alert('Không khôi phục được: ' + err.message); } }} /></label></div>
            {units.map(u => <div key={u.name} className="border border-zinc-800">
                <div className="flex"><button onClick={() => setOpen(open === u.name ? '' : u.name)} aria-expanded={open === u.name} className="flex-1 min-w-0 text-left px-3 py-3 text-xs font-bold text-white break-words">{open === u.name ? '▼' : '▶'} {u.name} · {Object.keys(u.scores || {}).filter(k => k[0] === 'E').length}/{buildExams(u.gates.map(g => g.part), 10).length} đề đã làm</button>
                    <button onClick={() => { if (window.confirm('Xoá đề "' + u.name + '"?')) saveUnits(uid, loadUnits(uid).filter(x => x.name !== u.name)); }} className="px-3 text-[11px] text-red-400 border-l border-zinc-800" aria-label="Xoá đề">🗑</button></div>
                {open === u.name && <div className="grid grid-cols-2 gap-1 p-1 pb-0">{[['exam', '📝 Chọn đề'], ['part', '⚔ Theo phần']].map(([k, n]) => <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} className={'py-2 text-[11px] font-black border ' + (mode === k ? 'bg-emerald-600 text-black border-emerald-400' : 'border-zinc-700 text-zinc-400')}>{n}</button>)}</div>}
                {open === u.name && mode === 'exam' && (() => { const next = buildExams(u.gates.map(g => g.part), 10).findIndex((_, k) => !(u.scores || {})['E' + k]); return next >= 0 && <button disabled={!!busy} onClick={() => enterExam(u.name, next)} className="mx-1 mt-1 w-[calc(100%-8px)] bg-yellow-500 text-black py-3 text-[11px] font-black uppercase disabled:opacity-50">▶ Làm đề tiếp theo (Đề {next + 1})</button>; })()}
                {open === u.name && mode === 'exam' && <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-1">{buildExams(u.gates.map(g => g.part), 10).map((parts, k) => { const n = parts.reduce((a, x) => a + x.questions.length, 0), done = (u.exams || {})[k]; return <button key={k} disabled={!!busy} onClick={() => enterExam(u.name, k)} className="border border-cyan-800 bg-black/60 p-2 text-left disabled:opacity-50">
                    <span className="block text-[11px] font-black text-white">📝 Đề {k + 1}</span><span className="block text-[10px] text-zinc-400">{parts.map(x => x.questions.length).join(' · ')}</span>
                    <span className="block text-[10px] text-yellow-500">{busy === u.name + 'E' + k ? '⏳ AI đang giải...' : n + ' câu' + (done && done.length >= n ? ' · đã giải ✓' : '')}</span><span className="block text-[10px] text-emerald-400">{mark(u, 'E' + k)}</span></button>; })}</div>}
                {open === u.name && mode === 'part' && <div className="grid grid-cols-2 gap-1 p-1">{u.gates.map((g, i) => <button key={i} disabled={!!busy} onClick={() => enter(u.name, i)} className="border border-emerald-800 bg-black/60 p-2 text-left disabled:opacity-50">
                    <span className="block text-[11px] font-black text-white">⚔ Ải {i + 1}</span><span className="block text-[10px] text-zinc-400 break-words">{g.part.title.replace(/^(PART|PHẦN)\s+\S+\s*[—–-]?\s*/, '').replace(/\(.*$/, '')}</span>
                    <span className="block text-[10px] text-yellow-500">{busy === u.name + i ? '⏳ AI đang giải...' : g.part.questions.length + ' câu' + (g.done ? ' · đã giải ' + g.done.length : '')}</span><span className="block text-[10px] text-emerald-400">{mark(u, 'G' + i)}</span></button>)}</div>}
            </div>)}
        </div>
    );
}
