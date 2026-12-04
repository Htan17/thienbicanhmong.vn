// Test đặt tên lần đầu / đổi tên của firebaseDataService bằng Firestore GIẢ (không cần mạng/emulator). KHÔNG kiểm tra firestore.rules (xem tests/rules/dataService.rules.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';

class FV { constructor(k) { this.k = k; } }
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: FV }), app: () => ({}) };
const { createDataService, NAME_RE } = await import('./firebaseDataService.js');

function makeFake() {
    const docs = new Map(); const f = { docs, net: true, txCount: 0 };
    const netErr = () => Object.assign(new Error('offline'), { code: 'unavailable' });
    const snapOf = (path) => { const d = docs.get(path); return { exists: !!d, id: path.split('/').pop(), data: () => d && structuredClone(d), ref: { path } }; };
    const mkDoc = (path) => ({ path, get: async () => { if (!f.net) throw netErr(); return snapOf(path); }, collection: (n) => mkCol(path + '/' + n) });
    const mkCol = (path) => ({
        doc: (id) => mkDoc(path + '/' + id),
        where: (field, op, val) => ({ limit: () => ({ get: async () => { if (!f.net) throw netErr(); const hits = [...docs.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/') && docs.get(k)[field] === val).map(snapOf); return { empty: !hits.length, docs: hits }; } }) }),
    });
    f.collection = (n) => mkCol(n);
    f.runTransaction = async (fn) => {
        if (!f.net) throw netErr(); f.txCount++;
        const writes = []; let wrote = false;
        const tx = {
            get: async (ref) => { if (wrote) throw new Error('đọc sau khi ghi trong transaction'); return snapOf(ref.path); },
            update: (ref, d) => { wrote = true; writes.push(['u', ref.path, d]); }, set: (ref, d) => { wrote = true; writes.push(['s', ref.path, d]); }, delete: (ref) => { wrote = true; writes.push(['d', ref.path]); },
        };
        const r = await fn(tx);
        for (const [k, p, d] of writes) { if (k === 'u') docs.set(p, { ...docs.get(p), ...structuredClone(d) }); else if (k === 's') docs.set(p, structuredClone(d)); else docs.delete(p); }
        return r;
    };
    return f;
}
const mem = () => { const m = new Map(); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const setup = (user = { name: 'tuduy123', spirit: 1500, fame: 150 }, extra = {}) => {
    const fs = makeFake(); fs.docs.set('users/u1', user); let online = true;
    for (const [k, v] of Object.entries(extra)) fs.docs.set(k, v);
    const svc = createDataService({ firestore: fs, FieldValue: FV, storage: mem(), isOnline: () => online, timeoutMs: 500 });
    return { fs, svc, setOnline: (v) => { online = v; fs.net = v; }, user: () => fs.docs.get('users/u1') };
};
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };

test('NAME_RE: 3-20 ký tự a-z0-9', () => { assert.ok(NAME_RE.test('abc')); assert.ok(NAME_RE.test('a'.repeat(20))); assert.ok(!NAME_RE.test('ab')); assert.ok(!NAME_RE.test('a'.repeat(21))); assert.ok(!NAME_RE.test('Abc')); assert.ok(!NAME_RE.test('a b')); });
test('checkNameAvailable: tên trống / bị đặt chỗ / trùng tên tự sinh / tên của chính mình / sai định dạng', async () => {
    const { svc } = setup({ name: 'tuduy123' }, { 'usernames/daotu': { uid: 'u2' }, 'users/u2': { name: 'autoname77' }, 'usernames/tuduy123': { uid: 'u1' } });
    assert.deepEqual(await svc.checkNameAvailable('u1', 'minhanh'), { available: true });
    assert.deepEqual(await svc.checkNameAvailable('u1', 'DaoTu '), { available: false, reason: 'taken' }); // chuẩn hoá hoa/thường + khoảng trắng
    assert.deepEqual(await svc.checkNameAvailable('u1', 'autoname77'), { available: false, reason: 'taken' }); // tên tự sinh chưa đặt chỗ
    assert.deepEqual(await svc.checkNameAvailable('u1', 'tuduy123'), { available: true }); // của chính mình
    assert.equal((await svc.checkNameAvailable('u1', 'a!')).reason, 'invalid');
});
test('setInitialName: đổi tên miễn phí — ghi name+nameSetup, đặt chỗ tên mới, nhả chỗ cũ, KHÔNG trừ tiền', async () => {
    const { svc, fs, user } = setup({ name: 'tuduy123', spirit: 500, fame: 100 }, { 'usernames/tuduy123': { uid: 'u1' } });
    const r = await svc.setInitialName('u1', 'MinhAnh'); assert.deepEqual([r.name, r.changed], ['minhanh', true]);
    assert.deepEqual([user().name, user().nameSetup, user().spirit, user().fame], ['minhanh', true, 500, 100]);
    assert.deepEqual(fs.docs.get('usernames/minhanh'), { uid: 'u1' }); assert.ok(!fs.docs.has('usernames/tuduy123'));
});
test('setInitialName: chỉ 1 lần; tên đã có người dùng / sai định dạng / offline bị từ chối', async () => {
    const { svc, user, setOnline } = setup({ name: 'tuduy123', spirit: 1, fame: 1 }, { 'usernames/daotu': { uid: 'u2' } });
    assert.equal(await code(svc.setInitialName('u1', 'daotu')), 'name-taken');
    assert.equal(await code(svc.setInitialName('u1', 'a!')), 'invalid');
    setOnline(false); assert.equal(await code(svc.setInitialName('u1', 'minhanh')), 'offline'); setOnline(true);
    await svc.setInitialName('u1', 'minhanh');
    assert.equal(await code(svc.setInitialName('u1', 'khacten')), 'already-set'); assert.equal(user().name, 'minhanh');
});
test('setInitialName: để trống = giữ tên hiện tại, chỉ bật nameSetup và đặt chỗ tên đó', async () => {
    const { svc, fs, user } = setup({ name: 'tuduy123', spirit: 7, fame: 7 });
    const r = await svc.setInitialName('u1', ''); assert.deepEqual([r.name, r.changed], ['tuduy123', false]);
    assert.deepEqual([user().name, user().nameSetup, user().spirit], ['tuduy123', true, 7]); assert.deepEqual(fs.docs.get('usernames/tuduy123'), { uid: 'u1' });
});
test('setInitialName: giữ tên mà tên đó đã bị người khác đặt chỗ -> name-taken (không âm thầm trùng tên)', async () => {
    const { svc, user } = setup({ name: 'tuduy123' }, { 'usernames/tuduy123': { uid: 'u2' } });
    assert.equal(await code(svc.setInitialName('u1', '')), 'name-taken'); assert.equal(user().nameSetup, undefined);
});
test('đổi tên TỐN PHÍ không còn ở service client (do Cloud Function renameUser làm)', () => { const { svc } = setup(); assert.equal(svc.renameUser, undefined); });
