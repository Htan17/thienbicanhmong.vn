// ============================================================
// 🖼️ CHỤP TỪNG TRANG PDF THÀNH ẢNH NHỎ (pdf.js, chạy tại máy). Không giới hạn dung lượng PDF: mở bằng blob URL (không nhân đôi
// 100 MB vào RAM) và chụp tuần tự từng trang, xong trang nào giải phóng trang đó.
// ============================================================
import { loadPdfJs } from './pdfText.js';
import { BOOK_LIMITS } from './bookOcr.js';
import { pagesStored, pagePut } from './bookStore.js';

const canvasToBlob = (canvas, quality) => new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('Không tạo được ảnh trang')), 'image/jpeg', quality));

// Chụp các trang CHƯA có trong kho. onProgress(done,total). isCancelled() để dừng giữa chừng (ảnh đã chụp vẫn giữ lại).
// Trả { numPages, failed:[số trang] }.
export async function renderPdfToStore(file, bookId, { width = BOOK_LIMITS.renderWidth, quality = BOOK_LIMITS.jpegQuality, onProgress, isCancelled } = {}) {
    const lib = await loadPdfJs();
    const url = URL.createObjectURL(file);
    try {
        const pdf = await lib.getDocument({ url }).promise;
        const total = Math.min(pdf.numPages, BOOK_LIMITS.maxPages), have = await pagesStored(bookId), failed = [];
        let done = 0;
        for (let n = 1; n <= total; n++) {
            if (isCancelled && isCancelled()) break;
            if (!have.has(n)) {
                let ok = false;
                for (const w of [width, Math.round(width * 0.7)]) { // máy yếu hết bộ nhớ ở ảnh lớn -> thử lại nhỏ hơn
                    try {
                        const page = await pdf.getPage(n); const v1 = page.getViewport({ scale: 1 }); const vp = page.getViewport({ scale: w / v1.width });
                        const canvas = document.createElement('canvas'); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
                        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
                        await pagePut(bookId, n, await canvasToBlob(canvas, quality));
                        canvas.width = canvas.height = 0; page.cleanup(); ok = true; break;
                    } catch (e) { /* thử cỡ nhỏ hơn */ }
                }
                if (!ok) failed.push(n);
            }
            done++; if (onProgress) onProgress(done, total);
        }
        try { pdf.destroy && pdf.destroy(); } catch (e) {}
        return { numPages: total, failed };
    } finally { URL.revokeObjectURL(url); }
}
