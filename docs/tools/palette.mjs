// Bảng màu "Dịu mắt": sinh css/calm.css từ MỌI khai báo màu trong css/styles.css và css/tailwind.css.
// Không sửa hai tệp gốc (giao diện đen–vàng cũ vẫn còn, chọn lại được trong Cá nhân hoá). build.mjs gọi tệp này.
// Quy tắc: chuyển sang OKLCH, ép độ sáng vào dải vừa phải (không đen/trắng thuần), giảm mạnh độ bão hoà,
// nền/chữ trung tính ngả xanh xám, sắc ấm của điểm nhấn (vàng kim) đổi sang xanh thép.
// Muốn chỉnh tông: sửa NEUTRAL, HUES, CURVES bên dưới rồi chạy `npm run build`.

export const NEUTRAL = { hue: 258, chroma: { bg: 0.018, text: 0.014, border: 0.022, shadow: 0.02, accent: 0.016 } };
export const CHROMA = { scale: 0.48, cap: { bg: 0.072, text: 0.082, border: 0.07, shadow: 0.06, accent: 0.078 } };
// [từ góc, tới góc, góc đích]: gộp các sắc gốc vào một nhóm sắc dịu, vẫn phân biệt được đúng / sai / cảnh báo.
export const HUES = [
    [0, 38, 15],     // đỏ -> hồng đất (sai)
    [38, 62, 62],    // cam -> cát (cảnh báo)
    [62, 116, 238],  // vàng kim / hổ phách -> xanh thép (điểm nhấn chính)
    [116, 172, 157], // xanh lá -> xanh xô thơm (đúng)
    [172, 202, 180], // ngọc
    [202, 232, 208], // lam ngọc
    [232, 270, 252], // lam
    [270, 292, 283], // chàm -> oải hương
    [292, 322, 308], // tím
    [322, 360, 348], // hồng
];
// Đường cong độ sáng: [độ sáng gốc, độ sáng mới]. Tách theo vai trò để chữ vẫn đọc được trên nền.
export const CURVES = {
    dark: {
        bg: [[0, .262], [.14, .285], [.21, .305], [.27, .335], [.37, .385], [.45, .43], [.55, .49], [.65, .57], [.72, .69], [.8, .755], [.9, .83], [1, .885]],
        text: [[0, .25], [.3, .3], [.37, .47], [.44, .6], [.55, .7], [.71, .775], [.87, .85], [1, .905]],
        border: [[0, .24], [.21, .36], [.27, .395], [.37, .445], [.44, .5], [.55, .57], [.71, .66], [.8, .7], [1, .82]],
        shadow: [[0, .17], [.5, .36], [.8, .62], [1, .76]],
        accent: [[0, .262], [.3, .36], [.55, .58], [.8, .755], [1, .89]],
    },
    light: {
        bg: [[0, .4], [.5, .62], [.87, .862], [.92, .895], [.967, .925], [.985, .94], [1, .952]],
        text: [[0, .3], [.21, .325], [.27, .365], [.37, .42], [.44, .465], [.55, .515], [.71, .59], [.87, .7], [1, .95]],
        border: [[0, .45], [.37, .53], [.55, .63], [.71, .74], [.87, .825], [.92, .862], [1, .925]],
        shadow: [[0, .3], [.5, .45], [.8, .68], [1, .86]],
        accent: [[0, .32], [.3, .4], [.55, .55], [.8, .72], [1, .9]],
    },
};
const SHADOW_ALPHA = { neutral: 0.7, color: 0.55 };
const BUTTON_SHADE = 'inset 0 0 0 999px rgba(18,28,48,.3)';

