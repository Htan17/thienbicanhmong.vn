// ============================================================
// ⚙️ ĐIỀU PHỐI ĐỌC SÁCH: chia batch + concurrency pool (tự giảm luồng khi 429) + lưu/tiếp tục theo từng batch.
// Toàn bộ I/O (chụp trang, gọi AI, kho lưu) được TIÊM từ ngoài -> chạy & test được trong Node, không cần trình duyệt/Gemini.
//
//   planBatches(numPages, donePages, size)   chia các trang CHƯA đọc thành batch (chỉ gom trang liền nhau)
//   runPool(items, worker, opts)             pool song song: lỗi 429 -> giảm luồng + chờ lũy tiến; ổn lại -> tăng luồng trở lại
//   runScanPipeline(opts)                    render -> gọi AI -> parse -> LƯU TỪNG BATCH; chạy lại là bỏ qua batch đã lưu
// ============================================================
import { SCAN_LIMITS, buildBatchPrompt, parseBatchJson, formatPageRange } from './scanSchema.js';

export const isRateLimitError = (e) => !!e && (e.kind === 'quota' || /\b429\b|quota|rate.?limit|resource_exhausted|hết lượt/i.test(String(e.message || '')));
export const isFatalError = (e) => !!e && (e.fatal === true || e.kind === 'invalid');   // Key sai/bị chặn: thử tiếp cũng vô ích

const cancellableSleep = (ms, isCancelled) => new Promise(res => { const t0 = Date.now(); const tick = () => (isCancelled() || Date.now() - t0 >= ms) ? res() : setTimeout(tick, Math.min(250, ms)); tick(); });

// ---------- Chia batch ----------
/** Các trang chưa đọc -> mảng batch (mỗi batch tối đa `size` trang LIỀN NHAU, nên pageRange luôn là "a-b"). */
export function planBatches(numPages, donePages, size = SCAN_LIMITS.pagesPerBatch) {
    const done = donePages instanceof Set ? donePages : new Set(donePages || []), out = []; let cur = [];
    for (let p = 1; p <= numPages; p++) {
        if (done.has(p)) { if (cur.length) { out.push(cur); cur = []; } continue; }
        cur.push(p); if (cur.length >= size) { out.push(cur); cur = []; }
    }
    if (cur.length) out.push(cur);
    return out;
}

// ---------- Pool ----------
/**
 * Chạy worker(item, index, attempt) cho từng item với tối đa `concurrency` luồng.
 *  - Lỗi 429/hết lượt: giảm 1 luồng (tối thiểu 1), chờ lũy tiến (baseDelay*2^n, có jitter) rồi thử lại item đó; sau `recoverAfter` batch thành công liên tiếp tăng luồng lại.
 *  - Lỗi khác: thử lại tới maxAttempts, quá thì đánh dấu 'failed' và chạy tiếp các item còn lại.
 *  - Lỗi fatal (Key sai) hoặc thất bại liên tiếp >= maxConsecutiveFailures: dừng toàn bộ (aborted = 'fatal' | 'streak').
 *  - isCancelled() = true: không nhận thêm item mới, đợi luồng đang chạy xong (aborted = 'cancelled').
 * @returns {Promise<{results:Array<{status:'ok'|'failed'|'cancelled',value?:any,error?:Error}>, aborted:null|string, fatalError:Error|null, minLimit:number}>}
 */
