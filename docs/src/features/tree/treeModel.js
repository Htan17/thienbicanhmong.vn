// 🌳 THẦN MỘC – Mầm Sinh Trưởng: MÔ HÌNH THUẦN (không React, không Firebase, không localStorage) nên test được bằng node.
//
// NGUYÊN TẮC GỐC: cây chỉ lớn khi người chơi HỌC THẬT. Điểm sinh trưởng (GP) chỉ đến từ các sự kiện XP học tập
// (`tkbc:pass-xp`: quiz/Bí Tịch/Đạo Lộ, ôn flashcard & AI Sư Phụ, tra từ, video, Lật Thẻ, Fox Runner). Đăng nhập, mở app, ở lại
// màn hình KHÔNG sinh ra điểm nào. Nguồn `quest` (nhận thưởng nhiệm vụ) và `tree` (thu hoạch) bị loại để không tính trùng / tự nuôi.
//
// Cây có hai điều kiện song song để lên giai đoạn: số "ngày sinh trưởng" (ngày có học đủ ngưỡng) VÀ tổng điểm sinh trưởng.
// Bỏ ngày không làm cây héo, nhưng cũng không làm cây lớn; chuỗi học liên tiếp mới tạo ☀️ Ánh sáng (nhân điểm).
import { mergeChains } from '../../lib/streakChain.js';

export const TREE_VERSION = 1;
export const DAILY_MIN_GP = 10;      // điểm học thật tối thiểu trong ngày để ngày đó tính là 1 "ngày sinh trưởng"
export const DAILY_GP_CAP = 120;     // trần điểm sinh trưởng từ hoạt động học mỗi ngày (chống cày một buổi cho xong)
export const WATER_GP = 8;           // 1 giọt nước = +8 điểm sinh trưởng (không tính vào ngưỡng ngày học)
export const WATER_MAX = 10;         // bình chứa tối đa
export const WATER_DAILY_CAP = 6;    // số giọt nhận tối đa mỗi ngày
export const SRS_PER_WATER = 10;     // ôn flashcard: cứ 10 lượt = 1 giọt nước
export const GP_PER_LEVEL = 60;      // cấp cây = 1 + floor(GP / 60)

// Nguồn học tính điểm. 'quest' và 'tree' KHÔNG nằm ở đây.
export const LEARN_SOURCES = Object.freeze(['quiz', 'srs', 'lookup', 'video', 'match', 'fox']);
// Hoàn thành một "bài học" (lượt quiz, video lưu từ, ván ghép thẻ) = 1 giọt nước.
const WATER_BY_SRC = Object.freeze({ quiz: 1, video: 1, match: 1 });

