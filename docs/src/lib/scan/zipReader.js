// ============================================================
// 🗜️ ĐỌC FILE ZIP TRÊN TRÌNH DUYỆT (không cần thư viện): người học đẩy 1 tệp .zip chứa hàng chục audio -> tự giải nén từng tệp.
// Đọc mục lục ZIP (central directory) bằng Blob.slice nên KHÔNG nạp cả tệp zip vào RAM; chỉ giải nén (DecompressionStream 'deflate-raw')
// những tệp được chọn. Hỗ trợ kiểu nén Stored(0) và Deflate(8); không hỗ trợ ZIP64 (> 4 GB / > 65535 tệp) hay zip đặt mật khẩu.
// ============================================================
const EOCD_SIG = 0x06054b50, CEN_SIG = 0x02014b50, LOC_SIG = 0x04034b50;
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg', wma: 'audio/x-ms-wma' };
export const isZipFile = (f) => !!f && (/\.zip$/i.test(f.name || '') || /zip/.test(f.type || ''));

const decodeName = (bytes, utf8Flag) => {
    if (utf8Flag) return new TextDecoder('utf-8').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('windows-1252').decode(bytes); }   // zip cũ dùng bảng mã máy
};

/** Liệt kê các mục trong zip: [{ name, method, compressedSize, size, offset, encrypted, isDir }]. Ném Error tiếng Việt nếu zip lỗi/không hỗ trợ. */
export async function listZipEntries(blob) {
    if (!blob || !(blob.size >= 22)) throw new Error('Tệp ZIP rỗng hoặc quá nhỏ.');
    const tailLen = Math.min(blob.size, 22 + 65535), tail = new DataView(await blob.slice(blob.size - tailLen).arrayBuffer());
    let e = -1; for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === EOCD_SIG) { e = i; break; }
    if (e < 0) throw new Error('Không phải tệp ZIP hợp lệ (thiếu phần mục lục cuối tệp). Tệp có thể bị lỗi khi tải.');
    const total = tail.getUint16(e + 10, true), cdSize = tail.getUint32(e + 12, true), cdOff = tail.getUint32(e + 16, true);
    if (total === 0xFFFF || cdSize === 0xFFFFFFFF || cdOff === 0xFFFFFFFF) throw new Error('ZIP quá lớn (định dạng ZIP64) chưa được hỗ trợ. Hãy chia nhỏ thành nhiều tệp ZIP.');
    const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()), u8 = new Uint8Array(cd.buffer), out = [];
    for (let p = 0, k = 0; k < total; k++) {
        if (p + 46 > cd.byteLength || cd.getUint32(p, true) !== CEN_SIG) throw new Error('Mục lục ZIP bị hỏng.');
        const flags = cd.getUint16(p + 8, true), nameLen = cd.getUint16(p + 28, true), extraLen = cd.getUint16(p + 30, true), commentLen = cd.getUint16(p + 32, true);
        const name = decodeName(u8.subarray(p + 46, p + 46 + nameLen), (flags & 0x800) !== 0);
        out.push({ name, method: cd.getUint16(p + 10, true), compressedSize: cd.getUint32(p + 20, true), size: cd.getUint32(p + 24, true), offset: cd.getUint32(p + 42, true), encrypted: (flags & 1) !== 0, isDir: /\/$/.test(name) });
        p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
}

/** Giải nén 1 mục -> Blob. */
export async function readZipEntry(blob, entry, type = '') {
    if (entry.encrypted) throw new Error('Tệp "' + entry.name + '" được đặt mật khẩu, chưa hỗ trợ.');
    const head = new DataView(await blob.slice(entry.offset, entry.offset + 30).arrayBuffer());
    if (head.byteLength < 30 || head.getUint32(0, true) !== LOC_SIG) throw new Error('ZIP bị hỏng ở tệp "' + entry.name + '".');
    const start = entry.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
    const raw = blob.slice(start, start + entry.compressedSize);
    if (entry.method === 0) return type ? raw.slice(0, raw.size, type) : raw;
    if (entry.method !== 8) throw new Error('Kiểu nén của "' + entry.name + '" (' + entry.method + ') chưa hỗ trợ.');
    if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này chưa hỗ trợ giải nén ZIP (cần Chrome/Edge 103+, Safari 16.4+, Firefox 113+).');
    const b = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    return type ? b.slice(0, b.size, type) : b;
}

/**
 * Giải nén các tệp âm thanh trong zip thành mảng File (name = tên tệp; zipPath = đường dẫn đầy đủ trong zip, giữ tên thư mục "Bài 3/…").
 * Bỏ qua thư mục, __MACOSX, tệp ẩn "._x" và tệp không phải audio. Tệp hỏng được ghi vào report.errors rồi bỏ qua, các tệp khác vẫn chạy tiếp.
 * @param {Blob} zipBlob
 * @param {{isAudio?:(name:string)=>boolean, maxFiles?:number, onProgress?:(done:number,total:number,name:string)=>void, report?:object}} [o]
 */
export async function extractAudioFromZip(zipBlob, { isAudio = (n) => /\.(mp3|m4a|wav|ogg|aac|flac|opus|wma)$/i.test(n), maxFiles = 500, onProgress, report = {} } = {}) {
    const all = await listZipEntries(zipBlob);
    const picked = all.filter(en => !en.isDir && !/(^|\/)(__MACOSX\/|\._)/.test(en.name) && isAudio(en.name));
    report.total = picked.length; report.errors = []; report.ignored = all.filter(en => !en.isDir).length - picked.length; report.truncated = Math.max(0, picked.length - maxFiles);
    const files = [];
    for (const [i, en] of picked.slice(0, maxFiles).entries()) {
        try {
            const base = en.name.split('/').pop(), type = MIME[(base.split('.').pop() || '').toLowerCase()] || 'audio/mpeg';
            const f = new File([await readZipEntry(zipBlob, en, type)], base, { type, lastModified: Date.now() });
            f.zipPath = en.name; files.push(f);
        } catch (e) { report.errors.push(en.name + ': ' + (e && e.message || e)); }
        if (onProgress) onProgress(i + 1, Math.min(picked.length, maxFiles), en.name);
    }
    return files;
}
