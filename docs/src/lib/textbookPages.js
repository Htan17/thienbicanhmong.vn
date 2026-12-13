// Ảnh TRANG SÁCH của giáo trình (từ PDF) — lưu trong IndexedDB của máy (không đưa lên Firestore vì nặng).
// Khoá: `${token}:${số trang}`. Node bài học giữ { pageToken, pages:[từ,đến] } để tìm lại.
const DB = 'tkbc_tbpages', ST = 'pages';
const open = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode); const out = fn(t.objectStore(ST)); t.oncomplete = () => { db.close(); res(out && out.result !== undefined ? out.result : undefined); }; t.onerror = () => { db.close(); rej(t.error); }; t.onabort = () => { db.close(); rej(t.error || new Error('abort')); }; }); };
export const newPageToken = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const pageKey = (token, n) => String(token) + ':' + n;
export const pagePut = (token, n, blob) => tx('readwrite', s => s.put(blob, pageKey(token, n)));
export const pageGet = (token, n) => tx('readonly', s => s.get(pageKey(token, n)));
// Xoá toàn bộ ảnh trang của 1 giáo trình (khi xoá Đạo Lộ / huỷ chọn tệp).
export const pagesDeleteToken = (token) => tx('readwrite', s => s.delete(IDBKeyRange.bound(String(token) + ':', String(token) + ':\uffff')));
export const pageRangeLabel = (pages) => (Array.isArray(pages) && pages.length === 2) ? (pages[0] === pages[1] ? 'trang ' + pages[0] : 'trang ' + pages[0] + '–' + pages[1]) : '';
