import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, shuffleDifferent, collectSentences, buildMatch, buildOrder, buildPick, buildSession, sameOrder } from './grammarQuiz.js';

let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const PTS = [
    { id: 'a', title: '“把”字句', pattern: 'S + 把 + O + V', examples: ['我把行李放在这儿。', '请把门关上。'], exd: [{ zh: '我把行李放在这儿。', py: 'wǒ bǎ xíngli fàng zài zhèr', vi: 'Tôi để hành lý ở đây.' }, { zh: '请把门关上。', py: '', vi: 'Xin đóng cửa lại.' }] },
    { id: 'b', title: '比较句', pattern: 'A + 比 + B + adj', examples: ['他比我高。', '今天比昨天冷多了。'], exd: [{ zh: '他比我高。', py: '', vi: 'Anh ấy cao hơn tôi.' }, { zh: '今天比昨天冷多了。', py: '', vi: 'Hôm nay lạnh hơn hôm qua nhiều.' }] },
    { id: 'c', title: 'Câu hỏi 吗', pattern: '', examples: ['你是老师吗？'], exd: [] }
];
test('tokenize: bỏ dấu câu, 3-8 mảnh, câu quá ngắn -> null', () => {
    const t = tokenize('我把行李放在这儿。', 'zh'); assert.ok(t && t.length >= 3 && t.length <= 8); assert.equal(t.join(''), '我把行李放在这儿');
    assert.equal(tokenize('你好。', 'zh'), null);
    assert.deepEqual(tokenize('I put my luggage here.', 'en'), ['I', 'put', 'my', 'luggage', 'here']);
    assert.ok(tokenize('一二三四五六七八九十一二三四五六七八九十', 'zh').length <= 8);
});
test('shuffleDifferent luôn khác thứ tự gốc; mảnh giống hệt -> null', () => {
    const t = ['我', '把', '行李', '放'], s = shuffleDifferent(t, rnd); assert.ok(!sameOrder(s, t)); assert.deepEqual([...s].sort(), [...t].sort());
    assert.equal(shuffleDifferent(['啊', '啊', '啊'], rnd), null);
});
test('collectSentences: khử câu trùng, ghép phiên âm/nghĩa theo chữ Hán', () => {
    const s = collectSentences([...PTS, { id: 'd', title: 'x', examples: ['请把门关上'], exd: [] }]); assert.equal(s.length, 5); assert.equal(s[1].vi, 'Xin đóng cửa lại.');
});
test('buildMatch: các cặp khớp id, cột phải đã xáo, ít hơn 2 cặp -> null', () => {
    const m = buildMatch(PTS, { n: 5, rnd }); assert.equal(m.kind, 'sent-vi'); assert.equal(m.pairs.length, 4); assert.equal(m.left.length, 4); assert.equal(m.right.length, 4);
    m.pairs.forEach(p => assert.equal(m.right.find(r => r.id === p.id).text, p.right));
    const g = buildMatch(PTS, { kind: 'point-sent', n: 5, rnd }); assert.equal(g.pairs.length, 3); assert.ok(g.pairs[0].left.includes('·') || g.pairs[0].left.length);
    assert.equal(buildMatch([PTS[2]], { rnd }), null);
});
test('buildOrder: các mảnh ghép lại đúng câu gốc, thứ tự xáo khác gốc', () => {
    const q = buildOrder(collectSentences(PTS)[0], 'zh', rnd); assert.equal(q.answer.join(''), '我把行李放在这儿'); assert.ok(!sameOrder(q.pieces.map(p => p.text), q.answer)); assert.equal(q.hint, 'Tôi để hành lý ở đây.');
    assert.equal(buildOrder({ zh: '你好。', vi: '' }, 'zh', rnd), null);
});
test('buildPick: đúng 1 đáp án đúng, các lựa chọn khác nhau, không trùng đáp án', () => {
    const all = collectSentences(PTS), q = buildPick(all[0], all, 'zh', rnd); assert.ok(q.options.length >= 3 && q.options.length <= 4);
    const txt = q.options.map(o => o.text); assert.equal(new Set(txt).size, txt.length); assert.equal(q.options.filter(o => o.id === 'ok').length, 1); assert.equal(q.options.find(o => o.id === 'ok').text, '我把行李放在这儿');
});
test('buildSession: đủ số câu, MIX xen ORDER/PICK, MATCH ra vòng ghép', () => {
    const mix = buildSession(PTS, 'MIX', { count: 4, rnd }); assert.ok(mix.length >= 3); assert.ok(mix.some(q => q.type === 'ORDER') && mix.some(q => q.type === 'PICK'));
    const mt = buildSession(PTS, 'MATCH', { count: 5, rnd }); assert.ok(mt.length >= 1 && mt[0].type === 'MATCH');
    assert.deepEqual(buildSession([], 'ORDER', { rnd }), []);
});
