// ============================================================
// 🗄️ KHO SÁCH TRÊN MÁY (IndexedDB): ảnh từng trang + kết quả AI đọc từng trang.
// Nằm TRÊN THIẾT BỊ này (hồ sơ Firestore giới hạn 1 MB, không chứa được ảnh). Khoá = bookId + ':' + số trang (đệm 0 để duyệt theo thứ tự).
// Mất kết nối giữa chừng/đóng tab: ảnh & kết quả đã lưu vẫn còn -> mở lại cùng tệp PDF sẽ tiếp tục từ chỗ dừng.
// ============================================================
const DB = 'tkbc-book', PAGES = 'pages', OCR = 'ocr', BATCHES = 'batches';   // v2: thêm BATCHES (kết quả AI theo từng batch trang, dùng để tiếp tục khi dừng giữa chừng)
const open = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 2); r.onupgradeneeded = () => { [PAGES, OCR, BATCHES].forEach(n => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('IndexedDB lỗi')); } catch (e) { rej(e); } });
const run = async (store, mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(store, mode); let out; try { out = fn(t.objectStore(store)); } catch (e) { db.close(); return rej(e); } t.oncomplete = () => { db.close(); res(out && 'result' in out ? out.result : out); }; t.onerror = () => { db.close(); rej(t.error); }; t.onabort = () => { db.close(); rej(t.error || new Error('abort')); }; }); };
export const pageKey = (bookId, n) => String(bookId) + ':' + String(n).padStart(4, '0');
const range = (bookId) => IDBKeyRange.bound(String(bookId) + ':', String(bookId) + ':\uffff');
export const pagePut = (bookId, n, blob) => run(PAGES, 'readwrite', s => s.put(blob, pageKey(bookId, n)));
export const pageGet = (bookId, n) => run(PAGES, 'readonly', s => s.get(pageKey(bookId, n)));
export const pageHas = (bookId, n) => run(PAGES, 'readonly', s => s.count(pageKey(bookId, n))).then(c => c > 0);
export const ocrPut = (bookId, n, obj) => run(OCR, 'readwrite', s => s.put(obj, pageKey(bookId, n)));
// Trả { [số trang]: kết quả } của cả cuốn.
export const ocrAll = async (bookId) => { const db = await open(); return new Promise((res, rej) => { const out = {}; const t = db.transaction(OCR, 'readonly'); const req = t.objectStore(OCR).openCursor(range(bookId));
    req.onsuccess = () => { const c = req.result; if (c) { out[parseInt(String(c.key).split(':')[1], 10)] = c.value; c.continue(); } }; t.oncomplete = () => { db.close(); res(out); }; t.onerror = () => { db.close(); rej(t.error); }; }); };
export const pagesStored = async (bookId) => { const db = await open(); return new Promise((res, rej) => { const out = new Set(); const t = db.transaction(PAGES, 'readonly'); const req = t.objectStore(PAGES).openKeyCursor(range(bookId));
    req.onsuccess = () => { const c = req.result; if (c) { out.add(parseInt(String(c.key).split(':')[1], 10)); c.continue(); } }; t.oncomplete = () => { db.close(); res(out); }; t.onerror = () => { db.close(); rej(t.error); }; }); };
// Kết quả AI theo từng batch: khoá = bookId + ':' + trang đầu (đệm 0). rec = { pages:[...], data:{...batch JSON}, savedAt }.
export const batchPut = (bookId, rec) => run(BATCHES, 'readwrite', s => s.put(rec, pageKey(bookId, Math.min(...rec.pages))));
export const batchAll = async (bookId) => { const db = await open(); return new Promise((res, rej) => { const out = []; const t = db.transaction(BATCHES, 'readonly'); const req = t.objectStore(BATCHES).openCursor(range(bookId));
    req.onsuccess = () => { const c = req.result; if (c) { out.push(c.value); c.continue(); } }; t.oncomplete = () => { db.close(); res(out); }; t.onerror = () => { db.close(); rej(t.error); }; }); };
export const bookDelete = async (bookId) => { await run(PAGES, 'readwrite', s => s.delete(range(bookId))); await run(OCR, 'readwrite', s => s.delete(range(bookId))); await run(BATCHES, 'readwrite', s => s.delete(range(bookId))); };
