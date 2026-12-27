// Luyện tập trong Khung Tu Luyện (kiểu màn Quiz).
// 🆕 Mọi câu trả lời luyện TỪ VỰNG nay được GHI vào thẻ từ (SRS.drill): đúng 15-20 lần trong 1 ngày = 🏆 Thành thạo, gặp lại sau 2-3 ngày
// (xem lib/vocabMastery.js). Trước đây phần này "chỉ để ôn" nên làm đúng bao nhiêu lần cũng không được tính.
import { SRS } from '../../lib/srs.js';
import { dueLabel } from '../../lib/vocabMastery.js';
const { useState, useEffect } = React;

const mix = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const bare = (s) => String(s || '').replace(/[\s\p{P}]/gu, '');
const plain = (s) => bare(String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).replace(/[0-9]/g, '');
const words = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(s)].map(x => x.segment).filter(x => bare(x))
    : (bare(s).match(/.{1,2}/gu) || []);
const FN = ['因为', '所以', '虽然', '但是', '如果', '要是', '只要', '只有', '已经', '正在', '一直', '好像', '以为', '什么', '怎么', '哪儿', '的', '了', '着', '过', '把', '被', '比', '就', '才', '又', '再', '也', '都', '还', '吗', '呢', '吧', '得', '给', '跟', '对', '从', '离', '向', '在'];
const tiles = (list) => mix(list.map((t, id) => ({ t, id })));
const four = (a, pool) => mix([a, ...mix([...new Set(pool)].filter(x => x !== a)).slice(0, 3)]);

export const PRACTICE_MODES = [['grind', '🔥 Cày thành thạo'], ['again', '🔁 Gặp lại từ cũ'], ['vocab', '📝 Trắc nghiệm từ'], ['match', '🔗 Nối chữ'], ['chars', '🀄 Ghép chữ'], ['order', '🧩 Ghép câu'], ['gram', '📐 Ngữ pháp'], ['type', '⌨️ Đánh máy']];
const KINDS = ['cm', 'ty', 'ch', 'cc'];   // luân phiên 4 dạng cho cùng 1 từ: chọn nghĩa · gõ · chọn chữ · ghép chữ (đỡ ngán khi phải đúng 15-20 lần)

// 1 câu hỏi cho từ v theo dạng kind. vs = các từ dùng làm đáp án nhiễu.
const make = (v, kind, vs) => {
    if (kind === 'ch') return { kind: 'choice', ask: 'Chọn chữ Hán đúng', q: v.translated, a: v.original, opts: four(v.original, vs.map(x => x.original)), v };
    if (kind === 'ty') return { kind: 'type', ask: 'Gõ chữ Hán hoặc pinyin', q: v.translated, a: v.original, v };
    if (kind === 'cc' && bare(v.original).length > 0) { const pool = vs.flatMap(x => [...bare(x.original)]), own = [...bare(v.original)]; return { kind: 'chars', ask: 'Ghép chữ thành từ đúng', q: v.translated, a: own.join(''), need: own.length, parts: tiles([...own, ...mix(pool.filter(c => !own.includes(c))).slice(0, Math.max(2, 6 - own.length))]), v }; }
    return { kind: 'choice', ask: 'Chọn nghĩa đúng', q: v.original, a: v.translated, opts: four(v.translated, vs.map(x => x.translated)), v };
};

