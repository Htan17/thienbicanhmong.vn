// Đề lớn (PART / Passage / Question) lưu trên máy, chia mỗi PART thành 1 Ải. Ải nào mở mới nhờ AI giải ải đó.
import { solveExam } from '../../lib/examParse.js';
const { useState, useEffect } = React;

const KEY = (uid) => 'tkbc_units_' + uid;
export const loadUnits = (uid) => { try { return JSON.parse(localStorage.getItem(KEY(uid))) || []; } catch (e) { return []; } };
export function saveUnits(uid, units) { localStorage.setItem(KEY(uid), JSON.stringify(units)); window.dispatchEvent(new Event('tkbc-units')); }
export function addUnit(uid, name, parts) { saveUnits(uid, [...loadUnits(uid).filter(u => u.name !== name), { name, gates: parts.map(p => ({ part: p, done: null })) }]); }

export function UnitGates({ uid, apiKey, onStart }) {
    const [units, setUnits] = useState(() => loadUnits(uid)), [open, setOpen] = useState(''), [busy, setBusy] = useState('');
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
        onStart(qs);
    };
    if (!units.length) return null;
    return (
        <div className="border border-emerald-700 bg-zinc-900/80 p-3 space-y-2 mb-3">
            <p className="text-[11px] font-black text-emerald-400 uppercase">🏯 Đề chia ải (lưu trên máy này)</p>
            {units.map(u => <div key={u.name} className="border border-zinc-800">
                <div className="flex"><button onClick={() => setOpen(open === u.name ? '' : u.name)} aria-expanded={open === u.name} className="flex-1 min-w-0 text-left px-3 py-3 text-xs font-bold text-white break-words">{open === u.name ? '▼' : '▶'} {u.name} · {u.gates.length} ải</button>
                    <button onClick={() => { if (window.confirm('Xoá đề "' + u.name + '"?')) saveUnits(uid, loadUnits(uid).filter(x => x.name !== u.name)); }} className="px-3 text-[11px] text-red-400 border-l border-zinc-800" aria-label="Xoá đề">🗑</button></div>
                {open === u.name && <div className="grid grid-cols-2 gap-1 p-1">{u.gates.map((g, i) => <button key={i} disabled={!!busy} onClick={() => enter(u.name, i)} className="border border-emerald-800 bg-black/60 p-2 text-left disabled:opacity-50">
                    <span className="block text-[11px] font-black text-white">⚔ Ải {i + 1}</span><span className="block text-[10px] text-zinc-400 break-words">{g.part.title.replace(/^(PART|PHẦN)\s+\S+\s*[—–-]?\s*/, '').replace(/\(.*$/, '')}</span>
                    <span className="block text-[10px] text-yellow-500">{busy === u.name + i ? '⏳ AI đang giải...' : g.part.questions.length + ' câu' + (g.done ? ' · đã giải ' + g.done.length : '')}</span></button>)}</div>}
            </div>)}
        </div>
    );
}
