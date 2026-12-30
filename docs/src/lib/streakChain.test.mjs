import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChains } from './streakChain.js';

const c = (count, last) => ({ count, last });

test('máy mới vừa học 1 lượt KHÔNG được đè mất chuỗi dài trên máy chủ', () => {
    assert.deepEqual(mergeChains(c(1, '2026-12-11'), c(10, '2026-12-10')), c(11, '2026-12-11')); // hôm qua 10 ngày + hôm nay
    assert.deepEqual(mergeChains(c(1, '2026-12-11'), c(11, '2026-12-11')), c(11, '2026-12-11')); // cùng ngày
});
test('thứ tự hai bản không đổi kết quả', () => {
    assert.deepEqual(mergeChains(c(10, '2026-12-10'), c(1, '2026-12-11')), c(11, '2026-12-11'));
});
test('hai chuỗi chồng nhau thì tính hợp của hai đoạn, kể cả qua tháng/năm', () => {
    assert.deepEqual(mergeChains(c(3, '2027-01-02'), c(5, '2026-12-31')), c(7, '2027-01-02'));
});
test('cách nhau một ngày trống thì chuỗi cũ đã đứt', () => {
    assert.deepEqual(mergeChains(c(1, '2026-12-12'), c(10, '2026-12-10')), c(1, '2026-12-12'));
});
test('bản rỗng / hỏng bị bỏ qua', () => {
    assert.deepEqual(mergeChains(c(0, ''), c(4, '2026-12-10')), c(4, '2026-12-10'));
    assert.deepEqual(mergeChains(c(4, '2026-12-10'), undefined), c(4, '2026-12-10'));
});
