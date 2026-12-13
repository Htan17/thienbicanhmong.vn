// ============================================================
// 🌐 KEO NỐI TRÌNH DUYỆT: pdf.js (canvas) + Gemini + IndexedDB -> đưa vào runScanPipeline.
//   renderPageJpeg()    1 trang -> JPEG base64 (canvas nền trắng alpha:false, scale động ~1100-1300px, giải phóng canvas ngay)
//   callGeminiBatch()   gửi ảnh + systemInstruction + responseSchema + thinkingBudget 0 -> text JSON
//   scanPdfFile()       cả cuốn: chụp theo batch -> AI (pool 3 luồng) -> lưu từng batch -> trả batchResults (bấm lại cùng tệp = tiếp tục)
// ============================================================
import { loadPdfJs } from '../pdfText.js';
import { geminiGenerateContent } from '../gemini.js';
import { fileFingerprint } from '../bookOcr.js';
import { pageGet, pagePut, pagesStored, batchPut, batchAll, ocrAll } from '../bookStore.js';
import { SCAN_LIMITS, SYSTEM_INSTRUCTION, buildGenerationConfig, computeRenderScale, legacyPageToBatch } from './scanSchema.js';
import { runScanPipeline } from './scanPipeline.js';

export const bookIdOfFile = (file) => fileFingerprint(file.name, file.size, file.lastModified);

const base64ToBlob = (b64, type) => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Blob([u8], { type }); };
const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được ảnh trang')); r.readAsDataURL(blob); });

/**
 * Chụp 1 trang PDF -> { page, base64 } (JPEG). Canvas nền trắng (alpha:false), scale tính theo khổ trang để chiều ngang ~1100-1300px.
 * Canvas được thu về 0x0 ngay sau khi lấy base64 để trả bộ nhớ (máy yếu/điện thoại không bị đầy RAM khi đọc 200+ trang).
 * Máy hết bộ nhớ ở ảnh lớn -> tự thử lại ở cỡ 70%.
 */
export async function renderPageJpeg(pdf, pageNo, cfg = SCAN_LIMITS) {
    let lastErr = null;
    for (const shrink of [1, 0.7]) {
        let canvas = null, page = null;
        try {
            page = await pdf.getPage(pageNo);
            const v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: computeRenderScale(v1.width, v1.height, cfg) * shrink });
            canvas = document.createElement('canvas'); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
            const ctx = canvas.getContext('2d', { alpha: false });
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);   // alpha:false mà không tô trắng thì nền sẽ đen
            await page.render({ canvasContext: ctx, viewport: vp, background: 'rgb(255,255,255)' }).promise;
            const base64 = canvas.toDataURL('image/jpeg', cfg.jpegQuality).split(',')[1] || '';
            if (!base64) throw new Error('Canvas trống');
            return { page: pageNo, base64 };
        } catch (e) { lastErr = e; }
        finally { if (canvas) { canvas.width = 0; canvas.height = 0; } if (page && page.cleanup) page.cleanup(); }
    }
    throw lastErr || new Error('Không chụp được trang ' + pageNo);
}

/**
 * Gọi Gemini cho 1 batch. Dùng bể Key + model dự phòng sẵn có (GeminiPool), ưu tiên gemini-2.5-flash.
 * Trả text JSON; ném lỗi kind='json' khi bị cắt cụt (MAX_TOKENS) hoặc rỗng, để pipeline chia nhỏ batch.
 */
export async function callGeminiBatch(apiKey, parts) {
    const data = await geminiGenerateContent(apiKey, parts, false, null, { systemInstruction: SYSTEM_INSTRUCTION, preferModel: SCAN_LIMITS.model, genConfigFor: buildGenerationConfig });
    const cand = data && data.candidates && data.candidates[0];
    const text = ((cand && cand.content && cand.content.parts) || []).map(p => p.text || '').join('');
    if (!cand || !text) { const why = (data && data.promptFeedback && data.promptFeedback.blockReason) || (cand && cand.finishReason) || 'rỗng'; throw Object.assign(new Error('AI không trả nội dung (' + why + ')'), { kind: 'json' }); }
    if (cand.finishReason === 'MAX_TOKENS') throw Object.assign(new Error('Phản hồi AI bị cắt cụt (MAX_TOKENS)'), { kind: 'json' });
    return text;
}

/**
 * Đọc cả cuốn PDF scan. Tiến độ lưu theo TỪNG BATCH vào IndexedDB, nên:
 *  - bấm DỪNG (isCancelled) rồi chọn lại cùng tệp -> chỉ đọc các trang chưa có;
 *  - ảnh từng trang cũng được lưu (pagePut) cho Khung Tu Luyện xem lại trang sách.
 * @returns {Promise<{bookId:string, numPages:number, batchResults:object[], failedPages:number[], aborted:null|string, fatalError:Error|null, resumedPages:number}>}
 */
export async function scanPdfFile({ file, title, apiKey, config = {}, onProgress = () => {}, isCancelled = () => false }) {
    const cfg = { ...SCAN_LIMITS, ...config }, bookId = bookIdOfFile(file), lib = await loadPdfJs(), url = URL.createObjectURL(file);   // blob URL: không nhân đôi 90+ MB vào RAM
    let pdf = null;
    try {
        pdf = await lib.getDocument({ url }).promise;
        const numPages = Math.min(pdf.numPages, cfg.maxPages);
        // Chụp 1 batch: trang đã có ảnh trên máy thì dùng lại (không chụp lại), còn lại chụp mới + lưu ảnh cho Khung Tu Luyện.
        const renderPages = async (pages) => {
            const out = [];
            for (const n of pages) {
                try {
                    const blob = await pageGet(bookId, n);
                    if (blob) { out.push({ page: n, base64: await blobToBase64(blob) }); continue; }
                    const r = await renderPageJpeg(pdf, n, cfg); await pagePut(bookId, n, base64ToBlob(r.base64, 'image/jpeg')); out.push(r);
                } catch (e) { /* trang lỗi: pipeline ghi vào failedPages */ }
            }
            return out;
        };
        // Nhập kết quả đọc của BẢN CŨ (nếu có) để không phải đọc lại/không tốn lượt AI: chỉ làm khi kho batch còn trống.
        try { if (!(await batchAll(bookId)).length) { const old = await ocrAll(bookId); for (const [n, r] of Object.entries(old)) if (r && !r.failed) await batchPut(bookId, { pages: [Number(n)], data: legacyPageToBatch(r), savedAt: Date.now(), migrated: true }); } } catch (e) { /* không nhập được -> đọc lại bình thường */ }
        const res = await runScanPipeline({
            numPages, bookTitle: title, config: cfg, isCancelled, onProgress,
            store: { loadBatches: () => batchAll(bookId), saveBatch: (rec) => batchPut(bookId, rec) },
            renderPages, callModel: (parts) => callGeminiBatch(apiKey, parts)
        });
        // Bù ảnh trang còn thiếu (vd batch đã đọc nhưng ảnh bị xoá) để Khung Tu Luyện luôn có ảnh - không tốn lượt AI.
        if (!res.aborted && !isCancelled()) {
            const have = await pagesStored(bookId);
            for (let n = 1; n <= numPages && !isCancelled(); n++) if (!have.has(n)) { try { const r = await renderPageJpeg(pdf, n, cfg); await pagePut(bookId, n, base64ToBlob(r.base64, 'image/jpeg')); } catch (e) {} }
        }
        return { bookId, numPages, ...res };
    } finally { try { if (pdf && pdf.destroy) pdf.destroy(); } catch (e) {} URL.revokeObjectURL(url); }
}
