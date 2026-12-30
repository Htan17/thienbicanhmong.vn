// Kiểm tra trước "Xác nhận và lưu". Trả DANH SÁCH lỗi cụ thể (không chỉ một thông báo chung). Chỉ đọc state preview; không sửa gì.
// GĐ2: dùng chung bộ kiểm tra V2 (single | truefalse | short | essay; vẫn nhận multi/numeric cũ) – cùng một luật với editor và lớp lưu.
import { validateQuestionV2 } from '../quiz-v2/validateQuestion.js';
export const validatePreview = (state, { ackUnresolved = false } = {}) => {
    const errs = [];
    (state.questions || []).forEach((q, i) => {
        validateQuestionV2(q, `Câu ${i + 1}: `).forEach(e => errs.push(e));
        // Đúng/Sai chưa chọn hết các ý (câu thiếu dòng đáp án): chặn lưu, nếu không các ý chưa chọn sẽ bị lưu thành "Sai" một cách im lặng
        if ((q.type === 'truefalse' || q.type === 'multi') && Array.isArray(q.tfPartial)) { const miss = q.tfPartial.map((v, k) => (v === true || v === false ? -1 : k)).filter(k => k >= 0); if (miss.length) errs.push(`Câu ${i + 1}: ý ${miss.map(k => String.fromCharCode(65 + k)).join(', ')} chưa chọn Đúng/Sai.`); }
    });
    const un = (state.unresolved || []).length;
    if (un > 0 && !ackUnresolved) errs.push(`Còn ${un} ảnh chưa gán (tick xác nhận bỏ qua, hoặc gán ảnh vào câu).`);
    return errs;
};
