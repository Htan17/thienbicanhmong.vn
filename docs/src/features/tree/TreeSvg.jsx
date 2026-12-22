import { stageOf } from './treeModel.js';
const { useMemo, useId, memo } = React;

// 🌳 Hình cây Thần Mộc vẽ bằng SVG theo THAM SỐ (giai đoạn 1..5, bảng màu lá, cấp ánh sáng 0..4) thay vì ảnh tĩnh,
// để cây đổi được kích thước, màu lá, tán lá và hiệu ứng ánh sáng đúng theo trạng thái người chơi.
// Mọi vị trí lá/lấp lánh sinh từ bộ số ngẫu nhiên có hạt giống cố định → cùng một cây vẽ lại luôn giống hệt (không nhấp nháy khi re-render).
// Hiệu ứng động là CSS (css/styles.css: .tm-*) và tự tắt khi bật "giảm chuyển động".

const rngOf = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f = (n) => Math.round(n * 10) / 10;
const GROUND = 392, CX = 200;

/** Khung nhìn gọn quanh cây theo giai đoạn (dùng cho ảnh nhỏ ở lịch trình). Cảnh chính dùng khung đầy đủ để thấy cây LỚN dần. */
export const TREE_BOX = Object.freeze({ 1: [110, 296, 180, 124], 2: [100, 240, 200, 180], 3: [60, 140, 280, 280], 4: [20, 40, 360, 380], 5: [0, 8, 400, 412] });
export const FULL_BOX = [0, 0, 400, 420];

// Thông số từng giai đoạn cây thân gỗ.
const CFG = {
    3: { h: 118, w0: 19, w1: 8, sway: 9, main: { dy: 26, rx: 66, ry: 44, n: 230 }, leaf: 0.95, br: [[0.4, -1, 32, 62, 5], [0.52, 1, 36, 66, 5], [0.7, -1, 22, 44, 4]], side: [], pend: 0, crystals: 0.8, spark: 9 },
    4: { h: 150, w0: 31, w1: 12, sway: 13, main: { dy: 40, rx: 112, ry: 70, n: 330 }, leaf: 1.1, br: [[0.34, -1, 52, 96, 8], [0.44, 1, 58, 100, 8], [0.6, -1, 38, 70, 6], [0.7, 1, 36, 64, 6]], side: [[-84, 18, 48, 24, 90], [86, 22, 50, 24, 92]], pend: 5, crystals: 1, spark: 16 },
    5: { h: 176, w0: 46, w1: 16, sway: 17, main: { dy: 58, rx: 150, ry: 90, n: 600 }, leaf: 1.25, br: [[0.28, -1, 70, 120, 10], [0.36, 1, 78, 126, 10], [0.5, -1, 60, 96, 8], [0.58, 1, 58, 100, 8], [0.74, -1, 32, 60, 6]], side: [[-104, 22, 60, 30, 130], [104, 24, 62, 30, 135], [0, -70, 62, 30, 90], [-128, 66, 46, 20, 90], [128, 70, 48, 20, 90]], pend: 9, crystals: 1.25, spark: 26 },
};

