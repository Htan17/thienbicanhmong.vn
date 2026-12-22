import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewGates, nextReviewGate, freshCount, reviewQuestions, gateStatusOf, lessonNodesOf, recordScore, loadScores, scoreKey, REVIEW_PICK, REVIEW_OLDER } from './reviewGates.js';

const q = (n, k) => Array.from({ length: n }, (_, i) => ({ q: `b${k}-c${i}`, type: 'single', o: ['a', 'b', 'c', 'd'], c: 0 }));
const mk = (statuses) => statuses.flatMap((st, i) => [{ id: `tb${i * 2 + 1}-lesson`, type: 'lesson', title: `Bài ${i + 1}`, status: st, questions: q(8, i + 1) }, ...(i === 3 ? [{ id: 'tb8-review', type: 'review', title: 'Ôn Tập', status: 'locked', questions: q(3, 99) }] : [])]);
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test('học tới bài 3 (bài 1-2 đã xong, bài 3 đang mở) -> ải ôn bài 1 và bài 2 đã mở, bài 3 chưa', () => {
    const g = buildReviewGates(mk(['done', 'done', 'unlocked', 'locked']));
    assert.deepEqual(g.map(x => x.status), ['open', 'open', 'locked', 'locked']);
    assert.equal(g[1].title, 'Bài 2'); assert.equal(g[1].kind, 'fresh'); assert.equal(g[2].kind, 'locked');
});
test('ải ôn bài N mở khi bài N+1 đã mở dù bài N chưa đánh dấu xong', () => {
    const l = lessonNodesOf(mk(['unlocked', 'unlocked', 'locked']));
    assert.equal(gateStatusOf(l, 0), 'open'); assert.equal(gateStatusOf(l, 1), 'locked');
});
test('node ôn tập/boss và bài không có câu hỏi không thành ải ôn bài', () => {
    const nodes = [...mk(['done', 'done', 'done', 'done', 'unlocked']), { id: 'x', type: 'lesson', title: 'rỗng', status: 'done', questions: [] }];
    assert.equal(buildReviewGates(nodes).length, 5);
});
test('trạng thái theo điểm: mới / chưa đạt / đạt', () => {
    const nodes = mk(['done', 'done', 'unlocked']);   // id bài: tb1-lesson, tb3-lesson, tb5-lesson
    const g = buildReviewGates(nodes, { 'tb1-lesson': { best: 90, tries: 2 }, 'tb3-lesson': { best: 40, tries: 1 } });
    assert.equal(g[0].kind, 'passed'); assert.equal(g[0].best, 90);
    assert.equal(g[1].kind, 'retry'); assert.equal(g[1].best, 40);
    assert.equal(g[2].kind, 'locked');   // bài 3 là bài đang học, chưa có bài sau -> chưa ôn
    const g0 = buildReviewGates(nodes, { 'tb1-lesson': { best: 90, tries: 2 } });
    assert.equal(g0[1].kind, 'fresh'); assert.equal(g0[1].best, null);
    const g2 = buildReviewGates(nodes, { 'tb3-lesson': { best: 85, tries: 3 } });
    assert.equal(g2[1].kind, 'passed');
});
test('nextReviewGate: ưu tiên ải mới, rồi ải điểm thấp nhất; freshCount đếm ải mới', () => {
    const nodes = mk(['done', 'done', 'done', 'unlocked']);
    const g = buildReviewGates(nodes, { 'tb1-lesson': { best: 50, tries: 1 }, 'tb3-lesson': { best: 30, tries: 1 } });
    assert.equal(nextReviewGate(g).nodeId, 'tb5-lesson'); assert.equal(freshCount(g), 1);
    const all = buildReviewGates(nodes, { 'tb1-lesson': { best: 50, tries: 1 }, 'tb3-lesson': { best: 30, tries: 1 }, 'tb5-lesson': { best: 85, tries: 1 } });
    assert.equal(nextReviewGate(all).nodeId, 'tb3-lesson');
    assert.equal(nextReviewGate(buildReviewGates(mk(['unlocked', 'locked']))), null);
});
test('reviewQuestions: câu của bài đó + vài câu bài đã xong trước, không trùng, bài sau không lẫn vào', () => {
    const nodes = mk(['done', 'done', 'done', 'unlocked']);
    const r = reviewQuestions(nodes, 'tb5-lesson', () => 0.5);
    assert.ok(r.length <= REVIEW_PICK + REVIEW_OLDER); assert.ok(r.length >= 8);
    assert.equal(new Set(r.map(x => x.q)).size, r.length);
    assert.ok(r.filter(x => x.q.startsWith('b3-')).length === 8);
    assert.ok(!r.some(x => x.q.startsWith('b4-')));
    assert.deepEqual(reviewQuestions(nodes, 'không-có'), []);
    assert.equal(reviewQuestions(nodes, 'tb1-lesson').every(x => x.q.startsWith('b1-')), true);   // bài đầu: chưa có bài trước để trộn
});
test('recordScore giữ điểm cao nhất + đếm số lần; lỗi bộ nhớ không ném lỗi', () => {
    const st = mem(), key = scoreKey('u1', { contentKey: 'ck' });
    recordScore(key, 'n1', 3, 10, st); recordScore(key, 'n1', 9, 10, st); const all = recordScore(key, 'n1', 5, 10, st);
    assert.equal(all.n1.best, 90); assert.equal(all.n1.tries, 3); assert.equal(loadScores(key, st).n1.best, 90);
    assert.equal(recordScore(key, 'n1', 1, 1, { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }), null);
});
