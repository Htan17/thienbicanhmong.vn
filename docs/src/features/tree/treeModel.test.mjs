import test from 'node:test'; import assert from 'node:assert/strict';
import { plant, applyActivity, waterTree, evolve, harvest, harvestInfo, eligibleStage, evolutionInfo, lightOf, levelOf, activePalette, choosePalette, normalize, pickNewer,
  rollDay, view, dayKeyVN, prevDayKey, LEARN_SOURCES, DAILY_MIN_GP, DAILY_GP_CAP, WATER_GP, WATER_MAX, WATER_DAILY_CAP, STAGES, PALETTES } from './treeModel.js';

const T0 = Date.parse('2026-12-21T05:00:00Z'), DAY = 86400000, at = (d) => T0 + d * DAY;
const learn = (s, n, now, src = 'quiz') => applyActivity(s, { src, n }, now).state;

test('Cây chỉ lớn nhờ hoạt động học: nguồn quest/tree/lạ và n≤0 bị bỏ qua', () => {
  const s = plant(T0);
  for (const src of ['quest', 'tree', 'login', 'presence', '']) assert.equal(applyActivity(s, { src, n: 50 }, T0).state, s, src);
  assert.equal(applyActivity(s, { src: 'quiz', n: 0 }, T0).state, s);
  assert.equal(applyActivity(s, { src: 'quiz', n: -5 }, T0).state, s);
  assert.deepEqual([...LEARN_SOURCES].sort(), ['fox', 'lookup', 'match', 'quiz', 'srs', 'video']);
});
test('Qua nhiều ngày không học thì cây không lớn (không có đường cộng theo thời gian)', () => {
  const s = plant(T0); const v = view(s, at(40));
  assert.equal(v.s.pts, 0); assert.equal(v.s.n, 0); assert.equal(v.stage.id, 1); assert.equal(v.light.level, 0);
});
test('Ngày sinh trưởng chỉ tính khi đủ ngưỡng điểm; trần điểm/ngày', () => {
  let s = plant(T0);
  s = learn(s, DAILY_MIN_GP - 1, T0); assert.equal(s.n, 0);
  const r = applyActivity(s, { src: 'srs', n: 1 }, T0); assert.equal(r.dayDone, true); assert.equal(r.state.n, 1); assert.equal(r.state.streak, 1);
  s = learn(r.state, 5, T0); assert.equal(s.n, 1, 'cùng ngày không tính hai lần');
  s = learn(s, 9999, T0); assert.equal(s.today.gp, DAILY_GP_CAP); assert.equal(s.pts, DAILY_GP_CAP);
  assert.equal(applyActivity(s, { src: 'quiz', n: 10 }, T0).gain, 0);
});
test('Chuỗi học → ánh sáng nhân điểm; bỏ lỡ một ngày thì tắt', () => {
  let s = plant(T0);
  for (let d = 0; d < 4; d++) s = learn(s, 12, at(d));
  assert.equal(s.streak, 4); assert.equal(lightOf(s, at(3)).level, 2);
  const r = applyActivity(s, { src: 'quiz', n: 10 }, at(4)); assert.equal(r.gain, 12, '×1.2 ở chuỗi 4 ngày');
  assert.equal(lightOf(s, at(4)).level, 2, 'hôm qua đã học: còn sáng');
  assert.equal(lightOf(s, at(5)).level, 0, 'bỏ lỡ một ngày: tắt');
  const s2 = learn(s, 12, at(6)); assert.equal(s2.streak, 1); assert.equal(s2.best, 4);
});
test('Nước: quiz/video/match = 1 giọt, ôn thẻ 10 lượt = 1 giọt, trần/ngày và bình', () => {
  let s = plant(T0);
  s = learn(s, 4, T0, 'quiz'); assert.equal(s.water, 1);
  for (let i = 0; i < 9; i++) s = learn(s, 1, T0, 'srs'); assert.equal(s.water, 1);
  s = learn(s, 1, T0, 'srs'); assert.equal(s.water, 2);
  s = learn(s, 1, T0, 'lookup'); assert.equal(s.water, 2, 'tra từ không cho nước');
  for (let i = 0; i < 12; i++) s = learn(s, 1, T0, 'match'); assert.equal(s.water, WATER_DAILY_CAP);
  assert.equal(s.today.w, WATER_DAILY_CAP);
  const next = plant(T0); next.water = WATER_MAX; assert.equal(learn(next, 3, T0, 'quiz').water, WATER_MAX);
});
test('Tưới nước: -1 giọt, +điểm, không tính vào ngày học; hết nước thì không làm gì', () => {
  let s = plant(T0); assert.equal(waterTree(s, T0).state, s);
  s = { ...s, water: 2 }; const r = waterTree(s, T0);
  assert.equal(r.state.water, 1); assert.equal(r.state.pts, WATER_GP); assert.equal(r.state.n, 0); assert.equal(r.state.today.gp, 0);
});
test('Tiến hóa cần ĐỦ CẢ số ngày và số điểm, mỗi lần một bậc', () => {
  let s = { ...plant(T0), n: 3, pts: 39 }; assert.equal(eligibleStage(s), 1); assert.equal(evolve(s).ok, false);
  s = { ...s, pts: 500, n: 2 }; assert.equal(evolutionInfo(s).ready, false, 'nhiều điểm nhưng thiếu ngày');
  s = { ...s, n: 20, pts: 500 }; assert.equal(eligibleStage(s), 4);
  let r = evolve(s); assert.equal(r.stage, 2); r = evolve(r.state); assert.equal(r.stage, 3); r = evolve(r.state); assert.equal(r.stage, 4);
  assert.equal(evolve(r.state).ok, false);
  s = { ...s, n: 31, pts: 1000, stage: 4 }; assert.equal(evolve(s).stage, 5); assert.equal(evolve(evolve(s).state).ok, false);
  assert.equal(STAGES.length, 5);
});
test('Thu hoạch: 1 lần/ngày, cần đã học đủ ngưỡng hôm nay và đã tiến hóa', () => {
  let s = { ...plant(T0), stage: 2 };
  assert.equal(harvestInfo(s, T0).reason, 'study');
  s = learn(s, 12, T0); assert.equal(harvestInfo(s, T0).available, true);
  const r = harvest(s, T0); assert.equal(r.ok, true); assert.equal(r.reward.xp, 5); assert.equal(r.state.harvests, 1);
  assert.equal(harvest(r.state, T0).ok, false); assert.equal(harvestInfo(r.state, T0).reason, 'taken');
  assert.equal(harvestInfo({ ...plant(T0) }, T0).reason, 'stage');
  let t = { ...plant(T0), stage: 4, harvests: 3 }; t = learn(t, 12, T0); assert.equal(harvestInfo(t, T0).reward.charm, 'hints', 'lần thứ 4 của giai đoạn 4 có bùa');
});
test('Cấp cây và mở khoá màu lá; chọn màu chưa mở bị từ chối', () => {
  assert.equal(levelOf(0), 1); assert.equal(levelOf(59), 1); assert.equal(levelOf(60), 2);
  let s = { ...plant(T0), pts: 0 }; assert.equal(activePalette(s).id, 'jade');
  assert.equal(choosePalette(s, 'rainbow', T0), s);
  s = { ...s, pts: 60 * 15 }; assert.equal(activePalette(s).id, 'rainbow');
  s = choosePalette(s, 'gold', T0); assert.equal(activePalette(s).id, 'gold');
  assert.equal(PALETTES.map((p) => p.level).join(), [...PALETTES.map((p) => p.level)].sort((a, b) => a - b).join());
});
test('normalize: không tin dữ liệu ngoài; không có hạt giống thì null; pickNewer theo t', () => {
  assert.equal(normalize(null), null); assert.equal(normalize({ pts: 5 }), null);
  const n = normalize({ plantedAt: 1, pts: -5, n: 'x', stage: 99, palette: '<script>', today: { d: 'bad', gp: 1e9 }, water: 99, hDay: 7, t: 5 });
  assert.equal(n.pts, 0); assert.equal(n.n, 0); assert.equal(n.stage, 5); assert.equal(n.palette, 'auto'); assert.equal(n.today.d, ''); assert.equal(n.today.gp, DAILY_GP_CAP); assert.equal(n.water, WATER_MAX); assert.equal(n.hDay, '');
  assert.equal(pickNewer({ t: 1 }, { t: 2 }).t, 2); assert.equal(pickNewer({ t: 3 }, { t: 2 }).t, 3); assert.equal(pickNewer(null, { t: 1 }).t, 1);
});
test('Ngày giờ Việt Nam và sang ngày mới đặt lại phần "hôm nay"', () => {
  assert.equal(dayKeyVN(Date.parse('2026-12-21T17:30:00Z')), '2026-12-22'); assert.equal(prevDayKey('2026-03-01'), '2026-02-28');
  const s = learn(plant(T0), 12, T0); assert.equal(rollDay(s, at(1)).today.gp, 0); assert.equal(rollDay(s, T0), s);
});