export function runPool(items, worker, opts = {}) {
    const { concurrency = SCAN_LIMITS.concurrency, maxAttempts = SCAN_LIMITS.maxAttempts, maxConsecutiveFailures = SCAN_LIMITS.maxConsecutiveFailures,
        baseDelay = 4000, maxDelay = 60000, recoverAfter = 6, isCancelled = () => false, sleep = cancellableSleep, rnd = Math.random, onEvent = () => {} } = opts;
    const target = Math.max(1, Math.floor(concurrency)), results = new Array(items.length);
    const queue = items.map((it, i) => ({ it, i, attempt: 0 }));
    let limit = target, active = 0, okStreak = 0, failStreak = 0, aborted = null, fatalError = null, minLimit = target;
    return new Promise((resolve) => {
        const stop = () => aborted !== null || isCancelled();
        const finish = () => { queue.splice(0).forEach(j => { results[j.i] = { status: 'cancelled' }; }); resolve({ results, aborted: aborted || (isCancelled() ? 'cancelled' : null), fatalError, minLimit }); };
        const pump = () => {
            while (!stop() && active < limit && queue.length) run(queue.shift());
            if (active === 0 && (stop() || !queue.length)) finish();
        };
        const run = (job) => {
            active++;
            Promise.resolve().then(() => worker(job.it, job.i, job.attempt)).then((value) => {
                results[job.i] = { status: 'ok', value }; failStreak = 0;
                if (++okStreak >= recoverAfter && limit < target) { limit++; okStreak = 0; onEvent({ type: 'recover', limit }); }
            }, async (error) => {
                okStreak = 0; job.attempt++;
                if (isFatalError(error)) { aborted = 'fatal'; fatalError = error; results[job.i] = { status: 'failed', error }; return; }
                const limited = isRateLimitError(error);
                if (limited && limit > 1) { limit--; minLimit = Math.min(minLimit, limit); onEvent({ type: 'throttle', limit }); }
                if (job.attempt >= maxAttempts || stop()) {
                    results[job.i] = { status: 'failed', error };
                    if (++failStreak >= maxConsecutiveFailures) { aborted = 'streak'; fatalError = error; }
                    return;
                }
                const delay = Math.min(maxDelay, baseDelay * Math.pow(2, job.attempt - 1)) * (0.75 + 0.5 * rnd());
                onEvent({ type: 'retry', index: job.i, attempt: job.attempt, delay, rateLimited: limited });
                await sleep(limited ? delay : Math.min(delay, 2000), isCancelled);
                queue.unshift(job);   // thử lại đúng item này trước tiên
            }).finally(() => { active--; pump(); });
        };
        pump();
    });
}

// ---------- Pipeline ----------
/**
 * @param {object} o
 * @param {number} o.numPages               tổng số trang cần đọc
 * @param {string} [o.bookTitle]
 * @param {{loadBatches:()=>Promise<Array<{pages:number[],data:object}>>, saveBatch:(rec:{pages:number[],data:object})=>Promise<void>}} o.store  kho tiến độ (resume)
 * @param {(pages:number[])=>Promise<Array<{page:number,base64:string}>>} o.renderPages  chụp trang -> JPEG base64 (trang lỗi: bỏ khỏi mảng)
 * @param {(parts:object[], pages:number[])=>Promise<string>} o.callModel  gửi parts (text + inline_data) tới Gemini, trả text JSON
 * @param {object} [o.config]  ghi đè SCAN_LIMITS (pagesPerBatch, concurrency, maxAttempts...)
 * @param {()=>boolean} [o.isCancelled]  nút DỪNG
 * @param {(p:object)=>void} [o.onProgress]  { donePages, totalPages, resumedPages, activeLimit, message }
 * @returns {Promise<{batchResults:object[], failedPages:number[], resumedPages:number, aborted:null|string, fatalError:Error|null}>}
 */
