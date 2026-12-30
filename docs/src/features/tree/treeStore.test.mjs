import test from 'node:test'; import assert from 'node:assert/strict';
const mem = new Map(); const listeners = {};
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
globalThis.window = { addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); }, removeEventListener() {}, dispatchEvent: (e) => { (listeners[e.type] || []).forEach((f) => f(e)); return true; } };
const S = await import('./treeStore.js');
const M = await import('./treeModel.js');
const learn = (src, n) => window.dispatchEvent(new CustomEvent('tkbc:pass-xp', { detail: { src, n } }));

test('Chưa nhận hạt giống thì hoạt động học không được cộng bù', () => {
  S._resetTree(); mem.clear(); S.bindTree('u1', {});
  learn('quiz', 30); assert.equal(S.getTree(), null);
  S.plantSeed(); assert.equal(S.getTree().pts, 0);
});
test('Sự kiện tkbc:pass-xp → điểm sinh trưởng, lưu localStorage theo uid; nguồn quest bị bỏ qua', () => {
  S._resetTree(); mem.clear(); S.bindTree('u2', {}); S.plantSeed();
  learn('quest', 100); assert.equal(S.getTree().pts, 0);
  learn('quiz', 12); assert.equal(S.getTree().pts, 12); assert.equal(S.getTree().n, 1);
  assert.equal(JSON.parse(mem.get('tkbc_tree_v1_u2')).pts, 12);
  S._resetTree(); S.bindTree('u2', {}); assert.equal(S.getTree().pts, 12, 'mở lại app vẫn còn');
  S._resetTree(); S.bindTree('u3', {}); assert.equal(S.getTree(), null, 'người dùng khác không thấy cây này');
});
test('Đồng bộ: bản máy chủ mới hơn thì lấy; cũ hơn thì giữ bản máy và đẩy lên', async () => {
  S._resetTree(); mem.clear(); const saved = []; S.bindTree('u4', { sync: async (merge) => { const out = merge(saved[saved.length - 1] || null); saved.push(out); return out; } }); S.plantSeed(); learn('quiz', 20);
  const local = S.getTree();
  S.hydrateTree('u4', local);
  S.hydrateTree('u4', { ...local, pts: 999, t: local.t + 5000 }); assert.equal(S.getTree().pts, 999);
  S.hydrateTree('u4', { ...local, pts: 1, t: 1 }); assert.equal(S.getTree().pts, 999, 'bản cũ không ghi đè');
  await S.flush(); assert.ok(saved.length >= 1); assert.equal(saved[saved.length - 1].pts, 999);
});
test('Thu hoạch gọi hooks.grant (xu/bùa) và chỉ được 1 lần/ngày; tưới nước và tiến hóa chạy qua store', () => {
  S._resetTree(); mem.clear(); const grants = []; S.bindTree('u5', { grant: (g) => grants.push(g) }); S.plantSeed();
  assert.equal(S.harvestTree().ok, false);
  // đẩy cây tới Chồi Non: đủ ngày + điểm rồi tiến hóa
  const t = S.getTree(); S.hydrateTree('u5', { ...t, n: 3, pts: 60, t: t.t + 1 });
  learn('quiz', 12); learn('quiz', 12); assert.ok(S.getTree().water >= 1);
  assert.equal(S.evolveTree().ok, true); assert.equal(S.getTree().stage, 2);
  const w = S.water(); assert.equal(w.gain, M.WATER_GP);
  const h = S.harvestTree(); assert.equal(h.ok, true); assert.deepEqual(grants[0], { coins: 10, hints: 0, removes: 0 });
  assert.equal(S.harvestTree().ok, false); assert.equal(grants.length, 1);
});

test('Thuốc: mua cần trừ xu (hooks.spend); thiếu xu thì không cộng lọ; dùng thuốc chạy qua store', async () => {
  S._resetTree(); mem.clear(); let wallet = 100; const spent = [];
  S.bindTree('up1', { spend: (n) => { if (wallet < n) return false; wallet -= n; spent.push(n); return true; } }); S.plantSeed();
  const a = S.buyPotion('grow'); assert.equal(a.ok, true); assert.equal(wallet, 100 - M.POTIONS.grow.price); assert.equal(S.getTree().p.grow, 1);
  const b = S.buyPotion('evo'); assert.equal(b.ok, false); assert.equal(b.reason, 'coins'); assert.equal(S.getTree().p.evo, 0); assert.equal(wallet, 100 - M.POTIONS.grow.price, 'không bị trừ xu');
  const d = S.drinkPotion('grow'); assert.equal(d.ok, true); assert.equal(S.getTree().pts, M.POTIONS.grow.gp); assert.equal(S.getTree().p.grow, 0);
  assert.equal(S.drinkPotion('grow').ok, false);
  S._resetTree(); S.bindTree('up2', {}); S.plantSeed(); assert.equal(S.buyPotion('grow').ok, false, 'không có ví thì không mua được');
});

test('Hai thiết bị: máy mới bấm nhận hạt trước khi hồ sơ về không xoá mất cây cũ', async () => {
  S._resetTree(); mem.clear(); let server = null;
  const sync = async (merge) => { server = merge(server); return server; };
  const old = { ...M.plant(Date.now() - 9e8), n: 12, pts: 300, stage: 3, t: 1000 }; server = old;
  S.bindTree('d1', { sync }); S.plantSeed(); await S.flush();
  assert.equal(server.pts, 300); assert.equal(server.stage, 3); assert.equal(S.getTree().pts, 300);
});
test('Hai thiết bị: học ở cả hai máy đều được cộng, uống/tưới không bị hoàn lại', async () => {
  S._resetTree(); mem.clear(); let server = null;
  const sync = async (merge) => { server = merge(server); return server; };
  S.bindTree('d2', { sync }); S.plantSeed(); await S.flush();
  const shared = { ...server };
  learn('quiz', 20);                                                          // máy A học, chưa đẩy
  server = { ...shared, pts: 15, today: { ...shared.today, d: M.dayKeyVN(), gp: 15 }, t: shared.t + 1 };   // máy B đã đẩy
  await S.flush();
  assert.equal(server.pts, 35); assert.equal(server.today.gp, 35); assert.equal(S.getTree().pts, 35);
});
