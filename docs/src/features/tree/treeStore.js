// 🌳 THẦN MỘC — kho trạng thái phía máy khách. Không import Firebase (ghi thật qua `hooks.save` do useAppCore gắn lúc đăng nhập),
// nên test được bằng node với localStorage/window giả.
//  - Nghe sự kiện `tkbc:pass-xp` (do passXp.studyXp phát ra) → điểm sinh trưởng. KHÔNG có đường nào cộng điểm theo thời gian/đăng nhập.
//  - Lưu localStorage theo uid (mở app là có ngay, dùng được offline) + đồng bộ lên users/{uid}.thanMoc sau 3 giây.
//  - Nhiều thiết bị: gộp 3 bên (mergeTree) trong transaction, không phụ thuộc đồng hồ máy.
import { studyXp } from '../../lib/passXp.js';
import { applyActivity, waterTree, evolve, harvest, choosePalette, plant, normalize, mergeTree, sameTree, rollDay, buyPotion as buyP, drinkPotion as drinkP } from './treeModel.js';

const KEY = (u) => 'tkbc_tree_v1_' + u;
const BASE = (u) => 'tkbc_tree_base_v1_' + u;   // bản máy chủ thấy lần trước, dùng để gộp
const SAVE_MS = 3000, RETRY_MS = 30000;
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const EVT = 'tkbc:tree';

let UID = '', S = null, B = null, hooks = {}, timer = 0, dirty = false, saving = false;
const emit = (detail) => { try { window.dispatchEvent(new CustomEvent(EVT, { detail })); } catch (e) {} };
const persist = () => { if (UID && S) ls.set(KEY(UID), JSON.stringify(S)); if (UID && B) ls.set(BASE(UID), JSON.stringify(B)); };
const readLocal = (uid, key = KEY) => { try { return normalize(JSON.parse(ls.get(key(uid)) || 'null')); } catch (e) { return null; } };

function schedule(ms = SAVE_MS) { clearTimeout(timer); timer = setTimeout(flush, ms); }
/** Ghi lên máy chủ ngay (gọi khi ẩn tab / đóng trang). Thất bại thì giữ cờ bẩn và thử lại sau 30 giây. */
export async function flush() {
    if (saving || !dirty || !UID || !S || typeof hooks.sync !== 'function') return;
    saving = true; const sent = S, base = B, u = UID;
    try {
        // Transaction: đọc bản máy chủ mới nhất, gộp, rồi ghi — không bao giờ ghi đè mù lên máy khác. Mất mạng thì lỗi và thử lại.
        const saved = normalize(await hooks.sync((remote) => mergeTree(base, sent, normalize(remote))));
        if (u === UID && saved) {
            const unchanged = S === sent; B = saved; S = unchanged ? saved : mergeTree(sent, S, saved);
            if (unchanged) dirty = false; else schedule(1500);
            persist(); emit(S);
        }
    } catch (e) { if (u === UID) schedule(RETRY_MS); }
    saving = false;
}
// `t` luôn tăng so với bản trước, kể cả khi đồng hồ máy chạy chậm.
const commit = (next, { save = true } = {}) => { S = { ...next, t: Math.max(next.t, (S ? S.t : 0) + 1, (B ? B.t : 0) + 1) }; persist(); if (save) { dirty = true; schedule(); } emit(S); return S; };

/** Gắn người dùng + hàm ghi/cấp thưởng. hooks = { sync(merge(remoteRaw) → state) → Promise<state đã ghi>, grant({coins,hints,removes}), spend(coins) → boolean }. Gọi lại với cùng uid chỉ cập nhật hooks. */
export function bindTree(uid, h = {}) {
    hooks = h || {};
    if (!uid) return;
    if (UID === uid) return;
    clearTimeout(timer); UID = uid; dirty = false; saving = false; S = readLocal(uid); B = readLocal(uid, BASE); emit(S);
    if (S && !sameTree(S, B)) { dirty = true; schedule(); }   // còn thay đổi chưa đẩy lên từ lần trước
}
/** Gộp bản từ máy chủ (users/{uid}.thanMoc) vào máy này; còn phần máy chủ chưa có thì đẩy lên. */
export function hydrateTree(uid, remote) {
    if (!uid || uid !== UID) return S;
    const r = normalize(remote);
    if (!r) { if (S) { dirty = true; schedule(); } return S; }
    const next = mergeTree(B, S, r), changed = !sameTree(next, S);
    if (!(B && B.plantedAt === r.plantedAt && r.t < B.t)) B = r;   // bản đệm cũ thì không lấy làm mốc
    S = next; persist(); if (changed) emit(S);
    if (!sameTree(S, r)) { dirty = true; schedule(); } else dirty = false;
    return S;
}
export const getTree = () => S;
export const subscribeTree = (fn) => { const f = (e) => fn(e && e.detail); window.addEventListener(EVT, f); return () => window.removeEventListener(EVT, f); };
/** Chỉ dùng cho test. */
export function _resetTree() { clearTimeout(timer); UID = ''; S = null; B = null; hooks = {}; dirty = false; saving = false; }

