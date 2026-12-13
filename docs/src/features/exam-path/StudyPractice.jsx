// Luyện tập nhanh ngay trong Khung Tu Luyện: từ vựng, ghép câu, ngữ pháp (điền từ), đánh máy. Chỉ để ôn, không tính thưởng.
const { useState } = React;

const mix = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const bare = (s) => String(s || '').replace(/[\s\p{P}]/gu, '');
const plain = (s) => bare(String(s || '').toLowerCase().replace(/ü/g, 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/v/g, 'u')).replace(/[0-9]/g, '');
const words = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(s)].map(x => x.segment).filter(x => bare(x))
    : (bare(s).match(/.{1,2}/gu) || []);
const FN = ['因为', '所以', '虽然', '但是', '如果', '要是', '只要', '只有', '已经', '正在', '一直', '好像', '以为', '什么', '怎么', '哪儿', '的', '了', '着', '过', '把', '被', '比', '就', '才', '又', '再', '也', '都', '还', '吗', '呢', '吧', '得', '给', '跟', '对', '从', '离', '向', '在'];

export const PRACTICE_MODES = [['vocab', '📝 Từ vựng'], ['order', '🧩 Ghép câu'], ['gram', '📐 Ngữ pháp'], ['type', '⌨️ Đánh máy']];

export function buildRound(mode, vocab, sents, gram) {
    const vs = vocab.filter(v => v.original && v.translated);
    let list = [];
    if (mode === 'vocab' && new Set(vs.map(v => v.translated)).size >= 2) list = mix(vs).map(v => ({ q: v.original, a: v.translated, opts: mix([v.translated, ...mix([...new Set(vs.map(x => x.translated))].filter(x => x !== v.translated)).slice(0, 3)]) }));
    if (mode === 'type') list = mix(vs).map(v => ({ q: v.translated, a: v.original, py: v.pinyin }));
    if (mode === 'order') list = mix(sents).map(s => ({ q: s.vi || 'Sắp xếp thành câu đúng', a: s.zh, parts: words(s.zh || '') })).filter(x => x.parts.length >= 3 && x.parts.length <= 14).map(x => ({ ...x, parts: mix(x.parts.map((t, id) => ({ t, id }))) }));
    if (mode === 'gram') {
        const src = [...sents.map(s => ({ zh: s.zh, vi: s.vi })), ...gram.flatMap(g => (g.examples || []).map(e => ({ zh: e, note: g.title })))];
        list = mix(src).map(s => { const ws = words(s.zh || ''); const i = ws.findIndex(w => FN.includes(w)); if (i < 0) return null; const a = ws[i];
            return { q: String(s.zh).replace(a, '＿＿'), sub: s.vi || s.note, a, full: s.zh, opts: mix([a, ...mix(FN.filter(w => w !== a)).slice(0, 3)]) }; }).filter(Boolean);
    }
    return list.slice(0, 10);
}

export function StudyPractice({ mode, vocab, sents, gram, onClose, speak }) {
    const [round, setRound] = useState(() => buildRound(mode, vocab, sents, gram));
    const [i, setI] = useState(0), [score, setScore] = useState(0), [res, setRes] = useState(null), [picked, setPicked] = useState([]), [text, setText] = useState('');
    const it = round[i], title = (PRACTICE_MODES.find(m => m[0] === mode) || [])[1];
    const check = (ok) => { if (res !== null) return; setRes(ok); if (ok) setScore(s => s + 1); if (mode !== 'gram') speak(it.a); else speak(it.full); };
    const next = () => { setI(i + 1); setRes(null); setPicked([]); setText(''); };
    const again = () => { setRound(buildRound(mode, vocab, sents, gram)); setI(0); setScore(0); setRes(null); setPicked([]); setText(''); };
    const chip = 'px-3 py-2 border text-base ';
    return (
        <div className="absolute inset-0 z-10 bg-zinc-950 overflow-y-auto p-3">
            <div className="max-w-md mx-auto space-y-3">
                <div className="flex justify-between items-center"><p className="text-xs font-black text-emerald-400 uppercase">{title} · {Math.min(i + 1, round.length)}/{round.length} · Đúng {score}</p><button onClick={onClose} className="border border-zinc-600 text-zinc-300 px-3 py-2 text-[11px] font-black">✕</button></div>
                {!round.length ? <p className="text-xs text-zinc-400 text-center py-8">Bài này chưa đủ nội dung cho dạng luyện này.</p>
                : !it ? <div className="text-center py-8 space-y-3"><p className="text-2xl font-black text-yellow-400">{score}/{round.length} câu đúng</p><button onClick={again} className="bg-emerald-600 text-black px-5 py-3 text-xs font-black uppercase">Làm lại</button></div>
                : <>
                    <p className="text-xl font-bold text-white text-center py-3">{it.q}</p>
                    {it.sub && <p className="text-xs text-zinc-400 text-center">{it.sub}</p>}
                    {it.opts && <div className="space-y-2">{it.opts.map(o => <button key={o} onClick={() => check(o === it.a)} className={'w-full border px-3 py-3 text-sm text-left ' + (res !== null && o === it.a ? 'border-emerald-400 text-emerald-300' : 'border-zinc-700 text-zinc-200')}>{o}</button>)}</div>}
                    {mode === 'order' && <>
                        <div className="min-h-[52px] flex flex-wrap gap-1 border-b border-zinc-700 pb-2">{picked.map(p => <button key={p.id} onClick={() => res === null && setPicked(picked.filter(x => x.id !== p.id))} className={chip + 'border-cyan-600 text-white'}>{p.t}</button>)}</div>
                        <div className="flex flex-wrap gap-1">{it.parts.filter(p => !picked.some(x => x.id === p.id)).map(p => <button key={p.id} onClick={() => res === null && setPicked([...picked, p])} className={chip + 'border-zinc-600 text-zinc-200'}>{p.t}</button>)}</div>
                        {res === null && <button disabled={picked.length !== it.parts.length} onClick={() => check(picked.map(p => p.t).join('') === bare(it.a))} className="w-full bg-yellow-500 text-black py-3 text-xs font-black uppercase disabled:opacity-40">Kiểm tra</button>}
                    </>}
                    {mode === 'type' && <>
                        <input value={text} onChange={e => setText(e.target.value)} readOnly={res !== null} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Gõ chữ Hán hoặc pinyin (không cần dấu)" onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { if (res !== null) next(); else if (bare(text)) check(bare(text) === bare(it.a) || (!!it.py && plain(text) === plain(it.py))); } }} className="w-full bg-black border border-zinc-600 text-white px-3 py-3 text-base" />
                        {res === null && <button onClick={() => bare(text) && check(bare(text) === bare(it.a) || (!!it.py && plain(text) === plain(it.py)))} className="w-full bg-yellow-500 text-black py-3 text-xs font-black uppercase">Kiểm tra</button>}
                    </>}
                    {res !== null && <><p className={'text-center text-sm font-bold ' + (res ? 'text-emerald-400' : 'text-red-400')}>{res ? '✓ Đúng' : '✗ Chưa đúng'} · {it.full || it.a} {it.py || ''}</p><button onClick={next} className="w-full bg-emerald-600 text-black py-3 text-xs font-black uppercase">Tiếp ➡</button></>}
                </>}
            </div>
        </div>
    );
}