const lerp = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
};
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function rgbToOklch([r, g, b]) {
    const [R, G, B] = [r, g, b].map((v) => toLin(v / 255));
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(a, bb), (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360];
}
export function oklchToRgb(L, C, H) {
    const rad = H * Math.PI / 180;
    for (let c = C; ; c -= 0.004) {
        const a = Math.max(0, c) * Math.cos(rad), b = Math.max(0, c) * Math.sin(rad);
        const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
        const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
        if (c <= 0 || lin.every((v) => v >= -1e-4 && v <= 1.0001)) return lin.map((v) => Math.round(Math.min(1, Math.max(0, toSrgb(Math.min(1, Math.max(0, v))))) * 255));
    }
}
const mapHue = (h) => (HUES.find(([a, b]) => h >= a && h < b) || HUES[0])[2];

/** Đổi một màu [r,g,b] theo vai trò ('bg'|'text'|'border'|'shadow'|'accent') và nền ('dark'|'light'). */
export function mapColor(rgb, role, theme = 'dark') {
    const [L, C, H] = rgbToOklch(rgb);
    const neutral = C < 0.045; // kể cả màu be #f5f5dc: đưa về trung tính mát
    const L2 = lerp(CURVES[theme][role], Math.min(1, Math.max(0, L)));
    return neutral ? oklchToRgb(L2, NEUTRAL.chroma[role], NEUTRAL.hue) : oklchToRgb(L2, Math.min(C * CHROMA.scale, CHROMA.cap[role]), mapHue(H));
}

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const LITERAL = /url\((?:"[^"]*"|'[^']*'|[^)]*)\)|var\(--[\w-]+|#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])|rgba?\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|(?<![\w-])(?:black|white)(?![\w-])/gi;

function parseLiteral(t) {
    const s = t.toLowerCase();
    if (s === 'black') return { rgb: [0, 0, 0] };
    if (s === 'white') return { rgb: [255, 255, 255] };
    if (s[0] === '#') {
        let h = s.slice(1); if (h.length < 6) h = [...h].map((c) => c + c).join('');
        return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), alpha: h.length === 8 ? String(Math.round(parseInt(h.slice(6), 16) / 255 * 1000) / 1000) : undefined };
    }
    let body = s.slice(s.indexOf('(') + 1, -1), alpha;
    const slash = body.indexOf('/');
    if (slash >= 0) { alpha = t.slice(t.indexOf('(') + 1, -1).slice(slash + 1).trim(); body = body.slice(0, slash); }
    const parts = body.split(/[\s,]+/).filter(Boolean);
    if (alpha === undefined && parts.length === 4) alpha = parts.pop();
    if (parts.length !== 3 || parts.some((p) => !/^-?[\d.]+%?$/.test(p))) return null; // vd rgb(var(--x)): giữ nguyên
    return { rgb: parts.map((p) => Math.round(p.endsWith('%') ? parseFloat(p) * 2.55 : parseFloat(p))), alpha };
}

