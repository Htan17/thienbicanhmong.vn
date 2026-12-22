// Render thật khối "Nhật ký nghiên cứu" của ResearchDashboard: có dữ liệu -> biểu đồ; không có -> khung "Chưa đủ dữ liệu" như cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
const tryRes = (n) => { for (const base of [root, process.env.NODE_PATH, '/opt/npm-tools/node_modules', '/home/claude/.npm-global/lib/node_modules'].filter(Boolean)) { try { return req.resolve(n, { paths: [base] }); } catch (e) { /* thử tiếp */ } } return null; };
const reactP = tryRes('react'), serverP = tryRes('react-dom/server'), esbP = tryRes('esbuild');
const skip = !(reactP && serverP && esbP) && 'thiếu react/react-dom/esbuild';

let H = null;
async function harness() {
    if (H) return H;
    const React = req(reactP); const { renderToStaticMarkup } = req(serverP); const esbuild = req(esbP);
    globalThis.React = React; globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
    globalThis.TKBC_USE_EMULATORS = true;
    globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: class {} }), app: () => ({}) };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tkbc-rs-')); const out = path.join(dir, 'b.mjs'); const entry = path.join(dir, 'e.jsx');
    fs.writeFileSync(entry, `export { ResearchLogSection } from ${JSON.stringify(path.join(root, 'src', 'components', 'ResearchDashboard.jsx'))};`);
    await esbuild.build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'silent', external: ['react'], banner: { js: "import { createRequire as __cr } from 'node:module';const require = __cr(import.meta.url);" } });
    const mod = await import(pathToFileURL(out).href);
    return (H = { render: (el) => renderToStaticMarkup(el), React, ...mod });
}
const now = Date.now();
const daily = [{ day: '2026-12-16', seconds: 1200, secStudy: 900, secThienkieu: 300, users: 2 }, { day: '2026-12-17', seconds: 3000, secStudy: 1800, secThienkieu: 1200, users: 3 }];
const logs = [{ mode: 'study', type: 'session', uidHash: 'A', ts: now }, { mode: 'study', type: 'lesson_start', uidHash: 'A', ts: now }, { mode: 'study', type: 'lesson_done', uidHash: 'A', ts: now }, { mode: 'study', type: 'lesson_start', uidHash: 'B', ts: now }, { mode: 'thienkieu', type: 'session', uidHash: 'C', ts: now }];
const why = () => 'thiếu';

test('Nhật ký nghiên cứu: có dữ liệu -> biểu đồ ngày, tỉ lệ chế độ, tỉ lệ hoàn thành (theo chế độ đang xem)', { skip }, async () => {
    const h = await harness();
    const html = h.render(h.React.createElement(h.ResearchLogSection, { d: { research: { daily, logs, err: '' } }, scope: 'STUDY', period: 7, why }));
    assert.ok(html.includes('rs-daily') && html.includes('Nhật ký nghiên cứu'));
    assert.ok(html.includes('rs-mode-study') && html.includes('rs-mode-thienkieu'));
    assert.ok(html.includes('rs-completion') && html.includes('1 hoàn thành / 2 bắt đầu'));
    assert.ok(!html.includes('Chưa đủ dữ liệu để thống kê'));
});
test('Nhật ký nghiên cứu: chưa có dữ liệu -> giữ 3 khung "Chưa đủ dữ liệu" + báo lỗi rules nếu bị từ chối', { skip }, async () => {
    const h = await harness();
    const html = h.render(h.React.createElement(h.ResearchLogSection, { d: { research: { daily: [], logs: [], err: 'permission-denied' } }, scope: 'STUDY', period: 7, why }));
    assert.equal((html.match(/Chưa đủ dữ liệu để thống kê/g) || []).length, 3);
    assert.ok(html.includes('rs-log-err') && html.includes('deploy firestore.rules'));
    const none = h.render(h.React.createElement(h.ResearchLogSection, { d: {}, scope: 'CONTINENT', period: 7, why }));
    assert.equal((none.match(/Chưa đủ dữ liệu để thống kê/g) || []).length, 2); // như bản cũ: giờ học theo ngày chỉ hiện ở chế độ Học
});