// ---------------------------------------------------------------- Sự kiện học tập → cây
/** Xử lý 1 sự kiện XP. Chỉ chạy khi ĐÃ có hạt giống (chưa nhận hạt thì hoạt động học trước đó không được cộng bù). */
export function onLearn(detail, now = Date.now()) {
    if (!UID || !S) return null;
    const r = applyActivity(S, detail, now); if (r.state === S) return null;
    commit(r.state); return r;
}
if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('tkbc:pass-xp', (e) => { try { onLearn(e && e.detail); } catch (x) {} });
    const now = () => { if (dirty) { clearTimeout(timer); flush(); } };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) now(); });
    window.addEventListener('pagehide', now);
    window.addEventListener('online', now);   // có mạng lại là đồng bộ ngay
}

// ---------------------------------------------------------------- Hành động của người chơi
/** 🌰 Nhận hạt giống (một lần). Mở khoá tính năng = lần đầu mở tab Thần Mộc. */
export function plantSeed(now = Date.now()) { if (!UID || S) return S; return commit(plant(now)); }
export function water(now = Date.now()) { if (!S) return { gain: 0 }; const r = waterTree(S, now); if (r.state === S) return { gain: 0 }; commit(r.state); return { gain: r.gain }; }
export function evolveTree(now = Date.now()) { if (!S) return { ok: false }; const r = evolve(rollDay(S, now), now); if (!r.ok) return { ok: false }; commit(r.state); return { ok: true, stage: r.stage }; }
export function pickPalette(id, now = Date.now()) { if (!S) return S; const n = choosePalette(S, id, now); return n === S ? S : commit(n); }
/** 🎁 Thu hoạch: cộng XP Thẻ Vô Cực (qua studyXp, có hạn mức nguồn 'tree') + Túi xu/bùa vào ví trò chơi (qua hooks.grant). */
export function harvestTree(now = Date.now()) {
    if (!S) return { ok: false, reason: 'none' };
    const r = harvest(S, now); if (!r.ok) return { ok: false, reason: r.reason, reward: r.reward };
    commit(r.state);
    const rw = r.reward, got = { xp: 0, coins: rw.coins || 0, hints: rw.charm === 'hints' ? 1 : 0, removes: rw.charm === 'removes' ? 1 : 0 };
    try { got.xp = studyXp('tree', rw.xp) || 0; } catch (e) {}
    try { if (typeof hooks.grant === 'function' && (got.coins || got.hints || got.removes)) hooks.grant({ coins: got.coins, hints: got.hints, removes: got.removes }); } catch (e) {}
    return { ok: true, got };
}
/** 🛒 Mua thuốc bằng Túi xu: kiểm tra hạn mức trước, trừ xu (hooks.spend) rồi mới ghi vào cây. */
export function buyPotion(id, now = Date.now()) {
    if (!S) return { ok: false, reason: 'none' };
    const r = buyP(S, id, now); if (!r.ok) return r;
    let paid = false; try { paid = typeof hooks.spend === 'function' && hooks.spend(r.price) === true; } catch (e) {}
    if (!paid) return { ok: false, reason: 'coins', price: r.price };
    commit(r.state); return { ok: true, price: r.price };
}
/** 🧴 Uống thuốc. */
export function drinkPotion(id, now = Date.now()) {
    if (!S) return { ok: false, reason: 'none', gain: 0 };
    const r = drinkP(S, id, now); if (!r.ok) return r;
    commit(r.state); return { ok: true, gain: r.gain };
}