export async function runScanPipeline({ numPages, bookTitle = '', store, renderPages, callModel, config = {}, isCancelled = () => false, onProgress = () => {}, sleep, rnd }) {
    const cfg = { ...SCAN_LIMITS, ...config };
    const saved = (await store.loadBatches()).filter(r => r && Array.isArray(r.pages) && r.data);
    const donePages = new Set(saved.flatMap(r => r.pages).filter(p => p >= 1 && p <= numPages));
    const resumedPages = donePages.size, batches = planBatches(numPages, donePages, cfg.pagesPerBatch);
    const failed = new Set(), fresh = [], cache = new Map();   // cache: ảnh đã chụp của batch đang đọc (thử lại không phải chụp lại)
    let activeLimit = cfg.concurrency;
    const report = (message) => onProgress({ donePages: donePages.size, totalPages: numPages, resumedPages, activeLimit, message });
    report(resumedPages ? `Tiếp tục: đã có ${resumedPages}/${numPages} trang từ lần đọc trước.` : 'Bắt đầu đọc sách…');

    // Đọc 1 nhóm trang liền nhau. JSON hỏng/cắt cụt -> chia đôi nhóm rồi đọc từng nửa (mỗi nửa được lưu thành batch riêng).
    const readGroup = async (pages) => {
        const todo = pages.filter(p => !donePages.has(p));   // thử lại sau khi 1 nửa đã lưu xong -> chỉ đọc phần còn thiếu
        if (todo.length !== pages.length) return todo.length ? readGroup(todo) : undefined;
        const key = pages.join(',');
        try {
            if (!cache.has(key)) cache.set(key, await renderPages(pages));
            const imgs = cache.get(key), got = new Set(imgs.map(x => x.page));
            pages.filter(p => !got.has(p)).forEach(p => failed.add(p));   // trang không chụp được: ghi nhận, đọc lại ở lần chạy sau
            if (!imgs.length) throw Object.assign(new Error('Không chụp được trang ' + pages.join(', ')), { kind: 'render' });
            const parts = [{ text: buildBatchPrompt(imgs.map(x => x.page), bookTitle) }];
            imgs.forEach(x => parts.push({ text: 'TRANG ' + x.page + ':' }, { inline_data: { mime_type: 'image/jpeg', data: x.base64 } }));
            const data = parseBatchJson(await callModel(parts, imgs.map(x => x.page)));
            const ok = imgs.map(x => x.page);
            data.pageRange = formatPageRange(ok);
            await store.saveBatch({ pages: ok, data, savedAt: Date.now() });   // LƯU NGAY: dừng/mất mạng cũng không mất batch này
            ok.forEach(p => { donePages.add(p); failed.delete(p); }); fresh.push(data); cache.delete(key);
            report(`Đã đọc ${donePages.size}/${numPages} trang (trang ${data.pageRange}).`);
        } catch (e) {
            if (e && e.kind === 'json' && pages.length > 1) {
                const mid = Math.ceil(pages.length / 2), a = pages.slice(0, mid), b = pages.slice(mid), imgs = cache.get(key) || [];
                if (imgs.length) { cache.set(a.join(','), imgs.filter(x => a.includes(x.page))); cache.set(b.join(','), imgs.filter(x => b.includes(x.page))); }
                cache.delete(key);
                report(`JSON của batch ${formatPageRange(pages)} bị lỗi, chia nhỏ để đọc lại…`);
                await readGroup(a); await readGroup(b); return;
            }
            throw e;
        }
    };

    const pool = await runPool(batches, (pages) => readGroup(pages), {
        concurrency: cfg.concurrency, maxAttempts: cfg.maxAttempts, maxConsecutiveFailures: cfg.maxConsecutiveFailures, isCancelled, sleep, rnd,
        onEvent: (ev) => {
            if (ev.limit) activeLimit = ev.limit;
            if (ev.type === 'throttle') report(`Gemini giới hạn tốc độ (429): giảm còn ${ev.limit} luồng song song…`);
            else if (ev.type === 'retry') report(`Thử lại batch ${ev.index + 1} (lần ${ev.attempt + 1}${ev.rateLimited ? ', chờ hạn mức' : ''})…`);
        }
    });
    cache.clear();
    pool.results.forEach((r, i) => { if (r && r.status === 'failed') batches[i].forEach(p => { if (!donePages.has(p)) failed.add(p); }); });
    return { batchResults: [...saved.map(r => r.data), ...fresh], failedPages: [...failed].filter(p => !donePages.has(p)).sort((a, b) => a - b), resumedPages, aborted: pool.aborted, fatalError: pool.fatalError, minLimit: pool.minLimit };
}