// ───────── 🧪 Thuốc nuôi cây ─────────
import { POTIONS, POTION_IDS, POTION_MAX, BOOST_MAX, SHOP_DAILY_CAP, buyPotion, drinkPotion, shopLeft } from './treeModel.js';
const withP = (s, p) => ({ ...s, p: { grow: 0, boost: 0, evo: 0, ...p } });

test('Thuốc: bảng giá/mô tả đủ song ngữ, plant() khởi tạo kho rỗng', () => {
  assert.deepEqual([...POTION_IDS], ['grow', 'boost', 'evo']);
  for (const id of POTION_IDS) { const d = POTIONS[id]; assert.ok(d.vi && d.en && d.dvi && d.den && d.icon, id); assert.ok(d.price > 0, id); }
  const s = plant(T0); assert.deepEqual(s.p, { grow: 0, boost: 0, evo: 0 }); assert.equal(s.bst, 0); assert.equal(view(s, T0).potions.shopLeft, SHOP_DAILY_CAP);
});
test('Mua thuốc: tối đa SHOP_DAILY_CAP lọ/ngày, sang ngày mới được mua lại, kho có trần', () => {
  let s = plant(T0);
  for (let i = 0; i < SHOP_DAILY_CAP; i++) { const r = buyPotion(s, 'grow', T0); assert.equal(r.ok, true); assert.equal(r.price, POTIONS.grow.price); s = r.state; }
  assert.equal(s.p.grow, SHOP_DAILY_CAP); assert.equal(shopLeft(s, T0), 0);
  assert.deepEqual(buyPotion(s, 'grow', T0), { state: s, ok: false, reason: 'cap' });
  assert.equal(buyPotion(s, 'grow', at(1)).ok, true, 'ngày mới mua lại được');
  assert.equal(buyPotion(s, 'zzz', T0).reason, 'unknown');
  const full = buyPotion(withP(plant(T0), { grow: POTION_MAX }), 'grow', T0); assert.equal(full.ok, false); assert.equal(full.reason, 'full');
});
test('Thuốc Sinh Trưởng: +20 điểm tức thì, trừ 1 lọ; không có lọ thì từ chối', () => {
  const s = withP(plant(T0), { grow: 2 }); const r = drinkPotion(s, 'grow', T0);
  assert.equal(r.ok, true); assert.equal(r.state.pts, POTIONS.grow.gp); assert.equal(r.state.p.grow, 1); assert.equal(r.state.n, 0, 'không tạo ngày sinh trưởng');
  assert.equal(drinkPotion(plant(T0), 'grow', T0).reason, 'none');
});
test('Thuốc Tăng Tốc: chỉ nhân đôi điểm khi học thật, có trần, không chạy theo thời gian', () => {
  let s = withP(plant(T0), { boost: 3 }); const r = drinkPotion(s, 'boost', T0); s = r.state;
  assert.equal(s.bst, POTIONS.boost.gp); assert.equal(s.pts, 0, 'uống chưa cộng điểm');
  assert.equal(view(s, at(30)).s.pts, 0, 'để lâu cũng không tự lớn'); assert.equal(view(s, at(30)).potions.boost, POTIONS.boost.gp);
  const a = applyActivity(s, { src: 'quiz', n: 25 }, T0); assert.equal(a.gain, 25); assert.equal(a.bonus, 25); assert.equal(a.state.pts, 50); assert.equal(a.state.bst, POTIONS.boost.gp - 25);
  const b = applyActivity(a.state, { src: 'quiz', n: 40 }, T0); assert.equal(b.bonus, POTIONS.boost.gp - 25, 'bonus không vượt phần x2 còn lại'); assert.equal(b.state.bst, 0);
  assert.equal(applyActivity(a.state, { src: 'quest', n: 40 }, T0).state, a.state, 'nguồn không phải học thì không dùng bonus');
  let f = withP(plant(T0), { boost: 5 }); f = drinkPotion(f, 'boost', T0).state; f = drinkPotion(f, 'boost', T0).state;
  assert.equal(f.bst, Math.min(BOOST_MAX, 2 * POTIONS.boost.gp)); assert.equal(drinkPotion(f, 'boost', T0).reason, 'full');
});
test('Bonus Tăng Tốc không làm vượt trần điểm học mỗi ngày của điểm gốc', () => {
  let s = withP(plant(T0), { boost: 1 }); s = drinkPotion(s, 'boost', T0).state;
  s = applyActivity(s, { src: 'quiz', n: 9999 }, T0).state; assert.equal(s.today.gp, DAILY_GP_CAP, 'bộ đếm ngày vẫn bị trần');
});
test('Thuốc Tiến Hóa: chỉ bù thiếu điểm (≤40%), không bỏ qua ngày học, không thừa', () => {
  const st2 = STAGES[1];  // Chồi non: cần ngày + điểm
  let s = withP(plant(T0), { evo: 3 });
  assert.equal(drinkPotion(s, 'evo', T0).reason, 'days', 'chưa đủ ngày thì không được');
  s = { ...s, n: st2.days, pts: st2.pts - 1 };
  const ok = drinkPotion(s, 'evo', T0); assert.equal(ok.ok, true); assert.equal(ok.state.pts, st2.pts); assert.equal(ok.gain, 1); assert.equal(eligibleStage(ok.state), 2);
  assert.equal(drinkPotion({ ...s, pts: st2.pts }, 'evo', T0).reason, 'enough');
  assert.equal(drinkPotion({ ...s, pts: 0 }, 'evo', T0).reason, 'far', 'thiếu quá 40% thì phải học thêm');
  assert.equal(drinkPotion({ ...s, stage: 5 }, 'evo', T0).reason, 'max');
});
test('Thu hoạch rơi thuốc theo lần: Sinh Trưởng từ Cây Con, Tăng Tốc mỗi 4 lần, Tiến Hóa mỗi 10 lần', () => {
  const base = { ...plant(T0), stage: 3, n: 8, pts: 200, today: { d: dayKeyVN(T0), gp: 20 } };
  assert.equal(harvestInfo({ ...base, harvests: 0 }, T0).reward.potion, 'grow');
  assert.equal(harvestInfo({ ...base, harvests: 3 }, T0).reward.potion, 'boost');
  assert.equal(harvestInfo({ ...base, harvests: 9 }, T0).reward.potion, 'evo');
  assert.equal(harvestInfo({ ...base, stage: 2, harvests: 0 }, T0).reward.potion, null);
});
test('normalize: kho thuốc/Tăng Tốc/cửa hàng bị hỏng hoặc thiếu (bản lưu cũ) về giá trị an toàn', () => {
  const o = normalize({ v: 1, plantedAt: T0, stage: 1, p: { grow: -4, boost: 'x', evo: 1e9 }, bst: 1e9, shop: { d: 5, n: -2 } });
  assert.ok(o.p.grow >= 0 && o.p.boost >= 0 && o.p.evo <= POTION_MAX); assert.ok(o.bst <= BOOST_MAX); assert.ok(o.shop.n >= 0);
  const old = normalize({ v: 1, plantedAt: T0, stage: 1 }); assert.deepEqual(old.p, { grow: 0, boost: 0, evo: 0 }); assert.equal(old.bst, 0);
});

