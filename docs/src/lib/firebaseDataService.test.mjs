// Test firebaseDataService bằng Firestore GIẢ trong bộ nhớ (không cần mạng/emulator). Kiểm tra LOGIC dịch vụ: kế hoạch mua/trang bị,
// hàng đợi offline, compare-and-set (không ghi đè dữ liệu server mới hơn). KHÔNG kiểm tra firestore.rules (cần emulator: npm run test:rules).
import test from 'node:test';
import assert from 'node:assert/strict';

class FV { constructor(k) { this.k = k; } }
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: FV }), app: () => ({}) };
const { createDataService, planEquip, SHOP, PROTECTED_USER_KEYS } = await import('./firebaseDataService.js');

function makeFake() {
    const docs = new Map(); const f = { docs, net: true, cache: null };
    const netErr = () => Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' });
    const mkDoc = (path) => ({
        path, id: path.split('/').pop(),
        collection: (n) => mkCol(path + '/' + n),
        get: async (o) => { if (o && o.source === 'cache') { const d = f.cache && f.cache[path]; return { exists: !!d, data: () => d }; } if (!f.net) throw netErr(); const d = docs.get(path); return { exists: !!d, data: () => d && structuredClone(d) }; },
        set: async (d) => { if (!f.net) throw netErr(); docs.set(path, structuredClone(d)); },
        update: async (d) => { if (!f.net) throw netErr(); docs.set(path, { ...docs.get(path), ...d }); },
        delete: async () => { if (!f.net) throw netErr(); docs.delete(path); },
        onSnapshot: () => () => {},
    });
    const mkCol = (path) => ({ doc: (id) => mkDoc(path + '/' + id) });
    f.collection = (n) => mkCol(n);
    f.runTransaction = async (fn) => {
        if (!f.net) throw netErr();
        const writes = [];
        const tx = { get: async (ref) => { const d = docs.get(ref.path); return { exists: !!d, data: () => d && structuredClone(d) }; },
            update: (ref, d) => writes.push(['u', ref.path, d]), set: (ref, d) => writes.push(['s', ref.path, d]) };
        const r = await fn(tx);
        for (const [k, p, d] of writes) docs.set(p, k === 'u' ? { ...docs.get(p), ...structuredClone(d) } : structuredClone(d));
        return r;
    };
    f.batch = () => ({ update() {}, commit: async () => {} });
    return f;
}
const mem = () => { const m = new Map(); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
const setup = (user, opts = {}) => {
    const fs = makeFake(); fs.docs.set('users/u1', user); const st = mem(); let online = true; let t = opts.now || Date.parse('2026-12-04T05:00:00Z');
    const svc = createDataService({ firestore: fs, FieldValue: FV, storage: st, now: () => t, isOnline: () => online, timeoutMs: 500 });
    return { fs, st, svc, setOnline: (v) => { online = v; fs.net = v; }, tick: (ms) => { t += ms; }, user: () => fs.docs.get('users/u1') };
};

test('catalog client (chỉ để kiểm tra trang bị) có 41 vật phẩm; vật phẩm có giá > 0', () => {
    assert.equal(Object.keys(SHOP).length, 41); Object.values(SHOP).forEach(i => assert.ok(i.price > 0));
});
test('KIẾN TRÚC: service client KHÔNG có đường mua/đổi tên tốn phí (chỉ Cloud Functions làm giao dịch kinh tế)', async () => {
    const mod = await import('./firebaseDataService.js'); const e = setup({ spirit: 500, inventory: [] });
    for (const k of ['purchaseItem', 'planPurchase', 'renameUser']) { assert.equal(mod[k], undefined, k + ' không được xuất ở service'); assert.equal(e.svc[k], undefined, k + ' không được có trong instance'); }
});
test('planEquip: phải sở hữu, đúng ô; giá trị màu/hào quang/sfx đúng; tháo = rỗng/default', () => {
    assert.equal(planEquip('frame', 'luctruc', []).error, 'Chưa sở hữu vật phẩm này');
    assert.deepEqual(planEquip('frame', 'luctruc', ['luctruc']), { field: 'frame', value: 'luctruc' });
    assert.equal(planEquip('nameFrame', 'luctruc', ['luctruc']).error, 'Vật phẩm không phù hợp với ô trang bị');
    assert.deepEqual(planEquip('nameColor', 'nc_cyan', ['nc_cyan']), { field: 'nameColor', value: '#00ffff' });
    assert.deepEqual(planEquip('aura', 'pa_gold', ['pa_gold']), { field: 'aura', value: 'aura-gold' });
    assert.deepEqual(planEquip('sfx', 'chime', ['sfx_chime']), { field: 'sfxPack', value: 'chime' });
    assert.deepEqual(planEquip('sfx', '', []), { field: 'sfxPack', value: 'default' });
    assert.deepEqual(planEquip('frame', '', []), { field: 'frame', value: '' });
    assert.ok(planEquip('aura', 'aura_laoma', ['aura_laoma']).error); // không có class => không trang bị được (như server)
    assert.ok(planEquip('weapon', 'x', []).error);
});

test('saveProgress: chặn trường kinh tế ở client; ghi trường tiến độ; sentinel offline thì báo lỗi, không xếp hàng', async () => {
    const e = setup({ spirit: 5, library: [] });
    for (const k of ['spirit', 'fame', 'inventory', 'rank', 'frame', 'buffs.x']) await assert.rejects(() => e.svc.saveProgress('u1', { [k]: 1 }), { code: 'protected-field' });
    assert.equal(e.user().spirit, 5);
    await e.svc.saveProgress('u1', { library: [{ id: 1 }] }); assert.deepEqual(e.user().library, [{ id: 1 }]);
    e.setOnline(false);
    await assert.rejects(() => e.svc.saveProgress('u1', { library: new FV('arrayUnion') }), { code: 'offline' });
    assert.equal(e.svc.pendingCount('u1'), 0);
    assert.ok(PROTECTED_USER_KEYS.includes('spirit'));
});
test('offline → xếp hàng → online: áp dụng khi server chưa đổi', async () => {
    const e = setup({ spirit: 5, bio: 'cũ' }); e.fs.cache = { 'users/u1': { bio: 'cũ' } }; e.setOnline(false);
    const r = await e.svc.saveProgress('u1', { bio: 'mới' }); assert.equal(r.queued, true); assert.equal(e.svc.pendingCount('u1'), 1);
    assert.equal(e.user().bio, 'cũ'); e.setOnline(true);
    const out = await e.svc.flush('u1'); assert.equal(out.applied, 1); assert.equal(e.user().bio, 'mới'); assert.equal(e.svc.pendingCount('u1'), 0);
});
test('KHÔNG ghi đè dữ liệu server mới hơn bằng cache cũ (compare-and-set)', async () => {
    const e = setup({ bio: 'A' }); e.fs.cache = { 'users/u1': { bio: 'A' } }; e.setOnline(false);
    await e.svc.saveProgress('u1', { bio: 'B-offline' });
    e.fs.docs.set('users/u1', { bio: 'C-từ-thiết-bị-khác' }); // thiết bị khác ghi trong lúc ta offline
    e.setOnline(true); const events = []; e.svc.subscribe(x => events.push(x.type));
    const out = await e.svc.flush('u1'); assert.equal(out.skipped, 1); assert.equal(e.user().bio, 'C-từ-thiết-bị-khác');
    assert.ok(events.includes('conflict')); assert.equal(e.svc.pendingCount('u1'), 0); assert.equal(e.svc.getStatus('u1').conflicts, 1);
});
test('equip online ghi trường trang bị; chưa sở hữu bị từ chối', async () => {
    const e = setup({ inventory: ['luctruc'], frame: '' });
    const r = await e.svc.equip('u1', 'frame', 'luctruc'); assert.equal(r.queued, false); assert.equal(e.user().frame, 'luctruc');
    await assert.rejects(() => e.svc.equip('u1', 'frame', 'huyetma'), { code: 'invalid' });
    await e.svc.equip('u1', 'frame', ''); assert.equal(e.user().frame, '');
});
test('equip offline: xếp hàng nếu cache chứng minh sở hữu; flush không ghi đè nếu server đã đổi', async () => {
    const e = setup({ inventory: ['luctruc'], frame: '' }); e.fs.cache = { 'users/u1': { inventory: ['luctruc'], frame: '' } }; e.setOnline(false);
    assert.equal((await e.svc.equip('u1', 'frame', 'luctruc')).queued, true);
    await assert.rejects(() => e.svc.equip('u1', 'frame', 'mathan'), { code: 'invalid' }); // không có trong cache => không xếp hàng
    e.fs.docs.set('users/u1', { inventory: ['luctruc'], frame: 'huyetma' }); e.setOnline(true);
    const out = await e.svc.flush('u1'); assert.equal(out.skipped, 1); assert.equal(e.user().frame, 'huyetma');
});
test('savePreference: online gắn updatedAt tăng dần; offline xếp hàng; flush bỏ bản cũ hơn server', async () => {
    const e = setup({}); const D = { enabled: true, inApp: true, push: false, mode: 'smart', groups: {}, quiet: {} };
    const a = await e.svc.savePreference('u1', 'notifications', D); assert.equal(a.queued, false);
    const first = e.fs.docs.get('users/u1/preferences/notifications').updatedAt; assert.ok(first > 0);
    e.setOnline(false); e.tick(1000); assert.equal((await e.svc.savePreference('u1', 'notifications', { ...D, push: true })).queued, true);
    e.fs.docs.set('users/u1/preferences/notifications', { ...D, push: false, updatedAt: first + 99999 }); // server mới hơn nhiều
    e.setOnline(true); const out = await e.svc.flush('u1'); assert.equal(out.skipped, 1);
    assert.equal(e.fs.docs.get('users/u1/preferences/notifications').push, false);
    await assert.rejects(() => e.svc.savePreference('u1', 'hacker', D), { code: 'invalid' });
});
test('savePreference offline → flush áp dụng khi server cũ hơn', async () => {
    const e = setup({}); const D = { enabled: true, inApp: true, push: false, mode: 'smart', groups: {}, quiet: {} };
    e.fs.docs.set('users/u1/preferences/personal', { learning: {}, ui: {}, privacy: {}, updatedAt: 5 }); e.setOnline(false);
    await e.svc.savePreference('u1', 'personal', { learning: { a: 1 }, ui: {}, privacy: {} }); e.setOnline(true);
    await e.svc.flush('u1'); assert.deepEqual(e.fs.docs.get('users/u1/preferences/personal').learning, { a: 1 });
});
