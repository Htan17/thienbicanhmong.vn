// Ghi chia sẻ (Bí Tịch/Bộ từ) lên Firestore AN TOÀN: làm sạch dữ liệu, kiểm kích thước, thử lại khi mạng chập chờn, đọc lại để xác nhận.
// Nguyên nhân lỗi "không lưu được mã" trước đây: giá trị `undefined`/NaN trong câu hỏi (Firestore từ chối), tài liệu > 1 MiB,
// mạng chập chờn, và lỗi bị nuốt (catch rỗng) nên người dùng không biết.
export const SHARE_MAX_BYTES = 900000;
const E = (code, message) => Object.assign(new Error(message), { code });
export function cleanForFirestore(v) {
    const seen = new WeakSet();
    const walk = (x) => {
        if (x === undefined || typeof x === 'function' || typeof x === 'symbol') return undefined;
        if (typeof x === 'number') return Number.isFinite(x) ? x : null;
        if (x === null || typeof x !== 'object') return x;
        if (seen.has(x)) return undefined; seen.add(x);
        if (Array.isArray(x)) return x.map(i => { const w = walk(i); return Array.isArray(w) ? { _a: w } : (w === undefined ? null : w); }); // Firestore cấm mảng lồng mảng trực tiếp
        const o = {}; for (const k of Object.keys(x)) { const w = walk(x[k]); if (w !== undefined) o[k] = w; } return o;
    };
    return walk(v);
}
export const byteSize = (v) => { try { return new Blob([JSON.stringify(v)]).size; } catch (e) { return JSON.stringify(v).length * 2; } };
export const friendlyShareError = (e) => {
    const c = String((e && e.code) || '');
    if (/permission-denied/.test(c)) return 'Máy chủ từ chối lưu (có thể chưa đăng nhập, hoặc quy tắc bảo mật chưa được cập nhật).';
    if (/unavailable|deadline|network|offline/i.test(c + ' ' + String((e && e.message) || ''))) return 'Mạng không ổn định, chưa lưu được mã. Hãy thử lại.';
    if (c === 'too-big') return e.message;
    if (/exceeds the maximum|cannot be written because its size|1,048,576|size \(/i.test(String((e && e.message) || ''))) return 'Dữ liệu vượt giới hạn 1 MB của tài khoản. Hãy xóa bớt Bí Tịch cũ có ảnh hoặc chia nhỏ file.';
    return 'Không tạo được mã chia sẻ: ' + String((e && e.message) || 'lỗi không rõ').slice(0, 100);
};
const transient = (e) => /unavailable|deadline-exceeded|network|aborted|internal/i.test(String((e && e.code) || '') + ' ' + String((e && e.message) || ''));
export async function withRetry(fn, tries = 3, baseMs = 500) {
    let last; for (let i = 0; i < tries; i++) { try { return await fn(i); } catch (e) { last = e; if (!transient(e) || i === tries - 1) break; await new Promise(r => setTimeout(r, baseMs * (i + 1))); } } throw last;
}
// Lưu doc mới `col/code` với chống trùng mã + thử lại + đọc lại xác nhận. makeCode(): trả mã mới mỗi lần.
export async function saveShareDoc(fs, col, makeCode, payload) {
    const clean = cleanForFirestore(payload);
    if (byteSize(clean) > SHARE_MAX_BYTES) throw E('too-big', 'Nội dung quá lớn để chia sẻ (> 900 KB). Hãy chia nhỏ Bí Tịch thành nhiều phần.');
    let code = '', free = false;
    for (let i = 0; i < 6 && !free; i++) { code = makeCode(); try { free = !(await fs.collection(col).doc(code).get()).exists; } catch (e) { free = true; } }
    if (!free) throw E('collision', 'Không tìm được mã trống, hãy thử lại.');
    await withRetry(() => fs.collection(col).doc(code).set(clean));
    try { const back = await withRetry(() => fs.collection(col).doc(code).get()); if (!back.exists) throw E('verify', 'Mã chưa được lưu lên máy chủ, hãy thử lại.'); } catch (e) { if (e.code === 'verify') throw e; }
    return code;
}

// Tàng Kinh Các nằm trong 1 document `users/{uid}` (giới hạn 1 MiB). Bí Tịch lớn (có ảnh) chỉ giữ `data`, bỏ bản nén `code`
// (bản nén của ảnh base64 gần như không nhỏ hơn) => giảm ~50% dung lượng; vẫn chia sẻ được bằng mã ngắn vì mã ngắn tạo từ `data`.
export const LIBRARY_BUDGET = 940000;
export function buildLibraryEntry(id, title, data, code) {
    const clean = cleanForFirestore(data); const big = byteSize(clean) > 150000;
    return { id, title, data: clean, code: big ? '' : code };
}
export function libraryFits(library, entry) {
    const used = byteSize(library || []), add = byteSize(entry);
    return { ok: used + add <= LIBRARY_BUDGET, usedKB: Math.round(used / 1024), addKB: Math.round(add / 1024) };
}
export const LIBRARY_FULL_MSG = (f) => `Tàng Kinh Các gần đầy (đang dùng ${f.usedKB} KB, Bí Tịch mới ${f.addKB} KB, giới hạn khoảng 920 KB). Hãy xóa bớt Bí Tịch cũ có nhiều ảnh hoặc chia nhỏ file rồi lưu lại.`;
