// ĐỌC ĐỊNH DẠNG TRONG DOCX: chữ đậm / gạch chân / highlight / tô nền (shading) / màu chữ / nhãn danh sách đánh số tự động (A. B. a) Câu 1).
// Mammoth không trả tô nền & màu chữ và bỏ mất nhãn đánh số tự động, nên module này đọc thẳng word/document.xml.
// THUẦN ĐỌC, không phụ thuộc thư viện (tự đọc zip bằng DecompressionStream). Mọi lỗi -> null: luồng nhập vẫn chạy như cũ, chỉ thiếu thông tin định dạng.

// ===== Zip tối thiểu =====
const u16 = (d, o) => d[o] | (d[o + 1] << 8);
const u32 = (d, o) => (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0;
const inflateRaw = async (bytes) => {
    if (typeof DecompressionStream === 'undefined') throw new Error('no-DecompressionStream');
    const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
};
export const openZip = (arrayBuffer) => {
    const d = new Uint8Array(arrayBuffer); const n = d.length; let eocd = -1;
    for (let i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) { if (u32(d, i) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('not-a-zip');
    const count = u16(d, eocd + 10); let p = u32(d, eocd + 16); const entries = {};
    for (let k = 0; k < count && p + 46 <= n && u32(d, p) === 0x02014b50; k++) {
        const nlen = u16(d, p + 28), elen = u16(d, p + 30), clen = u16(d, p + 32);
        entries[new TextDecoder().decode(d.subarray(p + 46, p + 46 + nlen))] = { method: u16(d, p + 10), csize: u32(d, p + 20), lho: u32(d, p + 42) };
        p += 46 + nlen + elen + clen;
    }
    return async (name) => {
        const e = entries[name]; if (!e) return null;
        if (u32(d, e.lho) !== 0x04034b50) throw new Error('bad-local-header');
        const start = e.lho + 30 + u16(d, e.lho + 26) + u16(d, e.lho + 28); const raw = d.subarray(start, start + e.csize);
        const out = e.method === 0 ? raw : e.method === 8 ? await inflateRaw(raw) : null;
        if (!out) throw new Error('unsupported-compression');
        return new TextDecoder('utf-8').decode(out);
    };
};

// ===== XML tối thiểu =====
const attr = (tag, name) => { const m = tag.match(new RegExp('\\b' + name.replace(':', '\\:') + '\\s*=\\s*"([^"]*)"')); return m ? m[1] : null; };
const tagName = (tag) => { const m = tag.match(/^\/?\s*([A-Za-z0-9_.-]+(?::[A-Za-z0-9_.-]+)?)/); return m ? m[1] : ''; };
const decodeXml = (s) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, g) => {
    if (g[0] === '#') { const c = g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return Number.isFinite(c) ? String.fromCodePoint(c) : m; }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[g.toLowerCase()];
});
const valOn = (tag) => { const v = attr(tag, 'w:val'); return v == null ? true : !/^(0|false|off|none)$/i.test(v); };

// Cờ định dạng của một thẻ thuộc tính run (w:b, w:u, w:highlight, w:shd, w:color) -> { khóa: boolean } hoặc null nếu thẻ không liên quan
const flagOf = (name, tag) => {
    if (name === 'w:b') return { b: valOn(tag) };
    if (name === 'w:u') { const v = attr(tag, 'w:val'); return { u: v == null ? true : !/^(none|0|false)$/i.test(v) }; }
    if (name === 'w:highlight') { const v = attr(tag, 'w:val'); return { hl: !!v && !/^(none|white)$/i.test(v) }; }
    if (name === 'w:shd') { const fill = (attr(tag, 'w:fill') || '').toLowerCase(); return { shd: !!fill && fill !== 'auto' && fill !== 'ffffff' && (attr(tag, 'w:val') || '').toLowerCase() !== 'nil' }; }
    if (name === 'w:color') {
        const v = (attr(tag, 'w:val') || '').toLowerCase(); if (!/^[0-9a-f]{6}$/.test(v)) return { color: false };
        const r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4, 6), 16);
        return { color: !((r < 0x50 && g < 0x50 && b < 0x50) || (r > 0xf0 && g > 0xf0 && b > 0xf0)) }; // đen/xám đậm và trắng = màu mặc định
    }
    return null;
};
const NONE = Object.freeze({ b: false, u: false, hl: false, shd: false, color: false });

