// Kiểm thử RENDER thật từng chế độ: Học tập (study), Bí Tịch (thienkieu) và màn làm bài (Bộ Đề).
// Cần esbuild + react + react-dom (react-dom chỉ dùng cho test, không nằm trong bundle). Thiếu => bỏ qua (skip) chứ không báo lỗi giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
const tryRes = (n) => { for (const base of [root, process.env.NODE_PATH, '/opt/npm-tools/node_modules', '/home/claude/.npm-global/lib/node_modules'].filter(Boolean)) { try { return req.resolve(n, { paths: [base] }); } catch (e) { /* thử nơi khác */ } } return null; };
const reactP = tryRes('react'), serverP = tryRes('react-dom/server'), esbP = tryRes('esbuild');
const skip = !(reactP && serverP && esbP) && 'thiếu react/react-dom/esbuild';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let H = null;
async function harness() {
    if (H) return H;
    const React = req(reactP); const { renderToStaticMarkup } = req(serverP); const esbuild = req(esbP);
    globalThis.React = React; globalThis.localStorage = mem(); globalThis.window = globalThis; globalThis.__uiMode = 'thienkieu';
    globalThis.firebase = globalThis.firebase || { apps: [1], initializeApp() {}, firestore: Object.assign(() => ({}), { FieldValue: class {} }), auth: () => ({}), storage: () => ({}) };
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tkbc-')), 'b.mjs');
    await esbuild.build({ entryPoints: [path.join(root, 'tests', 'fixtures', 'studyRenderEntry.jsx')], bundle: true, format: 'esm', platform: 'node', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'silent',
        external: ['react'], banner: { js: "import { createRequire as __cr } from 'node:module';const require = __cr(import.meta.url);" } });
    const mod = await import(pathToFileURL(out).href);
    return (H = { render: (el) => renderToStaticMarkup(el), React, ...mod });
}
const user = { uid: 'u1', name: 'A', spirit: 5000, fame: 100, inventory: ['luctruc'], rank: 'pham_nhan', dailyPurchases: null, frame: 'luctruc', nameColor: '#00ffff' };
const base = (h, mode) => { globalThis.__uiMode = mode; return { core: { user }, audio: { playSfx() {} }, exampath: { x2BoostTimeLeftStr: '' }, nav: { changeAppState() {} }, profile: { equip() {} }, shop: {}, theme: { uiMode: mode } }; };
const DECOR = ['Ảo Cảnh Nền', 'Hào Quang Cá Nhân', 'Danh Hiệu', 'Màu Tên', 'Khung Ảnh'];
const KEEP = ['Trân Bảo', 'Bộ Âm Thanh', 'Cảnh Giới'];

test('Shop — chế độ BÍ TỊCH: giữ nguyên 100% mục trang trí, không có dụng cụ học tập', { skip }, async () => {
    const h = await harness(); const html = h.render(h.React.createElement(h.ShopScreen, base(h, 'thienkieu')));
    for (const t of [...DECOR, ...KEEP]) assert.ok(html.includes(t), 'Bí Tịch phải còn: ' + t);
    assert.ok(!html.includes('Dụng Cụ Học Tập')); assert.ok(!html.includes('study-shop'));
});
test('Shop — chế độ HỌC TẬP: bỏ trang trí, có đủ 6 dụng cụ, vẫn giữ Trân Bảo/Âm thanh/Cảnh giới', { skip }, async () => {
    const h = await harness(); const html = h.render(h.React.createElement(h.ShopScreen, base(h, 'study')));
    for (const t of DECOR) assert.ok(!html.includes(t), 'Học tập không được còn: ' + t);
    for (const t of KEEP) assert.ok(html.includes(t), 'Học tập phải còn: ' + t);
    assert.ok(html.includes('study-shop')); for (const n of ['Cờ Đánh Dấu', 'Sổ Câu Sai', 'Ghi Chú Câu Hỏi', 'Tra Từ Vựng', 'Đồng Hồ Tập Trung', 'Ôn Tập Cách Quãng']) assert.ok(html.includes(n), n);
});
test('Shop: đổi chế độ qua lại KHÔNG làm mất dữ liệu trang bị Bí Tịch (đọc lại vẫn đủ)', { skip }, async () => {
    const h = await harness();
    const a = h.render(h.React.createElement(h.ShopScreen, base(h, 'study'))); const b = h.render(h.React.createElement(h.ShopScreen, base(h, 'thienkieu')));
    assert.ok(DECOR.every(t => b.includes(t))); assert.ok(a.includes('study-shop')); assert.equal(user.frame, 'luctruc'); assert.equal(user.nameColor, '#00ffff'); assert.deepEqual(user.inventory, ['luctruc']);
});
const quizProps = (h, mode) => { const p = base(h, mode); const q = { q: 'Thủ đô Việt Nam?', o: ['Huế', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ'], c: 1 };
    const data = { activeQuiz: [q], curIdx: 0, correctAnswers: 0, eliminatedOptions: [], showExplanation: false, selectedOption: null, selectedOptions: [], numericAnswer: '', hintText: '' };
    p.quiz = new Proxy(data, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' && /^(set|handle|continue|toggle|ask)/.test(k) ? () => {} : undefined)) }); return p; };
test('Màn làm bài (Bộ Đề) — Bí Tịch & Học tập khi CHƯA trang bị: không có thanh công cụ (giao diện như cũ)', { skip }, async () => {
    const h = await harness(); globalThis.localStorage = mem();
    for (const m of ['thienkieu', 'study']) { const html = h.render(h.React.createElement(h.QuizScreen, quizProps(h, m))); assert.ok(html.includes('Thủ đô Việt Nam?'), m); assert.ok(!html.includes('study-toolbar'), m + ' không được có toolbar'); }
});
test('Màn làm bài — Học tập ĐÃ trang bị: có cờ/ghi chú/tra từ/hẹn giờ; Bí Tịch dù cùng tài khoản vẫn KHÔNG có', { skip }, async () => {
    const h = await harness(); globalThis.localStorage = mem(); globalThis.__uiMode = 'study';
    for (const id of ['st_flag', 'st_note', 'st_dict', 'st_timer', 'st_wrongbook']) h.studyTools.setEquipped('u1', id, true);
    const s = h.render(h.React.createElement(h.QuizScreen, quizProps(h, 'study')));
    for (const t of ['study-toolbar', 'study-flag', 'study-note-btn', 'study-dict-btn', 'study-timer-idle']) assert.ok(s.includes(t), t);
    const b = h.render(h.React.createElement(h.QuizScreen, quizProps(h, 'thienkieu'))); assert.ok(!b.includes('study-toolbar'));
});
test('Hồ sơ hiển thị: Học tập ẩn màu tên/khung; Bí Tịch giữ nguyên', { skip }, async () => {
    const h = await harness(); globalThis.__uiMode = 'study';
    const s = h.render(h.React.createElement(h.UserName, { u: user })); assert.ok(!s.includes('#00ffff') && !s.includes('rgb(0, 255, 255)'), s);
    globalThis.__uiMode = 'thienkieu'; const b = h.render(h.React.createElement(h.UserName, { u: user })); assert.ok(/00ffff|0, 255, 255/i.test(b), b);
});
