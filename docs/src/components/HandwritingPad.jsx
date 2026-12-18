import { T, useLang } from '../lib/i18n.js';

const { useState, useEffect, useRef, useCallback } = React;
export const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
export const hasCjk = (s) => CJK_RE.test(String(s || ''));
const FONT = '"KaiTi","STKaiti","Kaiti SC","Noto Serif CJK SC","Noto Serif JP","Hiragino Mincho ProN","MS Mincho","Malgun Gothic","Noto Sans CJK SC",serif';
const MAX_CH = 8, MIN_CELL = 88, MAX_CELL = 150;

/** Luyện VIẾT TAY chữ tượng hình (Hán/Nhật/Hàn): mỗi ký tự một ô 米字格, viết bằng chuột / cảm ứng / bút.
 *  - Từ dài tự XUỐNG DÒNG (không bóp méo ô trên điện thoại); nét lưu theo "đơn vị ô" nên xoay màn hình / mở bàn phím không làm lệch nét.
 *  - Vẽ gia tăng (chỉ vẽ đoạn mới) + lớp nền lưu đệm nên mượt, không vẽ lại cả khung mỗi lần chạm.
 *  - Chấm điểm SƠ BỘ theo hình dạng (so vùng mực của bạn với chữ mẫu); KHÔNG kiểm tra thứ tự nét. */
const N = 64; // độ phân giải chấm điểm mỗi ô
const maskOf = (draw) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); draw(g); const d = g.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) m[i] = d[i * 4 + 3] > 40 ? 1 : 0; return m; };
const dilate = (m, r) => { const t = new Uint8Array(N * N), o = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m[y * N + x]) { for (let k = Math.max(0, x - r); k <= Math.min(N - 1, x + r); k++) t[y * N + k] = 1; }
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (t[y * N + x]) { for (let k = Math.max(0, y - r); k <= Math.min(N - 1, y + r); k++) o[k * N + x] = 1; }
    return o; };