// ---------------------------------------------------------------- Giai đoạn
// days = số ngày sinh trưởng cần có; pts = tổng điểm sinh trưởng cần có. range = nhãn "Ngày a–b" theo lịch trình đề xuất.
// harvest = phần thưởng mỗi ngày: xp = XP Thẻ Vô Cực, coins = Túi xu trò chơi, charmEvery = cứ N lần thu hoạch thì thêm 1 bùa (xen kẽ 🍀/🕊).
export const STAGES = Object.freeze([
    { id: 1, key: 'seed', icon: '🌰', vi: 'Hạt Giống', en: 'Seed', days: 0, pts: 0, range: [1, 2],
        form: { vi: 'Hạt phát sáng', en: 'A glowing seed' },
        note: { vi: 'Hạt giống hấp thụ linh khí, bắt đầu nảy mầm.', en: 'The seed absorbs spirit energy and begins to sprout.' }, harvest: null },
    { id: 2, key: 'sprout', icon: '🌱', vi: 'Chồi Non', en: 'Sprout', days: 3, pts: 40, range: [3, 7],
        form: { vi: 'Mầm xanh ánh kim', en: 'Golden-green shoot' },
        note: { vi: 'Mầm vươn lên, bắt đầu đâm chồi.', en: 'The shoot reaches upward and starts budding.' }, harvest: { xp: 5, coins: 10, charmEvery: 0 } },
    { id: 3, key: 'sapling', icon: '🌿', vi: 'Cây Con', en: 'Sapling', days: 8, pts: 150, range: [8, 14],
        form: { vi: 'Tán lá đa sắc', en: 'Multicolour leaves' },
        note: { vi: 'Thân cây lớn dần, lá bắt đầu óng ánh.', en: 'The trunk thickens and the leaves begin to shimmer.' }, harvest: { xp: 8, coins: 20, charmEvery: 0 } },
    { id: 4, key: 'mature', icon: '🌳', vi: 'Trưởng Thành', en: 'Mature', days: 15, pts: 400, range: [15, 30],
        form: { vi: 'Cây phát sáng rực rỡ', en: 'A radiant glowing tree' },
        note: { vi: 'Tán lá rộng hơn, sức mạnh tăng lên.', en: 'A wider canopy and growing power.' }, harvest: { xp: 12, coins: 30, charmEvery: 4 } },
    { id: 5, key: 'divine', icon: '✨', vi: 'Thần Mộc', en: 'Divine Tree', days: 31, pts: 1000, range: [31, null],
        form: { vi: 'Cây thần thánh đa sắc', en: 'A many-coloured sacred tree' },
        note: { vi: 'Trở thành cây thần, lan tỏa năng lượng kỳ diệu.', en: 'It becomes a divine tree, radiating wondrous energy.' }, harvest: { xp: 20, coins: 40, charmEvery: 3 } },
]);
export const MAX_STAGE = STAGES.length;
export const stageOf = (id) => STAGES[Math.min(MAX_STAGE, Math.max(1, Math.floor(Number(id) || 1))) - 1];

// ---------------------------------------------------------------- 🧪 Thuốc nuôi cây
// Thuốc chỉ KHUẾCH ĐẠI việc học, không thay thế nó: không thuốc nào bỏ qua được "số ngày sinh trưởng" (ngày chỉ tăng khi học đủ ngưỡng),
// thuốc Tăng Tốc chỉ chạy khi có điểm học thật (không theo giờ), thuốc Tiến Hóa chỉ bù phần điểm còn thiếu khi đã đủ ngày.
// Nguồn: thu hoạch hằng ngày (rơi thuốc) hoặc mua bằng Túi xu trò chơi (tối đa SHOP_DAILY_CAP lọ/ngày).
export const POTIONS = Object.freeze({
    grow: { id: 'grow', icon: '🧪', vi: 'Thuốc Sinh Trưởng', en: 'Growth Potion', price: 50, gp: 20,
        dvi: '+20 điểm sinh trưởng ngay lập tức.', den: '+20 growth points instantly.' },
    boost: { id: 'boost', icon: '⚡', vi: 'Thuốc Tăng Tốc', en: 'Boost Potion', price: 90, gp: 60,
        dvi: 'Nhân đôi 60 điểm học tiếp theo bạn kiếm được (chỉ chạy khi bạn học thật).', den: 'Doubles the next 60 study points you earn (only advances while you really study).' },
    evo: { id: 'evo', icon: '💎', vi: 'Thuốc Tiến Hóa', en: 'Evolution Potion', price: 240, fill: 0.4,
        dvi: 'Bù điểm còn thiếu để tiến hóa (tối đa 40% yêu cầu điểm) — vẫn phải đủ số ngày sinh trưởng.', den: 'Fills the missing points to evolve (up to 40% of the requirement) — you still need the growth days.' },
});
export const POTION_IDS = Object.freeze(['grow', 'boost', 'evo']);
export const SHOP_DAILY_CAP = 3;     // số lọ mua tối đa mỗi ngày
export const POTION_MAX = 99;        // mỗi loại cất tối đa
export const BOOST_MAX = 120;        // điểm "x2" còn lại tối đa

