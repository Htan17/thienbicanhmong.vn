// Build tương thích Windows/Linux/macOS (không cần `sh`).
// src/main.jsx -> js/app.min.js (ESM, CHIA NHỎ THEO MÀN HÌNH) + js/chunks/*.js, rồi cập nhật ?v= của app.min.js trong app.html theo hash nội dung.
//   Màn hình nặng (Exam Path, Research, Sư Phụ, Cộng đồng, Cửa hàng...) là chunk riêng, tải khi mở lần đầu (xem src/app/lazyScreens.jsx).
//   Tên chunk có hash nội dung nên bất biến (cache lâu dài); app.min.js nhắc tới chunk bằng đường dẫn tương đối nên chỉ cần ?v= cho app.min.js.
//   node tools/build.mjs           build + ghi js/app.min.js + js/chunks/ + cập nhật app.html
//   node tools/build.mjs --check   build trong bộ nhớ, so với js/; exit 1 nếu bundle/chunk KHÔNG đồng bộ với src/
// React/Firebase/LZString/mammoth vẫn nạp bằng <script> CDN trong app.html nên KHÔNG đóng gói ở đây.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildPalette } from './palette.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = path.join(root, 'js');
const chunkDir = path.join(jsDir, 'chunks');
const outFile = path.join(jsDir, 'app.min.js');
const htmlFile = path.join(root, 'app.html'); // trang ỨNG DỤNG (index.html là trang giới thiệu tĩnh, không cần build)
const checkOnly = process.argv.includes('--check');

let esbuild;
try { esbuild = await import('esbuild'); }
catch { console.error('Thiếu esbuild. Chạy `npm ci` ở thư mục gốc trước (cần mạng).'); process.exit(2); }

const result = await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.jsx')],
  bundle: true, format: 'esm', splitting: true, target: 'es2020', minify: true, legalComments: 'none',
  loader: { '.jsx': 'jsx' }, write: false, outdir: jsDir, entryNames: 'app.min', chunkNames: 'chunks/[name]-[hash]', logLevel: 'warning',
});
// Tên tệp -> nội dung. Hash cache = hash của app.min.js (nó nhắc tới các chunk bằng tên có hash nội dung nên bao trùm cả bộ).
const files = new Map(result.outputFiles.map((f) => [path.relative(jsDir, f.path).split(path.sep).join('/'), f.contents]));
const code = files.get('app.min.js'); // Uint8Array
if (!code) { console.error('FAIL: esbuild không tạo js/app.min.js'); process.exit(1); }
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);
const hash = sha(code);
const chunkNames = [...files.keys()].filter((k) => k !== 'app.min.js').sort();
const onDisk = () => (existsSync(chunkDir) ? readdirSync(chunkDir).filter((f) => f.endsWith('.js')).map((f) => 'chunks/' + f).sort() : []);
// CSS cũng cần cache-busting: sửa màu mà trình duyệt/GitHub Pages giữ bản cũ thì người dùng không thấy thay đổi.
const cssFile = path.join(root, 'css', 'styles.css');
const cssHash = () => (existsSync(cssFile) ? createHash('sha256').update(readFileSync(cssFile)).digest('hex').slice(0, 10) : null);
// Bảng màu dịu mắt: css/calm.css sinh từ styles.css + tailwind.css (đúng thứ tự nạp trong app.html).
const calmFile = path.join(root, 'css', 'calm.css');
const calmCss = buildPalette(['styles.css', 'tailwind.css'].map((f) => readFileSync(path.join(root, 'css', f), 'utf8')));
const calmHash = sha(calmCss);

if (checkOnly) {
  const cur = existsSync(outFile) ? sha(readFileSync(outFile)) : null;
  console.log(`esbuild ${esbuild.version} | bundle từ src: ${hash} | js/app.min.js: ${cur} | ${chunkNames.length} chunk`);
  if (cur !== hash) { console.error('FAIL: js/app.min.js KHÔNG đồng bộ với src/ (hoặc khác phiên bản esbuild). Chạy `npm run build`.'); process.exit(1); }
  const have = onDisk(); const missing = chunkNames.filter((n) => !have.includes(n)); const stale = have.filter((n) => !chunkNames.includes(n));
  if (missing.length || stale.length) { console.error(`FAIL: js/chunks lệch với src/ (thiếu ${missing.length}, thừa ${stale.length}). Chạy \`npm run build\`.`); process.exit(1); }
  const bad = chunkNames.filter((n) => sha(readFileSync(path.join(jsDir, n))) !== sha(files.get(n)));
  if (bad.length) { console.error('FAIL: chunk lệch nội dung: ' + bad.slice(0, 3).join(', ')); process.exit(1); }
  const curHtml = readFileSync(htmlFile, 'utf8'), cssNow = cssHash();
  if (!curHtml.includes(`js/app.min.js?v=${hash}`)) { console.error('FAIL: app.html chưa có ?v= đúng hash của js/app.min.js. Chạy `npm run build`.'); process.exit(1); }
  if (cssNow && !curHtml.includes(`css/styles.css?v=${cssNow}`)) { console.error('FAIL: app.html chưa cập nhật ?v= của css/styles.css (sửa CSS xong cần chạy `npm run build`).'); process.exit(1); }
  if (!existsSync(calmFile) || readFileSync(calmFile, 'utf8') !== calmCss || !curHtml.includes(`css/calm.css?v=${calmHash}`)) { console.error('FAIL: css/calm.css (bảng màu dịu) chưa khớp styles.css/tailwind.css. Chạy `npm run build`.'); process.exit(1); }
  console.log('PASS: bundle + chunk đồng bộ với src/' + (cssNow ? ' và css/styles.css có ?v= đúng hash.' : '.')); process.exit(0);
}

rmSync(chunkDir, { recursive: true, force: true }); mkdirSync(chunkDir, { recursive: true });
for (const [name, buf] of files) writeFileSync(path.join(jsDir, name), buf);
let html = readFileSync(htmlFile, 'utf8');
const re = /js\/app\.min\.js\?v=[^"'\s>]*/g; // g: preload + thẻ nạp script đều phải cùng hash
if (!html.match(re)) { console.error('FAIL: app.html không có thẻ script js/app.min.js?v=...'); process.exit(1); }
html = html.replace(re, `js/app.min.js?v=${hash}`);
const ch = cssHash(); if (ch) html = html.replace(/css\/styles\.css(\?v=[^"'\s>]*)?/, `css/styles.css?v=${ch}`);
writeFileSync(calmFile, calmCss);
html = html.replace(/css\/calm\.css(\?v=[^"'\s>]*)?/, `css/calm.css?v=${calmHash}`);
writeFileSync(htmlFile, html);
const total = [...files.values()].reduce((a, b) => a + b.length, 0);
console.log(`Đã build js/app.min.js (${(code.length / 1024).toFixed(1)} KB, tải đầu) + ${chunkNames.length} chunk (tổng ${(total / 1024).toFixed(1)} KB) bằng esbuild ${esbuild.version}; cache version = ${hash}`);
