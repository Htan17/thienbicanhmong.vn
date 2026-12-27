// E2E Fox Runner bằng trình duyệt thật (Playwright). Chạy: node tests/e2e/foxrunner.e2e.mjs  (cần: npm i -D playwright && npx playwright install chromium)
// Không có Playwright/Chromium → bỏ qua (exit 0) để không làm hỏng CI không có trình duyệt.
import { createServer } from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
let chromium; try { ({ chromium } = await import('playwright')); } catch (e) { console.log('SKIP: chưa cài playwright'); process.exit(0); }
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'fox-runner');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer((req, res) => { let p = normalize(decodeURIComponent(req.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const url = 'http://localhost:' + srv.address().port + '/index.html';
let browser; try { browser = await chromium.launch(); } catch (e) { console.log('SKIP: không mở được Chromium (' + String(e.message).split('\n')[0] + ')'); srv.close(); process.exit(0); }
let failed = 0; const ok = (name, fn) => fn().then(() => console.log('✔', name)).catch((e) => { failed++; console.error('✘', name, '\n   ', e.message); });
const mk = async (opts = {}) => { const pg = await browser.newPage({ viewport: opts.mobile ? { width: 800, height: 360 } : { width: 960, height: 540 }, hasTouch: !!opts.mobile, isMobile: !!opts.mobile }); const errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.addInitScript((save) => { try { localStorage.setItem('hr.seenUpdate', '2026-12-08'); if (save) localStorage.setItem('hr.save', JSON.stringify(save)); } catch (e) {} }, opts.save || null); await pg.goto(url); await pg.waitForTimeout(600); return { pg, errs }; };

await ok('tải trang không ném lỗi JS (PC)', async () => { const { pg, errs } = await mk(); assert.deepEqual(errs, []); await pg.close(); });
await ok('tải trang không ném lỗi JS (điện thoại ngang)', async () => { const { pg, errs } = await mk({ mobile: true }); assert.deepEqual(errs, []); await pg.close(); });
await ok('canvas thật sự được vẽ liên tục khi chơi (không đứng hình)', async () => {
  const { pg } = await mk({ mobile: true }); await pg.click('#btnPlay'); await pg.keyboard.press('Space'); await pg.waitForTimeout(500);
  const snap = () => pg.evaluate(() => { const c = document.getElementById('game') || document.querySelector('canvas'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; });
  const a = await snap(); await pg.waitForTimeout(400); const b = await snap(); await pg.waitForTimeout(400); const c = await snap();
  assert.ok(a !== b || b !== c, 'khung hình không đổi sau 0.8s'); await pg.close();
});
await ok('cửa hàng: mua mũ → nút Gỡ xuất hiện → bấm Gỡ về mặc định và lưu', async () => {
  const { pg } = await mk({ save: { wallet: 99999 } }); await pg.click('#btnShop2'); await pg.waitForTimeout(300);
  await pg.click('[data-tab=hat]'); const buy = pg.locator('[data-act^="hat:"]:not([data-act="hat:none"])').first(); const act = await buy.getAttribute('data-act'); await buy.click(); await pg.waitForTimeout(200);
  let eq = await pg.evaluate(() => JSON.parse(localStorage.getItem('hr.save')).eq.hat); assert.equal('hat:' + eq, act);
  await pg.click('[data-unequip=hat]'); await pg.waitForTimeout(200);
  eq = await pg.evaluate(() => JSON.parse(localStorage.getItem('hr.save')).eq.hat); assert.equal(eq, 'none');
  assert.equal(await pg.locator('[data-unequip=hat]').count(), 0); await pg.close();
});
await browser.close(); srv.close(); if (failed) { console.error(failed + ' lỗi E2E'); process.exit(1); } console.log('E2E OK');