// ---------------------------------------------------------------- 🍃 Lá ánh kim (mở khoá theo cấp cây)
export const PALETTES = Object.freeze([
    { id: 'jade', icon: '🍃', vi: 'Lục Ngọc', en: 'Jade', level: 1, colors: ['#15803d', '#4ade80', '#bbf7d0', '#fde047'] },
    { id: 'gold', icon: '🌟', vi: 'Kim Quang', en: 'Golden Light', level: 3, colors: ['#b45309', '#facc15', '#fde68a', '#fffbeb'] },
    { id: 'azure', icon: '💧', vi: 'Lam Tinh', en: 'Azure Star', level: 6, colors: ['#0369a1', '#22d3ee', '#a5f3fc', '#f0f9ff'] },
    { id: 'violet', icon: '🔮', vi: 'Tử Hà', en: 'Violet Dusk', level: 9, colors: ['#6d28d9', '#c084fc', '#e9d5ff', '#f0abfc'] },
    { id: 'sakura', icon: '🌸', vi: 'Anh Hồng', en: 'Blossom', level: 12, colors: ['#be185d', '#f472b6', '#fbcfe8', '#fff1f2'] },
    { id: 'rainbow', icon: '🌈', vi: 'Ngũ Sắc', en: 'Five Colours', level: 16, colors: ['#facc15', '#f472b6', '#22d3ee', '#4ade80', '#a78bfa'], multi: true },
]);
export const paletteById = (id) => PALETTES.find((p) => p.id === id) || null;

// ---------------------------------------------------------------- ☀️ Ánh sáng (chuỗi học liên tiếp)
export const LIGHT = Object.freeze([
    { level: 0, min: 0, mult: 1, vi: 'Chưa có ánh sáng', en: 'No sunlight yet' },
    { level: 1, min: 2, mult: 1.1, vi: 'Nắng sớm', en: 'Morning light' },
    { level: 2, min: 4, mult: 1.2, vi: 'Nắng ấm', en: 'Warm sun' },
    { level: 3, min: 7, mult: 1.3, vi: 'Nắng vàng', en: 'Golden sun' },
    { level: 4, min: 14, mult: 1.5, vi: 'Thiên quang', en: 'Heavenly radiance' },
]);

