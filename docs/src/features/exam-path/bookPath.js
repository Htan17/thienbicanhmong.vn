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

export const bookIdOf = bookIdOfFile;
export const SCAN_MAX_DAYS = SCAN_LIMITS.maxDays;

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
    const mergeReport = {}, lessons = mergeScanBatches(r.batchResults, mergeReport);
    if (!lessons.length) throw new Error('AI không nhận ra bài học nào trong sách (có thể ảnh quá mờ hoặc sách không có tiêu đề "Bài N"). Thử lại với bản scan rõ hơn.');
    return { bookId: r.bookId, numPages: r.numPages, failedPages: r.failedPages, lessons, mergeReport };
};

// Từ danh sách bài (mergeScanBatches) + audio -> các Ải. days = TỔNG số ngày (gồm ngày Ôn Tập + Boss).
// Trả { nodes, deckItems, lang, days, bookId, pageCount, failedPages, aiFailed, audioReport, warnings }.
export const buildBookPath = ({ lessons, days, difficultyId, bookId, numPages, failedPages, audioFiles = [], autoFlashcard = true }) => {
    const audioReport = {}, withAudio = attachAudiosToLessons(lessons, audioFiles, audioReport);
    const roadmap = buildStudyRoadmap(withAudio, { totalDays: Math.min(days, SCAN_MAX_DAYS), difficulty: difficultyId, autoFlashcard });
    const nodes = roadmapToNodes(roadmap);   // nội dung nặng được tách khỏi hồ sơ ở bước lưu (lib/scan/pathContent.js), không cần cắt bớt ở đây
    return { nodes, deckItems: roadmap.flashcards, lang: 'Tiếng Trung', days: roadmap.totalDays, bookId, pageCount: numPages, failedPages, aiFailed: 0, audioReport, warnings: roadmap.warnings, audioPlanned: audioReport.matched > 0 };
};
