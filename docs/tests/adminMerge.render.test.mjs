// Bảng Quản Trị GỘP: (1) một màn AdminHub có tab Kiểm duyệt / Thống kê; (2) thống kê hiện cả Học + Bí Tịch trong một bảng (bỏ nút chuyển phạm vi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tkbc-admin-')); const out = path.join(dir, 'b.mjs'); const entry = path.join(dir, 'e.jsx');
    fs.writeFileSync(entry, `export { ResearchLogSection } from ${JSON.stringify(path.join(root, 'src/components/ResearchDashboard.jsx'))};\nexport { AdminHub } from ${JSON.stringify(path.join(root, 'src/components/AdminHub.jsx'))};`);
    await esbuild.build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'silent', external: ['react'], banner: { js: "import { createRequire as __cr } from 'node:module';const require = __cr(import.meta.url);" } });
    const mod = await import(pathToFileURL(out).href);
    return (H = { render: (el) => renderToStaticMarkup(el), React, ...mod });
}
const now = Date.now();
const daily = [{ day: '2026-12-16', seconds: 1200, secStudy: 900, secThienkieu: 300, users: 2 }, { day: '2026-12-17', seconds: 3000, secStudy: 1800, secThienkieu: 1200, users: 3 }];
const logs = [{ mode: 'study', type: 'lesson_start', uidHash: 'A', ts: now }, { mode: 'study', type: 'lesson_done', uidHash: 'A', ts: now }, { mode: 'thienkieu', type: 'lesson_start', uidHash: 'C', ts: now }, { mode: 'thienkieu', type: 'lesson_done', uidHash: 'C', ts: now }];
const why = () => 'thiếu';
const count = (s, sub) => s.split(sub).length - 1;

test('Thống kê gộp: scope ALL hiện thời gian học theo ngày của CẢ HAI chế độ trong một khối', { skip }, async () => {
    const h = await harness();
    const html = h.render(h.React.createElement(h.ResearchLogSection, { d: { research: { daily, logs, err: '' } }, scope: 'ALL', period: 7, why }));
    assert.equal(count(html, 'Nhật ký nghiên cứu'), 1);
    assert.equal(count(html, 'rs-daily'), 2);
    assert.ok(html.includes('Thời gian học theo ngày · Chế độ Học tập') && html.includes('Thời gian học theo ngày · Bí Tịch'));
    assert.equal(count(html, 'rs-completion'), 2);
    assert.equal(count(html, 'Tỉ lệ Chế độ Học / Bí Tịch'), 1);
});
test('Thống kê gộp: không có dữ liệu -> vẫn đúng một khung "Chưa đủ dữ liệu", không lặp theo chế độ', { skip }, async () => {
    const h = await harness();
    const html = h.render(h.React.createElement(h.ResearchLogSection, { d: {}, scope: 'ALL', period: 7, why }));
    assert.ok(html.includes('Chưa đủ dữ liệu'));
    assert.equal(count(html, 'Thời gian học theo ngày'), 1);
    assert.equal(count(html, 'Tỉ lệ hoàn thành bài'), 1);
});
test('AdminHub: đủ quyền -> có thanh tab Kiểm duyệt / Thống kê, mở đúng tab ban đầu', { skip }, async () => {
    const h = await harness(); const E = h.React.createElement;
    const both = (initialTab) => h.render(E(h.AdminHub, { adminUid: 'u1', users: [], guilds: [], canModerate: true, canResearch: true, initialTab, onBack() {}, playSfx() {} }));
    const a = both('MOD'), b = both('STATS');
    for (const html of [a, b]) { assert.ok(html.includes('role="tablist"') && html.includes('Kiểm duyệt') && html.includes('Thống kê')); assert.equal(count(html, 'Bảng Quản Trị'), 1); }
    assert.match(a, /aria-selected="true"[^>]*>🛡️ Kiểm duyệt/);
    assert.match(b, /aria-selected="true"[^>]*>📊 Thống kê/);
});
test('AdminHub: chỉ quyền nghiên cứu -> không có thanh tab; không quyền -> không vẽ gì', { skip }, async () => {
    const h = await harness(); const E = h.React.createElement;
    const only = h.render(E(h.AdminHub, { adminUid: 'u1', users: [], guilds: [], canModerate: false, canResearch: true, initialTab: 'MOD', onBack() {}, playSfx() {} }));
    assert.ok(!only.includes('role="tablist"') && !only.includes('Kiểm duyệt'));
    const none = h.render(E(h.AdminHub, { adminUid: 'u1', canModerate: false, canResearch: false }));
    assert.equal(none, '');
});
test('Mã nguồn: chỉ còn MỘT nút Bảng Quản Trị trong Hồ sơ, App.jsx dùng AdminHub, thống kê không còn nút chuyển phạm vi', () => {
    const app = read('src/App.jsx'), prof = read('src/features/profile/ProfileScreen.jsx'), rd = read('src/components/ResearchDashboard.jsx');
    assert.ok(app.includes('<AdminHub') && !app.includes('<ModerationPanel') && !app.includes('<ResearchDashboard'));
    assert.equal(count(prof, 'BẢNG QUẢN TRỊ'), 1); assert.ok(!prof.includes('Thống kê nghiên cứu'));
    assert.ok(!rd.includes('setScope') && !rd.includes('Phạm vi số liệu'));
});
