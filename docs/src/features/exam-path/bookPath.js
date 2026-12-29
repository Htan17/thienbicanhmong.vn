// ============================================================
// 📚 SÁCH SCAN (PDF) -> ĐẠO LỘ.  Chụp trang -> AI đọc theo batch -> gộp bài -> gắn audio -> chia lộ trình -> Ải.
// Phần lõi nằm ở src/lib/scan/ (scanSchema, scanMerge, studyRoadmap, scanPipeline, scanRuntime). File này chỉ ghép lại cho UI.
// Tiến độ từng batch lưu ở IndexedDB: dừng/mất mạng/hết lượt AI -> chọn lại cùng tệp PDF là TIẾP TỤC, không đọc lại từ đầu.
// ============================================================
import { shortErr } from '../../lib/format.js';
import { mergeScanBatches, attachAudiosToLessons } from '../../lib/scan/scanMerge.js';
import { buildStudyRoadmap, roadmapToNodes } from '../../lib/scan/studyRoadmap.js';
import { SCAN_LIMITS } from '../../lib/scan/scanSchema.js';
import { scanPdfFile, bookIdOfFile } from '../../lib/scan/scanRuntime.js';
import { fillScanLessons } from '../../lib/scan/fillTranslations.js';
import { geminiGenerateContent } from '../../lib/gemini.js';

export const bookIdOf = bookIdOfFile;
export const SCAN_MAX_DAYS = SCAN_LIMITS.maxDays;
export const SCAN_MIN_DAYS = SCAN_LIMITS.minDays;
export const SCAN_PART_LESSONS = 10;   // sách dài hơn ngần này bài -> chia thành nhiều lộ trình, mỗi lộ trình <= 10 bài

// onStatus(text) cập nhật nhãn tiến độ; isCancelled() cho nút Dừng. Ném lỗi (kèm "tiến độ đã được lưu") khi dừng/lỗi giữa chừng.
export const readScannedBook = async ({ file, title, apiKey, onStatus, isCancelled }) => {
    const say = (t) => onStatus && onStatus(t); let last = { donePages: 0, totalPages: 0 };
    if (!apiKey) throw new Error('Đọc sách scan cần API Key Gemini (mục Học Qua Video).');
    say('Đang mở PDF…');
    const r = await scanPdfFile({ file, title, apiKey, isCancelled, onProgress: (p) => { last = p; say(`AI đọc sách: ${p.donePages}/${p.totalPages} trang · ${p.activeLimit} luồng${p.resumedPages ? ' (tiếp tục từ ' + p.resumedPages + ' trang đã lưu)' : ''}\n${p.message}`); } });
    const saved = `Đã đọc ${last.donePages}/${r.numPages} trang và lưu trên máy, bấm lại với cùng tệp PDF để tiếp tục.`;
    if (r.aborted === 'cancelled' || (isCancelled && isCancelled())) throw new Error('Đã dừng. ' + saved);
    if (r.aborted === 'fatal') throw new Error('API Key bị từ chối hoặc bị chặn (' + shortErr((r.fatalError && r.fatalError.message) || '') + '). ' + saved);
    if (r.aborted === 'streak') throw new Error('AI liên tục không đọc được (có thể hết lượt hoặc mạng lỗi). ' + saved + ' Chờ vài phút rồi thử lại.');
    say('Đang gom các batch thành bài học…');
    const mergeReport = {}, merged = mergeScanBatches(r.batchResults, mergeReport);
    if (!merged.length) throw new Error('AI không nhận ra bài học nào trong sách (có thể ảnh quá mờ hoặc sách không có tiêu đề "Bài N"). Thử lại với bản scan rõ hơn.');
    // 🌐 Từ/câu sách không in bản dịch -> AI dịch bổ sung sang tiếng Việt (lỗi ở bước này KHÔNG làm hỏng việc đọc sách; người học vẫn bấm "Dịch nghĩa còn thiếu" trong Khung Tu Luyện được).
    let lessons = merged, translated = { filled: 0, total: 0, errors: [] };
    try { say('Đang dịch nghĩa từ & câu còn thiếu…'); translated = await fillScanLessons(merged, async (prompt) => { const d = await geminiGenerateContent(apiKey, [{ text: prompt }], false, { temperature: 0.2, responseMimeType: 'application/json' }); const c = d && d.candidates && d.candidates[0]; return c && c.content && c.content.parts && c.content.parts[0] ? c.content.parts[0].text : ''; }, { onProgress: (d, n) => say('Đang dịch nghĩa từ & câu còn thiếu… ' + d + '/' + n) }); lessons = translated.lessons; }
    catch (e) { translated = { filled: 0, total: 0, errors: [(e && e.message) || 'lỗi dịch'] }; }
    return { bookId: r.bookId, numPages: r.numPages, failedPages: r.failedPages, lessons, mergeReport, translated: { filled: translated.filled, total: translated.total, failed: translated.errors.length } };
};

// Từ danh sách bài (mergeScanBatches) + audio -> các Ải. days = TỔNG số ngày (gồm ngày Ôn Tập + Boss).
// Trả { nodes, deckItems, lang, days, bookId, pageCount, failedPages, aiFailed, audioReport, warnings }.
export const buildBookPath = ({ lessons, days, difficultyId, bookId, numPages, failedPages, audioFiles = [], autoFlashcard = true }) => {
    const audioReport = {}, withAudio = attachAudiosToLessons(lessons, audioFiles, audioReport);
    const roadmap = buildStudyRoadmap(withAudio, { totalDays: Math.min(days, SCAN_MAX_DAYS), difficulty: difficultyId, autoFlashcard });
    const nodes = roadmapToNodes(roadmap);   // nội dung nặng được tách khỏi hồ sơ ở bước lưu (lib/scan/pathContent.js), không cần cắt bớt ở đây
    return { nodes, deckItems: roadmap.flashcards, lang: 'Tiếng Trung', days: roadmap.totalDays, bookId, pageCount: numPages, failedPages, aiFailed: 0, audioReport, warnings: roadmap.warnings, audioPlanned: audioReport.matched > 0 };
};

// ---------- Chia sách dài thành nhiều lộ trình ----------
// Chia danh sách bài (đã sắp theo số bài) thành k nhóm LIÊN TIẾP, cân đều số bài: 15 bài -> 8+7; 21 bài -> 7+7+7; 10 bài -> 1 nhóm.
// maxPer = số bài tối đa mỗi lộ trình. Sách <= maxPer bài trả về 1 nhóm (không chia). THUẦN HÀM.
export const planBookParts = (lessons, maxPer = SCAN_PART_LESSONS) => {
    const list = Array.isArray(lessons) ? lessons : [], n = list.length; maxPer = Math.max(1, Math.floor(maxPer) || SCAN_PART_LESSONS);
    if (!n) return [];
    const k = Math.ceil(n / maxPer), base = Math.floor(n / k), extra = n % k, out = []; let i = 0;
    for (let g = 0; g < k; g++) { const size = base + (g < extra ? 1 : 0); out.push(list.slice(i, i + size)); i += size; }
    return out;
};
// Tên lộ trình: "HSK 3 · Phần 2/3 (Bài 9-15)"
export const partTitleOf = (title, idx, total, group) => {
    const nos = (group || []).map(l => l.lessonNumber).filter(n => Number.isFinite(n));
    const range = nos.length ? ' (Bài ' + (nos[0] === nos[nos.length - 1] ? nos[0] : nos[0] + '-' + nos[nos.length - 1]) + ')' : '';
    return total > 1 ? title + ' · Phần ' + (idx + 1) + '/' + total + range : title;
};
