import test from 'node:test'; import assert from 'node:assert/strict';
import { wrongLimit, parseAnswerNumber, gradeNumericAnswer } from './answerRules.js';

test('số lần sai được phép: không để chỉ còn mỗi đáp án đúng mà vẫn tính điểm', () => {
  assert.equal(wrongLimit(2), 1); assert.equal(wrongLimit(3), 2); assert.equal(wrongLimit(4), 2); assert.equal(wrongLimit(6), 2);
});
test('điền số: chấm như cũ với số, dấu phẩy, đơn vị', () => {
  for (const [c, a] of [['12.5', '12,5'], ['12,5', '12.5'], ['5', ' 5 '], ['5', '5.'], ['0.5', '.5'], ['5 cm', '5'], ['5', '5cm'], ['5', '5 cm²'], ['20', '20 m/s2'], ['30', '30%'], ['37', '37 °C'], ['2000000', '2 000 000'], ['3', '3 triệu đồng'], ['-4', '−4'], ['3.14', '3.141']])
    assert.equal(gradeNumericAnswer(c, a), true, `${c} <- ${a}`);
});
test('điền số: không còn chấm đúng khi chỉ phần đầu chuỗi trùng đáp án', () => {
  for (const [c, a] of [['1', '1/2'], ['3', '3*4'], ['10', '10^2'], ['5', '5 6'], ['5', '5, 6, 7'], ['5', '5 hoặc 6'], ['2', '2-3'], ['1', '1,000.5'], ['5', ''], ['5', 'abc']])
    assert.equal(gradeNumericAnswer(c, a), false, `${c} <- ${a}`);
});
test('điền số: phân số hai chiều; đáp án không phải số thì so nguyên chuỗi', () => {
  assert.equal(gradeNumericAnswer('0.5', '1/2'), true); assert.equal(gradeNumericAnswer('1/2', '0,5'), true); assert.equal(gradeNumericAnswer('1/3', '0.33'), true);
  assert.equal(gradeNumericAnswer('1/2', '1'), false); assert.equal(Number.isNaN(parseAnswerNumber('1/0')), true);
  assert.equal(gradeNumericAnswer('x = 2', 'x=2'), true); assert.equal(gradeNumericAnswer('2*10^3', '2'), false);
});
