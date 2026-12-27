// Bộ nhớ đệm có hạn dùng + gộp các lần gọi trùng đang chờ: mở hồ sơ/danh sách lặp lại trong vài chục giây không bắn lại truy vấn Firestore.
// loader lỗi (reject) thì KHÔNG nhớ; `cacheIf(kết quả)` trả false (ví dụ kết quả toàn null do lỗi quyền/mạng) cũng KHÔNG nhớ để lần sau thử lại.
export const makeTtlCache = (ttlMs = 45000, now = () => Date.now()) => {
    const m = new Map();
    return {
        get(key, loader, cacheIf) {
            const e = m.get(key);
            if (e && (e.pending || now() - e.at < ttlMs)) return e.promise;
            const entry = { at: now(), pending: true, promise: null };
            entry.promise = Promise.resolve().then(loader).then(
                (v) => { entry.pending = false; entry.at = now(); if (cacheIf && !cacheIf(v)) { if (m.get(key) === entry) m.delete(key); } return v; },
                (err) => { if (m.get(key) === entry) m.delete(key); throw err; });
            m.set(key, entry);
            return entry.promise;
        },
        delete(key) { m.delete(key); },
        clear() { m.clear(); },
        get size() { return m.size; },
    };
};
