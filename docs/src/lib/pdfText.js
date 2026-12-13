// ============================================================
// 📄 ĐỌC CHỮ TỪ PDF GIÁO TRÌNH (chạy tại máy người dùng, không gửi tệp đi đâu trừ khi là PDF scan và người dùng có API Key Gemini).
// Phần THUẦN (joinPdfItems, isLikelyScanned) test được ở pdfText.test.mjs. Phần tải pdf.js chỉ chạy trên trình duyệt.
// ============================================================
// Gần như không giới hạn dung lượng (đọc từng trang, trần thực tế là bộ nhớ máy); chỉ giới hạn số chữ đưa vào 1 Đạo Lộ.
export const PDF_LIMITS = Object.freeze({ maxFileBytes: 1024 * 1024 * 1024, maxPages: 3000, ocrBatchPages: 4, minTextChars: 200 });   // PDF scan: AI đọc từng đợt 4 trang (ảnh nhỏ) nên KHÔNG bị giới hạn dung lượng tệp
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

// Mở PDF MỘT lần rồi dùng lại cho nhiều thao tác (pdf.js "chuyển" bộ nhớ của ArrayBuffer sang worker nên không thể mở lại cùng 1 buffer).
export async function openPdf(arrayBuffer) { const lib = await loadPdfJs(); return lib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise; }
const isPdfDoc = (x) => !!x && typeof x.getPage === 'function';

