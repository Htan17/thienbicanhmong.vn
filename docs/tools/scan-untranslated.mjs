// 🌐 Rà soát dịch: mở các màn chính ở chế độ English và liệt kê chữ tiếng Việt CÒN SÓT hoặc dịch nửa vời (cả chuỗi T(vi,en) lẫn từ điển DOM).
// Chạy: node tools/scan-untranslated.mjs   (cần esbuild + playwright như tools/smoke). Thêm bản dịch vào js/lang-dict.js (__EN_PAIRS: cả chuỗi; __EN_TERMS: thuật ngữ rời).
// Chuỗi động (có số/tên) thì bọc T(vi, en) trong mã thay vì thêm từ điển. Thoát mã 1 nếu còn chuỗi sót.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const mod = (n) => { for (const b of [root, '/opt/npm-tools']) { try { return createRequire(path.join(b, 'x.js'))(n); } catch (e) { /* thử nơi khác */ } } throw new Error('thiếu ' + n); };
const bundle = path.join(os.tmpdir(), 'tkbc-scan-bundle.js');
mod('esbuild').buildSync({ entryPoints: [path.join(root, 'src/main.jsx')], bundle: true, format: 'iife', outfile: bundle, loader: { '.js': 'jsx', '.jsx': 'jsx' }, logLevel: 'error' });
const evalSrc = fs.readFileSync(path.join(root, 'tools/smoke/scan-untranslated.eval.js'), 'utf8');
const SCREENS = ['', 'click HEAVEN RANKING', 'click AI MENTOR', 'click AI MENTOR|click 📖 LEARN', 'click AI MENTOR|click 🔁 REVIEW', 'click AI MENTOR|click 📊 STATS', 'click GAME', 'click GAME|click Infinity Pass', 'click CULTIVATION PATH', 'click LEARN FROM VIDEO', 'click ☰', 'click 🔔', 'click ✉️', 'click COMMUNITY', 'click ☰|click SECT', 'click ☰|click SHOP', 'click ☰|click PERSONALISATION', 'click + CREATE NEW QUIZ'];
const left = new Set();
for (const st of SCREENS) {
  const r = spawnSync('node', [path.join(root, 'tools/smoke/shot.mjs'), root, path.join(os.tmpdir(), 'x.json'), '--bundle=' + bundle], { env: { ...process.env, LANG_SET: 'en', STEPS: st, EVAL: evalSrc, SHOT: path.join(os.tmpdir(), 'scan.png') }, encoding: 'utf8' });
  for (const l of (r.stdout || '').split('\n')) if (l.startsWith('[')) { try { JSON.parse(l).forEach(x => left.add(x)); } catch (e) { /* bỏ qua dòng lạ */ } }
}
if (!left.size) { console.log('✅ Không còn chữ Việt sót ở ' + SCREENS.length + ' màn đã quét.'); process.exit(0); }
console.log('❌ ' + left.size + ' chuỗi chưa dịch / dịch nửa vời (hiện nguyên văn đang thấy trên màn):'); [...left].sort().forEach(x => console.log('  ' + x)); process.exit(1);