// ctx = { info: (từ gốc) => { n, target, mastered }, due: [từ gốc đã thành thạo & đến hạn gặp lại] } (chỉ cần cho 'grind' / 'again')
export function buildRound(mode, vocab, sents, gram, ctx = {}) {
    const vs = vocab.filter(v => v.original && v.translated);
    if (mode === 'grind') {   // cày: mỗi từ chưa thành thạo được hỏi đủ số lần còn thiếu (tối đa 6 lần/vòng), xoay vòng các dạng, không hỏi cùng 1 từ liên tiếp
        const info = ctx.info || (() => ({ n: 0, target: 15, mastered: false })), todo = vs.filter(v => !info(v.original).mastered); if (!todo.length) return [];
        const left = new Map(todo.map(v => { const m = info(v.original); return [v, Math.max(1, Math.min(6, m.target - m.n))]; })), out = []; let k = 0, guard = 0;
        while ([...left.values()].some(n => n > 0) && out.length < 80 && guard++ < 50) {
            let batch = mix(todo).filter(v => left.get(v) > 0); if (out.length && batch.length > 1 && batch[0] === out[out.length - 1].v) batch = [...batch.slice(1), batch[0]];
            batch.forEach(v => { left.set(v, left.get(v) - 1); out.push(make(v, KINDS[k++ % KINDS.length], vs)); });
        }
        return out;
    }
    if (mode === 'again') { const due = new Set(ctx.due || []); return mix(vs.filter(v => due.has(v.original))).map((v, i) => make(v, i % 2 ? 'ty' : 'cm', vs)); }
    if (mode === 'vocab') return vs.length < 2 ? [] : mix(vs).map((v, n) => make(v, n % 2 ? 'ch' : 'cm', vs));
    if (mode === 'match') { const all = mix(vs), out = []; for (let i = 0; i < all.length; i += 5) { const g = all.slice(i, i + 5); if (g.length > 1) out.push({ kind: 'match', ask: 'Nối chữ Hán với nghĩa', pairs: g, right: mix(g) }); } return out; }
    if (mode === 'chars') return mix(vs).filter(v => bare(v.original).length > 0).map(v => make(v, 'cc', vs));
    if (mode === 'type') return mix(vs).map(v => make(v, 'ty', vs));
    if (mode === 'order') return mix(sents).map(s => ({ kind: 'order', ask: 'Sắp xếp thành câu đúng', q: s.vi || '', a: bare(s.zh), s, parts: words(s.zh || '') })).filter(x => x.parts.length >= 3 && x.parts.length <= 16).map(x => ({ ...x, need: x.parts.length, parts: tiles(x.parts) }));
    const src = [...sents.map(s => ({ zh: s.zh, vi: s.vi, pinyin: s.pinyin })), ...gram.flatMap(g => (g.examples || []).map(e => ({ zh: e })))];
    const note = gram.map(g => [g.title, g.note].filter(Boolean).join(': ')).join('\n');
    return mix(src.flatMap(s => words(s.zh || '').filter((w, i, all) => FN.includes(w) && all.indexOf(w) === i).map(a => ({ kind: 'choice', ask: 'Điền từ vào chỗ trống', q: String(s.zh).replace(a, '＿＿'), a, opts: four(a, FN), s, note })))).slice(0, 20);
}

const emptyText = { grind: 'Tất cả từ của bài này đã 🏆 thành thạo. Hẹn gặp lại khi đến hạn (2-3 ngày) nhé!', again: 'Chưa có từ nào đến hạn gặp lại. Từ thành thạo sẽ quay lại sau 2-3 ngày.' };

