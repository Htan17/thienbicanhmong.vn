import test from 'node:test';
import assert from 'node:assert/strict';
import { fileNumber, matchByName, parseAudioMatchJson, buildAudioMatchPrompt, briefOf, isAudioFile } from './textbookAudio.js';
import { lessonNo, splitIntoDays, buildTextbookNodes } from './textbook.js';

test('lessonNo: 第X课 (số Ả Rập, chữ Hán), Bài/Lesson/Unit', () => {
    assert.equal(lessonNo('第3课 你好'), 3); assert.equal(lessonNo('第十二课'), 12); assert.equal(lessonNo('第二十课'), 20); assert.equal(lessonNo('Bài 07: Chào hỏi'), 7);
    assert.equal(lessonNo('Lesson_15'), 15); assert.equal(lessonNo('không có số'), null);
});

test('fileNumber: ngày / bài / số cuối trong tên tệp', () => {
    assert.deepEqual(fileNumber('Ngày 4 - nghe.mp3'), { kind: 'day', n: 4 });
    assert.deepEqual(fileNumber('HSK3_第5课.mp3'), { kind: 'lesson', n: 5 });
    assert.deepEqual(fileNumber('hsk3_track_08.mp3'), { kind: 'num', n: 8 });
    assert.equal(fileNumber('audio.mp3'), null);
});

const mk = () => {
    const book = Array.from({ length: 6 }, (_, i) => `第${i + 1}课\nnội dung ${i} `.concat('x'.repeat(80))).join('\n');
    const plan = splitIntoDays(book, 3);
    const days = plan.parts.map((p, i) => ({ title: p.title, nos: p.nos, topics: ['t'], summary: '', vocab: [{ original: 'w' + i, translated: 'm', pinyin: '' }], grammar: [], questions: [{ q: 'q', type: 'single', o: ['a', 'b'], c: 0 }] }));
    return buildTextbookNodes(days, { reviewEvery: 0, bossEvery: 0 });
};

test('splitIntoDays ghi nhận số bài từng ngày; node.lesson.nos có mặt', () => {
    const nodes = mk(); assert.deepEqual(nodes.map(n => n.lesson.nos), [[1, 2], [3, 4], [5, 6]]);
});

test('matchByName: bài 4 -> ngày 2 (2 bài/ngày); Day 3 -> ngày 3; tên lạ -> null', () => {
    const nodes = mk();
    assert.equal(matchByName('第4课.mp3', nodes).nodeId, nodes[1].id);
    assert.equal(matchByName('lesson05_listening.mp3', nodes).nodeId, nodes[2].id);
    assert.equal(matchByName('day 3.mp3', nodes).nodeId, nodes[2].id);
    assert.equal(matchByName('track_99.mp3', nodes).nodeId, null);
    assert.equal(matchByName('audio.mp3', nodes).nodeId, null);
});

test('matchByName: giáo trình không có số bài -> số trong tên = số ngày', () => {
    const nodes = [1, 2, 3].map(d => ({ id: 'n' + d, day: d, type: 'lesson', lesson: { vocab: [] } }));
    assert.equal(matchByName('listen_02.mp3', nodes).nodeId, 'n2');
});

test('parseAudioMatchJson: chỉ nhận ngày hợp lệ và độ tin cậy >= 0.5', () => {
    assert.equal(parseAudioMatchJson('{"day":2,"confidence":0.9,"heard":"你好"}', [1, 2, 3]).day, 2);
    assert.equal(parseAudioMatchJson('```json\n{"day":9,"confidence":0.9}\n```', [1, 2, 3]).day, 0);
    assert.equal(parseAudioMatchJson('{"day":2,"confidence":0.2}', [1, 2, 3]).day, 0);
    assert.throws(() => parseAudioMatchJson('xin lỗi', [1]));
});

test('buildAudioMatchPrompt / briefOf / isAudioFile', () => {
    const nodes = mk(); const p = buildAudioMatchPrompt(briefOf(nodes)); assert.match(p, /Ngày 1/); assert.match(p, /w0/);
    assert.equal(isAudioFile({ name: 'a.MP3', type: '' }), true); assert.equal(isAudioFile({ name: 'a.pdf', type: 'application/pdf' }), false);
});

import { fileTrack } from './textbookAudio.js';
test('fileTrack: mã audio sách "1-4" từ nhiều kiểu tên tệp; không nhầm "3.0"/số đơn', () => {
    assert.deepEqual(fileTrack('1-4.mp3'), { lesson: 1, n: 4, track: '1-4' });
    assert.equal(fileTrack('Track 01_05.mp3').track, '1-5'); assert.equal(fileTrack('HSK3_12-30.m4a').track, '12-30');
    assert.equal(fileTrack('HSK3 3.0 nghe.mp3'), null); assert.equal(fileTrack('bài 4.mp3'), null); assert.equal(fileTrack('audio.mp3'), null);
});
test('matchByName: mã audio 1-4 -> Ải có track đó; Ải khác chứa bài 1 nếu chưa có track; "Ngày 2" vẫn theo ngày', () => {
    const nodes = [{ id: 'a', day: 1, type: 'lesson', lesson: { nos: [1], tracks: ['1-1'] } }, { id: 'b', day: 2, type: 'lesson', lesson: { nos: [1], tracks: ['1-4', '1-5'] } }, { id: 'c', day: 3, type: 'lesson', lesson: { nos: [2], tracks: [] } }];
    assert.deepEqual(matchByName('1-5.mp3', nodes), { nodeId: 'b', how: 'mã audio 1-5', track: '1-5' });
    assert.equal(matchByName('1-9.mp3', nodes).nodeId, 'a');                       // không Ải nào có track 1-9 -> Ải đầu tiên của bài 1
    assert.equal(matchByName('2-1.mp3', nodes).nodeId, 'c');
    assert.equal(matchByName('Ngày 2 nghe 1-1.mp3', nodes).nodeId, 'b');
});
