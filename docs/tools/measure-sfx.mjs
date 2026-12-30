// 🎚️ Đo độ to thật của từng âm WebAudio (OfflineAudioContext trong Chromium) và in bảng SFX_TRIM gợi ý cho src/lib/audio.js.
// Chạy: node tools/measure-sfx.mjs   (cần esbuild + playwright như tools/smoke). Đo trên bộ âm mặc định, KHÔNG có SFX_TRIM trong phép đo
// (đặt window.__sfxTrimOff) nên chạy lại bao giờ cũng ra cùng một bảng. Mục tiêu (RMS cửa sổ 400 ms): âm giao diện ~0.0095 (phím gõ/tick/chạm nhẹ hơn),
// hiệu ứng sự kiện 0.014 / 0.024 / 0.032 / 0.04 theo độ dài; hệ số kẹp [0.8, 3.6] cho âm giao diện và [0.6, 2.5] cho sự kiện.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), req = createRequire(path.join(root, 'tools', 'x.js'));
const mod = (n) => { for (const b of [root, '/opt/npm-tools']) { try { return createRequire(path.join(b, 'x.js'))(n); } catch (e) { /* thử nơi khác */ } } throw new Error('thiếu ' + n); };
const esbuild = mod('esbuild'), { chromium } = mod('playwright');
const out = path.join(os.tmpdir(), 'sfx-measure.js'); esbuild.buildSync({ entryPoints: [path.join(root, 'src/lib/audio.js')], bundle: true, format: 'iife', outfile: out, loader: { '.js': 'jsx' }, logLevel: 'error' });
const text = fs.readFileSync(path.join(root, 'src/lib/audio.js'), 'utf8'), blk = text.slice(text.indexOf('const P = {'), text.indexOf('const PACKS'));
const keys = [...new Set([...blk.matchAll(/^\s{4}([A-Z][A-Z0-9_]*):\s*\[\[/gm)].map(m => m[1]))];
const uiSrc = fs.readFileSync(path.join(root, 'src/lib/audioPrefs.js'), 'utf8'), ui = new Set([...uiSrc.match(/UI_KEYS = Object\.freeze\(new Set\(\[(.*?)\]\)/s)[1].matchAll(/'([A-Z0-9_]+)'/g)].map(m => m[1]));
const b = await chromium.launch(), page = await b.newPage(); await page.setContent('<body></body>'); await page.addScriptTag({ content: 'window.__sfxTrimOff=1;' + fs.readFileSync(out, 'utf8') });
const res = await page.evaluate(async ({ keys }) => { const r = {}; for (const k of keys) { let ctx; window.AudioContext = function () { ctx = new OfflineAudioContext(2, 176400, 44100); ctx.resume = () => Promise.resolve(); return ctx; }; window.__sfxCtx = null; window.__synthSfx(k); const d = (await ctx.startRendering()).getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > .002) last = i; const W = 17640; let best = 0; for (let s = 0; s + W <= Math.max(last, W); s += 4410) { let e = 0; for (let i = s; i < s + W && i < d.length; i++) e += d[i] * d[i]; if (e > best) best = e; } r[k] = { rms: Math.sqrt(best / W), dur: last / 44100 }; } return r; }, { keys });
await b.close();
const OV = { TICK: .0018, TYPE: .0022, TAP: .0035, CLICK: .0045 }, trim = {};
for (const k of keys) { const { rms, dur } = res[k], isUi = ui.has(k); const t = isUi ? (OV[k] || (dur >= .05 ? .0095 : .003)) : dur < .35 ? .014 : dur < .7 ? .024 : dur < 1 ? .032 : .04; const [lo, hi] = isUi ? [.8, 3.6] : [.6, 2.5]; trim[k] = +Math.max(lo, Math.min(hi, t / rms)).toFixed(2); }
console.log('export const SFX_TRIM = Object.freeze(' + JSON.stringify(trim) + ');');
