// Đoạn thông tin của câu Đúng/Sai không được rơi mất khi nhập đề.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importTextExam } from './docxImport.js';
import { parseRawQuizText } from '../lib/helpers.js';

const OPTS = ['a) Ý một.', 'b) Ý hai.', 'c) Ý ba.', 'd) Ý bốn.'];
const KEY = 'Đáp án: A-Đ, B-S, C-Đ, D-S';
const lines = (passage) => ['Câu 1. Đọc đoạn thông tin sau:', ...passage, ...OPTS, KEY];
const header = 'PHẦN II. Trắc nghiệm đúng sai';

for (const [name, passage] of [
    ['một đoạn', ['Cuối thế kỉ XIX, chủ nghĩa tư bản chuyển sang độc quyền.']],
    ['nhiều dòng, có dấu "?"', ['Dòng một.', 'Ai là người lãnh đạo? Đó là Lê Lợi.', 'Dòng ba.']],
]) {
    const want = ['Đọc đoạn thông tin sau:', ...passage].join('\n');
    test(`giữ đoạn thông tin khi nhập đề: ${name}`, () => {
        const r = importTextExam([header, ...lines(passage)].join('\n'));
        assert.equal(r.questions.length, 1);
        assert.equal(r.questions[0].q, want);
        assert.equal(r.questions[0].type, 'truefalse');
        assert.deepEqual(r.questions[0].c, [0, 2]);
    });
    test(`giữ đoạn thông tin khi dán văn bản: ${name}`, () => {
        const [q, ...rest] = parseRawQuizText(lines(passage).join('\n'));
        assert.equal(rest.length, 0);
        assert.equal(q.q, want);
        assert.equal(q.o.length, 4);
    });
}