// ---- 2 cột bên cạnh thẻ câu hỏi (máy tính / màn rộng): trước đây giữa màn hình chỉ có 1 thẻ nhỏ, hai bên trống trơn ----
const Ring = ({ pct, size = 84, label, sub }) => { const r = (size - 10) / 2, c = 2 * Math.PI * r;
    return <div style={{ position: 'relative', width: size, height: size }}><svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#27272a" strokeWidth="8" /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eab308" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, pct)))} style={{ transition: 'stroke-dashoffset .5s' }} /></svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.1 }}><b className="text-base text-yellow-300">{label}</b>{sub && <span className="text-[9px] text-zinc-400">{sub}</span>}</div></div>; };
function DrillLeft({ hist, mastered, total, mode }) {
    const ok = hist.filter(h => h.ok).length, acc = hist.length ? Math.round(ok * 100 / hist.length) : 0;
    let streak = 0, best = 0, cur = 0; hist.forEach(h => { cur = h.ok ? cur + 1 : 0; best = Math.max(best, cur); }); streak = cur;
    return (<aside className="tk-drill-side tk-drill-left" aria-label="Thống kê phiên luyện" data-testid="drill-left">
        <p className="tk-ds-title">📊 Phiên này</p>
        <div className="flex items-center gap-3"><Ring pct={total ? mastered / total : 0} label={mastered + '/' + total} sub="🏆 thành thạo" />
            <div className="min-w-0 text-[11px] text-zinc-300 space-y-1"><p>Đúng <b className="text-emerald-300">{ok}</b> / {hist.length} câu</p><p>Chính xác <b className="text-yellow-300">{acc}%</b></p></div></div>
        <div className="grid grid-cols-2 gap-2 mt-3 text-center">
            <div className="tk-ds-chip"><b className={streak >= 5 ? 'text-orange-300' : 'text-white'}>{streak >= 3 ? '🔥 ' : ''}{streak}</b><span>chuỗi đúng</span></div>
            <div className="tk-ds-chip"><b className="text-white">{best}</b><span>chuỗi dài nhất</span></div>
        </div>
        <p className="tk-ds-title mt-4">🕘 Câu gần đây</p>
        <div className="flex flex-wrap gap-1" data-testid="drill-trail">{hist.length === 0 ? <span className="text-[10px] text-zinc-500">Chưa có câu nào - trả lời câu đầu tiên nhé.</span> : hist.slice(-24).map((h, k) => <span key={k} title={h.w} className={'tk-ds-dot ' + (h.ok ? 'tk-ds-ok' : 'tk-ds-bad')}>{h.ok ? '✓' : '✗'}</span>)}</div>
        <p className="tk-ds-title mt-4">⌨ Phím tắt</p>
        <ul className="text-[10px] text-zinc-400 space-y-1"><li><kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> <kbd>D</kbd> hoặc <kbd>1</kbd>-<kbd>4</kbd> chọn đáp án</li><li><kbd>Enter</kbd> câu tiếp theo</li>{mode === 'grind' && <li>Đúng đủ mục tiêu trong ngày = 🏆</li>}</ul>
    </aside>);
}
function DrillRight({ vocab, info, curWord, missed, play }) {
    // Đang HỌC THUỘC thì không bày sẵn bảng từ + nghĩa (lộ đáp án, làm rối mắt): mặc định chỉ hiện lưới tiến độ màu; muốn xem bảng thì bấm nút.
    const [peek, setPeek] = useState(false);
    const rows = vocab.filter(v => v.original).map(v => ({ v, m: info(v.original) || {} })).sort((a, b) => (a.m.mastered ? 1 : 0) - (b.m.mastered ? 1 : 0) || (a.m.n || 0) - (b.m.n || 0));
    const grid = vocab.filter(v => v.original).map(v => ({ v, m: info(v.original) || {} }));   // giữ nguyên thứ tự bài để ô không nhảy chỗ
    const st = (m) => m.mastered ? 'm' : (m.n || 0) >= (m.target || 15) / 2 ? 'h' : (m.n || 0) > 0 ? 'l' : 'z';
    const cnt = { m: 0, h: 0, l: 0, z: 0 }; grid.forEach(({ m }) => { cnt[st(m)]++; });
    return (<aside className="tk-drill-side tk-drill-right" aria-label="Tiến độ từ vựng" data-testid="drill-right">
        {missed.length > 0 && <div className="mb-3 border border-red-900/70 bg-red-950/20 p-2" data-testid="drill-missed"><p className="tk-ink tk-ds-title" style={{ color: '#fca5a5' }}>⚠ Từ vừa sai ({missed.length})</p>
            {missed.slice(0, 6).map(v => <button key={v.original} onClick={() => play(v.original)} className="tk-ds-word w-full text-left"><b className="text-white">{v.original}</b><span className="text-[10px] text-cyan-300 ml-2">{v.pinyin}</span><span className="block text-[10px] text-zinc-300">{v.translated}</span></button>)}</div>}
        <p className="tk-ds-title">🏯 Tiến độ thuộc từ · {cnt.m}/{grid.length} 🏆</p>
        <div className="tk-ds-grid" data-testid="drill-grid" role="img" aria-label={cnt.m + ' từ thành thạo, ' + cnt.h + ' gần được, ' + cnt.l + ' đang học, ' + cnt.z + ' chưa luyện'}>{grid.map(({ v, m }, k) => <span key={v.original} className={'tk-ds-tile s-' + st(m) + (curWord === v.original ? ' cur' : '')} title={m.mastered ? 'Thành thạo' : (m.n || 0) + '/' + (m.target || 15) + ' lần đúng'}>{m.mastered ? '🏆' : k + 1}</span>)}</div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-zinc-300"><span><i className="tk-ds-key s-m" />Thành thạo {cnt.m}</span><span><i className="tk-ds-key s-h" />Gần được {cnt.h}</span><span><i className="tk-ds-key s-l" />Đang học {cnt.l}</span><span><i className="tk-ds-key s-z" />Chưa luyện {cnt.z}</span></div>
        <button onClick={() => setPeek(!peek)} aria-expanded={peek} className="mt-3 w-full border border-zinc-700 text-zinc-300 py-2 min-h-[40px] text-[11px] font-black">{peek ? '🙈 Ẩn bảng từ vựng' : '👁 Xem bảng từ vựng (lộ đáp án)'}</button>
        {peek && <div className="space-y-1 mt-2" data-testid="drill-words">{rows.map(({ v, m }) => { const pct = m.mastered ? 100 : Math.round(((m.n || 0) * 100) / (m.target || 15));
            return <button key={v.original} onClick={() => play(v.original)} title="Bấm để nghe" className={'tk-ds-word w-full text-left ' + (curWord === v.original ? 'tk-ds-cur' : '')}>
                <span className="flex items-baseline gap-2"><b className="text-base text-white">{v.original}</b><span className="text-[10px] text-cyan-300 truncate">{v.pinyin}</span><span className="tk-ink ml-auto text-[9px] font-black " style={{ color: m.mastered ? '#6ee7b7' : '#fde047' }}>{m.mastered ? '🏆' : (m.n || 0) + '/' + (m.target || 15)}</span></span>
                <span className="block text-[10px] text-zinc-400 truncate">{v.translated}</span>
                <span className="block h-1 bg-zinc-800 mt-1"><span className="block h-full" style={{ width: pct + '%', background: m.mastered ? '#10b981' : '#eab308' }} /></span>
            </button>; })}</div>}
    </aside>);
}

export function StudyPractice({ mode, vocab, sents, gram, onClose, play, lang, onDrilled }) {
    const ctx = () => ({ info: (w) => SRS.drillInfo(w), due: SRS.remeetDue(vocab.map(v => v.original)).map(c => c.original) });
    const [round, setRound] = useState(() => buildRound(mode, vocab, sents, gram, ctx()));
    const [i, setI] = useState(0), [score, setScore] = useState(0), [res, setRes] = useState(null), [sel, setSel] = useState(''), [picked, setPicked] = useState([]), [text, setText] = useState(''), [py, setPy] = useState(false), [done, setDone] = useState([]), [miss, setMiss] = useState(0), [showG, setShowG] = useState(false);
    const [last, setLast] = useState(null), [won, setWon] = useState([]), [, bump] = useState(0), [hist, setHist] = useState([]);
    const it = round[i], title = (PRACTICE_MODES.find(m => m[0] === mode) || [])[1], kind = it && it.kind;
    const reset = () => { setRes(null); setSel(''); setPicked([]); setText(''); setDone([]); setMiss(0); setLast(null); };
    // Ghi 1 câu trả lời của 1 từ vào thẻ (đúng/sai). Trả kết quả để hiện "🎯 n/15" hoặc "🏆 Thành thạo".
    const rec = (v, ok) => { if (!v) return null; setHist(h => [...h, { w: v.original, ok }]); let r = null; try { r = SRS.drill(v.original, ok, { translated: v.translated, pinyin: v.pinyin, example: v.example, pos: v.pos, lang }); } catch (e) { r = null; }
        if (r) { if (r.newlyMastered) setWon(w => [...w, v.original]); if (onDrilled) onDrilled(r, v); bump(x => x + 1); } return r; };
    const check = (ok) => { if (res !== null) return; setRes(ok); if (ok) setScore(s => s + 1); if (it.v) { setLast(rec(it.v, ok)); play(it.v.original); } else setHist(h => [...h, { w: '', ok }]); };
    const typed = () => bare(text) && check(bare(text) === bare(it.a) || (!!it.v.pinyin && plain(text) === plain(it.v.pinyin)));
    const pinyinOf = (w) => (vocab.find(v => v.original === w) || {}).pinyin;
    const hit = (v) => { if (!sel || done.includes(v.original)) return; play(sel); const own = vocab.find(x => x.original === sel);
        if (sel !== v.original) { rec(own, false); setMiss(miss + 1); setSel(''); return; }
        rec(own, true); const d = [...done, v.original]; setDone(d); setSel(''); if (d.length === it.pairs.length) { setRes(miss === 0); if (miss === 0) setScore(s => s + 1); } };
    const pick = (o) => { if (res === null && it) { setSel(o); check(o === it.a); } };
    const next = () => { setI(i + 1); reset(); };
    // Phím tắt: A-D / 1-4 chọn đáp án, Enter sang câu tiếp (không bắt phím khi đang gõ vào ô nhập)
    useEffect(() => { const h = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
        if (res !== null) { if (e.key === 'Enter' && it) { e.preventDefault(); next(); } return; }
        if (it && it.opts) { const j = 'abcd'.indexOf(String(e.key).toLowerCase()) >= 0 ? 'abcd'.indexOf(String(e.key).toLowerCase()) : '1234'.indexOf(e.key); if (j >= 0 && e.key.length === 1 && it.opts[j] !== undefined) { e.preventDefault(); pick(it.opts[j]); } } };
        window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); });
    const missed = (() => { const seen = new Set(), out = []; for (let k = hist.length - 1; k >= 0; k--) { const h = hist[k]; if (!h.ok && h.w && !seen.has(h.w) && !(hist.slice(k + 1).some(x => x.w === h.w && x.ok))) { seen.add(h.w); const v = vocab.find(x => x.original === h.w); if (v) out.push(v); } } return out; })();
    const curWord = it ? (it.v ? it.v.original : sel || '') : '';
    const box = 'w-full border-2 px-3 py-3 text-left min-h-[52px] ';
    const main = 'w-full py-3.5 text-sm font-black uppercase rounded-xl ';
    const m0 = it && it.v ? SRS.drillInfo(it.v.original) : null;
    const masteredNow = vocab.filter(v => SRS.drillInfo(v.original).mastered).length;
    const note = last ? (last.newlyMastered ? { c: 'text-emerald-300', t: '🏆 Thành thạo! Gặp lại ' + dueLabel(last.dueAt) + '.' } : last.lost ? { c: 'text-orange-300', t: '⚠ Từ này đã mất thành thạo - cần cày lại đủ ' + last.target + ' lần đúng.' } : last.advanced ? { c: 'text-cyan-300', t: '🔁 Gặp lại thành công - ' + dueLabel(last.dueAt) + '.' } : { c: 'text-yellow-300', t: '🎯 Hôm nay: ' + last.n + '/' + last.target + ' lần đúng' }) : null;
    return (
        <div className="absolute inset-0 z-10 tk-drill-stage flex flex-col">
            <div className="p-3 border-b border-indigo-500/40 bg-black/50">
                <div className="max-w-xl mx-auto flex items-center gap-2">
                    <p className="flex-1 text-xs font-black text-emerald-400 uppercase">{title}<span className="block text-[10px] text-zinc-400">Câu {Math.min(i + 1, round.length)}/{round.length} · Đúng {score}{vocab.length > 0 ? ' · 🏆 ' + masteredNow + '/' + vocab.length + ' từ' : ''}</span></p>
                    <button onClick={() => setPy(!py)} aria-pressed={py} className={'border px-3 py-2 text-[11px] font-black ' + (py ? 'border-cyan-400 text-cyan-300' : 'border-zinc-600 text-zinc-400')}>拼 Pinyin</button>
                    <button onClick={onClose} className="border border-zinc-600 text-zinc-300 px-3 py-2 text-[11px] font-black">✕ Thoát</button>
                </div>
                <div className="max-w-xl mx-auto tkbc-qz-prog" style={{ margin: '10px auto 0' }}><i style={{ width: (round.length ? Math.min(i, round.length) * 100 / round.length : 0) + '%' }} /></div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 tk-drill">
                {vocab.length > 0 && <DrillLeft hist={hist} mastered={masteredNow} total={vocab.length} mode={mode} />}
                <div className="tk-drill-card"><div className="tkbc-qz-aurora" aria-hidden="true" /><span className="tkbc-qz-corner tl" /><span className="tkbc-qz-corner tr" /><span className="tkbc-qz-corner bl" /><span className="tkbc-qz-corner br" />
                <div className="space-y-3" style={{ position: 'relative', zIndex: 3 }}>
                    {mode === 'gram' && gram.length > 0 && <div className="border border-yellow-700">
                        <button onClick={() => setShowG(!showG)} aria-expanded={showG} className="w-full py-2 text-[11px] font-black uppercase text-yellow-300">📐 Cấu trúc & ví dụ · {showG ? 'Ẩn ▲' : 'Hiện ▼'}</button>
                        {showG && <div className="p-3 space-y-2 max-h-48 overflow-y-auto text-xs text-zinc-200">{gram.map((g, k) => <div key={k}><p className="font-black text-white">{g.title}</p>{g.note && <p className="text-zinc-400">{g.note}</p>}{(g.examples || []).map((e, n) => <p key={n} className="text-cyan-200">• {e}</p>)}</div>)}</div>}
                    </div>}
                    {!round.length ? <p className="text-sm text-zinc-400 text-center py-8">{emptyText[mode] || 'Bài này chưa đủ nội dung cho dạng luyện này.'}</p>
                    : !it ? <div className="text-center py-8 space-y-4"><p className="text-4xl">🏆</p><p className="text-2xl font-black text-yellow-400">{score}/{round.length} câu đúng</p>
                        {won.length > 0 && <p className="text-sm text-emerald-300 font-black" role="status">🏆 Vừa thành thạo {won.length} từ: {won.slice(0, 8).join(' · ')}{won.length > 8 ? '…' : ''}<span className="block text-[11px] text-zinc-400 font-bold">Hẹn gặp lại sau 2-3 ngày để giữ vững.</span></p>}
                        <button onClick={() => { setRound(buildRound(mode, vocab, sents, gram, ctx())); setI(0); setScore(0); reset(); }} className={main + 'bg-emerald-600 text-black'}>{mode === 'grind' ? 'Cày tiếp 🔥' : 'Làm lại'}</button></div>
                    : <>
                        <p className="text-center"><span className="tk-ask">{it.ask}</span></p>
                        {m0 && <p className="text-[11px] font-black text-center text-yellow-300" data-testid="drill-progress">{m0.mastered ? '🏆 Đã thành thạo · ' + dueLabel(m0.dueAt) : '🎯 ' + m0.n + '/' + m0.target + ' lần đúng hôm nay'}</p>}
                        {it.q && <p className="tk-q text-3xl font-black text-white text-center leading-snug break-words">{it.q}{it.v && it.kind === 'choice' && it.ask === 'Chọn nghĩa đúng' && <button onClick={() => play(it.v.original)} aria-label="Nghe lại" title="Nghe lại" className="ml-3 align-middle border border-pink-700 text-pink-300 text-sm w-9 h-9">🔊</button>}</p>}
                        {py && pinyinOf(it.q) && <p className="text-sm text-cyan-300 text-center">{pinyinOf(it.q)}</p>}
                        {it.s && it.opts && it.s.vi && <p className="text-xs text-zinc-400 text-center">{it.s.vi}</p>}
                        {it.opts && <div className="grid gap-2.5">{it.opts.map((o, k) => <button key={o} disabled={res !== null} onClick={() => pick(o)} style={{ animationDelay: (k * 60) + 'ms' }} className={'tkbc-qz-opt w-full text-left p-4 min-h-[56px] break-words [overflow-wrap:anywhere] ' + (res !== null ? (o === it.a ? 'tkbc-qz-ok bg-green-900/60 border border-green-400 text-green-300 font-black' : o === sel ? 'tkbc-qz-bad bg-red-900/60 border border-red-500 text-red-300 font-bold' : 'bg-black/50 border border-zinc-800 text-zinc-500 opacity-40') : 'bg-black/60 border border-indigo-500/40 text-indigo-100 hover:border-indigo-400 hover:bg-indigo-900/40 shadow-[0_0_10px_rgba(79,70,229,0.1)]')}><b className="text-[12px] mr-3 text-indigo-300">{'ABCD'[k]}.</b><span className="text-lg">{o}</span>{py && pinyinOf(o) && <span className="text-xs text-cyan-300 ml-2">{pinyinOf(o)}</span>}</button>)}</div>}
                        {it.pairs && <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-2">{it.pairs.map(v => <button key={v.original} disabled={done.includes(v.original)} onClick={() => setSel(v.original)} className={box + 'disabled:opacity-30 ' + (sel === v.original ? 'border-yellow-400 text-yellow-200' : 'border-zinc-700 text-white')}><span className="text-lg">{v.original}</span>{py && <span className="block text-[11px] text-cyan-300">{v.pinyin}</span>}</button>)}</div>
                            <div className="space-y-2">{it.right.map(v => <button key={v.original} disabled={done.includes(v.original)} onClick={() => hit(v)} className={box + 'text-xs border-zinc-700 text-zinc-100 disabled:opacity-30'}>{v.translated}</button>)}</div>
                        </div>}
                        {it.parts && <>
                            <div className="min-h-[60px] flex flex-wrap gap-2 justify-center border-b-2 border-dashed border-zinc-700 pb-2">{picked.map(p => <button key={p.id} onClick={() => res === null && setPicked(picked.filter(x => x.id !== p.id))} className="px-3 py-2 border-2 border-cyan-500 text-xl text-white">{p.t}</button>)}</div>
                            <div className="flex flex-wrap gap-2 justify-center">{it.parts.filter(p => !picked.some(x => x.id === p.id)).map(p => <button key={p.id} onClick={() => res === null && setPicked([...picked, p])} className="px-3 py-2 border-2 border-zinc-600 text-xl text-zinc-100">{p.t}{py && pinyinOf(p.t) && <span className="block text-[10px] text-cyan-300">{pinyinOf(p.t)}</span>}</button>)}</div>
                            {res === null && <button disabled={picked.length !== it.need} onClick={() => check(picked.map(p => p.t).join('') === it.a)} className={main + 'bg-yellow-500 text-black disabled:opacity-40'}>Kiểm tra</button>}
                        </>}
                        {kind === 'type' && <>
                            <input value={text} onChange={e => setText(e.target.value)} readOnly={res !== null} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Pinyin không cần dấu cũng được" onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) typed(); }} className="w-full bg-black border-2 border-zinc-600 text-white px-3 py-3 text-lg text-center" />
                            {py && <p className="text-sm text-cyan-300 text-center">Gợi ý: {it.v.pinyin}</p>}
                            {res === null && <button onClick={typed} className={main + 'bg-yellow-500 text-black'}>Kiểm tra</button>}
                        </>}
                        {res !== null && <>
                            <div className={'border-2 rounded-xl p-3 text-sm ' + (res ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300' : 'border-red-500 bg-red-950/40 text-red-300')}>
                                <p className="font-black">{res ? '✓ Chính xác' : '✗ Chưa đúng'}</p>
                                {it.v && <p className="text-zinc-100">{it.v.original} · {it.v.pinyin} · {it.v.translated}</p>}
                                {note && <p className={'text-xs font-black mt-1 ' + note.c} role="status" data-testid="drill-note">{note.t}</p>}
                                {it.s && <p className="text-zinc-100">{it.s.zh}<span className="block text-cyan-300 text-xs">{it.s.pinyin}</span><span className="block text-zinc-400 text-xs">{it.s.vi}</span></p>}
                                {it.note && <p className="text-xs text-zinc-400 whitespace-pre-line mt-1">📐 {it.note}</p>}
                            </div>
                            <button onClick={next} className={main + 'bg-emerald-600 text-black'}>{i === round.length - 1 ? 'Xem kết quả 🏆' : 'Câu tiếp theo ➡'}</button>
                        </>}
                    </>}
                </div></div>
                {vocab.length > 0 && <DrillRight vocab={vocab} info={(w) => SRS.drillInfo(w)} curWord={curWord} missed={missed} play={play} />}
            </div>
        </div>
    );
}