import { mergeTree } from './treeModel.js';
test('mergeTree: giữ thay đổi của cả hai máy, không phụ thuộc đồng hồ, không hoàn lại đồ đã dùng', () => {
  const base = { ...plant(T0), n: 5, pts: 100, water: 4, stage: 2, p: { grow: 2, boost: 0, evo: 0 }, t: 10 };
  const a = { ...base, water: 3, pts: 108, t: 11 };                       // máy A tưới (đồng hồ chậm)
  const b = { ...base, p: { grow: 1, boost: 0, evo: 0 }, pts: 120, t: 999999 };   // máy B uống thuốc
  for (const m of [mergeTree(base, a, b), mergeTree(base, b, a)]) { assert.equal(m.water, 3); assert.equal(m.p.grow, 1); assert.equal(m.pts, 128); }
  assert.equal(mergeTree(base, base, b).pts, 120, 'máy không đổi gì thì nhận bản máy chủ');
});
test('mergeTree: không có mốc chung hoặc máy chủ bị ghi bản cũ → giữ cây phát triển hơn', () => {
  const big = { ...plant(T0), n: 20, pts: 700, stage: 4, t: 5 }, fresh = { ...plant(T0 + 9e7), t: 1e12 };
  assert.equal(mergeTree(null, fresh, big), big); assert.equal(mergeTree(null, big, fresh), big);
  assert.equal(mergeTree({ ...big, t: 50 }, big, { ...big, pts: 1, n: 0, stage: 1, t: 2 }).pts, 700);
  assert.equal(mergeTree(null, null, big), big); assert.equal(mergeTree(null, big, null), big);
});
