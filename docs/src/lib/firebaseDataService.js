// ============================================================================
// firebaseDataService — LỚP TRUNG GIAN DUY NHẤT để app đọc/ghi dữ liệu người dùng trực tiếp với Cloud Firestore.
// Dùng cấu hình Firebase hiện có (config/firebase.js) và schema hiện có (users/{uid}, users/{uid}/preferences/*,
// publicPrefs/{uid}, users/{uid}/notifications/*). KHÔNG tạo collection/schema mới. KHÔNG gọi Cloud Functions.
//
// PHẠM VI & GIỚI HẠN BẢO MẬT (đọc kỹ):
//  - Client ghi TRỰC TIẾP qua file này: trang bị/tháo (Rules kiểm tra đang sở hữu), tiến độ & hồ sơ cá nhân, cài đặt thông báo/cá nhân hóa,
//    trạng thái thông báo, ĐẶT TÊN LẦN ĐẦU miễn phí (1 lần; tên duy nhất qua usernames/{name}).
//  - KHÔNG nằm ở đây (CỐ Ý): MỌI giao dịch kinh tế — mua vật phẩm, đổi tên tốn phí, đột phá, bùa, gacha, kiếm Linh Thạch/Danh Vọng. Những việc này
//    do Cloud Functions (src/lib/serverApi.js -> functions/index.js: purchaseItem, renameUser...) làm với requestId + ledger, và firestore.rules
//    KHÔNG cho client đổi spirit/fame/inventory/dailyPurchases. Không có cách client-only an toàn để tự quyết số dư/giá.
//  - Offline: ghi cục bộ (localStorage) rồi đồng bộ lại; mỗi thao tác chờ gửi mang giá trị "kỳ vọng" của server tại thời điểm tạo
//    (compare-and-set) nên KHÔNG ghi đè dữ liệu Firestore mới hơn bằng dữ liệu cache cũ.
// ============================================================================
import { firestore as defaultFirestore } from '../config/firebase.js';
import {
    APP_THEMES, BUFF_DEFS, FRAMES, ITEMS, NAME_COLORS, NAME_FRAMES, PERSONAL_AURAS, SFX_PACKS
} from '../config/gameData.js';

// ---------- Catalog phía client (dựng từ gameData.js; CHỈ để kiểm tra trang bị — giá/mua do máy chủ quyết định; test: functions/test/catalog-sync + tests/rulesCatalog) ----------
export const SHOP = (() => {
    const s = {};
    const add = (arr, kind, prefix = '') => arr.forEach(it => { if (it.price > 0) s[it.id] = { kind, price: it.price, inventoryId: prefix + it.id, stackable: false }; });
    add(FRAMES, 'frame'); add(NAME_FRAMES, 'nameFrame'); add(NAME_COLORS, 'nameColor'); add(PERSONAL_AURAS, 'aura'); add(APP_THEMES, 'appTheme');
    add(SFX_PACKS, 'sfx', 'sfx_');
    ITEMS.forEach(it => {
        if (BUFF_DEFS[it.id]) s[it.id] = { kind: 'buff', price: it.price, inventoryId: it.id, stackable: true };
        else if (it.id === 'x2_card') s[it.id] = { kind: 'x2', price: it.price, inventoryId: it.id, stackable: true };
        else s[it.id] = { kind: 'aura', price: it.price, inventoryId: it.id, stackable: false };
    });
    return s;
})();
export const EQUIP_FIELD = { frame: 'frame', nameFrame: 'nameFrame', nameColor: 'nameColor', aura: 'aura', appTheme: 'appTheme', sfx: 'sfxPack' };
const NAME_COLOR_VALUE = Object.fromEntries(NAME_COLORS.map(c => [c.id, c.color]));
const AURA_CLASS = Object.fromEntries(PERSONAL_AURAS.map(a => [a.id, a.class]));
// Trường hồ sơ KINH TẾ/QUYỀN LỢI: client KHÔNG BAO GIỜ được ghi qua saveProgress (Rules cũng chặn). Khớp PROTECTED trong firestore.rules.
export const PROTECTED_USER_KEYS = ['spirit', 'fame', 'inventory', 'rank', 'buffs', 'x2BoostExpiresAt', 'dailyPurchases', 'usedCodes', 'seasonScore', 'seasonLessons',
    'examPathDailyScore', 'examPathTitles', 'streakCount', 'lastPlayedDate', 'streakRestorePending', 'name', 'nameSetup', 'currentSession',
    'frame', 'nameFrame', 'nameColor', 'aura', 'appTheme', 'sfxPack'];