/** Đổi mọi màu viết thẳng trong một giá trị CSS. */
export function mapValue(value, role, theme) {
    return value.replace(LITERAL, (t) => {
        if (/^(url|var)\(/i.test(t)) return t;
        const c = parseLiteral(t); if (!c) return t;
        const rgb = mapColor(c.rgb, role, theme);
        let { alpha } = c;
        if (role === 'shadow' && alpha !== undefined && /^[\d.]+$/.test(alpha)) alpha = String(Math.round(Number(alpha) * (rgbToOklch(c.rgb)[1] < 0.045 ? SHADOW_ALPHA.neutral : SHADOW_ALPHA.color) * 1000) / 1000);
        if (alpha === undefined || alpha === '1') return hex(rgb);
        return /^[\d.]+%?$/.test(alpha) ? `rgba(${rgb.join(',')},${alpha})` : `rgb(${rgb.join(' ')} / ${alpha})`;
    });
}

// ---------- Đọc CSS (đủ dùng cho hai tệp của dự án: quy tắc, @media/@supports lồng nhau, @keyframes) ----------
function parseCss(css) {
    const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
    let i = 0;
    const until = (stops) => {
        const from = i; let depth = 0, q = '';
        for (; i < src.length; i++) {
            const c = src[i];
            if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
            if (c === '\\') i++; else if (c === '"' || c === "'") q = c; else if (c === '(') depth++; else if (c === ')') depth--; else if (!depth && stops.includes(c)) break;
        }
        return src.slice(from, i);
    };
    const block = () => {
        const out = [];
        while (i < src.length) {
            while (/\s/.test(src[i] || '')) i++;
            if (i >= src.length) break;
            if (src[i] === '}') { i++; break; }
            const head = until('{;}').trim();
            if (src[i] === ';') { i++; continue; }
            if (src[i] !== '{') continue;
            i++;
            if (/^@(media|supports|layer|container|(-[a-z]+-)?keyframes)/i.test(head)) { out.push({ at: head, children: block() }); continue; }
            const body = until('}'); i++;
            if (!head.startsWith('@')) out.push({ sel: head, decls: splitDecls(body) });
        }
        return out;
    };
    return block();
}
function splitDecls(body) {
    const out = []; let depth = 0, q = '', from = 0;
    for (let i = 0; i <= body.length; i++) {
        const c = body[i];
        if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
        if (c === '"' || c === "'") q = c; else if (c === '(') depth++; else if (c === ')') depth--;
        else if (i === body.length || (c === ';' && !depth)) {
            const d = body.slice(from, i), k = d.indexOf(':'); from = i + 1;
            if (k > 0) { const prop = d.slice(0, k).trim(); out.push([prop.startsWith('--') ? prop : prop.toLowerCase(), d.slice(k + 1).trim()]); }
        }
    }
    return out;
}

// Lớp dịu mắt CHỈ ghi đè phần màu (longhand), không đụng kích thước/viền/bố cục. Chép MỌI khai báo màu (kể cả
// transparent/none/inherit) để thứ tự ghi đè giữa các quy tắc y như bản gốc.
const COLOR_PROP = /^(color|caret-color|accent-color|fill|stroke|-webkit-text-fill-color|text-decoration-color|background-color|background-image|border(-(top|right|bottom|left))?-color|outline-color|box-shadow|text-shadow|filter|(-webkit-)?backdrop-filter|--tw-(bg|text|border|ring|divide|placeholder)-opacity|--tw-gradient-.*|--tw-shadow.*|--tw-ring-.*|--tw-drop-shadow)$/;

const splitAt = (s, isSep) => { const out = []; let d = 0, from = 0; for (let i = 0; i <= s.length; i++) { const c = s[i]; if (c === '\\') { i++; continue; } if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (i === s.length || (!d && isSep(c))) { out.push(s.slice(from, i).trim()); from = i + 1; } } return out; };
const splitTop = (s) => splitAt(s, (c) => c === ',');
const words = (s) => splitAt(s, (c) => /\s/.test(c)).filter(Boolean);
const IMAGE = /^((repeating-)?(linear|radial|conic)-gradient\(|url\()/i;
const COLOR_WORD = /^(#|rgba?\(|hsla?\(|var\()|^(transparent|currentcolor|black|white|red)$/i;
const TIMING = /^(-?[\d.]+(m?s)?|linear|ease(-in)?(-out)?|infinite|alternate(-reverse)?|reverse|normal|forwards|backwards|both|running|paused|step-(start|end)|cubic-bezier\(.*|steps\(.*)$/i;
const GLOBAL = /^(inherit|initial|unset|revert)$/i;

/** Đổi một khai báo gốc thành các khai báo màu tương đương (rỗng nếu không dính tới màu). */
export function colorParts(prop, value) {
    const bang = /\s*!\s*important\s*$/i, imp = bang.test(value) ? ' !important' : '', v = value.replace(bang, '');
    const out = (...pairs) => pairs.map(([p, x]) => [p, x + imp]);
    if (prop === 'background') {
        if (GLOBAL.test(v)) return out(['background-color', v], ['background-image', v]);
        if (/^var\([^()]*(\([^()]*\))?[^()]*\)$/.test(v)) return out(['background', v]); // không biết là màu hay ảnh
        const layers = splitTop(v), images = layers.map((l) => words(l).find((w) => IMAGE.test(w)) || 'none');
        const color = words(layers[layers.length - 1]).find((w) => COLOR_WORD.test(w) && !IMAGE.test(w));
        return out(['background-color', color || 'transparent'], ['background-image', images.every((i) => i === 'none') ? 'none' : images.join(',')]);
    }
    const side = prop.match(/^(border(-(top|right|bottom|left))?|outline)$/);
    if (side) return out([prop + '-color', GLOBAL.test(v) ? v : (words(v).find((w) => COLOR_WORD.test(w)) || 'currentColor')]);
    return COLOR_PROP.test(prop) ? out([prop, v]) : [];
}
const animationNames = (v) => splitTop(v).map((layer) => words(layer.replace(/\s*!\s*important\s*$/i, '')).find((w) => !TIMING.test(w)) || 'none').join(',');

const roleOf = (prop, clipText) => {
    if (prop.startsWith('--')) {
        if (/gradient|bg/.test(prop)) return clipText ? 'text' : 'bg';
        if (/shadow|glow/.test(prop)) return 'shadow';
        if (/text|ink|fg/.test(prop)) return 'text';
        if (/border|line|ring|divide/.test(prop)) return 'border';
        return 'accent';
    }
    if (/shadow|filter/.test(prop)) return 'shadow';
    if (/^(border|outline)/.test(prop)) return 'border';
    if (/background/.test(prop)) return clipText ? 'text' : 'bg'; // chữ tô gradient: nền chính là màu chữ
    return 'text';
};

const ON = '[data-palette="calm"]';
// :where() không cộng thêm độ ưu tiên => quy tắc dịu mắt thắng bản gốc chỉ nhờ đứng sau, mọi tương quan khác giữ nguyên.
export const scopeSelector = (sel) => splitTop(sel).flatMap((s) => {
    if (/^html(?![\w-])/.test(s)) return ['html:where(' + ON + ')' + s.slice(4)];
    if (s.startsWith(':root')) return [':root:where(' + ON + ')' + s.slice(5)];
    const desc = `:where(html${ON}) ${s}`;
    return /^::/.test(s) ? [desc, `html:where(${ON})${s}`] : [desc];
}).join(',');

/** cssList: nội dung các tệp CSS theo đúng thứ tự nạp trong app.html. */
export function buildPalette(cssList) {
    const trees = cssList.map(parseCss);
    // Biến CSS tự đặt có chứa màu (vd --tk-accent) cũng phải chép lại, kể cả những chỗ gán lại chúng.
    const colorVars = new Set();
    const scan = (nodes) => nodes.forEach((n) => (n.children ? scan(n.children) : n.decls.forEach(([p, v]) => { if (p.startsWith('--') && mapValue(v, 'accent', 'dark') !== v) colorVars.add(p); })));
    trees.forEach(scan);
    const partsOf = (p, v) => (colorVars.has(p) && !COLOR_PROP.test(p) ? [[p, v]] : colorParts(p, v));
    const changes = (p, v) => partsOf(p, v).some(([q, x]) => mapValue(x, roleOf(q), 'dark') !== x);

    const frames = new Set(); // @keyframes có đổi màu -> tạo bản riêng tên *-calm (keyframes không giới hạn phạm vi được)
    const findFrames = (nodes) => nodes.forEach((n) => {
        if (!n.children) return;
        const m = n.at.match(/keyframes\s+([\w-]+)/i);
        if (!m) return findFrames(n.children);
        if (n.children.some((k) => k.decls.some(([p, v]) => changes(p, v)))) frames.add(m[1]);
    });
    trees.forEach(findFrames);
    const renameFrames = (v) => v.split(',').map((n) => (frames.has(n) ? n + '-calm' : n)).join(',');

    const declsOut = (decls, theme) => {
        const clipText = decls.some(([p, v]) => /background-clip$/.test(p) && v.startsWith('text'));
        return decls.flatMap(([p, v]) => {
            if (p === 'animation' || p === 'animation-name') return [`animation-name:${renameFrames(animationNames(v))}${/!\s*important/i.test(v) ? ' !important' : ''}`];
            return partsOf(p, v).map(([q, x]) => `${q}:${mapValue(x, roleOf(q, clipText), theme)}`);
        }).join(';');
    };
    const keyframeBody = (decls) => decls.map(([p, v]) => `${p}:${mapValue(v, roleOf(p), 'dark')}`).join(';');
    const emit = (nodes) => nodes.map((n) => {
        if (n.children) {
            const m = n.at.match(/keyframes\s+([\w-]+)/i);
            if (m) return frames.has(m[1]) ? `${n.at.replace(m[1], m[1] + '-calm')}{${n.children.map((k) => `${k.sel}{${keyframeBody(k.decls)}}`).join('')}}` : '';
            const inner = emit(n.children);
            return inner ? `${n.at}{${inner}}` : '';
        }
        const light = /\[data-theme=["']?light/.test(n.sel);
        let body = declsOut(n.decls, light ? 'light' : 'dark');
        // Nền sáng: nút màu đặc của bảng dịu khá nhạt so với chữ trắng -> phủ thêm một lớp tối lên NỀN (không đụng chữ).
        if (body && light && /:is\([^)]*\)\.text-(white|black)$/.test(n.sel)) body += `;box-shadow:${BUTTON_SHADE} !important`;
        return body ? `${scopeSelector(n.sel)}{${body}}` : '';
    }).join('');

    // Biến dùng cho màu viết thẳng trong JS/HTML (màn tải, hộp thoại của boot.js…), kèm dự phòng là màu cũ.
    const v = (rgb, role, theme = 'dark') => hex(mapColor(rgb, role, theme));
    const gold = [234, 179, 8];
    const tokens = [
        ['--tk-bg', v([0, 0, 0], 'bg')], ['--tk-surface', v([10, 10, 10], 'bg')], ['--tk-raised', v([39, 39, 42], 'bg')],
        ['--tk-ink', v([229, 229, 229], 'text')], ['--tk-ink-soft', v([161, 161, 170], 'text')], ['--tk-ink-on-accent', v([0, 0, 0], 'text')],
        ['--tk-line', v([82, 82, 91], 'border')], ['--tk-accent-fill', v(gold, 'bg')], ['--tk-accent-line', v([184, 134, 11], 'border')], ['--tk-accent-ink', v(gold, 'text')],
        ['--tk-ok', v([16, 185, 129], 'bg')], ['--tk-bad', v([239, 68, 68], 'bg')], ['--tk-bad-fill', v([127, 29, 29], 'bg')], ['--tk-bad-ink', v([254, 202, 202], 'text')], ['--tk-bad-line', v([239, 68, 68], 'border')],
        ['--tk-overlay', `rgba(${mapColor([0, 0, 0], 'shadow').join(',')},0.78)`],
        ['--tk-shade', `rgba(${mapColor([0, 0, 0], 'shadow').join(',')},0.45)`],
        ['--tk-glow', `0 10px 32px rgba(${mapColor([0, 0, 0], 'shadow').join(',')},0.5)`],
    ].map(([k, val]) => `${k}:${val}`).join(';');

    return '/* TỆP SINH TỰ ĐỘNG bởi tools/palette.mjs (npm run build) — đừng sửa tay. */\n' +
        `html:where(${ON}){${tokens};color-scheme:dark}html:where(${ON})[data-theme="light"]{color-scheme:light}\n` +
        trees.map(emit).join('\n') + '\n' +
        `html:where(${ON}) .rs-rank,html:where(${ON}) .rs-rank~p{filter:saturate(.45)}\n`; // màu hạng viết thẳng trong JS
}
