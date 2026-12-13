// ============================================================
// 📄 ĐỌC CHỮ TỪ PDF GIÁO TRÌNH (chạy tại máy người dùng, không gửi tệp đi đâu trừ khi là PDF scan và người dùng có API Key Gemini).
// Phần THUẦN (joinPdfItems, isLikelyScanned) test được ở pdfText.test.mjs. Phần tải pdf.js chỉ chạy trên trình duyệt.
// ============================================================
// Gần như không giới hạn dung lượng (đọc từng trang, trần thực tế là bộ nhớ máy); chỉ giới hạn số chữ đưa vào 1 Đạo Lộ.
export const PDF_LIMITS = Object.freeze({ maxFileBytes: 1024 * 1024 * 1024, maxPages: 3000, maxAiBytes: 15 * 1024 * 1024, minTextChars: 200 });
const PDFJS_VER = '3.11.174';
export const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/pdf.min.js';
export const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/pdf.worker.min.js';

// items: phần tử văn bản của pdf.js { str, transform:[a,b,c,d,x,y], hasEOL }. Trả chữ theo thứ tự đọc (trên→dưới, trái→phải), mỗi dòng 1 hàng.
export function joinPdfItems(items) {
    const rows = [];
    for (const it of items || []) {
        if (!it || typeof it !== 'object') continue;
        const str = it && typeof it.str === 'string' ? it.str : ''; if (!str.trim() && !it.hasEOL) continue;
        const t = it.transform || [0, 0, 0, 0, 0, 0]; const x = Number(t[4]) || 0, y = Number(t[5]) || 0, h = Math.abs(Number(t[3])) || 10;
        let row = rows.find(r => Math.abs(r.y - y) <= Math.max(2, h * 0.4));
        if (!row) { row = { y, parts: [] }; rows.push(row); }
        row.parts.push({ x, str });
    }
    rows.sort((a, b) => b.y - a.y);
    return rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.str).join('').replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
}
// PDF scan/ảnh: gần như không có chữ trích được → cần OCR bằng AI.
export const isLikelyScanned = (text) => String(text || '').replace(/\s+/g, '').length < PDF_LIMITS.minTextChars;

let pdfJsPromise = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được thư viện đọc PDF (kiểm tra mạng).')); document.head.appendChild(s); }); }
export function loadPdfJs() {
    if (typeof window === 'undefined') return Promise.reject(new Error('Chỉ chạy trên trình duyệt'));
    if (window.pdfjsLib) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; return Promise.resolve(window.pdfjsLib); }
    if (!pdfJsPromise) pdfJsPromise = loadScript(PDFJS_URL).then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; return window.pdfjsLib; }).catch(e => { pdfJsPromise = null; throw e; });
    return pdfJsPromise;
}
// Trả { text, pages, truncated }. Dừng sớm khi đủ maxChars hoặc maxPages.
export async function extractPdfText(arrayBuffer, { maxChars = 300000, maxPages = PDF_LIMITS.maxPages, onProgress } = {}) {
    const lib = await loadPdfJs();
    const isBlob = typeof Blob !== 'undefined' && arrayBuffer instanceof Blob; const url = isBlob ? URL.createObjectURL(arrayBuffer) : null; // File -> blob URL: không phải nạp cả tệp 100 MB vào RAM
    const pdf = await lib.getDocument(isBlob ? { url } : { data: new Uint8Array(arrayBuffer) }).promise;
    const total = Math.min(pdf.numPages, maxPages); const out = []; let len = 0, truncated = pdf.numPages > maxPages;
    for (let p = 1; p <= total; p++) {
        const page = await pdf.getPage(p); const tc = await page.getTextContent();
        const t = joinPdfItems(tc.items); out.push(t); len += t.length + 2;
        if (onProgress) onProgress(p, total);
        if (len > maxChars) { truncated = true; break; }
    }
    try { pdf.destroy && pdf.destroy(); } catch (e) {}
    if (url) URL.revokeObjectURL(url);
    return { text: out.join('\n\n'), pages: pdf.numPages, truncated };
}