export const PREF_IDS = ['notifications', 'personal'];
export const NAME_RE = /^[a-z0-9]{3,20}$/; // khớp validName trong firestore.rules

// ---------- Lỗi có mã để UI phân biệt ----------
export class DataServiceError extends Error {
    constructor(code, message, cause) { super(message); this.name = 'DataServiceError'; this.code = code; if (cause) this.cause = cause; }
}
const NET_CODES = /unavailable|deadline-exceeded|network|offline/i;
export const isNetworkError = (e) => !!e && (NET_CODES.test(String(e.code || '')) || /client is offline|network|timeout/i.test(String(e.message || '')));
const isDenied = (e) => !!e && /permission-denied/.test(String(e.code || ''));

// ---------- Hàm thuần: kế hoạch trang bị (đồng bộ với functions/lib/equip.js; chỉ để báo lỗi sớm — Rules mới là chốt chặn) ----------
// itemId '' = tháo. Trả { field, value } hoặc { error }.
export function planEquip(slot, itemId, inventory) {
    if (!Object.prototype.hasOwnProperty.call(EQUIP_FIELD, slot)) return { error: 'Ô trang bị không hợp lệ' };
    const field = EQUIP_FIELD[slot];
    if (itemId === '' || itemId == null) return { field, value: slot === 'sfx' ? 'default' : '' };
    if (typeof itemId !== 'string') return { error: 'Vật phẩm không hợp lệ' };
    if (slot === 'sfx' && itemId === 'default') return { field, value: 'default' };
    const it = Object.prototype.hasOwnProperty.call(SHOP, itemId) ? SHOP[itemId] : null;
    if (!it || it.kind !== slot) return { error: 'Vật phẩm không phù hợp với ô trang bị' };
    if (!Array.isArray(inventory) || !inventory.includes(it.inventoryId)) return { error: 'Chưa sở hữu vật phẩm này' };
    const value = slot === 'nameColor' ? NAME_COLOR_VALUE[itemId] : slot === 'aura' ? AURA_CLASS[itemId] : slot === 'sfx' ? itemId.replace(/^sfx_/, '') : itemId;
    if (!value) return { error: 'Vật phẩm không thể trang bị' };
    return { field, value };
}

// ---------- Tiện ích ----------
const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, kk) => (o[kk] = x[kk], o), {}) : x);
export const sameValue = (a, b) => stable(a === undefined ? null : a) === stable(b === undefined ? null : b);
const withTimeout = (p, ms) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new DataServiceError('deadline-exceeded', 'timeout')), ms); })]).finally(() => clearTimeout(t)); };
const QUEUE_MAX = 60;

/**
 * Tạo một instance dịch vụ. deps (đều tùy chọn, mặc định dùng môi trường trình duyệt) để test bằng Firestore giả:
 *  firestore, FieldValue, storage {getItem,setItem,removeItem}, now(), isOnline(), timeoutMs
 */