// strokes: mỗi nét là mảng điểm [x,y] theo "đơn vị ô" (toàn lưới). Trả { score, recall, precision } hoặc null nếu ô chưa có nét.
export const scoreCell = (ch, cellStrokes, font = FONT) => {
    const glyph = maskOf(g => { g.font = Math.round(N * 0.78) + 'px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(ch, N / 2, N / 2 + N * 0.04); });
    const ink = maskOf(g => { g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineWidth = N * 0.075; g.lineCap = 'round'; g.lineJoin = 'round';
        cellStrokes.forEach(s => { if (!s.length) return; g.beginPath(); g.moveTo(s[0][0] * N, s[0][1] * N); if (s.length === 1) g.lineTo(s[0][0] * N + .1, s[0][1] * N); for (let k = 1; k < s.length; k++) g.lineTo(s[k][0] * N, s[k][1] * N); g.stroke(); }); });
    let gN = 0, iN = 0, gHit = 0, iHit = 0; const gD = dilate(glyph, 5), iD = dilate(ink, 5);
    for (let i = 0; i < N * N; i++) { if (glyph[i]) { gN++; if (iD[i]) gHit++; } if (ink[i]) { iN++; if (gD[i]) iHit++; } }
    if (!iN || !gN) return null;
    const recall = gHit / gN, precision = iHit / iN, f = recall + precision ? 2 * recall * precision / (recall + precision) : 0;
    return { score: Math.round(f * 100), recall, precision };
};
const verdict = (r) => !r ? null : r.score >= 75 ? { t: T('Tốt', 'Good'), c: 'text-emerald-300 border-emerald-600' } : r.score >= 50 ? { t: T('Khá', 'OK'), c: 'text-cyan-300 border-cyan-700' } : { t: T('Viết lại', 'Retry'), c: 'text-orange-300 border-orange-700' };
const hintOf = (r) => !r ? '' : r.recall < 0.55 ? T('thiếu nét', 'strokes missing') : r.precision < 0.6 ? T('nét lệch/thừa', 'stray strokes') : '';

export function HandwritingPad({ text, guideDefault = true }) {
    useLang();
    const chars = [...String(text || '')].filter(ch => CJK_RE.test(ch)).slice(0, MAX_CH);
    const n = Math.max(1, chars.length);
    const wrap = useRef(null), cv = useRef(null), drawing = useRef(null), baseRef = useRef({ key: '', c: null }), penSeen = useRef(false);
    const [w, setW] = useState(320); const [strokes, setStrokes] = useState([]); const [guide, setGuide] = useState(guideDefault); const [reveal, setReveal] = useState(false); const [scores, setScores] = useState(null);
    // Bố cục: số cột theo bề rộng khung; từ dài xuống dòng, ô luôn VUÔNG (88–150px)
    const cols = Math.max(1, Math.min(n, Math.floor(w / MIN_CELL))), rows = Math.ceil(n / cols), cell = Math.min(MAX_CELL, Math.floor(w / cols));
    const W = cell * cols, H = cell * rows;
    useEffect(() => { const el = wrap.current; if (!el) return; const fit = () => setW(Math.max(80, el.clientWidth - 2)); fit();
        let ro = null; if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(fit); ro.observe(el); } else window.addEventListener('resize', fit);
        return () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', fit); }; }, []);
    useEffect(() => { setScores(null); }, [strokes, text]);
    const dprOf = () => Math.min(3, window.devicePixelRatio || 1);
    // Lớp nền (lưới + chữ mẫu) vẽ 1 lần, lưu đệm theo kích thước/tuỳ chọn
    const base = () => { const dpr = dprOf(), key = [cell, cols, rows, n, guide, reveal, chars.join(''), dpr].join('|'), b = baseRef.current;
        if (b.key === key && b.c) return b.c;
        const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#09090b'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < n; i++) { const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
            g.strokeStyle = '#3f3f46'; g.lineWidth = 1; g.setLineDash([]); g.strokeRect(x + .5, y + .5, cell - 1, cell - 1);
            g.strokeStyle = '#27272a'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x + cell / 2, y); g.lineTo(x + cell / 2, y + cell); g.moveTo(x, y + cell / 2); g.lineTo(x + cell, y + cell / 2); g.moveTo(x, y); g.lineTo(x + cell, y + cell); g.moveTo(x + cell, y); g.lineTo(x, y + cell); g.stroke(); g.setLineDash([]);
            if (chars[i] && (guide || reveal)) { g.font = Math.round(cell * 0.78) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = reveal ? 'rgba(16,185,129,.5)' : 'rgba(255,255,255,.16)'; g.fillText(chars[i], x + cell / 2, y + cell / 2 + cell * 0.04); } }
        baseRef.current = { key, c }; return c; };
    const ink = (g) => { g.strokeStyle = '#facc15'; g.lineWidth = Math.max(4, cell / 22); g.lineCap = 'round'; g.lineJoin = 'round'; };
    const render = useCallback(() => {
        const c = cv.current; if (!c) return; const dpr = dprOf(), pw = Math.round(W * dpr), ph = Math.round(H * dpr);
        if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
        const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph); g.drawImage(base(), 0, 0);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); ink(g);
        const all = drawing.current ? [...strokes, drawing.current.pts] : strokes;
        all.forEach(s => { if (!s.length) return; g.beginPath(); g.moveTo(s[0][0] * cell, s[0][1] * cell); if (s.length === 1) g.lineTo(s[0][0] * cell + .1, s[0][1] * cell); for (let k = 1; k < s.length; k++) g.lineTo(s[k][0] * cell, s[k][1] * cell); g.stroke(); });
    }, [cell, cols, rows, n, strokes, guide, reveal, text]);
    useEffect(() => { render(); }, [render]);
    const pt = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cols, (e.clientY - r.top) / r.height * rows]; };
    const seg = (a, b) => { const c = cv.current; if (!c) return; const g = c.getContext('2d'); g.setTransform(dprOf(), 0, 0, dprOf(), 0, 0); ink(g); g.beginPath(); g.moveTo(a[0] * cell, a[1] * cell); g.lineTo(b[0] * cell, b[1] * cell); g.stroke(); };
    const down = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return; if (e.isPrimary === false) return;
        if (e.pointerType === 'pen') penSeen.current = true; else if (e.pointerType === 'touch' && penSeen.current) return; // bỏ qua lòng bàn tay khi đang dùng bút
        e.preventDefault(); try { cv.current.setPointerCapture(e.pointerId); } catch (x) {}
        drawing.current = { id: e.pointerId, pts: [pt(e)] }; render(); };
    const move = (e) => { const d = drawing.current; if (!d || e.pointerId !== d.id) return; e.preventDefault();
        const evs = e.nativeEvent && e.nativeEvent.getCoalescedEvents ? e.nativeEvent.getCoalescedEvents() : [];
        (evs.length ? evs : [e.nativeEvent || e]).forEach(ev => { const p = pt(ev), l = d.pts[d.pts.length - 1]; if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < 0.004) return; d.pts.push(p); seg(l, p); }); };
    const up = (e) => { const d = drawing.current; if (!d || (e && e.pointerId != null && e.pointerId !== d.id)) return; drawing.current = null; if (d.pts.length) { setStrokes(a => [...a, d.pts]); try { window.__synthSfx && window.__synthSfx('TICK'); } catch (x) {} } };
    const check = () => { const res = chars.map((ch, i) => { const cx = i % cols, cy = Math.floor(i / cols);
        const mine = strokes.filter(s => s.length && Math.floor(s[0][0]) === cx && Math.floor(s[0][1]) === cy).map(s => s.map(p => [p[0] - cx, p[1] - cy]));
        try { return mine.length ? scoreCell(ch, mine) : null; } catch (x) { return null; } }); setScores(res); setReveal(true); };
    if (!chars.length) return null;
    const btn = 'min-h-[44px] px-2 text-[10px] font-black border ';
    const any = scores && scores.some(Boolean);
    return <div ref={wrap} className="space-y-2" aria-label={T('Khu luyện viết tay', 'Handwriting practice')}>
        <div className="overflow-hidden border border-zinc-700 mx-auto" style={{ width: W, maxWidth: '100%' }}>
            <canvas ref={cv} role="img" aria-label={T('Khung viết tay: ', 'Handwriting area: ') + chars.join(' ')} style={{ width: W, height: H, maxWidth: '100%', touchAction: 'none', cursor: 'crosshair', display: 'block', userSelect: 'none', WebkitUserSelect: 'none' }}
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} data-sfx="off" />
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
            <button onClick={() => setStrokes(a => a.slice(0, -1))} disabled={!strokes.length} className={btn + 'border-zinc-700 text-zinc-300 disabled:opacity-40'} aria-label={T('Hoàn tác nét vừa viết', 'Undo last stroke')}>↩ {T('Nét', 'Undo')}</button>
            <button onClick={() => { setStrokes([]); setReveal(false); setScores(null); }} disabled={!strokes.length && !reveal} className={btn + 'border-zinc-700 text-zinc-300 disabled:opacity-40'}>🗑 {T('Xoá', 'Clear')}</button>
            <button onClick={() => setGuide(v => !v)} aria-pressed={guide} className={btn + (guide ? 'border-cyan-500 text-cyan-300 bg-cyan-900/20' : 'border-zinc-700 text-zinc-400')}>👁 {T('Chữ mẫu', 'Guide')}</button>
            <button onClick={() => setReveal(v => !v)} aria-pressed={reveal} className={btn + (reveal ? 'border-emerald-500 text-emerald-300 bg-emerald-900/20' : 'border-zinc-700 text-zinc-400')}>✓ {T('Đối chiếu', 'Check')}</button>
            <button onClick={check} disabled={!strokes.length} className={btn + 'col-span-2 sm:col-span-1 border-yellow-600 text-yellow-300 disabled:opacity-40'}>🎯 {T('Chấm sơ bộ', 'Score')}</button>
        </div>
        {scores && <div className="flex flex-wrap gap-1" role="status" aria-live="polite">{chars.map((ch, i) => { const r = scores[i], v = verdict(r);
            return <span key={i} className={'border px-2 py-1 text-[11px] font-black ' + (v ? v.c : 'text-zinc-500 border-zinc-700')}>{ch} {r ? r.score + '% · ' + v.t + (hintOf(r) ? ' (' + hintOf(r) + ')' : '') : T('chưa viết', 'blank')}</span>; })}
            {!any && <span className="text-[10px] text-zinc-500">{T('Hãy viết vào ô trước khi chấm.', 'Write in the boxes first.')}</span>}</div>}
        <p className="text-[10px] text-zinc-500 leading-snug">{T('Viết lên ô bằng chuột, ngón tay hoặc bút. “Chấm sơ bộ” so hình nét của bạn với chữ mẫu (không kiểm tra thứ tự nét, chỉ mang tính tham khảo); “Đối chiếu” hiện chữ mẫu màu xanh để tự so.', 'Write with mouse, finger or pen. “Score” compares your ink with the model glyph (no stroke-order check, rough guide only); “Check” overlays the green model so you can compare.')}{[...String(text || '')].filter(ch => CJK_RE.test(ch)).length > MAX_CH ? T(' Chỉ hiện ' + MAX_CH + ' ký tự đầu.', ' Showing the first ' + MAX_CH + ' characters.') : ''}</p>
    </div>;
}