// styles.xml -> { styleId: cờ định dạng đã gộp theo basedOn }
export const parseStyles = (xml) => {
    const raw = {}; if (!xml) return raw;
    for (const m of xml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
        const id = attr(m[1], 'w:styleId'); if (!id) continue; let f = { ...NONE };
        const rpr = (m[2].match(/<w:rPr>([\s\S]*?)<\/w:rPr>/) || [null, ''])[1];
        for (const t of rpr.matchAll(/<(w:[A-Za-z]+)\b[^>]*?\/?>/g)) f = { ...f, ...(flagOf(t[1], t[0]) || {}) };
        const based = m[2].match(/<w:basedOn\b[^>]*>/); raw[id] = { f, basedOn: based ? attr(based[0], 'w:val') : null };
    }
    const resolve = (id, depth = 0) => { const s = raw[id]; if (!s) return { ...NONE }; const base = s.basedOn && depth < 6 ? resolve(s.basedOn, depth + 1) : NONE; return { b: s.f.b || base.b, u: s.f.u || base.u, hl: s.f.hl || base.hl, shd: s.f.shd || base.shd, color: s.f.color || base.color }; };
    const out = {}; Object.keys(raw).forEach(id => { out[id] = resolve(id); }); return out;
};

// ===== Nhãn danh sách đánh số (numbering.xml) =====
const letter = (n, upper) => { let s = '', x = n; while (x > 0) { x--; s = String.fromCharCode(97 + (x % 26)) + s; x = Math.floor(x / 26); } return upper ? s.toUpperCase() : s; };
export const parseNumbering = (xml) => {
    const abs = {}, nums = {}; if (!xml) return { abs, nums };
    for (const m of xml.matchAll(/<w:abstractNum\b([^>]*)>([\s\S]*?)<\/w:abstractNum>/g)) {
        const lv = {};
        for (const l of m[2].matchAll(/<w:lvl\b([^>]*)>([\s\S]*?)<\/w:lvl>/g)) {
            const fm = l[2].match(/<w:numFmt\b[^>]*>/), tx = l[2].match(/<w:lvlText\b[^>]*>/), st = l[2].match(/<w:start\b[^>]*>/);
            lv[attr(l[1], 'w:ilvl')] = { fmt: fm ? attr(fm[0], 'w:val') : 'decimal', text: tx ? (attr(tx[0], 'w:val') || '') : '', start: st ? (parseInt(attr(st[0], 'w:val'), 10) || 1) : 1 };
        }
        abs[attr(m[1], 'w:abstractNumId')] = lv;
    }
    for (const m of xml.matchAll(/<w:num\b([^>]*)>([\s\S]*?)<\/w:num>/g)) { const a = m[2].match(/<w:abstractNumId\b[^>]*>/); nums[attr(m[1], 'w:numId')] = a ? attr(a[0], 'w:val') : null; }
    return { abs, nums };
};
// Chỉ sinh nhãn parser cần: chữ cái (A. / a) ) và "Câu 1." "Bài 2:". Số thường (1. 2.) giữ như cũ (không chèn). Bộ đếm tăng cả với đoạn rỗng, như Word.
const labelFor = (numbering, counters, numId, ilvl) => {
    const lv = numbering.abs[numbering.nums[numId]]; if (!lv || !lv[ilvl]) return '';
    const key = numId + ':'; for (let k = ilvl + 1; k < 9; k++) delete counters[key + k];
    counters[key + ilvl] = counters[key + ilvl] == null ? lv[ilvl].start : counters[key + ilvl] + 1;
    const def = lv[ilvl]; if (def.fmt === 'bullet' || !def.text) return '';
    const text = def.text.replace(/%([1-9])/g, (m, g) => { const i = parseInt(g, 10) - 1; const d = lv[i]; const v = counters[key + i] != null ? counters[key + i] : (d ? d.start : 1); const f = d ? d.fmt : 'decimal'; return f === 'upperLetter' ? letter(v, true) : f === 'lowerLetter' ? letter(v, false) : String(v); }).trim();
    if (def.fmt === 'upperLetter' || def.fmt === 'lowerLetter') { const l = text.replace(/[^A-Za-z]/g, ''); return l ? l + (/\)\s*$/.test(text) ? ')' : '.') : ''; }
    return /^(câu|bài|question)\b/i.test(text) ? text : '';
};