// Lá bạch quả (hình quạt tròn, có khía nhẹ ở đỉnh) như cây vàng trong ảnh gốc: nhỏ, dày, xếp chồng thành tầng.
const LEAF = [[0, 0], [4, -6], [13, -7], [18, 0], [13, 7], [4, 6], [0, 0]];
function leafD(x, y, ang, s) {
    const c = Math.cos(ang), sn = Math.sin(ang), P = LEAF.map(([px, py]) => [f(x + s * (px * c - py * sn)), f(y + s * (px * sn + py * c))]);
    let d = 'M' + P[0][0] + ' ' + P[0][1], cx = P[0][0], cy = P[0][1];
    for (let i = 1; i < P.length; i += 3) { d += 'c'; for (let j = 0; j < 3; j++) { d += f(P[i + j][0] - cx) + ' ' + f(P[i + j][1] - cy) + (j < 2 ? ' ' : ''); } cx = P[i + 2][0]; cy = P[i + 2][1]; }
    return d;
}
const hex3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, b, t) => { const A = hex3(a), B = hex3(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** Tán lá: các lá nhỏ tô theo ĐỘ CAO (trên sáng, dưới tối) để có khối; gộp theo (dải, màu) cho ít phần tử DOM. Trả về layers [{ color, band, d }]. */
const PHONE = (() => { try { return matchMedia('(max-width: 640px), (pointer: coarse)').matches; } catch (e) { return false; } })();
const LEAF_SIZE = PHONE ? 0.41 : 0.37, LEAF_DENSITY = PHONE ? 1.5 : 1.9;
function canopy(rnd, cl, pal, scale) {
    const cols = pal.colors, L = cols.length, items = [];
    for (let i = 0; i < Math.round(cl.n * LEAF_DENSITY); i++) {
        const th = rnd() * Math.PI * 2, r = Math.pow(rnd(), 0.62), sn = Math.sin(th);
        const x = cl.cx + Math.cos(th) * cl.rx * r, y = cl.cy + (sn > 0 ? sn * cl.ry * 0.62 : sn * cl.ry) * r;
        const ang = Math.atan2(y - cl.cy, x - cl.cx) + (rnd() - 0.5) * 1.5 + 0.2;
        const s = scale * LEAF_SIZE * (0.8 + rnd() * 0.6) * (r > 0.7 ? 1.08 : 0.95);
        const t = Math.max(0, Math.min(1, 0.66 + (cl.cy - y) / (cl.ry * 1.9) + (rnd() - 0.5) * 0.4)), lvl = Math.min(4, Math.floor(t * 5));
        let col;
        if (pal.multi) { const base = cols[Math.floor(th / (Math.PI * 2) * L + rnd() * 1.2 + r * 0.8) % L]; col = lvl < 2 ? mixc(base, '#1b1030', 0.34 - 0.14 * lvl) : lvl > 2 ? mixc(base, '#ffffff', 0.2 * (lvl - 2)) : base; }
        else { const u = lvl / 4; col = rnd() < 0.025 && lvl >= 3 ? cols[3 % L] : u < 0.5 ? mixc(cols[0], cols[1], u * 2) : mixc(cols[1], cols[2], (u - 0.5) * 2); }
        items.push({ r, col, d: leafD(x, y, ang, s) });
    }
    items.sort((a, b) => a.r - b.r);
    const layers = [], idx = new Map();
    for (const it of items) { const band = it.r < 0.45 ? 0 : it.r < 0.8 ? 1 : 2, key = band + ':' + it.col; let g = idx.get(key); if (!g) { g = { color: it.col, band, d: '' }; idx.set(key, g); layers.push(g); } g.d += it.d; }
    layers.sort((a, b) => a.band - b.band);
    return layers;
}
function trunkOf(h, w0, w1, sway) {
    const N = 28, c = [];
    for (let i = 0; i <= N; i++) { const t = i / N; c.push([CX + sway * Math.sin(t * 4.2) * (1 - 0.3 * t), GROUND - h * t, w1 + (w0 - w1) * Math.pow(1 - t, 1.5) + w0 * 0.55 * Math.pow(1 - t, 9)]); }
    const Lf = [], Rt = [];
    c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(N, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], ln = Math.hypot(tx, ty) || 1, nx = -ty / ln, ny = tx / ln; Lf.push([f(p[0] + nx * p[2] / 2), f(p[1] + ny * p[2] / 2)]); Rt.push([f(p[0] - nx * p[2] / 2), f(p[1] - ny * p[2] / 2)]); });
    const d = 'M' + Lf.join('L') + 'L' + Rt.reverse().join('L') + 'Z';
    const vein = (k) => 'M' + c.map((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(N, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], ln = Math.hypot(tx, ty) || 1; return f(p[0] + (-ty / ln) * p[2] * k) + ' ' + f(p[1] + (tx / ln) * p[2] * k); }).join('L');
    return { d, center: c, top: c[N], vein };
}
// Thớ gỗ: [vị trí ngang theo bề rộng thân, độ uốn, pha, nét, màu, độ mờ] — nét liền, sẫm xen sáng nhẹ.
const GRAIN = [[-0.32, 0.05, 0.4, 2.2, '#140803', 0.55], [-0.17, 0.07, 2.1, 1.1, '#8a5a2b', 0.45], [-0.03, 0.08, 4.0, 2, '#1c0c04', 0.5], [0.13, 0.06, 1.2, 1, '#b57b35', 0.5], [0.27, 0.05, 3.1, 1.6, '#2a1406', 0.5], [0.37, 0.03, 5.0, 0.9, '#e0a54e', 0.45]];
function grainD(tr, off, amp, ph) {
    const c = tr.center, N = c.length - 1;
    return 'M' + c.slice(1).map((p, j) => { const i = j + 1, a = c[i - 1], b = c[Math.min(N, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], ln = Math.hypot(tx, ty) || 1, k = off + amp * Math.sin(i * 0.55 + ph); return f(p[0] + (-ty / ln) * p[2] * k) + ' ' + f(p[1] + (tx / ln) * p[2] * k); }).join('L');
}
const blob = (c) => { const rx = c.rx * 0.56, ry = c.ry * 0.56; return 'M' + f(c.cx - rx) + ' ' + f(c.cy) + 'C' + f(c.cx - rx) + ' ' + f(c.cy - ry * 1.33) + ' ' + f(c.cx + rx) + ' ' + f(c.cy - ry * 1.33) + ' ' + f(c.cx + rx) + ' ' + f(c.cy) + 'C' + f(c.cx + rx) + ' ' + f(c.cy + ry * 0.72) + ' ' + f(c.cx - rx) + ' ' + f(c.cy + ry * 0.72) + ' ' + f(c.cx - rx) + ' ' + f(c.cy) + 'Z'; };
const star = (x, y, s) => 'M' + f(x) + ' ' + f(y - s) + 'L' + f(x + s * 0.26) + ' ' + f(y - s * 0.26) + 'L' + f(x + s) + ' ' + f(y) + 'L' + f(x + s * 0.26) + ' ' + f(y + s * 0.26) + 'L' + f(x) + ' ' + f(y + s) + 'L' + f(x - s * 0.26) + ' ' + f(y + s * 0.26) + 'L' + f(x - s) + ' ' + f(y) + 'L' + f(x - s * 0.26) + ' ' + f(y - s * 0.26) + 'Z';
const shard = (x, y, w, h, lean) => f(x) + ',' + f(y) + ' ' + f(x + w * 0.5 + lean) + ',' + f(y - h) + ' ' + f(x + w) + ',' + f(y);

function GroundScene({ id }) {   // cảnh nền đã có nền đá/pha lê: chỉ cần bóng + một ụ đất nhỏ để gieo cây
    return (<g>
        <ellipse cx={CX} cy={GROUND + 8} rx="104" ry="12" fill="#000" opacity=".38" />
        <path d="M112 404C132 382 168 372 200 372S268 382 288 404Z" fill="#5b3a1e" />
        <path d="M122 396C150 380 250 380 278 396C246 388 154 388 122 396Z" fill="#3f6212" opacity=".9" />
        <g stroke="#65a30d" strokeWidth="1.6" strokeLinecap="round"><path d="M146 392l-3-9M152 391l1-10M248 391l-1-10M255 392l3-9" /></g>
    </g>);
}
function Ground({ id, stage, k }) {
    const rocks = stage >= 2;
    return (<g>
        <ellipse cx={CX} cy={GROUND + 10} rx={96 + stage * 12} ry="13" fill="#000" opacity=".4" />
        <path d="M66 404C88 376 150 364 200 364S312 376 334 404Z" fill={'url(#' + id + 'rock)'} />
        <path d="M86 384C126 366 274 366 314 384C270 376 130 376 86 384Z" fill={'url(#' + id + 'moss)'} />
        {rocks && <g><ellipse cx="112" cy="392" rx="15" ry="8" fill="#52525b" /><ellipse cx="108" cy="389" rx="9" ry="4" fill="#71717a" opacity=".7" /><ellipse cx="292" cy="394" rx="18" ry="9" fill="#52525b" /><ellipse cx="288" cy="391" rx="10" ry="4" fill="#71717a" opacity=".7" /></g>}
        {stage >= 2 && <g fill="#c084fc"><circle cx="140" cy="383" r="3" /><circle cx="262" cy="384" r="3.2" /><circle cx="158" cy="386" r="2.2" fill="#f0abfc" /><circle cx="244" cy="387" r="2.4" fill="#f0abfc" /></g>}
        {k.crystals > 0 && <g>
            {[[78, 398, 13, 44, -3], [91, 402, 11, 30, 3], [66, 404, 9, 24, -4]].map((a, i) => <polygon key={'l' + i} points={shard(a[0], a[1], a[2] * k.crystals, a[3] * k.crystals, a[4])} fill={'url(#' + id + 'cry)'} stroke="#ccfbf1" strokeWidth=".8" opacity=".95" />)}
            {[[318, 400, 13, 40, 3], [331, 404, 10, 28, -3], [306, 405, 9, 22, 4]].map((a, i) => <polygon key={'r' + i} points={shard(a[0], a[1], a[2] * k.crystals, a[3] * k.crystals, a[4])} fill={'url(#' + id + 'cry)'} stroke="#ccfbf1" strokeWidth=".8" opacity=".95" />)}
        </g>}
    </g>);
}

function Seed({ id, pal, light }) {
    const c = pal.colors;
    return (<g>
        <circle cx={CX} cy="372" r={54 + light * 10} fill={'url(#' + id + 'halo)'} opacity={0.55 + light * 0.08} />
        <g className="tm-breathe" style={{ transformOrigin: CX + 'px 372px' }}>
            <ellipse cx={CX} cy="376" rx="52" ry="14" fill="none" stroke="#fde047" strokeWidth="1.2" opacity=".55" className="tm-spin-s" />
            <path d="M200 334C224 334 236 358 236 378C236 396 221 405 200 405C179 405 164 396 164 378C164 358 176 334 200 334Z" fill={'url(#' + id + 'seed)'} stroke="#fef08a" strokeWidth="1.4" />
            <path d="M200 338C193 358 193 384 200 404" fill="none" stroke="#b45309" strokeWidth="1.6" opacity=".55" />
            <ellipse cx="184" cy="360" rx="7" ry="15" transform="rotate(18 184 360)" fill="#fffbeb" opacity=".55" />
            <g fill="#fffbeb" opacity=".85"><circle cx="216" cy="372" r="2.2" /><circle cx="219" cy="386" r="1.6" /><circle cx="212" cy="394" r="1.3" /></g>
            <path d="M200 334C196 322 186 318 178 320C181 330 190 336 200 334ZM200 334C204 320 216 316 224 319C220 330 211 336 200 334Z" fill={c[1]} stroke="#fef9c3" strokeWidth="1" />
        </g>
    </g>);
}
function Sprout({ id, pal, light }) {
    const c = pal.colors, leaf = 'M0 0C14-22 46-22 62 0C46 20 14 20 0 0Z';
    return (<g>
        <circle cx={CX} cy="340" r={70 + light * 12} fill={'url(#' + id + 'halo)'} opacity={0.5 + light * 0.08} />
        <path d="M200 392C197 372 206 352 200 322" fill="none" stroke={'url(#' + id + 'stem)'} strokeWidth="6" strokeLinecap="round" />
        <g transform="translate(200 354) rotate(-150)"><path d={leaf} transform="scale(.36)" fill={'url(#' + id + 'leaf)'} stroke="#fde68a" strokeWidth="1.2" /></g>
        <g transform="translate(201 346) rotate(-32)"><path d={leaf} transform="scale(.4)" fill={'url(#' + id + 'leaf)'} stroke="#fde68a" strokeWidth="1.2" /></g>
        <g className="tm-breathe" style={{ transformOrigin: '200px 324px' }}>
            <g transform="translate(200 324) rotate(-160) scale(.65)"><path d={leaf} fill={'url(#' + id + 'leaf)'} stroke="#fde68a" strokeWidth="1.4" /><path d="M2 0C20-2 40-1 58-1" stroke="#fef9c3" strokeWidth="1.2" opacity=".8" fill="none" /></g>
            <g transform="translate(200 324) rotate(-22) scale(.65)"><path d={leaf} fill={'url(#' + id + 'leaf)'} stroke="#fde68a" strokeWidth="1.4" /><path d="M2 0C20-2 40-1 58-1" stroke="#fef9c3" strokeWidth="1.2" opacity=".8" fill="none" /></g>
        </g>
        <g fill="#fffbeb">{[[152, 312, 5], [246, 300, 4], [176, 282, 3], [228, 340, 3], [160, 354, 2.5], [214, 270, 4.5]].map(([x, y, r], i) => <path key={i} d={star(x, y, r)} className="tm-tw" style={{ animationDelay: '-' + i * 0.5 + 's' }} />)}</g>
    </g>);
}

// Máy yếu / tiết kiệm dữ liệu → bỏ hiệu ứng động bên trong tán cây (chỉ còn cả cây đung đưa nhẹ, do trình duyệt tự vẽ bằng GPU).
const LITE = (() => { try { const n = navigator, c = n.connection || {}; return !!(c.saveData || (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (window.matchMedia && matchMedia('(prefers-reduced-data: reduce)').matches)); } catch (e) { return false; } })();
const SPARK_LAYERS = 3;

/** Cành nối liền: mỗi cụm lá có một cành lớn mọc từ thân, từ cành lại toả nhánh vừa và nhánh con vào trong tán. */
function limbsOf(rnd, tr, clusters, w1) {
    const out = [];
    const q = (a, c, b, u) => [0, 1].map((i) => (1 - u) * (1 - u) * a[i] + 2 * (1 - u) * u * c[i] + u * u * b[i]);
    const add = (a, c, b, w) => { out.push({ d: 'M' + f(a[0]) + ' ' + f(a[1]) + 'Q' + f(c[0]) + ' ' + f(c[1]) + ' ' + f(b[0]) + ' ' + f(b[1]), w: f(w) }); };
    clusters.forEach((cl, ci) => {
        const s = tr.center[ci === 0 ? 26 : Math.max(14, Math.min(26, Math.round(20 + (tr.top[1] - cl.cy) / 8)))];
        const a = [s[0], s[1]], b = [cl.cx, cl.cy + cl.ry * 0.15], c = [a[0] + (b[0] - a[0]) * 0.3, b[1] + (a[1] - b[1]) * 0.2], w = w1 * (ci === 0 ? 0.7 : 0.6);
        add(a, c, b, w);
        const n = ci === 0 ? 14 : 6;
        for (let i = 0; i < n; i++) {
            const from = q(a, c, b, 0.35 + 0.65 * rnd()), th = (i + rnd() * 0.8) / n * Math.PI * 2, r = 0.55 + rnd() * 0.4;
            const to = [cl.cx + Math.cos(th) * cl.rx * r, cl.cy + Math.sin(th) * cl.ry * r * (Math.sin(th) > 0 ? 0.55 : 0.9)];
            const mid = [(from[0] + to[0]) / 2 + (rnd() - 0.5) * 16, (from[1] + to[1]) / 2 - 4 - rnd() * 10];
            add(from, mid, to, w * 0.4);
            const j = q(from, mid, to, 0.55), end = [to[0] + (rnd() - 0.5) * cl.rx * 0.45, to[1] - rnd() * cl.ry * 0.35];
            add(j, [(j[0] + end[0]) / 2, j[1] - 6], end, w * 0.18);
        }
    });
    return out;
}

/** Dữ liệu hình học của cây thân gỗ (giai đoạn 3..5); tính một lần theo (giai đoạn, bảng màu, ánh sáng). */
function useWood(st, pal, light) {
    const k = CFG[Math.max(3, st)];
    const g = useMemo(() => {
        if (st < 3) return null;
        const tr = trunkOf(k.h, k.w0, k.w1, k.sway), top = tr.top, ccx = top[0], ccy = top[1] - k.main.dy;
        const branches = k.br.map(([t, side, dx, dy, w]) => { const p = tr.center[Math.round(t * 28)], ex = p[0] + side * dx, ey = p[1] - dy; return { d: 'M' + f(p[0]) + ' ' + f(p[1]) + 'Q' + f(p[0] + side * dx * 0.2) + ' ' + f(p[1] - dy * 0.85) + ' ' + f(ex) + ' ' + f(ey), w, ex, ey }; });
        const clusters = [{ cx: ccx, cy: ccy, rx: k.main.rx, ry: k.main.ry, n: k.main.n }, ...k.side.map(([ox, oy, rx, ry, n]) => ({ cx: ccx + ox, cy: ccy + oy, rx, ry, n }))];
        const limbs = limbsOf(rngOf(st * 97 + 11), tr, clusters, k.w1);
        return { tr, ccx, ccy, branches, clusters, limbs };
    }, [st]);
    // Lá: sinh lại khi đổi bảng màu (cùng bộ số ngẫu nhiên → cùng vị trí, chỉ đổi màu)
    const layers = useMemo(() => (g ? g.clusters.map((cl, i) => canopy(rngOf(st * 131 + i * 17 + 5), cl, pal, k.leaf)) : null), [g, pal, st]);
    const spark = useMemo(() => { if (!g) return null; const r = rngOf(st * 53 + 9); return Array.from({ length: k.spark * 3 + light * 6 }, (_, i) => { const a = r() * 6.283, d = 0.7 + r() * 0.55; return { d: star(g.ccx + Math.cos(a) * k.main.rx * d, g.ccy + Math.sin(a) * k.main.ry * d, (i % 5 ? 1.4 + r() * 2.2 : 4 + r() * 2.5)), delay: (r() * 3).toFixed(2), i }; }); }, [g, st, light]);
    const pend = useMemo(() => { if (!g) return null; const r = rngOf(st * 71 + 3), out = []; for (let i = 0; i < k.pend; i++) { const u = k.pend === 1 ? 0 : i / (k.pend - 1) - 0.5, x = g.ccx + u * k.main.rx * 1.45, y0 = g.ccy + 0.5 * k.main.ry * Math.sqrt(Math.max(0, 1 - Math.pow((x - g.ccx) / k.main.rx, 2))) - 4, len = 22 + r() * 46; out.push({ x, y0, len, delay: (r() * 3).toFixed(2) }); } return out; }, [g, st]);
    return g && { k, g, layers, spark, pend, ring: st === 5 || (st === 4 && light >= 4) };
}

// ── Các "lớp" của cây. Ở chế độ 1 SVG (ảnh nhỏ, máy yếu) mỗi lớp tự có class hoạt ảnh; ở chế độ nhiều lớp (cảnh chính) mỗi lớp là một <svg> riêng
//    và hoạt ảnh chạy trên cả <svg> (transform/opacity) nên do GPU ghép lớp, không bắt trình duyệt vẽ lại cả cây ở mỗi khung hình.
const org = (g) => ({ transformOrigin: f(g.ccx) + 'px ' + f(g.ccy) + 'px' });
function Halo({ W, id, stage, light, anim }) {
    const { g, k } = W;
    return <circle className={anim ? 'tm-pulse' : undefined} style={anim ? { transformOrigin: g.ccx + 'px ' + (g.ccy + 10) + 'px' } : undefined} cx={g.ccx} cy={g.ccy + 10} r={k.main.rx * 1.06 + light * 12} fill={'url(#' + id + 'halo)'} opacity={Math.min(1, 0.65 + stage * 0.05 + light * 0.07)} />;
}
function Aura({ W, id, light, anim }) {
    const { g, k, ring } = W;
    return (<g>
        {light >= 3 && <g className={anim ? 'tm-spin' : undefined} style={anim ? org(g) : undefined} opacity={0.1 + light * 0.03}>{Array.from({ length: 8 }, (_, i) => <path key={i} d={'M' + f(g.ccx) + ' ' + f(g.ccy) + 'L' + f(g.ccx - 16) + ' ' + f(g.ccy - k.main.ry * 1.9) + 'L' + f(g.ccx + 16) + ' ' + f(g.ccy - k.main.ry * 1.9) + 'Z'} fill={'url(#' + id + 'ray)'} transform={'rotate(' + i * 45 + ' ' + f(g.ccx) + ' ' + f(g.ccy) + ')'} />)}</g>}
        {ring && <g className={anim ? 'tm-spin-s' : undefined} style={anim ? org(g) : undefined} fill="none" strokeLinecap="round">
            <ellipse cx={g.ccx} cy={g.ccy} rx={k.main.rx * 1.12} ry={k.main.ry * 0.5} stroke={'url(#' + id + 'gold)'} strokeWidth="2.4" strokeDasharray="120 40 40 40" transform={'rotate(-14 ' + f(g.ccx) + ' ' + f(g.ccy) + ')'} />
            <ellipse cx={g.ccx} cy={g.ccy} rx={k.main.rx * 1.22} ry={k.main.ry * 0.62} stroke={'url(#' + id + 'gold)'} strokeWidth="1.4" strokeDasharray="60 30 10 30" opacity=".8" transform={'rotate(12 ' + f(g.ccx) + ' ' + f(g.ccy) + ')'} />
        </g>}
    </g>);
}
function Bands({ W, id, pal, bands, anim }) {   // tán lá: mỗi "dải" (0 trong · 1 giữa · 2 ngoài) là một nhóm path đã gộp
    const { g, layers } = W;
    return bands.map((b) => {
        const paths = layers.map((cl, ci) => cl.filter((l) => l.band === b).map((l, i) => <path key={ci + '_' + i} d={l.d} fill={l.color} stroke={b === 2 ? 'rgba(255,246,176,.55)' : undefined} strokeWidth={b === 2 ? 0.35 : undefined} />));
        return (<g key={b}>
            <g className={anim ? 'tm-lf tm-lf' + b : undefined} style={anim ? org(g) : undefined}>{paths}</g>
        </g>);
    });
}
/** Rễ loe ra từ chính thân: mỗi rễ là một mảng thuôn, bắt đầu bên trong thân nên không hở mối nối. */
function rootsOf(tr, w0) {
    const P = tr.center[5], x = P[0], y = P[1], h = P[2] / 2, R = Math.max(48, w0 * 2.1), base = w0 * 0.75;
    const side = (k) => 'M' + f(x + k * (h - 1.5)) + ' ' + f(y) + 'C' + f(CX + k * base * 0.8) + ' 384 ' + f(CX + k * R * 0.65) + ' 388 ' + f(CX + k * R) + ' 405C' + f(CX + k * R * 0.6) + ' 399 ' + f(CX + k * R * 0.3) + ' 406 ' + CX + ' 398L' + f(x) + ' ' + f(y) + 'Z';
    const front = 'M' + f(x - h * 0.6) + ' ' + f(y + 8) + 'C' + f(CX - w0 * 0.2) + ' 394 ' + f(CX - w0 * 0.4) + ' 404 ' + f(CX - w0 * 0.85) + ' 413C' + f(CX - w0 * 0.2) + ' 409 ' + f(CX + w0 * 0.2) + ' 402 ' + f(x + h * 0.3) + ' ' + f(y + 8) + 'Z';
    return [side(-1), side(1), front];
}
function Body({ W, id, stage, pal, anim, withLeaves0 }) {   // rễ, nhánh, thân, khối nền tán lá (+ dải lá trong cùng khi nhiều lớp)
    const { g, k } = W;
    return (<g>
        <g fill="none" stroke={'url(#' + id + 'wood)'} strokeLinecap="round">{g.branches.map((b, i) => <path key={i} d={b.d} strokeWidth={b.w} />)}</g>
        <path d={g.tr.d} fill={'url(#' + id + 'bark)'} stroke="#3b2410" strokeWidth="1" strokeLinejoin="round" />
        <g fill={'url(#' + id + 'bark)'}>{rootsOf(g.tr, k.w0).map((d, i) => <path key={i} d={d} />)}</g>
        <g fill="none" strokeLinecap="round">{GRAIN.map(([off, amp, ph, w, col, op], i) => <path key={i} d={grainD(g.tr, off, amp, ph)} stroke={col} strokeWidth={w * (stage === 3 ? 0.6 : 1)} opacity={op} />)}</g>
        {g.clusters.map((cl, i) => <path key={'b' + i} d={blob(cl)} fill={pal.multi ? '#2a1b4d' : mixc(pal.colors[0], pal.colors[1], 0.55)} opacity=".45" />)}
        {g.clusters.map((cl, i) => <path key={'m' + i} d={blob({ ...cl, rx: cl.rx * 0.62, ry: cl.ry * 0.62 })} fill={pal.multi ? '#4c2c86' : pal.colors[1]} opacity=".35" />)}
        <g fill="none" stroke="#4a2a12" strokeLinecap="round">{g.limbs.map((b, i) => <path key={i} d={b.d} strokeWidth={b.w} />)}</g>
        {withLeaves0 && <Bands W={W} id={id} pal={pal} bands={[0]} anim={false} />}
    </g>);
}
function Pendants({ W, id, anim }) {
    return W.pend.map((p, i) => <g key={i} className={anim ? 'tm-sway' : undefined} style={anim ? { animationDelay: '-' + p.delay + 's' } : undefined}><line x1={f(p.x)} y1={f(p.y0)} x2={f(p.x)} y2={f(p.y0 + p.len)} stroke="#fde68a" strokeWidth="1" opacity=".8" /><path d={'M' + f(p.x) + ' ' + f(p.y0 + p.len - 1) + 'l4.5 6.5l-4.5 8l-4.5-8Z'} fill={'url(#' + id + 'gold)'} stroke="#fffbeb" strokeWidth=".7" /></g>);
}
const Sparks = ({ W, anim, only }) => W.spark.filter((x) => only == null || x.i % SPARK_LAYERS === only).map((x) => <path key={x.i} d={x.d} fill="#fffbeb" className={anim ? 'tm-tw' : undefined} style={anim ? { animationDelay: '-' + x.delay + 's' } : undefined} />);

const Layer = ({ vb, cls, style, children, defs }) => <svg className={'tm-layer ' + cls} style={style} viewBox={vb} preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">{defs}{children}</svg>;

/** Cây Thần Mộc. stage 1..5; palette = một phần tử PALETTES; light = 0..4; box = TREE_BOX[stage] | FULL_BOX; ground = vẽ nền đất.
 *  animate=true + khung đầy đủ (cảnh chính) → vẽ nhiều lớp <svg> để hiệu ứng chạy bằng GPU. */
function TreeSvgImpl({ stage = 1, palette, light = 0, box, ground = true, label, className = '', animate = true }) {
    const st = Math.min(5, Math.max(1, Math.floor(stage) || 1)), id = 'tm' + useId().replace(/[^a-zA-Z0-9]/g, ''), pal = palette || { colors: ['#15803d', '#4ade80', '#bbf7d0', '#fde047'] };
    const c = pal.colors, vb = (box || FULL_BOX).join(' '), k = CFG[Math.max(3, st)] || CFG[3], L = Math.min(4, Math.max(0, light | 0));
    const accent = pal.multi ? '#fde047' : c[1];
    const W = useWood(st, pal, L);
    const layered = !!(W && animate && !box && !LITE);
    const defs = (
        <defs>
            <filter id={id + 'glow'} x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="4.5" /></filter>
            <radialGradient id={id + 'halo'}><stop offset="0" stopColor={accent} stopOpacity=".55" /><stop offset=".55" stopColor={accent} stopOpacity=".16" /><stop offset="1" stopColor={accent} stopOpacity="0" /></radialGradient>
            <radialGradient id={id + 'seed'} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#fffbeb" /><stop offset=".45" stopColor="#facc15" /><stop offset="1" stopColor="#b45309" /></radialGradient>
            <linearGradient id={id + 'wood'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#170a05" /><stop offset=".5" stopColor="#4a2a12" /><stop offset=".85" stopColor="#74451b" /><stop offset="1" stopColor="#c98a2e" /></linearGradient>
            <linearGradient id={id + 'bark'} gradientUnits="userSpaceOnUse" x1={CX - 42} y1="0" x2={CX + 70} y2="0"><stop offset="0" stopColor="#170a05" /><stop offset=".4" stopColor="#4a2a12" /><stop offset=".72" stopColor="#74451b" /><stop offset="1" stopColor="#8a5520" /></linearGradient>
            <linearGradient id={id + 'gold'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fef9c3" /><stop offset=".5" stopColor="#fbbf24" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
            <linearGradient id={id + 'stem'} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#a16207" /><stop offset=".5" stopColor="#84cc16" /><stop offset="1" stopColor="#fde047" /></linearGradient>
            <linearGradient id={id + 'leaf'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c[0]} /><stop offset=".6" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>
            <linearGradient id={id + 'ray'} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff7c2" stopOpacity=".9" /><stop offset="1" stopColor="#fff7c2" stopOpacity="0" /></linearGradient>
            <linearGradient id={id + 'cry'} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#0f766e" /><stop offset=".6" stopColor="#2dd4bf" /><stop offset="1" stopColor="#ccfbf1" /></linearGradient>
            <linearGradient id={id + 'rock'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#52525b" /><stop offset="1" stopColor="#18181b" /></linearGradient>
            <linearGradient id={id + 'moss'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4d7c0f" /><stop offset="1" stopColor="#14532d" /></linearGradient>
        </defs>);
    const gnd = ground === 'scene' ? <GroundScene id={id} /> : ground && <Ground id={id} stage={st} k={st >= 3 ? k : { crystals: 0 }} />;
    const aria = label || stageOf(st).vi;

    if (layered) {
        const o = { transformOrigin: f((W.g.ccx / 400) * 100) + '% ' + f((W.g.ccy / 420) * 100) + '%' };
        return (
            <div className={'tm-svg tm-live tm-lay ' + className} role="img" aria-label={aria}>
                <Layer vb={vb} cls="tm-L-halo" style={o} defs={defs}><Halo W={W} id={id} stage={st} light={L} anim={false} /></Layer>
                <Layer vb={vb} cls="tm-L-aura" style={o}><Aura W={W} id={id} light={L} anim={false} /></Layer>
                <Layer vb={vb} cls="tm-L-base">{gnd}<Body W={W} id={id} stage={st} pal={pal} anim={false} withLeaves0 /></Layer>
                <Layer vb={vb} cls="tm-L-lfA" style={o}><Bands W={W} id={id} pal={pal} bands={[1]} anim={false} /></Layer>
                <Layer vb={vb} cls="tm-L-lfB" style={o}><Bands W={W} id={id} pal={pal} bands={[2]} anim={false} /></Layer>
                {W.pend.length > 0 && <Layer vb={vb} cls="tm-L-pend" style={o}><Pendants W={W} id={id} anim={false} /></Layer>}
                {Array.from({ length: SPARK_LAYERS }, (_, n) => <Layer key={n} vb={vb} cls={'tm-L-sp tm-L-sp' + n}><Sparks W={W} anim={false} only={n} /></Layer>)}
            </div>
        );
    }
    const anim = !!animate && !LITE;   // 1 SVG: LITE → tắt hoạt ảnh bên trong
    return (
        <svg className={'tm-svg ' + (animate ? 'tm-live ' : 'tm-still ') + (LITE ? 'tm-lite ' : '') + className} viewBox={vb} role="img" aria-label={aria} preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
            {defs}
            {gnd}
            {st === 1 && <Seed id={id} pal={pal} light={L} />}
            {st === 2 && <Sprout id={id} pal={pal} light={L} />}
            {W && <g>
                <Halo W={W} id={id} stage={st} light={L} anim={anim} />
                <Aura W={W} id={id} light={L} anim={anim} />
                <Body W={W} id={id} stage={st} pal={pal} anim={anim} />
                <Bands W={W} id={id} pal={pal} bands={[0, 1, 2]} anim={anim} />
                {W.pend.length > 0 && <Pendants W={W} id={id} anim={anim} />}
                <Sparks W={W} anim={anim} />
            </g>}
        </svg>
    );
}
export const TreeSvg = memo(TreeSvgImpl);