export function createDataService(deps = {}) {
    const fs = deps.firestore || defaultFirestore;
    const FV = deps.FieldValue || (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue);
    const store = deps.storage || (typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem() {}, removeItem() {} });
    const now = deps.now || (() => Date.now());
    const isOnline = deps.isOnline || (() => typeof navigator === 'undefined' || navigator.onLine !== false);
    const timeoutMs = deps.timeoutMs || 10000;
    const listeners = new Set(); const status = { lastError: null, lastFlushAt: 0, conflicts: 0 };
    const emit = (type, detail) => { listeners.forEach(f => { try { f({ type, ...detail }); } catch (e) { /* listener lỗi không ảnh hưởng ghi dữ liệu */ } }); };
    const userRef = (uid) => fs.collection('users').doc(uid);
    const prefRef = (uid, id) => userRef(uid).collection('preferences').doc(id);
    const notiCol = (uid) => userRef(uid).collection('notifications');

    // ----- Hàng đợi offline (mỗi tài khoản một khóa; chỉ chứa dữ liệu thuần JSON) -----
    const qKey = (uid) => 'tkbc_dq_v1_' + uid;
    const loadQ = (uid) => { try { const a = JSON.parse(store.getItem(qKey(uid)) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const saveQ = (uid, q) => { try { if (q.length) store.setItem(qKey(uid), JSON.stringify(q.slice(-QUEUE_MAX))); else store.removeItem(qKey(uid)); } catch (e) { status.lastError = 'storage'; } };
    const enqueue = (uid, op) => { // cùng khóa -> thao tác sau thay thế thao tác trước nhưng GIỮ "expect" gốc (giá trị server trước chuỗi sửa đầu tiên)
        const q = loadQ(uid); const i = q.findIndex(x => x.key === op.key);
        if (i >= 0) { if (op.type === 'fields') op.expect = q[i].expect; q.splice(i, 1); }
        q.push({ ...op, ts: now() }); saveQ(uid, q); emit('queued', { uid, key: op.key, pending: q.length });
    };
    const pendingCount = (uid) => loadQ(uid).length;
    // Giá trị server gần nhất mà máy này đã thấy (bộ nhớ đệm SDK) — dùng làm "kỳ vọng" cho compare-and-set khi offline
    const cachedUser = async (uid) => { try { const s = await userRef(uid).get({ source: 'cache' }); return s.exists ? s.data() : null; } catch (e) { return null; } };
    const run = (fn) => withTimeout(fs.runTransaction(fn), timeoutMs);
    const wrap = (e) => e instanceof DataServiceError ? e : isDenied(e) ? new DataServiceError('denied', 'Máy chủ từ chối thao tác này (quy tắc bảo mật).', e) : isNetworkError(e) ? new DataServiceError('offline', 'Không kết nối được Firestore.', e) : new DataServiceError(String((e && e.code) || 'error').replace(/^firestore\//, ''), (e && e.message) || 'Lỗi không xác định', e);

    // ----- ĐỌC -----
    const readUser = async (uid, opts = {}) => { const s = await userRef(uid).get(opts.cacheOk ? undefined : { source: 'server' }).catch(async (e) => { if (opts.cacheOk && isNetworkError(e)) return userRef(uid).get({ source: 'cache' }); throw wrap(e); }); return s.exists ? s.data() : null; };
    const readPreference = async (uid, id) => { const s = await prefRef(uid, id).get(); return s.exists ? s.data() : null; };
    const onUser = (uid, cb, onErr) => userRef(uid).onSnapshot((s) => cb(s.exists ? s.data() : null, s.metadata), (e) => onErr && onErr(wrap(e)));
    const onPreference = (uid, id, cb, onErr) => prefRef(uid, id).onSnapshot((s) => { if (s.metadata.hasPendingWrites || !s.exists) return; cb(s.data()); }, (e) => onErr && onErr(wrap(e)));

    // ----- TRANG BỊ / THÁO (có thể xếp hàng offline) -----
    const equip = async (uid, slot, itemId = '') => {
        if (!uid) throw new DataServiceError('unauthenticated', 'Chưa đăng nhập');
        const cached = await cachedUser(uid);
        const tryPlan = (u) => { const p = planEquip(slot, itemId, (u && u.inventory) || []); if (p.error) throw new DataServiceError('invalid', p.error); return p; };
        if (isOnline()) {
            try {
                return await run(async (tx) => {
                    const ref = userRef(uid); const snap = await tx.get(ref); if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
                    const p = tryPlan(snap.data()); tx.update(ref, { [p.field]: p.value }); return { field: p.field, value: p.value, queued: false };
                });
            } catch (e) { if (!(isNetworkError(e) || (e && e.code === 'deadline-exceeded'))) throw wrap(e); }
        }
        const p = tryPlan(cached); // offline: chỉ cho phép nếu bản cache đã chứng minh đang sở hữu
        enqueue(uid, { type: 'fields', key: 'fields:' + p.field, values: { [p.field]: p.value }, expect: { [p.field]: cached ? (cached[p.field] === undefined ? null : cached[p.field]) : null }, needsInv: p.value === '' || p.value === 'default' ? null : (SHOP[itemId] && SHOP[itemId].inventoryId) });
        return { field: p.field, value: p.value, queued: true };
    };

    // ----- TIẾN ĐỘ / HỒ SƠ CÁ NHÂN (library, videoNotes, examPath, examPathSaves, studySeconds, photo, bgImage, bio, theme, uiMode...) -----
    const hasSentinel = (v) => !!FV && (v instanceof FV || (!!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).some(hasSentinel))); // FieldValue chỉ hợp lệ ở trường gốc hoặc trong map, không nằm trong mảng
    const saveProgress = async (uid, payload) => {
        if (!uid) throw new DataServiceError('unauthenticated', 'Chưa đăng nhập');
        const keys = Object.keys(payload || {});
        const bad = keys.filter(k => PROTECTED_USER_KEYS.includes(k.split('.')[0]));
        if (bad.length) throw new DataServiceError('protected-field', 'Trường được bảo vệ, client không được ghi: ' + bad.join(', '));
        if (!keys.length) return { queued: false };
        const queueable = !keys.some(k => hasSentinel(payload[k]));
        const cached = queueable && !isOnline() ? await cachedUser(uid) : null;
        if (isOnline()) {
            try { await run(async (tx) => { const ref = userRef(uid); const snap = await tx.get(ref); if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ'); tx.update(ref, payload); }); return { queued: false }; }
            catch (e) { if (!(isNetworkError(e) || (e && e.code === 'deadline-exceeded'))) throw wrap(e); if (!queueable) throw wrap(e); }
        }
        if (!queueable) throw new DataServiceError('offline', 'Đang offline: thao tác này cần kết nối mạng.');
        const c = cached || await cachedUser(uid);
        const expect = {}; keys.forEach(k => { expect[k] = c && c[k] !== undefined ? c[k] : null; });
        keys.forEach(k => enqueue(uid, { type: 'fields', key: 'fields:' + k, values: { [k]: payload[k] }, expect: { [k]: expect[k] } }));
        return { queued: true };
    };

    // ----- CÀI ĐẶT THÔNG BÁO / CÁ NHÂN HÓA / QUYỀN RIÊNG TƯ CÔNG KHAI -----
    const savePreference = async (uid, id, data) => {
        if (!uid) throw new DataServiceError('unauthenticated', 'Chưa đăng nhập');
        if (!PREF_IDS.includes(id)) throw new DataServiceError('invalid', 'Nhóm cài đặt không hợp lệ');
        const editedAt = now();
        if (isOnline()) {
            try {
                return await run(async (tx) => {
                    const ref = prefRef(uid, id); const snap = await tx.get(ref); const cur = snap.exists ? (snap.data().updatedAt || 0) : 0;
                    const updatedAt = Math.max(editedAt, cur + 1); // người dùng đang thao tác = ý định mới nhất, luôn thắng
                    tx.set(ref, { ...data, updatedAt }); return { queued: false, updatedAt };
                });
            } catch (e) { if (!(isNetworkError(e) || (e && e.code === 'deadline-exceeded'))) throw wrap(e); }
        }
        enqueue(uid, { type: 'pref', key: 'pref:' + id, id, data, editedAt });
        return { queued: true, updatedAt: editedAt };
    };
    const savePublicPrefs = async (uid, flags) => {
        const data = { showActivity: !!flags.showActivity, showStats: !!flags.showStats, allowFollow: !!flags.allowFollow };
        if (!isOnline()) { enqueue(uid, { type: 'public', key: 'public', data, editedAt: now() }); return { queued: true }; }
        try { await withTimeout(fs.collection('publicPrefs').doc(uid).set(data), timeoutMs); return { queued: false }; }
        catch (e) { if (isNetworkError(e) || (e && e.code === 'deadline-exceeded')) { enqueue(uid, { type: 'public', key: 'public', data, editedAt: now() }); return { queued: true }; } throw wrap(e); }
    };

    // ----- ĐẶT TÊN LẦN ĐẦU (miễn phí, 1 lần) / ĐỔI TÊN (tốn phí) — tên duy nhất qua usernames/{name} -----
    const usernameRef = (n) => fs.collection('usernames').doc(n);
    const normName = (raw) => String(raw || '').trim().toLowerCase();
    // Kiểm tra tên còn trống: đọc usernames/{name} (đặt chỗ) + truy vấn users.name (tên tự sinh chưa đặt chỗ). Trả { available, reason? }.
    const checkNameAvailable = async (uid, rawName) => {
        const name = normName(rawName);
        if (!NAME_RE.test(name)) return { available: false, reason: 'invalid' };
        try {
            const r = await withTimeout(usernameRef(name).get({ source: 'server' }), timeoutMs);
            if (r.exists && (r.data() || {}).uid !== uid) return { available: false, reason: 'taken' };
            const q = await withTimeout(fs.collection('users').where('name', '==', name).limit(1).get(), timeoutMs);
            if (!q.empty && q.docs[0].id !== uid) return { available: false, reason: 'taken' };
            return { available: true };
        } catch (e) { throw wrap(e); }
    };
    // Giao dịch đặt tên lần đầu (MIỄN PHÍ): đọc hết rồi mới ghi (yêu cầu của Firestore).
    const nameTx = async (uid, name) => run(async (tx) => {
        const uRef = userRef(uid); const snap = await tx.get(uRef);
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const u = snap.data();
        if (u.nameSetup === true) throw new DataServiceError('already-set', 'Bạn đã đặt tên lần đầu rồi (đổi tiếp sẽ mất phí ở Hồ sơ).');
        const target = name || u.name || ''; // name rỗng = giữ tên hiện tại (chỉ đánh dấu đã thiết lập)
        const reserve = NAME_RE.test(target);
        const nRef = reserve ? usernameRef(target) : null; const n = nRef ? await tx.get(nRef) : null;
        if (n && n.exists && (n.data() || {}).uid !== uid) throw new DataServiceError('name-taken', 'Tên này đã có người dùng.');
        const oldRef = u.name && u.name !== target && /^[a-z0-9]{3,30}$/.test(u.name) ? usernameRef(u.name) : null; const old = oldRef ? await tx.get(oldRef) : null; // (Cloud Functions cũ cho phép tên đến 30 ký tự)
        const upd = { nameSetup: true }; if (target !== u.name) upd.name = target;
        tx.update(uRef, upd);
        if (nRef && !n.exists) tx.set(nRef, { uid });
        if (oldRef && old && old.exists && (old.data() || {}).uid === uid) tx.delete(oldRef);
        return { name: target, changed: target !== u.name };
    });
    const setInitialName = async (uid, rawName = '') => {
        if (!uid) throw new DataServiceError('unauthenticated', 'Chưa đăng nhập');
        const name = normName(rawName);
        if (name && !NAME_RE.test(name)) throw new DataServiceError('invalid', 'Đạo hiệu chỉ gồm chữ không dấu/số, 3–20 ký tự.');
        if (!isOnline()) throw new DataServiceError('offline', 'Cần kết nối mạng để đặt tên (phải kiểm tra trùng tên trên máy chủ).');
        try {
            if (name) { const av = await checkNameAvailable(uid, name); if (!av.available) throw new DataServiceError('name-taken', 'Tên này đã có người dùng.'); }
            return await nameTx(uid, name);
        } catch (e) { throw wrap(e); }
    };
    // ----- THÔNG BÁO TRONG APP (chỉ cờ đã đọc / xóa; Rules không cho client tạo thông báo) -----
    const markNotificationRead = async (uid, id, read = true) => { try { await withTimeout(notiCol(uid).doc(id).update({ read: !!read }), timeoutMs); } catch (e) { throw wrap(e); } };
    const markAllNotificationsRead = async (uid) => {
        try {
            const snap = await notiCol(uid).where('read', '==', false).limit(450).get(); if (snap.empty) return 0;
            const b = fs.batch(); snap.forEach(d => b.update(d.ref, { read: true })); await withTimeout(b.commit(), timeoutMs); return snap.size;
        } catch (e) { throw wrap(e); }
    };
    const deleteNotification = async (uid, id) => { try { await withTimeout(notiCol(uid).doc(id).delete(), timeoutMs); } catch (e) { throw wrap(e); } };

    // ----- ĐỒNG BỘ LẠI HÀNG ĐỢI (compare-and-set: không ghi đè dữ liệu server mới hơn) -----
    let flushing = null;
    const flush = (uid) => flushing || (flushing = (async () => {
        const out = { applied: 0, skipped: 0, kept: 0 };
        try {
            if (!uid || !isOnline()) return out;
            let q = loadQ(uid); if (!q.length) return out;
            const remaining = [];
            for (const op of q) {
                try {
                    if (op.type === 'fields') {
                        const r = await run(async (tx) => {
                            const ref = userRef(uid); const snap = await tx.get(ref); if (!snap.exists) return 'skip';
                            const cur = snap.data(); const apply = {};
                            for (const k of Object.keys(op.values)) {
                                if (sameValue(cur[k], op.values[k])) continue; // server đã có đúng giá trị
                                if (sameValue(cur[k], op.expect[k])) apply[k] = op.values[k]; else return 'conflict'; // server đã đổi sau lần ta thấy => server mới hơn, bỏ
                            }
                            if (op.needsInv && !(cur.inventory || []).includes(op.needsInv)) return 'conflict';
                            if (Object.keys(apply).length) tx.update(ref, apply); return 'ok';
                        });
                        if (r === 'ok') out.applied++; else { out.skipped++; if (r === 'conflict') { status.conflicts++; emit('conflict', { uid, key: op.key }); } }
                    } else if (op.type === 'pref') {
                        const r = await run(async (tx) => {
                            const ref = prefRef(uid, op.id); const snap = await tx.get(ref); const cur = snap.exists ? (snap.data().updatedAt || 0) : 0;
                            if (cur >= op.editedAt) return 'conflict'; // server mới hơn (hoặc bằng) bản chờ gửi
                            tx.set(ref, { ...op.data, updatedAt: op.editedAt }); return 'ok';
                        });
                        if (r === 'ok') out.applied++; else { out.skipped++; status.conflicts++; emit('conflict', { uid, key: op.key }); }
                    } else if (op.type === 'public') { await withTimeout(fs.collection('publicPrefs').doc(uid).set(op.data), timeoutMs); out.applied++; }
                } catch (e) {
                    if (isNetworkError(e) || (e && e.code === 'deadline-exceeded')) { remaining.push(op); out.kept++; }
                    else { out.skipped++; status.lastError = String((e && e.code) || 'error'); emit('error', { uid, key: op.key, code: status.lastError }); } // lỗi cố định (vd. bị Rules từ chối): bỏ để không kẹt hàng đợi mãi
                }
            }
            saveQ(uid, remaining); status.lastFlushAt = now(); emit('flushed', { uid, ...out, pending: remaining.length });
            return out;
        } finally { flushing = null; }
    })());

    // Gắn tự động đồng bộ: khi có mạng trở lại + định kỳ. Trả về hàm gỡ.
    const attach = (uid) => {
        if (typeof window === 'undefined' || !uid) return () => {};
        const go = () => { flush(uid).catch(() => {}); };
        window.addEventListener('online', go); const t = setInterval(go, 30000); go();
        return () => { window.removeEventListener('online', go); clearInterval(t); };
    };
    const getStatus = (uid) => ({ pending: uid ? pendingCount(uid) : 0, online: isOnline(), lastFlushAt: status.lastFlushAt, conflicts: status.conflicts, lastError: status.lastError });
    const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

    return { readUser, readPreference, onUser, onPreference, equip, saveProgress, savePreference, savePublicPrefs, checkNameAvailable, setInitialName,
        markNotificationRead, markAllNotificationsRead, deleteNotification, flush, attach, pendingCount, getStatus, subscribe };
}

export const dataService = createDataService();
export const equipItem = (uid, slot, itemId = '') => dataService.equip(uid, slot, itemId);
export const saveProgress = (uid, payload) => dataService.saveProgress(uid, payload);
export const savePreference = (uid, id, data) => dataService.savePreference(uid, id, data);
export const savePublicPrefs = (uid, flags) => dataService.savePublicPrefs(uid, flags);
export const checkNameAvailable = (uid, name) => dataService.checkNameAvailable(uid, name);
export const setInitialName = (uid, name = '') => dataService.setInitialName(uid, name);
