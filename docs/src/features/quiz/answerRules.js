// Luật chấm thuần (không React) dùng chung cho Ải Bí Tịch và Ải ôn từ vựng video.
import { parseNumber } from '../../quiz-v2/questionTypes.js';

// Số lần chọn sai trên 1 câu một-đáp-án thì tự chốt là SAI: tối đa 2, và luôn chốt trước khi chỉ còn
// lại mỗi đáp án đúng (câu 2 lựa chọn: sai 1 lần là chốt).
export const wrongLimit = (optionCount) => Math.max(1, Math.min(2, (Number(optionCount) || 0) - 1));

const NUM = '[+-]?(?:\\d+(?:[.,]\\d*)?|[.,]\\d+)';
const WORD = '[\\p{L}\\p{M}]+';
// Đơn vị đi sau con số: "cm", "cm²", "cm^2", "%", "°C", "km/h", "m/s2", "triệu đồng". Không cho thêm số hay phép tính đứng riêng.
const UNIT = `[\\p{L}%‰°$€¥₫][\\p{L}\\p{M}%‰°·]*(?:\\^?[23²³])?(?:\\s*/\\s*${WORD}(?:\\^?[23²³])?)?(?:\\s+${WORD})*`;
const WITH_UNIT = new RegExp(`^(${NUM})\\s*(?:${UNIT})?$`, 'u');
const FRACTION = new RegExp(`^(${NUM})\\s*/\\s*(${NUM})$`);
const toNum = (s) => Number(s.replace(',', '.'));

// Giá trị của CẢ chuỗi: số, số kèm đơn vị, hoặc phân số a/b. Còn lại (biểu thức, "5 hoặc 6", "3*4"…) -> NaN.
export const parseAnswerNumber = (v) => {
    const s = String(v == null ? '' : v).trim().replace(/\u2212/g, '-');
    const plain = parseNumber(s);
    if (!Number.isNaN(plain)) return plain;
    const f = s.match(FRACTION);
    if (f) { const d = toNum(f[2]); return d === 0 ? NaN : toNum(f[1]) / d; }
    const u = s.match(WITH_UNIT);
    return u ? toNum(u[1]) : NaN;
};

// Câu ĐIỀN SỐ (type 'numeric'): sai số 0.01 như cũ; đáp án không đọc được thành số thì so nguyên chuỗi.
export const gradeNumericAnswer = (correct, input) => {
    const user = parseAnswerNumber(input), goal = parseAnswerNumber(correct);
    if (!Number.isNaN(user) && !Number.isNaN(goal)) return Math.abs(user - goal) < 0.01;
    const norm = (x) => String(x == null ? '' : x).replace(/\s+/g, '').toLowerCase();
    return norm(input) !== '' && norm(input) === norm(correct);
};