// ---------------------------------------------------------------- Ngày (giờ Việt Nam, cùng quy ước missions.js)
export const dayKeyVN = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(now));
const DAYRE = /^\d{4}-\d{2}-\d{2}$/;
export const prevDayKey = (key) => { const d = new Date(key + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

const int = (v, max = 1e9) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
const freshToday = (d) => ({ d, gp: 0, srs: 0, w: 0, done: 0 });
const noPotions = () => ({ grow: 0, boost: 0, evo: 0 });

// ---------------------------------------------------------------- Trạng thái
// {
//   v, t (mốc ghi cuối, ms — dùng chọn bản mới hơn khi đồng bộ), plantedAt,
//   pts (tổng điểm sinh trưởng), n (số ngày sinh trưởng), streak, best, lastDay (ngày sinh trưởng gần nhất),
//   today { d, gp (điểm học hôm nay), srs (lượt ôn hôm nay), w (nước nhận hôm nay), done (đã tính ngày) },
//   water (giọt trong bình), stage (hình thái đã tiến hóa 1..5), palette ('auto' | id), harvests, hDay (ngày thu hoạch gần nhất)
// }
export function plant(now = Date.now()) {
    return { v: TREE_VERSION, t: now, plantedAt: now, pts: 0, n: 0, streak: 0, best: 0, lastDay: '', today: freshToday(dayKeyVN(now)),
        water: 0, stage: 1, palette: 'auto', harvests: 0, hDay: '', p: noPotions(), bst: 0, shop: { d: '', n: 0 } };
}
/** Làm sạch dữ liệu đọc từ localStorage/Firestore (không tin dữ liệu ngoài). Trả null nếu chưa có hạt giống. */
export function normalize(raw) {
    if (!raw || typeof raw !== 'object' || !Number(raw.plantedAt)) return null;
    const td = raw.today && typeof raw.today === 'object' ? raw.today : {};
    const day = (k) => (typeof k === 'string' && DAYRE.test(k) ? k : '');
    const pp = raw.p && typeof raw.p === 'object' ? raw.p : {}, sh = raw.shop && typeof raw.shop === 'object' ? raw.shop : {};
    const pal = typeof raw.palette === 'string' && (raw.palette === 'auto' || paletteById(raw.palette)) ? raw.palette : 'auto';
    return {
        v: TREE_VERSION, t: int(raw.t, 1e15), plantedAt: int(raw.plantedAt, 1e15),
        pts: int(raw.pts), n: int(raw.n, 100000), streak: int(raw.streak, 100000), best: int(raw.best, 100000), lastDay: day(raw.lastDay),
        today: { d: day(td.d), gp: int(td.gp, DAILY_GP_CAP), srs: int(td.srs, 100000), w: int(td.w, WATER_DAILY_CAP), done: td.done ? 1 : 0 },
        water: int(raw.water, WATER_MAX), stage: Math.min(MAX_STAGE, Math.max(1, int(raw.stage, MAX_STAGE) || 1)), palette: pal,
        harvests: int(raw.harvests, 1e6), hDay: day(raw.hDay),
        p: { grow: int(pp.grow, POTION_MAX), boost: int(pp.boost, POTION_MAX), evo: int(pp.evo, POTION_MAX) }, bst: int(raw.bst, BOOST_MAX),
        shop: { d: day(sh.d), n: int(sh.n, SHOP_DAILY_CAP) },
    };
}
/** Hai bản (máy này / máy chủ): lấy bản ghi mới hơn theo `t`. */
// ───────── 🔄 Đồng bộ nhiều thiết bị ─────────
const progressOf = (s) => [s.stage, s.n, s.pts, s.harvests, s.t];
const moreProgressed = (a, b) => { const x = progressOf(a), y = progressOf(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b; return a; };
export const sameTree = (a, b) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
/** Gộp 3 bên: base = bản máy chủ mà máy này thấy lần trước; local = máy này; remote = máy chủ hiện tại.
 *  Cộng PHẦN THAY ĐỔI của máy này vào bản máy chủ, nên học/tưới/mua/uống ở hai máy đều được giữ.
 *  Không có base chung (máy mới, hai hạt giống khác nhau, máy chủ bị bản cũ ghi đè) → giữ cây phát triển hơn, không xét giờ máy. */
export function mergeTree(base, local, remote) {
    if (!local) return remote || null;
    if (!remote) return local;
    if (!base || base.plantedAt !== local.plantedAt || base.plantedAt !== remote.plantedAt || remote.t < base.t) return moreProgressed(local, remote);
    if (sameTree(local, base)) return remote;
    if (sameTree(remote, base)) return local;
    const add = (l, r, b, max = 1e9) => Math.min(max, Math.max(0, r + (l - b)));
    const later = (a, b) => (a > b ? a : b);
    const d = later(local.today.d, remote.today.d), on = (s) => (s.today.d === d ? s.today : freshToday(d));
    const lt = on(local), rt = on(remote), bt = on(base);
    const gpRaw = rt.gp + lt.gp - bt.gp, over = Math.max(0, gpRaw - DAILY_GP_CAP);
    const sameNewDay = local.lastDay === remote.lastDay && local.lastDay !== base.lastDay;
    const chain = mergeChains({ count: local.streak, last: local.lastDay }, { count: remote.streak, last: remote.lastDay });
    const sh = later(local.shop.d, remote.shop.d), bought = (s) => (s.shop.d === sh ? s.shop.n : 0);
    return {
        v: TREE_VERSION, t: Math.max(local.t, remote.t) + 1, plantedAt: base.plantedAt,
        pts: Math.max(0, add(local.pts, remote.pts, base.pts) - over),
        n: Math.max(local.n, remote.n, add(local.n, remote.n, base.n) - (sameNewDay ? 1 : 0)),
        streak: chain.count || 0,
        best: Math.max(local.best, remote.best, chain.count || 0), lastDay: later(local.lastDay, remote.lastDay),
        today: { d, gp: Math.min(DAILY_GP_CAP, Math.max(0, gpRaw)), srs: add(lt.srs, rt.srs, bt.srs), w: add(lt.w, rt.w, bt.w, WATER_DAILY_CAP), done: lt.done || rt.done ? 1 : 0 },
        water: add(local.water, remote.water, base.water, WATER_MAX), stage: Math.max(local.stage, remote.stage),
        palette: local.palette !== base.palette ? local.palette : remote.palette,
        harvests: local.hDay === remote.hDay && local.hDay !== base.hDay ? Math.max(local.harvests, remote.harvests) : add(local.harvests, remote.harvests, base.harvests, 1e6),
        hDay: later(local.hDay, remote.hDay),
        p: { grow: add(local.p.grow, remote.p.grow, base.p.grow, POTION_MAX), boost: add(local.p.boost, remote.p.boost, base.p.boost, POTION_MAX), evo: add(local.p.evo, remote.p.evo, base.p.evo, POTION_MAX) },
        bst: add(local.bst, remote.bst, base.bst, BOOST_MAX),
        shop: { d: sh, n: Math.min(SHOP_DAILY_CAP, Math.max(0, bought(local) + bought(remote) - bought(base))) },
    };
}
export const pickNewer = (a, b) => { if (!a) return b || null; if (!b) return a; return (b.t || 0) > (a.t || 0) ? b : a; };

/** Sang ngày mới thì đặt lại phần "hôm nay" (giữ nguyên mọi thứ khác). */
export function rollDay(s, now = Date.now()) {
    const dk = dayKeyVN(now);
    return s.today && s.today.d === dk ? s : { ...s, today: freshToday(dk) };
}

// ---------------------------------------------------------------- Dẫn xuất
export const levelOf = (pts) => 1 + Math.floor(int(pts) / GP_PER_LEVEL);
export const unlockedPalettes = (level) => PALETTES.filter((p) => p.level <= level);
/** Bảng màu đang hiển thị: người chơi chọn (nếu đã mở khoá) hoặc bảng cao nhất đã mở. */
export function activePalette(s) {
    const un = unlockedPalettes(levelOf(s.pts));
    const pick = s.palette && s.palette !== 'auto' ? un.find((p) => p.id === s.palette) : null;
    return pick || un[un.length - 1];
}
/** Chuỗi học còn "sống" = ngày sinh trưởng gần nhất là hôm nay hoặc hôm qua; bỏ lỡ một ngày thì ánh sáng tắt. */
export function lightOf(s, now = Date.now()) {
    const dk = dayKeyVN(now);
    const alive = s.lastDay && (s.lastDay === dk || s.lastDay === prevDayKey(dk));
    const streak = alive ? s.streak : 0;
    let L = LIGHT[0]; for (const x of LIGHT) if (streak >= x.min) L = x;
    return { streak, level: L.level, mult: L.mult, def: L, next: LIGHT[L.level + 1] || null };
}
/** Giai đoạn cao nhất mà số ngày + số điểm hiện có đã đủ điều kiện. */
export function eligibleStage(s) {
    let e = 1; for (const st of STAGES) if (s.n >= st.days && s.pts >= st.pts) e = st.id; return e;
}
export function evolutionInfo(s) {
    const next = s.stage < MAX_STAGE ? STAGES[s.stage] : null;
    if (!next) return { next: null, ready: false, days: null, pts: null };
    const ratio = (have, need) => (need <= 0 ? 1 : Math.min(1, have / need));
    return { next, ready: eligibleStage(s) > s.stage,
        days: { have: s.n, need: next.days, ratio: ratio(s.n, next.days) }, pts: { have: s.pts, need: next.pts, ratio: ratio(s.pts, next.pts) } };
}
/** Số lọ có thể mua còn lại hôm nay. */
export const shopLeft = (s, now = Date.now()) => Math.max(0, SHOP_DAILY_CAP - (s.shop && s.shop.d === dayKeyVN(now) ? s.shop.n : 0));
export function harvestInfo(s, now = Date.now()) {
    const dk = dayKeyVN(now), st = stageOf(s.stage), td = s.today && s.today.d === dk ? s.today : freshToday(dk);
    if (!st.harvest) return { available: false, reason: 'stage', reward: null };
    const k = s.harvests + 1, h = st.harvest;
    const charm = h.charmEvery && k % h.charmEvery === 0 ? ((k / h.charmEvery) % 2 === 1 ? 'hints' : 'removes') : null;
    const potion = k % 10 === 0 ? 'evo' : k % 4 === 0 ? 'boost' : st.id >= 3 ? 'grow' : null;   // lọ thuốc rơi kèm thu hoạch
    const reward = { xp: h.xp, coins: h.coins, charm, potion };
    if (s.hDay === dk) return { available: false, reason: 'taken', reward };
    if (!td.done) return { available: false, reason: 'study', reward };
    return { available: true, reason: '', reward };
}
/** Toàn bộ số liệu để vẽ giao diện. */
export function view(s, now = Date.now()) {
    const r = rollDay(s, now), light = lightOf(r, now), evo = evolutionInfo(r);
    return { s: r, stage: stageOf(r.stage), level: levelOf(r.pts), palette: activePalette(r), light, evo, harvest: harvestInfo(r, now),
        today: { gp: r.today.gp, min: DAILY_MIN_GP, done: !!r.today.done, cap: DAILY_GP_CAP, capped: r.today.gp >= DAILY_GP_CAP },
        waterLeftToday: Math.max(0, WATER_DAILY_CAP - r.today.w),
        potions: { have: r.p, boost: r.bst, shopLeft: shopLeft(r, now) } };
}

// ---------------------------------------------------------------- Hành động (đều trả trạng thái MỚI, không sửa tại chỗ)
/** Một sự kiện XP học tập → điểm sinh trưởng (nhân ánh sáng, trần/ngày) + nước. Trả { state, gain, water, dayDone }. */
export function applyActivity(state, ev, now = Date.now()) {
    const none = { state, gain: 0, water: 0, dayDone: false };
    if (!state || !ev || !LEARN_SOURCES.includes(ev.src)) return none;
    const xp = int(ev.base == null ? ev.n : ev.base, 100000); if (xp <= 0) return none; // base: XP chưa nhân hệ số Thẻ
    let s = rollDay(state, now); const dk = s.today.d;
    const today = { ...s.today };
    const mult = lightOf(s, now).mult;
    const room = Math.max(0, DAILY_GP_CAP - today.gp);
    const gain = Math.min(room, Math.max(1, Math.round(xp * mult)));
    today.gp += gain;
    const bonus = Math.min(s.bst || 0, gain);   // ⚡ Thuốc Tăng Tốc: nhân đôi điểm học thật, tới khi hết lượng thuốc
    let water = 0, w = WATER_BY_SRC[ev.src] || 0;
    if (ev.src === 'srs') { today.srs += 1; if (today.srs % SRS_PER_WATER === 0) w = 1; }
    if (w > 0) water = Math.max(0, Math.min(w, WATER_MAX - s.water, WATER_DAILY_CAP - today.w));
    today.w += water;
    let n = s.n, streak = s.streak, best = s.best, lastDay = s.lastDay, dayDone = false;
    if (!today.done && today.gp >= DAILY_MIN_GP) {
        today.done = 1; dayDone = true; n += 1;
        streak = lastDay === prevDayKey(dk) ? streak + 1 : 1; best = Math.max(best, streak); lastDay = dk;
    }
    if (gain <= 0 && water <= 0 && !dayDone) return none;
    s = { ...s, t: now, pts: s.pts + gain + bonus, n, streak, best, lastDay, today, water: s.water + water, bst: (s.bst || 0) - bonus };
    return { state: s, gain, bonus, water, dayDone };
}
/** 💧 Tưới nước: dùng 1 giọt → +WATER_GP điểm. */
export function waterTree(state, now = Date.now()) {
    const s = rollDay(state, now); if (s.water < 1) return { state, gain: 0 };
    return { state: { ...s, t: now, water: s.water - 1, pts: s.pts + WATER_GP }, gain: WATER_GP };
}
/** 💎 Tiến hóa lên hình thái kế tiếp khi đủ điều kiện (mỗi lần một bậc). */
export function evolve(state, now = Date.now()) {
    const e = evolutionInfo(state); if (!e.ready) return { state, stage: state.stage, ok: false };
    return { state: { ...state, t: now, stage: state.stage + 1 }, stage: state.stage + 1, ok: true };
}
/** 🎁 Thu hoạch: mỗi ngày một lần, sau khi ngày đó đã tính là ngày sinh trưởng. Việc cộng thưởng do store làm. */
export function harvest(state, now = Date.now()) {
    const s = rollDay(state, now), h = harvestInfo(s, now);
    if (!h.available) return { state, ok: false, reason: h.reason, reward: h.reward };
    const p = { ...s.p }; if (h.reward.potion) p[h.reward.potion] = Math.min(POTION_MAX, p[h.reward.potion] + 1);
    return { state: { ...s, t: now, harvests: s.harvests + 1, hDay: s.today.d, p }, ok: true, reward: h.reward };
}
export const choosePalette = (state, id, now = Date.now()) => {
    const ok = id === 'auto' || (paletteById(id) && paletteById(id).level <= levelOf(state.pts));
    return ok ? { ...state, t: now, palette: id } : state;
};

/** 🛒 Mua một lọ thuốc: kiểm tra hạn mức/ngày và sức chứa. Việc trừ xu do store làm (cần ví). */
export function buyPotion(state, id, now = Date.now()) {
    const d = POTIONS[id]; if (!d) return { state, ok: false, reason: 'unknown' };
    const s = rollDay(state, now);
    if (shopLeft(s, now) < 1) return { state, ok: false, reason: 'cap' };
    if (s.p[id] >= POTION_MAX) return { state, ok: false, reason: 'full' };
    const dk = dayKeyVN(now), n = (s.shop.d === dk ? s.shop.n : 0) + 1;
    return { state: { ...s, t: now, p: { ...s.p, [id]: s.p[id] + 1 }, shop: { d: dk, n } }, ok: true, price: d.price };
}
/** 🧴 Dùng một lọ thuốc. Trả { state, ok, reason, gain }. Không thuốc nào được bỏ qua số ngày sinh trưởng. */
export function drinkPotion(state, id, now = Date.now()) {
    const d = POTIONS[id]; if (!d) return { state, ok: false, reason: 'unknown', gain: 0 };
    const s = rollDay(state, now), no = (reason) => ({ state, ok: false, reason, gain: 0 });
    if (s.p[id] < 1) return no('none');
    const p = { ...s.p, [id]: s.p[id] - 1 };
    if (id === 'grow') return { state: { ...s, t: now, p, pts: s.pts + d.gp }, ok: true, reason: '', gain: d.gp };
    if (id === 'boost') { if ((s.bst || 0) >= BOOST_MAX) return no('full'); return { state: { ...s, t: now, p, bst: Math.min(BOOST_MAX, (s.bst || 0) + d.gp) }, ok: true, reason: '', gain: 0 }; }
    const next = s.stage < MAX_STAGE ? STAGES[s.stage] : null;
    if (!next) return no('max');
    if (s.n < next.days) return no('days');
    const missing = next.pts - s.pts;
    if (missing <= 0) return no('enough');
    if (missing > Math.ceil(next.pts * d.fill)) return no('far');
    return { state: { ...s, t: now, p, pts: next.pts }, ok: true, reason: '', gain: missing };
}
