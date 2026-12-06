// Firestore GIẢ trong bộ nhớ dùng cho test LOGIC của firebaseDataService (KHÔNG thay thế firestore.rules: Rules chỉ kiểm tra được bằng Emulator — tests/rules/*).
// Mô phỏng đúng các ràng buộc quan trọng của Firestore Transaction: (1) phải ĐỌC HẾT trước khi GHI, (2) commit kiểm tra phiên bản các tài liệu đã đọc,
// nếu bị người khác sửa giữa chừng thì CHẠY LẠI cả transaction (tối đa 5 lần) — y như SDK thật; (3) truy vấn where('>')/orderBy/limit.
export class FV { constructor(k, v) { this.k = k; this.v = v; } static delete() { return new FV('delete'); } static serverTimestamp() { return new FV('serverTimestamp'); } }
export function makeFake(clock = () => Date.now()) {
    const docs = new Map(); const ver = new Map(); const f = { docs, net: true, commits: 0, txRuns: 0, hooks: { beforeCommit: null } };
    const bump = (p) => ver.set(p, (ver.get(p) || 0) + 1);
    const apply = (p, d, merge) => {
        const cur = merge ? { ...(docs.get(p) || {}) } : {};
        for (const [k, v] of Object.entries(d)) { if (v instanceof FV && v.k === 'delete') delete cur[k]; else if (v instanceof FV && v.k === 'serverTimestamp') cur[k] = clock(); else cur[k] = structuredClone(v); }
        docs.set(p, cur); bump(p);
    };
    const netErr = () => Object.assign(new Error('client is offline'), { code: 'unavailable' });
    const snapOf = (p) => { const d = docs.get(p); return { exists: !!d, id: p.split('/').pop(), ref: { path: p }, data: () => d && structuredClone(d), metadata: {} }; };
    const mkDoc = (path) => ({ path, id: path.split('/').pop(), collection: (n) => mkCol(path + '/' + n),
        get: async () => { if (!f.net) throw netErr(); return snapOf(path); },
        set: async (d) => { if (!f.net) throw netErr(); apply(path, d, false); },
        update: async (d) => { if (!f.net) throw netErr(); if (!docs.has(path)) throw Object.assign(new Error('not-found'), { code: 'not-found' }); apply(path, d, true); },
        delete: async () => { docs.delete(path); bump(path); }, onSnapshot: () => () => {} });
    const mkQuery = (col, filters = [], order = null, lim = 1e9) => ({
        where: (fld, op, val) => mkQuery(col, [...filters, [fld, op, val]], order, lim),
        orderBy: (fld, dir = 'asc') => mkQuery(col, filters, [fld, dir], lim), limit: (n) => mkQuery(col, filters, order, n),
        get: async () => { if (!f.net) throw netErr(); let rows = [...docs.entries()].filter(([p]) => p.startsWith(col + '/') && p.split('/').length === col.split('/').length + 1).map(([p]) => snapOf(p));
            for (const [fld, op, val] of filters) rows = rows.filter(r => op === '>' ? (r.data()[fld] || 0) > val : op === '==' ? r.data()[fld] === val : true);
            if (order) rows.sort((a, b) => ((b.data()[order[0]] || 0) - (a.data()[order[0]] || 0)) * (order[1] === 'desc' ? 1 : -1));
            rows = rows.slice(0, lim); return { docs: rows, empty: !rows.length, size: rows.length, forEach: (fn) => rows.forEach(fn) }; },
        onSnapshot: () => () => {} });
    const mkCol = (path) => ({ path, doc: (id) => mkDoc(path + '/' + id), ...mkQuery(path) });
    f.collection = (n) => mkCol(n);
    f.runTransaction = async (fn) => {
        if (!f.net) throw netErr();
        for (let attempt = 0; attempt < 5; attempt++) {
            f.txRuns++; const reads = new Map(); const writes = []; let wrote = false;
            const tx = {
                get: async (ref) => { if (wrote) throw new Error('Firestore: mọi lệnh ĐỌC phải đứng trước lệnh GHI trong transaction'); reads.set(ref.path, ver.get(ref.path) || 0); return snapOf(ref.path); },
                update: (ref, d) => { wrote = true; writes.push(['u', ref.path, d]); }, set: (ref, d) => { wrote = true; writes.push(['s', ref.path, d]); }, delete: (ref) => { wrote = true; writes.push(['d', ref.path]); } };
            const r = await fn(tx);
            if (f.hooks.beforeCommit) { const h = f.hooks.beforeCommit; f.hooks.beforeCommit = null; h(); }
            if ([...reads].some(([p, v]) => (ver.get(p) || 0) !== v)) continue; // có người ghi xen vào -> chạy lại
            for (const [k, p, d] of writes) { if (k === 'u') { if (!docs.has(p)) throw Object.assign(new Error('not-found'), { code: 'not-found' }); apply(p, d, true); } else if (k === 's') apply(p, d, false); else { docs.delete(p); bump(p); } }
            f.commits++; return r;
        }
        throw Object.assign(new Error('too much contention'), { code: 'aborted' });
    };
    f.batch = () => ({ update() {}, commit: async () => {} });
    f.setDoc = (p, d) => { docs.set(p, structuredClone(d)); bump(p); };
    return f;
}