// ===== document.xml -> các dòng theo thứ tự tài liệu =====
// Mỗi dòng: { text, label, runs:[{t,b,u,hl,shd,color}] }. Ngắt dòng mềm (<w:br/>) tách thành nhiều dòng như mammoth/htmlToLines.
export const buildFormatLines = (docXml, stylesXml, numXml) => {
    const styles = parseStyles(stylesXml); const numbering = parseNumbering(numXml); const counters = {};
    const lines = []; const stack = [];
    let inPPr = false, inRun = false, inRPr = false, inT = false, fallback = 0, math = 0; let direct = {}; let rStyle = null;
    const para = () => stack[stack.length - 1];
    const flags = (p) => ({ ...NONE, ...(styles[p.pStyle] || {}), ...(rStyle ? styles[rStyle] || {} : {}), ...direct });
    const push = (p, t) => p.cur.push({ t, ...flags(p) });
    const flushLine = (p) => { if (p.cur.length) { p.parts.push(p.cur); p.cur = []; } };
    const closePara = (p) => {
        flushLine(p);
        const label = p.numId && p.numId !== '0' ? labelFor(numbering, counters, p.numId, p.ilvl) : '';
        let first = true;
        p.parts.forEach((runs) => { const text = runs.map(r => r.t).join(''); if (!text.trim()) return; lines.push({ text, label: first ? label : '', runs }); first = false; });
    };
    const re = /<([^>]+)>|([^<]+)/g; let m;
    while ((m = re.exec(docXml))) {
        if (m[2] !== undefined) { const p = para(); if (inT && p && !fallback && !math) push(p, decodeXml(m[2])); continue; }
        const raw = m[1]; if (raw[0] === '?' || raw[0] === '!') continue;
        const closing = raw[0] === '/'; const self = /\/\s*$/.test(raw); const name = tagName(raw);
        if (name === 'mc:Fallback') { fallback += closing ? -1 : (self ? 0 : 1); continue; }
        if (name === 'm:oMath' || name === 'm:oMathPara') { if (!self) math += closing ? -1 : 1; continue; } // công thức OMML: mammoth bỏ qua nên ta cũng bỏ qua (giữ khớp dòng)
        if (closing) {
            if (name === 'w:p') { const p = stack.pop(); if (p) closePara(p); }
            else if (name === 'w:pPr') inPPr = false; else if (name === 'w:r') { inRun = false; inRPr = false; rStyle = null; direct = {}; }
            else if (name === 'w:rPr') inRPr = false; else if (name === 'w:t') inT = false;
            continue;
        }
        if (name === 'w:p') { if (!self) stack.push({ cur: [], parts: [], pStyle: null, numId: null, ilvl: 0 }); continue; }
        const p = para(); if (!p) continue;
        if (name === 'w:pPr') { inPPr = !self; continue; }
        if (inPPr) { if (name === 'w:pStyle') p.pStyle = attr(raw, 'w:val'); else if (name === 'w:numId') p.numId = attr(raw, 'w:val'); else if (name === 'w:ilvl') p.ilvl = parseInt(attr(raw, 'w:val'), 10) || 0; continue; }
        if (name === 'w:r') { inRun = !self; direct = {}; rStyle = null; continue; }
        if (name === 'w:rPr') { inRPr = inRun && !self; continue; }
        if (inRPr) { if (name === 'w:rStyle') rStyle = attr(raw, 'w:val'); else { const f = flagOf(name, raw); if (f) direct = { ...direct, ...f }; } continue; }
        if (name === 'w:t') { inT = !self; continue; }
        if (!inRun) continue;
        if (name === 'w:tab') push(p, '\t');
        else if (name === 'w:br' || name === 'w:cr') { const ty = attr(raw, 'w:type'); if (!ty || ty === 'textWrapping') flushLine(p); }
    }
    while (stack.length) closePara(stack.pop());
    return { lines };
};

/** Điểm vào: không bao giờ ném lỗi. Trả { lines } hoặc null. */
export const readDocxFormats = async (arrayBuffer) => {
    try {
        const get = openZip(arrayBuffer);
        const doc = await get('word/document.xml'); if (!doc) return null;
        const [st, nu] = await Promise.all([get('word/styles.xml').catch(() => null), get('word/numbering.xml').catch(() => null)]);
        return buildFormatLines(doc, st, nu);
    } catch (e) { return null; }
};

// ===== Ghép định dạng vào các dòng mammoth (cùng thứ tự tài liệu) =====
const norm = (s) => String(s || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
/** lines: [{text,imgIds}] từ htmlToLines. Dòng khớp được sẽ có thêm `fmt` (runs); danh sách đánh số tự động được bổ sung nhãn vào text. Không khớp -> giữ nguyên, không đoán. */
export const attachFormats = (lines, fmt, window = 80) => {
    const total = lines.filter(l => l.text).length;
    if (!fmt || !fmt.lines || !fmt.lines.length) return { lines, matched: 0, total };
    const keys = fmt.lines.map(l => norm(l.text)); let cur = 0, matched = 0;
    const out = lines.map(l => {
        const k = norm(l.text); if (!k) return l;
        for (let j = cur; j < Math.min(fmt.lines.length, cur + window); j++) {
            const fl = fmt.lines[j]; const lab = norm(fl.label);
            if (keys[j] === k || (lab && lab + keys[j] === k)) {
                cur = j + 1; matched++;
                if (fl.label && !/^\s*\(?[A-Za-z]\s*[.:)]|^(câu|bài)\s*\d/i.test(l.text)) return { ...l, text: fl.label + ' ' + l.text, fmt: [{ t: fl.label + ' ', ...NONE }, ...fl.runs] };
                return { ...l, fmt: fl.runs };
            }
        }
        return l;
    });
    return { lines: out, matched, total };
};
