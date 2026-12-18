import test from 'node:test';
import assert from 'node:assert/strict';
import { speechRuns, alignRuns, clipBounds, textWeight, fitRuns } from './audioSplit.js';

const RATE = 16000;
// Dựng audio giả: mỗi "từ" gồm w chữ, mỗi chữ là 1 đoạn sóng ~0.28 s, giữa các chữ nghỉ intra giây, giữa các từ nghỉ gap giây.
function build(words, { gap = 0.8, intra = 0.14, lead = 0, beep = 0, reps = 1, unit = 0.28, noise = 0.0008, jitter = 0 } = {}) {
    let t = 0.3; const spans = []; const marks = [];
    if (beep) { marks.push([t, t + beep]); t += beep + 1.1; }
    if (lead) t += lead;
    words.forEach((w, wi) => {
        for (let r = 0; r < reps; r++) {
            const st = t; for (let c = 0; c < w; c++) { const d = unit * (1 + jitter * Math.sin(wi * 7 + c)); marks.push([t, t + d]); t += d + (c < w - 1 ? intra : 0); }
            if (r === 0) spans.push([st, t]); t += reps > 1 && r === 0 ? gap * 0.6 : gap;
        }
    });
    const x = new Float32Array(Math.ceil((t + 0.5) * RATE)); let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    for (let i = 0; i < x.length; i++) x[i] = rnd() * noise;
    marks.forEach(([a, b]) => { for (let i = Math.floor(a * RATE); i < Math.min(x.length, Math.floor(b * RATE)); i++) x[i] += 0.3 * Math.sin(2 * Math.PI * 220 * i / RATE) * (0.7 + 0.3 * Math.sin(i / 300)); });
    return { x, spans };
}
const near = (seg, span, tol = 0.15) => Math.abs(seg[0] - span[0]) < tol && Math.abs(seg[1] - span[1]) < tol;
const check = (words, opts, skip = 0) => {
    const { x, spans } = build(words, opts), runs = speechRuns(x, RATE), al = alignRuns(runs, words, skip);
    assert.ok(al, 'phải căn được'); assert.equal(al.segs.length, words.length);
    words.forEach((_, i) => assert.ok(near(al.segs[i], spans[i]), `từ ${i} lệch: ${al.segs[i]} vs ${spans[i]}`));
    return al;
};

test('textWeight', () => { assert.equal(textWeight('身高'), 2); assert.equal(textWeight('长'), 1); assert.equal(textWeight('Hello world'), 3); assert.equal(textWeight(''), 1); });

test('căn đúng khi từ 1-3 chữ lẫn lộn, nghỉ giữa chữ ngắn hơn giữa từ', () => {
    const al = check([2, 1, 1, 2, 1, 1, 2, 1, 1], {}); assert.ok(al.conf > 0.6, 'tin cậy cao: ' + al.conf);
});
test('bỏ qua tiếng "tít" + đọc số ở đầu file', () => { check([2, 1, 1, 2, 1, 1, 2, 1, 1], { beep: 0.4 }); });
test('khoảng nghỉ giữa từ ngắn (0.4s) vẫn đúng nhờ độ dài', () => { check([2, 1, 3, 2, 1, 1, 2, 1], { gap: 0.4, intra: 0.1 }); });
test('mỗi từ đọc 2 lần -> chỉ lấy lần đầu', () => { const al = check([2, 1, 1, 2, 1, 1], { reps: 2 }); assert.equal(al.reps, 2); });
test('tốc độ đọc không đều (jitter) vẫn đúng', () => { check([2, 1, 1, 2, 1, 1, 2, 1, 1, 2], { jitter: 0.25 }); });
test('skip bỏ n dòng đầu', () => {
    const words = [1, 1, 2, 1, 2], { x, spans } = build(words, {}), runs = speechRuns(x, RATE), al = alignRuns(runs, words.slice(2), 2);
    assert.equal(al.segs.length, 3); assert.ok(near(al.segs[0], spans[2]));
});
test('không đủ đoạn -> null', () => { assert.equal(alignRuns([[0, 1]], [1, 1, 1]), null); assert.equal(alignRuns(null, [1]), null); });

test('clipBounds không bao giờ lấn sang dòng bên cạnh', () => {
    const segs = [[1, 1.5], [1.6, 2.0], [3, 3.4]], b = clipBounds(segs, 5);
    b.forEach((c, i) => { if (i > 0) assert.ok(c[0] >= segs[i - 1][1], 'đầu ' + i); if (i < b.length - 1) assert.ok(c[1] <= segs[i + 1][0], 'cuối ' + i); assert.ok(c[0] <= segs[i][0] && c[1] >= segs[i][1]); });
});

test('bản cũ fitRuns vẫn còn để tương thích', () => { assert.equal(fitRuns([[0, 1], [2, 3]], 2).length, 2); assert.equal(fitRuns([[0, 1]], 2), null); });
