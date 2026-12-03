import { T, useLang } from '../lib/i18n.js';

const { useState, useEffect, useRef, useCallback } = React;
export const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
export const hasCjk = (s) => CJK_RE.test(String(s || ''));
const FONT = '"KaiTi","STKaiti","Kaiti SC","Noto Serif CJK SC","Noto Serif JP","Hiragino Mincho ProN","MS Mincho","Malgun Gothic","Noto Sans CJK SC",serif';
const MAX_CH = 8;

/** Luyện VIẾT TAY chữ tượng hình (Hán/Nhật/Hàn): mỗi ký tự một ô 米字格, viết bằng chuột / cảm ứng / bút. Có chữ mẫu mờ để tô theo,
 *  nút "Xem đáp án" phủ chữ mẫu màu xanh để TỰ đối chiếu. Không chấm tự động (cần mô hình nhận dạng) và không kiểm tra thứ tự nét. */
export function HandwritingPad({ text, guideDefault = true }) {
    useLang();
    const chars = [...String(text || '')].filter(ch => CJK_RE.test(ch)).slice(0, MAX_CH);
    const wrap = useRef(null), cv = useRef(null), drawing = useRef(null);
    const [cell, setCell] = useState(140); const [strokes, setStrokes] = useState([]); const [guide, setGuide] = useState(guideDefault); const [reveal, setReveal] = useState(false);
    const n = Math.max(1, chars.length);
    useEffect(() => { const fit = () => { const w = wrap.current ? wrap.current.clientWidth : 320; setCell(Math.max(88, Math.min(150, Math.floor((w - 2) / n)))); }; fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, [n]);
    const render = useCallback((live) => {
        const c = cv.current; if (!c) return; const dpr = Math.min(3, window.devicePixelRatio || 1), W = cell * n, H = cell;
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
        const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        g.fillStyle = '#09090b'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < n; i++) { const x = i * cell;
            g.strokeStyle = '#3f3f46'; g.lineWidth = 1; g.setLineDash([]); g.strokeRect(x + .5, .5, cell - 1, cell - 1);
            g.strokeStyle = '#27272a'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x + cell / 2, 0); g.lineTo(x + cell / 2, cell); g.moveTo(x, cell / 2); g.lineTo(x + cell, cell / 2); g.moveTo(x, 0); g.lineTo(x + cell, cell); g.moveTo(x + cell, 0); g.lineTo(x, cell); g.stroke(); g.setLineDash([]);
            if (chars[i] && (guide || reveal)) { g.font = Math.round(cell * 0.78) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = reveal ? 'rgba(16,185,129,.5)' : 'rgba(255,255,255,.16)'; g.fillText(chars[i], x + cell / 2, cell / 2 + cell * 0.04); } }
        g.strokeStyle = '#facc15'; g.lineWidth = Math.max(4, cell / 22); g.lineCap = 'round'; g.lineJoin = 'round';
        [...strokes, ...(live ? [live] : [])].forEach(s => { if (!s.length) return; g.beginPath(); g.moveTo(s[0][0], s[0][1]); if (s.length === 1) g.lineTo(s[0][0] + .1, s[0][1]); for (let k = 1; k < s.length; k++) g.lineTo(s[k][0], s[k][1]); g.stroke(); });
    }, [cell, n, strokes, guide, reveal, text]);
    useEffect(() => { render(null); }, [render]);
    const pt = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) * (cell * n / r.width), (e.clientY - r.top) * (cell / r.height)]; };
    const down = (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); try { cv.current.setPointerCapture(e.pointerId); } catch (x) {} drawing.current = [pt(e)]; render(drawing.current); };
    const move = (e) => { if (!drawing.current) return; e.preventDefault(); drawing.current.push(pt(e)); render(drawing.current); };
    const up = () => { const s = drawing.current; drawing.current = null; if (s && s.length) { setStrokes(a => [...a, s]); try { window.__synthSfx && window.__synthSfx('TICK'); } catch (x) {} } };
    if (!chars.length) return null;
    const btn = 'min-h-[44px] px-3 text-[10px] font-black border ';
    return <div ref={wrap} className="space-y-2" aria-label={T('Khu luyện viết tay', 'Handwriting practice')}>
        <div className="overflow-hidden border border-zinc-700 mx-auto" style={{ width: cell * n, maxWidth: '100%' }}>
            <canvas ref={cv} role="img" aria-label={T('Khung viết tay: ', 'Handwriting area: ') + chars.join(' ')} style={{ width: cell * n, height: cell, maxWidth: '100%', touchAction: 'none', cursor: 'crosshair', display: 'block' }}
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={e => { if (drawing.current && e.pointerType === 'mouse') up(); }} data-sfx="off" />
        </div>
        <div className="grid grid-cols-4 gap-1">
            <button onClick={() => setStrokes(a => a.slice(0, -1))} disabled={!strokes.length} className={btn + 'border-zinc-700 text-zinc-300 disabled:opacity-40'} aria-label={T('Hoàn tác nét vừa viết', 'Undo last stroke')}>↩ {T('Nét', 'Undo')}</button>
            <button onClick={() => { setStrokes([]); setReveal(false); }} disabled={!strokes.length && !reveal} className={btn + 'border-zinc-700 text-zinc-300 disabled:opacity-40'}>🗑 {T('Xoá', 'Clear')}</button>
            <button onClick={() => setGuide(v => !v)} aria-pressed={guide} className={btn + (guide ? 'border-cyan-500 text-cyan-300 bg-cyan-900/20' : 'border-zinc-700 text-zinc-400')}>👁 {T('Chữ mẫu', 'Guide')}</button>
            <button onClick={() => setReveal(v => !v)} aria-pressed={reveal} className={btn + (reveal ? 'border-emerald-500 text-emerald-300 bg-emerald-900/20' : 'border-zinc-700 text-zinc-400')}>✓ {T('Đối chiếu', 'Check')}</button>
        </div>
        <p className="text-[10px] text-zinc-500 leading-snug">{T('Viết lên ô bằng chuột, ngón tay hoặc bút. Bấm "Đối chiếu" để hiện chữ mẫu màu xanh và tự so sánh. Chưa chấm tự động và chưa kiểm tra thứ tự nét.', 'Write with mouse, finger or pen. Tap "Check" to overlay the green model glyph and compare yourself. No automatic grading and no stroke-order check yet.')}{[...String(text || '')].filter(ch => CJK_RE.test(ch)).length > MAX_CH ? T(' Chỉ hiện ' + MAX_CH + ' ký tự đầu.', ' Showing the first ' + MAX_CH + ' characters.') : ''}</p>
    </div>;
}