// Ảnh trang sách (JPEG) để học song song với từ vựng. Trả Blob.
export async function renderPageJpeg(pdf, pageNo, { maxWidth = 1000, quality = 0.66 } = {}) {
    const page = await pdf.getPage(pageNo); const v0 = page.getViewport({ scale: 1 });
    const scale = Math.min(2.2, Math.max(0.5, maxWidth / (v0.width || maxWidth)));
    const vp = page.getViewport({ scale }); const cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
    const ctx = cv.getContext('2d', { alpha: false }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', quality)); cv.width = cv.height = 0; try { page.cleanup && page.cleanup(); } catch (e) {}
    if (!blob) throw new Error('Không dựng được ảnh trang ' + pageNo);
    return blob;
}
const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được ảnh trang')); r.readAsDataURL(blob); });

// Trả { text, pageTexts, pages, truncated }. pageTexts[i] = chữ của trang i+1. onPageImage(n, blob) (tuỳ chọn) nhận ảnh từng trang để lưu.
export async function extractPdfText(src, { maxChars = 300000, maxPages = PDF_LIMITS.maxPages, onProgress, onPageImage, shouldStop } = {}) {
    const own = !isPdfDoc(src); const pdf = own ? await openPdf(src) : src;   // src: ArrayBuffer hoặc PDF đã mở bằng openPdf()
    const total = Math.min(pdf.numPages, maxPages); const out = []; let len = 0, truncated = pdf.numPages > maxPages;
    for (let p = 1; p <= total; p++) {
        if (shouldStop && shouldStop()) { truncated = true; break; }
        const page = await pdf.getPage(p); const tc = await page.getTextContent();
        const t = joinPdfItems(tc.items); out.push(t); len += t.length + 2;
        if (onPageImage) { try { onPageImage(p, await renderPageJpeg(pdf, p)); } catch (e) { /* ảnh trang lỗi thì bỏ qua, vẫn có chữ */ } }
        if (onProgress) onProgress(p, total);
        if (len > maxChars) { truncated = true; break; }
    }
    if (own) { try { pdf.destroy && pdf.destroy(); } catch (e) {} }
    return { text: out.join('\n\n'), pageTexts: out, pages: pdf.numPages, truncated };
}

// ---------- PDF SCAN: AI đọc từng đợt vài trang (mỗi đợt chỉ vài trăm KB ảnh) → không bị giới hạn dung lượng tệp ----------
export const OCR_PAGE_MARK = (n) => '<<<TRANG ' + n + '>>>';
export const buildOcrPrompt = (firstPage, count) => 'Các ảnh dưới đây là ' + count + ' trang liên tiếp của một giáo trình (ngoại ngữ). Với MỖI ảnh theo đúng thứ tự, in một dòng ' + OCR_PAGE_MARK('N') + ' (N = số trang, ảnh đầu tiên là trang ' + firstPage + ') rồi chép lại TOÀN BỘ chữ trên trang đó, giữ nguyên thứ tự đọc và các đầu mục bài (ví dụ 第1课, Bài 1, Lesson 1), kèm cả phiên âm/ghi chú nếu có. Chỉ trả văn bản thuần, không thêm lời dẫn, không dịch, không bỏ trang nào.';
// Tách phản hồi OCR theo dấu <<<TRANG N>>>; thiếu dấu thì dồn toàn bộ vào trang đầu của đợt.
export function splitOcrByPage(text, firstPage, count) {
    const out = Array.from({ length: Math.max(1, count) }, () => ''); const t = String(text || '');
    const re = /<<<\s*TRANG\s*(\d+)\s*>>>/gi; const marks = []; let m;
    while ((m = re.exec(t))) marks.push({ n: parseInt(m[1], 10), at: m.index, end: re.lastIndex });
    if (!marks.length) { out[0] = t.trim(); return out; }
    if (marks[0].at > 0 && t.slice(0, marks[0].at).trim()) out[0] = t.slice(0, marks[0].at).trim();
    marks.forEach((mk, i) => { const idx = Math.min(out.length - 1, Math.max(0, mk.n - firstPage)); const body = t.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : t.length).trim(); out[idx] = out[idx] ? out[idx] + '\n' + body : body; });
    return out;
}
// ocrBatch(images:[{mime,data}], firstPage, count) → Promise<string> (phản hồi AI). Trả { text, pageTexts, pages, truncated }.
export async function ocrPdfPages(src, ocrBatch, { batch = PDF_LIMITS.ocrBatchPages, maxChars = 300000, maxPages = PDF_LIMITS.maxPages, onProgress, onPageImage, shouldStop } = {}) {
    const own = !isPdfDoc(src); const pdf = own ? await openPdf(src) : src;
    const total = Math.min(pdf.numPages, maxPages); const pageTexts = []; let len = 0, truncated = pdf.numPages > maxPages;
    for (let start = 1; start <= total; start += batch) {
        if (shouldStop && shouldStop()) { truncated = true; break; }
        const n = Math.min(batch, total - start + 1); const imgs = [];
        for (let k = 0; k < n; k++) { const blob = await renderPageJpeg(pdf, start + k, { maxWidth: 1100, quality: 0.72 }); if (onPageImage) { try { onPageImage(start + k, blob); } catch (e) {} } imgs.push({ mime: 'image/jpeg', data: await blobToBase64(blob) }); }
        const resp = await ocrBatch(imgs, start, n); const parts = splitOcrByPage(resp, start, n);
        parts.forEach(p => { pageTexts.push(p); len += p.length + 2; });
        if (onProgress) onProgress(Math.min(total, start + n - 1), total);
        if (len > maxChars) { truncated = true; break; }
    }
    if (own) { try { pdf.destroy && pdf.destroy(); } catch (e) {} }
    return { text: pageTexts.join('\n\n'), pageTexts, pages: pdf.numPages, truncated };
}

// ---------- Ghép TRANG ↔ NGÀY HỌC ----------
// pageTexts: chữ từng trang (đã cleanText); partTexts: chữ từng ngày (các lát liên tiếp của cùng văn bản). So theo số ký tự KHÔNG tính khoảng trắng
// (cleanText/trim đổi khoảng trắng nên không so theo vị trí thô). Trả [[từTrang,đếnTrang]] (1-based) cho mỗi ngày, hoặc null nếu không có trang.
export function pageRangesForParts(pageTexts, partTexts) {
    const len = (s) => String(s || '').replace(/\s+/g, '').length;
    const pc = []; let acc = 0; (pageTexts || []).forEach(t => { acc += len(t); pc.push(acc); });
    if (!pc.length || acc === 0) return null;
    const pageAt = (pos) => { for (let i = 0; i < pc.length; i++) if (pos < pc[i]) return i + 1; return pc.length; };
    const out = []; let a = 0;
    (partTexts || []).forEach(t => { const l = len(t); const b = a + Math.max(1, l); const from = pageAt(a), to = Math.max(from, pageAt(b - 1)); out.push([from, to]); a += l; });
    return out;
}
