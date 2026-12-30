import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDocxLines } from './docxQuestionParser.js';
import { expandStatements, splitVerdict } from './docxInlineTf.js';
import { finalizeQuestions, updateQuestion } from './imageQuestionMatcher.js';

const C25 = 'Câu 25: Trong những nhận định dưới đây, có bao nhiêu nhận định đúng? (1) Tổng lượng nước thoát ra trong mỗi phút của loài C lớn hơn loài B. → ĐÚNG - 25 > 10 (mm³/phút). (2) Tổng diện tích lá các loài tỉ lệ thuận với tổng lượng nước thoát ra. → SAI - B có diện tích lá 50 cm² nhưng chỉ thoát 10; E có 30 cm² nhưng thoát 40 → không tỉ lệ thuận. (3) Loài A có tốc độ thoát hơi nước trên cm² bề mặt lá cao nhất. → SAI - A: 50/75 ≈ 0,67; E: 40/30 ≈ 1,33 (cao nhất). (4) Khi tiến hành thí nghiệm, cần giữ ổn định các yếu tố nhiệt độ, độ ẩm... để đảm bảo độ chính xác. → ĐÚNG - phải khống chế các biến số ngoài biến cần khảo sát.';
const L = (...t) => t.map(x => ({ text: x }));

test('Câu 25 (ý trong câu dẫn + nhãn → ĐÚNG/SAI - lời giải) tách đúng ý, đáp án, lời giải', () => {
    const r = parseDocxLines(L('PHẦN II. TRẮC NGHIỆM ĐÚNG SAI', C25), []);
    const q = r.questions[0];
    assert.equal(q.type, 'truefalse');
    assert.equal(q.q, 'Trong những nhận định dưới đây, có bao nhiêu nhận định đúng?'); // câu dẫn sạch, không lẫn ý/lời giải
    assert.equal(q.o.length, 4);
    assert.ok(q.o[0].startsWith('Tổng lượng nước thoát ra') && !/ĐÚNG|SAI|→/.test(q.o[0]));
    assert.deepEqual(q.c, [0, 3]);
    assert.equal(q.requiresReview, false);
    assert.equal(q.tfNotes.length, 4);
    assert.ok(q.tfNotes[1].includes('không tỉ lệ thuận'));
    assert.ok(q.tfNotes[2].startsWith('A: 50/75'));
});

test('không có tiêu đề PHẦN: nhận diện qua nhãn ĐÚNG/SAI', () => {
    const q = parseDocxLines(L(C25), []).questions[0];
    assert.equal(q.type, 'truefalse'); assert.deepEqual(q.c, [0, 3]); assert.equal(q.o.length, 4);
});

test('mỗi ý một dòng "(1) ... → SAI - ..." cũng được tách', () => {
    const q = parseDocxLines(L('Câu 3: Xét các phát biểu sau:', '(1) Trái Đất tròn. → ĐÚNG - đã chứng minh.', '(2) Mặt Trời quay quanh Trái Đất. → SAI - ngược lại.', '(3) Nước sôi ở 100°C. → ĐÚNG'), []).questions[0];
    assert.equal(q.type, 'truefalse'); assert.deepEqual(q.c, [0, 2]); assert.equal(q.o.length, 3); assert.equal(q.tfNotes[1], 'ngược lại.');
});

test('ý chưa có nhãn: giữ nội dung ý, buộc chọn Đúng/Sai (PHẦN II)', () => {
    const q = parseDocxLines(L('PHẦN II. ĐÚNG SAI', 'Câu 1: Xét các phát biểu: (1) Một. (2) Hai. (3) Ba.'), []).questions[0];
    assert.equal(q.type, 'truefalse'); assert.equal(q.o.length, 3); assert.equal(q.o[1], 'Hai.'); assert.equal(q.requiresReview, true);
});

test('chỉ một số ý có nhãn -> tfPartial', () => {
    const q = parseDocxLines(L('Câu 1: Xét các phát biểu sau: (1) Một. → ĐÚNG (2) Hai. (3) Ba. → SAI'), []).questions[0];
    assert.ok(q.requiresReview); assert.deepEqual(q.tfPartial, [true, null, false]);
});

test('không phá câu thường: hình (1) và (2) trong câu trắc nghiệm A-D giữ nguyên', () => {
    const lines = ['Câu 1: Cho hình (1) và hình (2). Chọn đúng?', 'A. x', 'B. y', 'C. z', 'D. w', 'Đáp án: B'];
    assert.equal(expandStatements(lines, [], null), null);
    const q = parseDocxLines(L(...lines), []).questions[0]; assert.equal(q.type, 'single'); assert.equal(q.c, 1);
});

test('PHẦN I/III không bị biến đổi', () => {
    assert.equal(expandStatements(['Câu 1: a (1) b (2) c → ĐÚNG'], [], 'multiple_choice'), null);
    assert.equal(expandStatements(['Câu 1: Tính (1) và (2)'], [], null), null); // không nhãn, không cue
});

test('splitVerdict: nhãn đầu tiên, mũi tên sau thuộc lời giải; "→ sai số" không lẫn', () => {
    const v = splitVerdict('A lớn hơn B. → SAI - vì a → b'); assert.equal(v.value, false); assert.equal(v.note, 'vì a → b'); assert.equal(v.text, 'A lớn hơn B');
    assert.equal(splitVerdict('Chỉ có ý này'), null);
});

test('định dạng: lời giải lưu vào e khi chốt, sửa số ý thì bỏ lời giải', () => {
    const r = parseDocxLines(L('PHẦN II. ĐÚNG SAI', C25), []); const st = { questions: r.questions, unresolved: [] };
    const out = finalizeQuestions(st, () => null)[0];
    assert.ok(out.e.startsWith('A. 25 > 10') && out.e.includes('B. B có diện tích'));
    assert.equal(out.tfNotes, undefined);
    const q0 = r.questions[0]; const upd = updateQuestion(st, 0, { q: q0.q, o: q0.o.slice(0, 3), c: [0], type: 'truefalse' }).questions[0];
    assert.equal(upd.tfNotes, undefined);
    const keep = updateQuestion(st, 0, { q: q0.q, o: q0.o, c: [0, 1], type: 'truefalse' }).questions[0]; assert.equal(keep.tfNotes.length, 4);
});
