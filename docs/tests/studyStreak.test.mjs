// Học xong là ghi ngày chuỗi ngay (không cần đủ 5 phút mở app). Chạy hook thật với React/Firestore giả.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { build, stop } from 'esbuild';

after(() => stop());
import { fileURLToPath } from 'node:url';

const load = async () => {
  const out = await build({
    entryPoints: [fileURLToPath(new URL('../src/features/streak/useDailyPresence.js', import.meta.url))],
    bundle: true, format: 'esm', write: false,
    plugins: [{ name: 'fake', setup(b) {
      b.onResolve({ filter: /economyDataService|storage\.js/ }, (a) => ({ path: a.path.includes('storage') ? 'storage' : 'econ', namespace: 'fake' }));
      b.onLoad({ filter: /.*/, namespace: 'fake' }, (a) => ({ contents: a.path === 'econ'
        ? 'export const tickDailyStreak = async (uid) => { globalThis.__ticks.push(uid); };'
        : 'export const safeGetItem = (k) => globalThis.__ls.get(k) ?? null; export const safeSetItem = (k, v) => globalThis.__ls.set(k, v);' }));
    } }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
};

// Module được cache nên React giả phải dùng chung; cleanups được lấy ra sau mỗi lượt để tắt bộ đếm giờ.
const cleanups = [];
globalThis.React = { useRef: (v) => ({ current: v }), useEffect: (f) => cleanups.push(f()) };
const run = async (user, src) => {
  globalThis.__ticks = []; globalThis.__ls = new Map();
  globalThis.window = new EventTarget(); globalThis.document = { hidden: false };
  const { useDailyPresence } = await load();
  useDailyPresence({ core: { user } });
  if (src) window.dispatchEvent(Object.assign(new Event('tkbc:pass-xp'), { detail: { src, n: 3 } }));
  await new Promise((r) => setImmediate(r));
  cleanups.splice(0).forEach((c) => c && c());
  return globalThis.__ticks.length;
};

const day = (ago) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(Date.now() - ago * 86400e3));
const u = (ago, extra = {}) => ({ uid: 'a', streakCount: 4, lastPlayedDate: day(ago), ...extra });

test('mới mở app chưa học gì: chưa ghi ngày', async () => { assert.equal(await run(u(1)), 0); });
for (const src of ['quiz', 'srs', 'video', 'match', 'fox']) {
  test(`học (${src}) sau ngày hôm qua: ghi ngày ngay`, async () => { assert.equal(await run(u(1), src), 1); });
}
test('tra từ / nhận thưởng không được tính là học', async () => { for (const s of ['lookup', 'tree', 'quest']) assert.equal(await run(u(1), s), 0); });
test('hôm nay đã tính, chuỗi đã đứt, hoặc đang chờ học 1 Ải: không ghi', async () => {
  assert.equal(await run(u(0), 'srs'), 0);
  assert.equal(await run(u(2), 'srs'), 0);
  assert.equal(await run(u(5, { streakRestorePending: true }), 'srs'), 0);
});
