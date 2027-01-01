import { sanitizeAiMathText } from '../../lib/helpers.js';

// 🆕 Chuyển JSON câu hỏi (do AI trả về) thành các dòng văn bản theo đúng định dạng
// "Câu.../A.../Đáp án:" mà parseRawQuizText() hiểu — dùng chung cho cả quét ảnh (OCR)
// VÀ phân tích Ngọc Giản (.txt/.docx), tránh lặp code 2 nơi.
// AI có lúc trả đáp án dạng "C", "2", "A,C" thay vì số: quy hết về chỉ số; không hiểu thì bỏ (không đoán là A).
const answerIndexes = (c, n) => [].concat(c ?? []).flatMap(v => String(v).split(/[,;\s]+/)).map(s => (/^\d+$/.test(s) ? +s : /^[A-F]$/i.test(s) ? s.toUpperCase().charCodeAt(0) - 65 : -1)).filter(i => i >= 0 && i < n);

export const quizJsonToLines = (questions) => {
    const lines = [];
    questions.forEach((qq, i) => {
        lines.push(`Câu ${i + 1}: ${sanitizeAiMathText(qq.q)}`);
        if (qq.type === 'numeric') {
            lines.push(`Đáp án: ${qq.c}`);
        } else {
            (qq.o || []).forEach((opt, oi) => lines.push(`${String.fromCharCode(65 + oi)}. ${sanitizeAiMathText(opt)}`));
            const idx = answerIndexes(qq.c, (qq.o || []).length);
            if (idx.length) lines.push(`Đáp án: ${(qq.type === 'multi' ? idx : idx.slice(0, 1)).map(i => String.fromCharCode(65 + i)).join(',')}`);
        }
    });
    return lines;
};

// 🆕 Bóc JSON ra khỏi phản hồi thô của Gemini (lỡ có kèm ```json hay chữ thừa)
export const parseAiQuizJson = (rawResp) => {
    let raw = (rawResp || '').replace(/```json/gi, '').replace(/```/g, '').trim();
    const s = raw.indexOf('{'), en = raw.lastIndexOf('}');
    if (s !== -1 && en !== -1) raw = raw.substring(s, en + 1);
    return JSON.parse(raw);
};
