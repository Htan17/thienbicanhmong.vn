// ============================================================
// 📚 SÁCH SCAN (PDF) -> ĐẠO LỘ.  Chụp trang -> AI đọc từng cụm trang -> gom Bài -> chia ngày -> Ải.
// Mọi kết quả trung gian lưu ở IndexedDB (bookStore) nên: dừng/mất mạng/hết lượt AI -> bấm lại cùng tệp là TIẾP TỤC, không đọc lại từ đầu.
// ============================================================
import { geminiGenerateContent } from '../../lib/gemini.js';
import { getExamDifficulty } from '../../config/gameData.js';
import { buildTextbookNodes, estimateBytes, TEXTBOOK_LIMITS } from '../../lib/textbook.js';
import { BOOK_LIMITS, fileFingerprint, buildPagesPrompt, parsePagesJson, mergeLessons, lessonsToDays, buildBookDays, bookDeckItems } from '../../lib/bookOcr.js';
import { pageGet, ocrPut, ocrAll } from '../../lib/bookStore.js';
import { renderPdfToStore } from '../../lib/pdfPages.js';

const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được ảnh trang')); r.readAsDataURL(blob); });
export const bookIdOf = (file) => fileFingerprint(file.name, file.size, file.lastModified);

// onStatus(text) cập nhật nhãn tiến độ; isCancelled() cho nút Dừng. Ném lỗi có kèm "tiến độ đã được lưu" khi dừng giữa chừng.
export const readScannedBook = async ({ file, title, apiKey, onStatus, isCancelled }) => {
    const bookId = bookIdOf(file), say = (t) => onStatus && onStatus(t);
    say('Đang chụp các trang sách…');
    const rendered = await renderPdfToStore(file, bookId, { isCancelled, onProgress: (d, t) => say(`Đang chụp trang sách ${d}/${t}…`) });
    if (isCancelled && isCancelled()) throw new Error('Đã dừng. Ảnh trang và kết quả đã đọc được lưu trên máy, bấm lại với cùng tệp PDF để tiếp tục.');
    if (!apiKey) throw new Error('Đọc sách scan cần API Key Gemini (mục Học Qua Video).');
    const have = await ocrAll(bookId);
    const todo = []; for (let n = 1; n <= rendered.numPages; n++) if (!have[n] && !rendered.failed.includes(n)) todo.push(n);
    let done = rendered.numPages - rendered.failed.length - todo.length, failStreak = 0; const failedPages = [...rendered.failed];
    for (let i = 0; i < todo.length; i += BOOK_LIMITS.pagesPerCall) {
        if (isCancelled && isCancelled()) throw new Error('Đã dừng. Đã đọc ' + done + '/' + rendered.numPages + ' trang và lưu trên máy, bấm lại với cùng tệp PDF để tiếp tục.');
        const group = todo.slice(i, i + BOOK_LIMITS.pagesPerCall);
        say(`AI đang đọc trang ${group[0]}–${group[group.length - 1]} (đã xong ${done}/${rendered.numPages})…`);
        let results = null;
        for (let attempt = 0; attempt < 2 && !results; attempt++) {
            try {
                const parts = [{ text: buildPagesPrompt(group, title) }];
                for (const n of group) { const blob = await pageGet(bookId, n); if (!blob) throw new Error('Thiếu ảnh trang ' + n); parts.push({ text: 'TRANG ' + n + ':' }, { inline_data: { mime_type: 'image/jpeg', data: await blobToBase64(blob) } }); }
                const data = await geminiGenerateContent(apiKey, parts, false, { responseMimeType: 'application/json', maxOutputTokens: 16384 });
                results = parsePagesJson((data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''), group);
            } catch (e) { results = null; }
        }
        if (results && results.length) { for (const r of results) await ocrPut(bookId, r.page, r); done += results.length; failStreak = 0; group.filter(n => !results.some(r => r.page === n)).forEach(n => failedPages.push(n)); }
        else { failedPages.push(...group); if (++failStreak >= 3) throw new Error('AI liên tục không đọc được (có thể hết lượt/Key lỗi). Đã đọc ' + done + '/' + rendered.numPages + ' trang và lưu trên máy: chờ ít phút rồi bấm lại với cùng tệp PDF để tiếp tục.'); }
    }
    say('Đang gom các trang thành bài học…');
    const lessons = mergeLessons(Object.values(await ocrAll(bookId)));
    if (!lessons.length) throw new Error('AI không nhận ra bài học nào trong sách (có thể ảnh quá mờ hoặc sách không có tiêu đề "Bài N"). Thử lại với bản scan rõ hơn.');
    return { bookId, numPages: rendered.numPages, failedPages: [...new Set(failedPages)], lessons };
};

// Từ danh sách Bài -> các Ải. Trả { nodes, deckItems, lang, days, bookId, pageCount, failedPages }.
export const buildBookPath = ({ lessons, days, difficultyId, bookId, numPages, failedPages }) => {
    const diff = getExamDifficulty(difficultyId), qCount = Math.max(5, diff.qPerDay);
    const dayData = lessonsToDays(lessons, Math.min(days, TEXTBOOK_LIMITS.maxDays));
    let nodes = buildTextbookNodes(buildBookDays(dayData, qCount), diff);
    if (estimateBytes(nodes) > TEXTBOOK_LIMITS.maxPathBytes) { // quá nặng cho hồ sơ -> bỏ phiên âm câu, rồi bỏ ngữ pháp chi tiết (câu hỏi/từ vựng giữ nguyên)
        nodes = nodes.map(n => n.lesson ? { ...n, lesson: { ...n.lesson, sentences: (n.lesson.sentences || []).map(s => ({ ...s, pinyin: '' })) } } : n);
        if (estimateBytes(nodes) > TEXTBOOK_LIMITS.maxPathBytes) nodes = nodes.map(n => { if (!n.lesson) return n; const { gram, ...rest } = n.lesson; return { ...n, lesson: rest }; });
        if (estimateBytes(nodes) > TEXTBOOK_LIMITS.maxPathBytes) throw new Error('Sách quá dài so với giới hạn dữ liệu hồ sơ. Hãy giảm số ngày hoặc chia sách thành nhiều Đạo Lộ.');
    }
    return { nodes, deckItems: bookDeckItems(dayData), lang: 'Tiếng Trung', days: dayData.length, bookId, pageCount: numPages, failedPages, aiFailed: 0 };
};
