import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { legacyPageToBatch, SCAN_LIMITS, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, buildGenerationConfig, computeRenderScale, parseBatchJson, normalizeBatch, parsePageRange } from './scanSchema.js';
import { mergeScanBatches, parseAudioName, attachAudiosToLessons } from './scanMerge.js';
import { DIFFICULTY_PROFILES, layoutRoadmapDays, splitLessonsIntoParts, buildStudyRoadmap, roadmapToNodes, difficultyKeyOf } from './studyRoadmap.js';
import { planBatches, runPool, runScanPipeline, isRateLimitError } from './scanPipeline.js';
import { listZipEntries, extractAudioFromZip } from './zipReader.js';
import { splitHeavyLessons, fitNodesToBudget, docBudgetFor, bytesOf, savePathContent, loadLessonFull, clearContentCache } from './pathContent.js';
import { persistPlannedAudios } from '../textbookAudio.js';
import { EXAM_DIFFICULTY } from '../../config/gameData.js';
import { makeHsk3Batches, makeAudioNames, toFiles, lessonWords, LESSON_COUNT, TOTAL_PAGES } from './fixtures/hsk3Batches.mjs';

const seq = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const instant = () => Promise.resolve();
const lessons8 = () => mergeScanBatches(makeHsk3Batches());

// ---------------- Schema / render ----------------
test('computeRenderScale: A4 ra ~1200px, trang quá cao bị hạ điểm ảnh nhưng không dưới 1100px, dữ liệu xấu có giá trị mặc định', () => {
    const a4 = computeRenderScale(595, 842); assert.ok(Math.abs(595 * a4 - 1200) < 1);
    const tall = computeRenderScale(300, 2400); assert.ok(300 * tall >= 1099 && 300 * tall <= 1300);
    assert.ok(Number.isFinite(computeRenderScale(0, NaN)));
    const huge = computeRenderScale(2000, 2800); assert.ok(2000 * huge * 2800 * huge <= SCAN_LIMITS.maxPixels * 1.01 || 2000 * huge <= 1101);
});

test('buildGenerationConfig: JSON + responseSchema; thinkingBudget 0 chỉ cho 2.5-flash (không gửi cho 2.5-pro/3.x)', () => {
    const c = buildGenerationConfig('gemini-2.5-flash');
    assert.equal(c.responseMimeType, 'application/json'); assert.equal(c.responseSchema, RESPONSE_SCHEMA); assert.deepEqual(c.thinkingConfig, { thinkingBudget: 0 });
    assert.equal(buildGenerationConfig('gemini-2.5-flash-lite').thinkingConfig.thinkingBudget, 0);
    assert.equal(buildGenerationConfig('gemini-2.5-pro').thinkingConfig, undefined); assert.equal(buildGenerationConfig('gemini-3.8-flash').thinkingConfig, undefined);
    assert.deepEqual(Object.keys(RESPONSE_SCHEMA.properties).filter(k => ['pageRange', 'lessonHint', 'vocabulary', 'grammarPoints', 'keySentences'].includes(k)).length, 5);
    assert.deepEqual(Object.keys(RESPONSE_SCHEMA.properties.vocabulary.items.properties).slice(0, 5), ['lessonNumber', 'hanzi', 'pinyin', 'meaningVi', 'partOfSpeech']);
    assert.ok(SYSTEM_INSTRUCTION.includes('TRANG'));
});

test('parseBatchJson: chịu ```json và lời rào đón, làm sạch trường, lessonHint dạng chuỗi; JSON hỏng/cắt cụt -> kind=json', () => {
    const raw = 'Đây:\n```json\n' + JSON.stringify({ pageRange: '16–20', lessonHint: 'Bài 3: 你好', vocabulary: [{ hanzi: ' 行李 ', pinyin: 'xíngli', meaningVi: 'hành lý', lessonNumber: '3', track: 'Track 3_4' }, { hanzi: '', meaningVi: 'x' }, { hanzi: '空' }], grammarPoints: [{ title: 'A' }, {}], keySentences: [{ hanzi: '你好。' }, { pinyin: 'x' }] }) + '\n```';
    const b = parseBatchJson(raw);
    assert.equal(b.pageRange, '16-20'); assert.equal(b.lessonHint.lessonNumber, 3); assert.equal(b.vocabulary.length, 1); assert.equal(b.vocabulary[0].hanzi, '行李');
    assert.equal(b.vocabulary[0].track, '3-4'); assert.equal(b.grammarPoints.length, 1); assert.equal(b.keySentences.length, 1);
    assert.deepEqual(normalizeBatch(b), b);   // idempotent
    for (const bad of ['', 'không có json', '{"pageRange":"1-5","vocabulary":[{"hanzi":"行']) assert.throws(() => parseBatchJson(bad), (e) => e.kind === 'json');
    assert.deepEqual(parsePageRange([20, 16]), [16, 20]); assert.equal(parsePageRange('abc'), null);
});

// ---------------- mergeScanBatches ----------------
test('mergeScanBatches: 43 batch -> 8 bài đủ 12 từ/12 câu/2 ngữ pháp, 25 trang/bài, bỏ phụ lục, khử trùng lặp, không phụ thuộc thứ tự', () => {
    const batches = makeHsk3Batches(), rep = {}, L = mergeScanBatches(batches, rep);
    assert.equal(batches.length, 43); assert.equal(L.length, LESSON_COUNT);
    L.forEach((l, i) => {
        assert.equal(l.lessonNumber, i + 1);
        assert.deepEqual(l.vocabulary.map(v => v.hanzi), lessonWords(i + 1).map(w => w.hanzi));
        assert.equal(l.keySentences.length, 12); assert.equal(l.grammarPoints.length, 2); assert.equal(l.pages.length, 25);
        assert.deepEqual(l.pageRange, [6 + i * 25, 30 + i * 25]); assert.ok(l.title && l.tracks.includes((i + 1) + '-4'));
    });
    assert.ok(rep.duplicatesRemoved > 0, 'từ lặp ở biên batch phải bị gộp'); assert.ok(rep.orphanItems >= 12, 'từ tổng hợp phụ lục phải bị loại');
    const shuffled = [...batches].sort(() => seq(3)() - 0.5).reverse(), L2 = mergeScanBatches(shuffled);
    assert.deepEqual(L2.map(l => l.vocabulary.length), L.map(l => l.vocabulary.length)); assert.deepEqual(L2[2].pages, L[2].pages);
});

test('mergeScanBatches: khử trùng lặp theo hanzi+pinyin (còn dấu thanh), ngữ pháp theo tiêu đề, câu theo hanzi; batch hỏng được đếm; mục thiếu bài bị loại', () => {
    const rep = {}, L = mergeScanBatches([
        { pageRange: '1-5', lessonHint: { lessonNumber: 1 }, vocabulary: [{ hanzi: '还', pinyin: 'hái', meaningVi: 'vẫn' }, { hanzi: '还', pinyin: 'huán', meaningVi: 'trả' }, { hanzi: '行李', pinyin: 'xíngli', meaningVi: '' }], grammarPoints: [{ title: '1. 把字句', explanationVi: 'ngắn', examples: ['A'] }], keySentences: [{ hanzi: '你好！', pinyin: '', meaningVi: 'Xin chào' }] },
        { pageRange: '6-10', lessonHint: { lessonNumber: 1 }, vocabulary: [{ hanzi: '还', pinyin: 'hái', meaningVi: 'vẫn' }, { hanzi: '行李', pinyin: 'xíng li', meaningVi: 'hành lý', partOfSpeech: 'dt.' }], grammarPoints: [{ title: '把字句', explanationVi: 'giải thích dài hơn nhiều', examples: ['B'] }], keySentences: [{ hanzi: '你好!', pinyin: 'Nǐ hǎo!', meaningVi: '' }] },
        'rác', null, { pageRange: '11-15', lessonHint: { lessonNumber: 0, isContinuation: false }, vocabulary: [{ hanzi: '无主', pinyin: 'wúzhǔ', meaningVi: 'không có bài' }] }], rep);
    const l = L[0];
    assert.equal(L.length, 1); assert.equal(l.vocabulary.length, 3);   // 还 hái, 还 huán, 行李 (gộp)
    assert.equal(l.vocabulary.find(v => v.hanzi === '行李').meaningVi, 'hành lý'); assert.equal(l.vocabulary.find(v => v.hanzi === '行李').partOfSpeech, 'dt.');
    assert.equal(l.grammarPoints.length, 1); assert.equal(l.grammarPoints[0].explanationVi, 'giải thích dài hơn nhiều'); assert.deepEqual(l.grammarPoints[0].examples, ['A', 'B']);
    assert.equal(l.keySentences.length, 1); assert.equal(l.keySentences[0].pinyin, 'Nǐ hǎo!'); assert.equal(l.keySentences[0].meaningVi, 'Xin chào');
    assert.equal(rep.badBatches, 2); assert.equal(rep.orphanItems, 1); assert.deepEqual(mergeScanBatches(null), []);
});

// ---------------- Audio ----------------
test('parseAudioName: 01-1.mp3, Bài 3, Day 5, 第3课, thư mục Bài 3/2.mp3, số trần', () => {
    const t = (n) => { const r = parseAudioName(n); return r && [r.lessonNumber, r.trackOrder, r.trackCode]; };
    assert.deepEqual(t('01-1.mp3'), [1, 1, '1-1']); assert.deepEqual(t('08-4.mp3'), [8, 4, '8-4']); assert.deepEqual(t('HSK3_07-12.MP3'), [7, 12, '7-12']);
    assert.deepEqual(t('Lesson 3 - 2.mp3'), [3, 2, '3-2']); assert.deepEqual(t('Bài 3.mp3'), [3, 1, '']); assert.deepEqual(t('bai03.mp3'), [3, 1, '']);
    assert.deepEqual(t('Day 5.mp3'), [5, 1, '']); assert.deepEqual(t('Ngày 12.m4a'), [12, 1, '']); assert.deepEqual(t('第3课.mp3'), [3, 1, '']);
    assert.deepEqual(t('HSK3/Bài 3/2.mp3'), [3, 2, '3-2']); assert.deepEqual(t('HSK3/03/Track 04.mp3'), [3, 4, '3-4']); assert.deepEqual(t('05.mp3'), [5, 1, '']);
    assert.equal(t('intro.mp3'), null); assert.equal(t('2023-05-01 ghi am.mp3') && t('2023-05-01 ghi am.mp3')[0] !== 2023, true);
});

test('attachAudiosToLessons: 60 tệp 01-1…08-4 -> bài 1-7 mỗi bài 8 audio, bài 8 có 4, sắp theo trackOrder dù đầu vào xáo trộn; tệp lạ vào report', () => {
    const names = makeAudioNames(); assert.equal(names.length, 60);
    const rnd = seq(11), shuffled = [...names].sort(() => rnd() - 0.5), extra = ['09-1.mp3', 'giong doc.mp3', '01-2 (copy).mp3'];
    const rep = {}, L = attachAudiosToLessons(lessons8(), [...toFiles([...shuffled, ...extra]), { name: 'ghi chu.txt', size: 5, type: 'text/plain' }], rep);
    L.forEach((l, i) => { const want = i === 7 ? 4 : 8; assert.equal(l.audios.filter(a => !/copy/.test(a.fileName)).length, want); });
    for (const l of L) assert.deepEqual(l.audios.map(a => a.trackOrder), [...l.audios.map(a => a.trackOrder)].sort((a, b) => a - b));
    assert.equal(L[7].audios.at(-1).fileName, '08-4.mp3'); assert.equal(rep.matched, 61);
    assert.deepEqual(rep.skipped, ['ghi chu.txt']); assert.equal(rep.unmatched.length, 2); assert.ok(rep.unmatched.some(u => /Bài 9/.test(u.reason)));
    assert.equal(rep.duplicates.length, 1); assert.equal(L[0].audios[0].sourceIndex, shuffled.indexOf('01-1.mp3'));
});

// ---------------- Lộ trình ----------------
test('DIFFICULTY_PROFILES khớp config/gameData.js (EXAM_DIFFICULTY)', () => {
    for (const p of Object.values(DIFFICULTY_PROFILES)) { const g = EXAM_DIFFICULTY.find(d => d.id === p.id); assert.ok(g, p.id); assert.equal(p.qPerDay, g.qPerDay); assert.equal(p.reviewEvery, g.reviewEvery); assert.equal(p.bossEvery, g.bossEvery); }
    assert.equal(difficultyKeyOf('hard'), 'KHO_LUYEN'); assert.equal(difficultyKeyOf('???'), 'TU_LUYEN');
});

test('layoutRoadmapDays: đủ totalDays, ngày 1 học, ngày cuối Boss/Ôn, không 2 ngày đặc biệt liền nhau, nhịp đúng độ khó', () => {
    for (const [k, p] of Object.entries(DIFFICULTY_PROFILES)) for (const n of [1, 2, 3, 4, 7, 10, 30, 45, 100, 180]) {
        const t = layoutRoadmapDays(n, p); assert.equal(t.length, n, k + n); assert.equal(t[0], 'LESSON');
        if (n >= 3) assert.equal(t[n - 1], p.bossEvery > 0 ? 'BOSS' : 'REVIEW');
        for (let i = 1; i < n; i++) assert.ok(!(t[i] !== 'LESSON' && t[i - 1] !== 'LESSON'), `${k} n=${n} liền nhau ở ngày ${i + 1}`);
        if (p.bossEvery === 0) assert.ok(!t.includes('BOSS'));
    }
    assert.equal(layoutRoadmapDays(45, DIFFICULTY_PROFILES.TU_LUYEN).join('').replace(/LESSON/g, 'L').replace(/REVIEW/g, 'R').replace(/BOSS/g, 'B').slice(0, 9), 'LLLLRLLLB');   // 4 ngày học -> ôn, 3 ngày nữa (tổng 7) -> Boss
});

test('splitLessonsIntoParts: gộp bài khi ít ngày, tách bài khi nhiều ngày; không mất/không lặp mục nào; không ngày rỗng', () => {
    const L = lessons8();
    for (const k of [1, 3, 8, 12, 25, 48, 60]) {
        const parts = splitLessonsIntoParts(L, k); assert.ok(parts.length <= k && parts.length >= Math.min(k, L.length));
        assert.deepEqual(parts.flatMap(p => p.vocabulary.map(v => v.hanzi)).sort(), L.flatMap(l => l.vocabulary.map(v => v.hanzi)).sort(), 'k=' + k);
        assert.equal(parts.flatMap(p => p.keySentences).length, 96); assert.equal(parts.flatMap(p => p.grammarPoints).length, 16);
        parts.forEach(p => assert.ok(p.vocabulary.length + p.keySentences.length > 0));
    }
    assert.equal(splitLessonsIntoParts(L, 60).length, 8 * 6);   // mỗi bài tối đa floor(24/4)=6 phần
});

test('buildStudyRoadmap: 60 audio + 43 batch -> 45 ngày TU_LUYEN (học/ôn/Boss), audio đúng bài & đúng ngày chứa track, thẻ Flashcard', () => {
    const lessons = attachAudiosToLessons(lessons8(), toFiles(makeAudioNames())), rm = buildStudyRoadmap(lessons, { totalDays: 45, difficulty: 'TU_LUYEN', autoFlashcard: true, rnd: seq(5) });
    assert.equal(rm.days.length, 45); assert.deepEqual(rm.days.map(d => d.day), Array.from({ length: 45 }, (_, i) => i + 1));
    assert.equal(rm.stats.lessonDays + rm.stats.reviewDays + rm.stats.bossDays, 45); assert.ok(rm.stats.reviewDays >= 5 && rm.stats.bossDays >= 5); assert.equal(rm.days[44].type, 'BOSS');
    const study = rm.days.filter(d => d.type === 'LESSON');
    assert.deepEqual(study.flatMap(d => d.vocabulary.map(v => v.hanzi)).sort(), lessons.flatMap(l => l.vocabulary.map(v => v.hanzi)).sort());
    study.forEach(d => { assert.ok(d.questions.length >= 5 && d.questions.every(q => q.o.length === 4 && q.o[q.c])); d.audios.forEach(a => assert.ok(d.lessonNumbers.includes(a.lessonNumber))); });
    assert.equal(study.flatMap(d => d.audios).length, 60); assert.equal(new Set(study.flatMap(d => d.audios.map(a => a.fileName))).size, 60);
    study.forEach(d => d.audios.forEach(a => { if (d.tracks.includes(a.trackCode)) return; assert.ok(!study.some(o => o !== d && o.tracks.includes(a.trackCode) && o.lessonNumbers.includes(a.lessonNumber)), a.fileName + ' lẽ ra phải ở ngày chứa track'); }));
    rm.days.filter(d => d.type !== 'LESSON').forEach(d => { assert.ok(d.questions.length >= 6 && d.covers !== undefined || d.type === 'BOSS'); });
    assert.equal(rm.flashcards.length, 96); assert.ok(rm.flashcards.every(c => c.original && c.translated)); assert.ok(rm.flashcards.some(c => c.example.includes(' — ')));
    assert.equal(buildStudyRoadmap(lessons, { totalDays: 45 }).flashcards.length, 0); assert.deepEqual(rm.warnings, []);
});

test('buildStudyRoadmap: nâng lên 120/180 ngày -> đủ số ngày, ngày thừa thành Ôn Tập kèm cảnh báo; 4 độ khó; id cũ & lỗi đầu vào', () => {
    const lessons = lessons8();
    for (const d of ['NHAP_MON', 'TU_LUYEN', 'KHO_LUYEN', 'LUYEN_NGUC']) for (const n of [3, 20, 45, 120, 180]) {
        const rm = buildStudyRoadmap(lessons, { totalDays: n, difficulty: d }); assert.equal(rm.days.length, n, d + n); assert.equal(rm.days[0].type, 'LESSON');
        assert.deepEqual(rm.days.filter(x => x.type === 'LESSON').flatMap(x => x.vocabulary).length, 96);
    }
    const big = buildStudyRoadmap(lessons, { totalDays: 180, difficulty: 'TU_LUYEN' }); assert.ok(big.warnings.some(w => /Ôn Tập/.test(w)));
    assert.equal(buildStudyRoadmap(lessons, { totalDays: 5, difficulty: 'hardcore' }).difficulty, 'LUYEN_NGUC');
    assert.equal(buildStudyRoadmap(lessons, { totalDays: 9999 }).days.length, SCAN_LIMITS.maxDays);
    assert.throws(() => buildStudyRoadmap([], { totalDays: 45 }), /Không có bài học/);
});

test('roadmapToNodes: Ải đúng định dạng Đạo Lộ (id tb{day}-lesson|review|boss, Ải 1 mở, còn lại khoá), audio ở dạng kế hoạch', () => {
    const lessons = attachAudiosToLessons(lessons8(), toFiles(makeAudioNames())), nodes = roadmapToNodes(buildStudyRoadmap(lessons, { totalDays: 45, rnd: seq(9) }));
    assert.equal(nodes.length, 45); assert.equal(new Set(nodes.map(n => n.id)).size, 45); assert.equal(nodes[0].status, 'unlocked'); assert.ok(nodes.slice(1).every(n => n.status === 'locked'));
    assert.deepEqual([...new Set(nodes.map(n => n.type))].sort(), ['boss', 'lesson', 'review']);
    const n = nodes.find(x => x.type === 'lesson' && x.audio.length);
    assert.ok(n.lesson.vocab[0].original && n.lesson.pages.length && n.lesson.nos.length && n.lesson.sentences[0].zh);
    assert.ok(n.audio.every(a => Number.isInteger(a.sourceIndex) && a.name)); assert.ok(n.audio.some(a => /^\d+-\d+$/.test(a.track)));
    assert.ok(nodes.filter(x => x.type !== 'lesson').every(x => x.questions.length > 0 && !x.lesson));
});

// ---------------- Pool & pipeline ----------------
test('planBatches: chỉ gom trang liền nhau chưa đọc', () => {
    assert.deepEqual(planBatches(12, [3, 4], 5), [[1, 2], [5, 6, 7, 8, 9], [10, 11, 12]]);
    assert.deepEqual(planBatches(0, []), []);
});

test('runPool: tối đa 3 luồng; 429 -> giảm luồng + thử lại + hồi phục; lỗi thường thử lại rồi báo failed; kết quả đúng thứ tự', async () => {
    let active = 0, peak = 0, calls = 0; const events = [], limited = new Set([2, 3]);
    const r = await runPool(Array.from({ length: 12 }, (_, i) => i), async (i, _, attempt) => {
        active++; peak = Math.max(peak, active); calls++; await new Promise(r => setTimeout(r, 2)); active--;
        if (limited.has(i) && attempt === 0) throw Object.assign(new Error('429 Resource has been exhausted (quota)'), { kind: 'quota' });
        if (i === 7) throw new Error('lỗi lạ');
        return i * 10;
    }, { concurrency: 3, maxAttempts: 3, sleep: instant, rnd: () => 0.5, recoverAfter: 3, onEvent: e => events.push(e.type + (e.limit || '')) });
    assert.ok(peak <= 3 && peak >= 2); assert.equal(r.aborted, null);
    assert.ok(events.includes('throttle2')); assert.ok(events.some(e => e.startsWith('recover')));
    assert.deepEqual(r.results.map(x => x.status), Array.from({ length: 12 }, (_, i) => i === 7 ? 'failed' : 'ok')); assert.equal(r.results[5].value, 50); assert.ok(r.minLimit <= 2);
    assert.ok(calls >= 12 + 2 + 2);   // 2 mục bị 429 chạy lại + mục 7 thử đủ 3 lần
});

test('runPool: Key sai -> dừng ngay (fatal); thất bại liên tiếp -> dừng (streak); bấm Dừng -> các mục chưa chạy là cancelled', async () => {
    const f = await runPool([1, 2, 3, 4, 5, 6], async (i) => { await new Promise(r => setTimeout(r, 1)); if (i === 1) throw Object.assign(new Error('API key not valid'), { kind: 'invalid' }); return i; }, { concurrency: 1, sleep: instant });
    assert.equal(f.aborted, 'fatal'); assert.equal(f.results[0].status, 'failed'); assert.ok(f.results.slice(1).every(x => x.status === 'cancelled'));
    const s = await runPool(Array.from({ length: 10 }, (_, i) => i), async () => { throw new Error('mạng lỗi'); }, { concurrency: 1, maxAttempts: 1, maxConsecutiveFailures: 3, sleep: instant });
    assert.equal(s.aborted, 'streak'); assert.equal(s.results.filter(x => x.status === 'failed').length, 3);
    let n = 0; const c = await runPool(Array.from({ length: 10 }, (_, i) => i), async (i) => { n++; return i; }, { concurrency: 2, isCancelled: () => n >= 4, sleep: instant });
    assert.equal(c.aborted, 'cancelled'); assert.ok(c.results.some(x => x.status === 'cancelled') && n < 10);
    assert.ok(isRateLimitError(new Error('HTTP 429')) && !isRateLimitError(new Error('timeout')));
});

// "AI giả": đọc nhãn "TRANG n" trong parts rồi trả JSON từ fixture theo đúng các trang đó
const fakeAI = (batches, hooks = {}) => {
    const byPage = new Map(); batches.forEach(b => { const m = String(b.pageRange).match(/(\d+)\D+(\d+)/), a = +m[1], z = +m[2]; for (let p = a; p <= z; p++) byPage.set(p, b); });
    const stats = { calls: 0, pagesSeen: [] };
    const callModel = async (parts, pages) => {
        stats.calls++; stats.pagesSeen.push(...pages); if (hooks.before) await hooks.before(pages, stats);
        const b = byPage.get(pages[0]), keep = (arr) => arr;   // fixture chia batch 5 trang trùng với planBatches nên trả nguyên batch
        return JSON.stringify({ ...b, pageRange: pages[0] + '-' + pages[pages.length - 1], vocabulary: keep(b.vocabulary), grammarPoints: b.grammarPoints, keySentences: b.keySentences });
    };
    return { callModel, stats };
};
const memStore = () => { const rec = []; return { rec, loadBatches: async () => rec.map(r => JSON.parse(JSON.stringify(r))), saveBatch: async (r) => { rec.push(JSON.parse(JSON.stringify(r))); } }; };
const fakeRender = async (pages) => pages.map(p => ({ page: p, base64: 'QUJD' }));

test('runScanPipeline end-to-end: 212 trang -> 43 batch (5 trang) -> mergeScanBatches đúng 8 bài; kèm thông số gửi AI', async () => {
    const batches = makeHsk3Batches(), ai = fakeAI(batches), store = memStore(); let lastParts;
    const res = await runScanPipeline({ numPages: TOTAL_PAGES, bookTitle: 'HSK3', store, renderPages: fakeRender, callModel: async (parts, pages) => { lastParts = parts; return ai.callModel(parts, pages); }, sleep: instant });
    assert.equal(ai.stats.calls, 43); assert.equal(res.batchResults.length, 43); assert.deepEqual(res.failedPages, []); assert.equal(res.aborted, null);
    assert.equal(lastParts[0].text.includes('HSK3'), true); assert.equal(lastParts.filter(p => p.inline_data).length, 2);   // batch cuối chỉ 2 trang (211-212)
    assert.equal(store.rec.length, 43); assert.equal(mergeScanBatches(res.batchResults).length, 8);
});

test('runScanPipeline RESUME: dừng giữa chừng rồi chạy lại cùng kho -> chỉ đọc trang còn thiếu, kết quả giống hệt chạy 1 mạch', async () => {
    const batches = makeHsk3Batches(), store = memStore(); let cancel = false;
    const ai1 = fakeAI(batches, { before: async (_, st) => { if (st.calls >= 15) cancel = true; } });
    const r1 = await runScanPipeline({ numPages: TOTAL_PAGES, store, renderPages: fakeRender, callModel: ai1.callModel, isCancelled: () => cancel, sleep: instant });
    assert.equal(r1.aborted, 'cancelled'); const saved1 = store.rec.length; assert.ok(saved1 >= 10 && saved1 < 43, 'đã lưu ' + saved1);
    const ai2 = fakeAI(batches), progress = [];
    const r2 = await runScanPipeline({ numPages: TOTAL_PAGES, store, renderPages: fakeRender, callModel: ai2.callModel, sleep: instant, onProgress: p => progress.push(p) });
    assert.equal(r2.aborted, null); assert.equal(ai2.stats.calls, 43 - saved1); assert.equal(r2.resumedPages, saved1 * 5 - (saved1 > 42 ? 3 : 0));
    const doneBefore = new Set(store.rec.slice(0, saved1).flatMap(r => r.pages)); assert.ok(ai2.stats.pagesSeen.every(p => !doneBefore.has(p)), 'không được đọc lại trang đã lưu');
    assert.match(progress[0].message, /Tiếp tục/);
    const merged = mergeScanBatches(r2.batchResults), once = mergeScanBatches((await runScanPipeline({ numPages: TOTAL_PAGES, store: memStore(), renderPages: fakeRender, callModel: fakeAI(batches).callModel, sleep: instant })).batchResults);
    assert.deepEqual(merged, once);
    const r3 = await runScanPipeline({ numPages: TOTAL_PAGES, store, renderPages: fakeRender, callModel: async () => { throw new Error('không được gọi'); }, sleep: instant });   // chạy lại lần 3: xong sạch, 0 lần gọi AI
    assert.equal(r3.resumedPages, TOTAL_PAGES);
});

test('runScanPipeline: JSON bị cắt cụt -> chia đôi batch; lỗi 429 -> giảm luồng nhưng vẫn đọc đủ; trang chụp lỗi -> failedPages; Key sai -> aborted fatal', async () => {
    const batches = makeHsk3Batches(), ai = fakeAI(batches); let truncated = 0, limited = 0;
    const res = await runScanPipeline({ numPages: 40, store: memStore(), renderPages: async (pages) => pages.filter(p => p !== 13).map(p => ({ page: p, base64: 'QQ==' })), config: { concurrency: 3 }, sleep: instant, rnd: () => 0.5,
        callModel: async (parts, pages) => {
            if (pages.length === 5 && pages[0] === 6 && !truncated++) return '{"pageRange":"6-10","vocabulary":[{"hanzi":"行';   // cắt cụt
            if (pages[0] === 16 && !limited++) throw Object.assign(new Error('429 quota exceeded'), { kind: 'quota' });
            const out = JSON.parse(await ai.callModel(parts, pages)); out.vocabulary = out.vocabulary.filter(v => true); return JSON.stringify(out);
        } });
    assert.equal(truncated, 1); assert.deepEqual(res.failedPages, [13]); assert.equal(res.aborted, null); assert.ok(res.minLimit <= 2);
    assert.ok(res.batchResults.some(b => b.pageRange === '6-8') && res.batchResults.some(b => b.pageRange === '9-10'), 'batch 6-10 phải được chia thành 6-8 và 9-10');
    const fatal = await runScanPipeline({ numPages: 20, store: memStore(), renderPages: fakeRender, callModel: async () => { throw Object.assign(new Error('API key not valid'), { kind: 'invalid' }); }, sleep: instant });
    assert.equal(fatal.aborted, 'fatal'); assert.match(fatal.fatalError.message, /key/i);
});

// ---------------- Zip ----------------
const crc32 = (buf) => { let c, crc = 0xFFFFFFFF; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; };
const makeZip = (entries) => {   // entries: [{name, data:Buffer, deflate?:bool, utf8?:bool}]
    const locals = [], centrals = []; let off = 0;
    for (const e of entries) {
        const name = Buffer.from(e.name, 'utf8'), raw = e.data || Buffer.alloc(0), comp = e.deflate ? deflateRawSync(raw) : raw, flags = e.utf8 === false ? 0 : 0x800, method = e.deflate ? 8 : 0, crc = crc32(raw);
        const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
        const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
        locals.push(lh, name, comp); centrals.push(ch, name); off += 30 + name.length + comp.length;
    }
    const cd = Buffer.concat(centrals), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
    return new Blob([Buffer.concat([...locals, cd, end])]);
};

test('zipReader: giải nén audio (Stored + Deflate), giữ đường dẫn thư mục, bỏ thư mục/__MACOSX/tệp không phải audio; tên tiếng Việt UTF-8', async () => {
    const mp3 = (s) => Buffer.from('ID3' + s.repeat(50));
    const zip = makeZip([{ name: 'HSK3/', data: Buffer.alloc(0) }, { name: 'HSK3/Bài 1/1.mp3', data: mp3('a'), deflate: true }, { name: 'HSK3/Bài 1/2.mp3', data: mp3('b') }, { name: '01-3.mp3', data: mp3('c'), deflate: true }, { name: '__MACOSX/._01-3.mp3', data: mp3('x') }, { name: 'doc.pdf', data: mp3('p') }, { name: '08-4.MP3', data: mp3('z'), deflate: true }]);
    const entries = await listZipEntries(zip); assert.equal(entries.length, 7);
    const rep = {}, files = await extractAudioFromZip(zip, { report: rep });
    assert.deepEqual(files.map(f => f.name), ['1.mp3', '2.mp3', '01-3.mp3', '08-4.MP3']); assert.deepEqual(files.map(f => f.zipPath), ['HSK3/Bài 1/1.mp3', 'HSK3/Bài 1/2.mp3', '01-3.mp3', '08-4.MP3']);
    assert.equal(Buffer.from(await files[0].arrayBuffer()).toString().slice(0, 5), 'ID3aa'); assert.equal(Buffer.from(await files[1].arrayBuffer()).toString().slice(3, 5), 'bb'); assert.equal(files[0].type, 'audio/mpeg');
    assert.equal(rep.ignored, 2); assert.equal(rep.errors.length, 0);
    const att = {}; const L = attachAudiosToLessons(lessons8(), files, att);   // zipPath giúp nhận ra "Bài 1/1.mp3" dù tên tệp chỉ là "1.mp3"
    assert.equal(att.matched, 4); assert.deepEqual(L[0].audios.map(a => a.trackCode || a.fileName), ['1-1', '1-2', '1-3']); assert.equal(L[7].audios[0].trackCode, '8-4');
});

test('zipReader: tệp hỏng/không phải zip -> lỗi tiếng Việt; mục hỏng chỉ bỏ riêng nó', async () => {
    await assert.rejects(() => listZipEntries(new Blob([Buffer.alloc(100, 1)])), /ZIP/); await assert.rejects(() => listZipEntries(new Blob([])), /ZIP/);
    const ok = makeZip([{ name: 'a/1-1.mp3', data: Buffer.from('xx'), deflate: true }, { name: 'a/1-2.mp3', data: Buffer.from('yy') }]);
    const bytes = Buffer.from(await ok.arrayBuffer()); bytes.writeUInt32LE(0xdeadbeef, 0);   // phá chữ ký local header của mục đầu
    const rep = {}, files = await extractAudioFromZip(new Blob([bytes]), { report: rep });
    assert.equal(files.length, 1); assert.equal(rep.errors.length, 1); assert.match(rep.errors[0], /1-1\.mp3/);
});

// ---------------- Lưu audio / nội dung nặng (sửa lỗi > 1 MB) ----------------
test('persistPlannedAudios: lưu đúng tệp theo sourceIndex, đổi kế hoạch thành {id}, tệp lỗi bị bỏ và báo lại', async () => {
    const lessons = attachAudiosToLessons(lessons8(), toFiles(makeAudioNames())), nodes = roadmapToNodes(buildStudyRoadmap(lessons, { totalDays: 45, rnd: seq(2) }));
    const files = toFiles(makeAudioNames()), stored = new Map(); let id = 0;
    const r = await persistPlannedAudios(nodes, files, 12345, { newId: () => 'a' + (++id), put: async (k, f) => { if (f.name === '03-5.mp3') throw new Error('hết dung lượng'); stored.set(k, f.name); } });
    assert.equal(r.stored, 59); assert.deepEqual(r.failed, ['03-5.mp3']); assert.equal(stored.size, 59);
    const a = r.nodes.find(n => n.audio && n.audio.length).audio[0]; assert.ok(a.id && !('sourceIndex' in a) && stored.get('12345:' + a.id) === a.name);
});

const fakeDb = () => { const docs = new Map(), mk = (path) => ({ set: async (d) => { docs.set(path, JSON.parse(JSON.stringify(d))); }, get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }), delete: async () => { docs.delete(path); }, collection: (c) => ({ doc: (id) => mk(path + '/' + c + '/' + id) }) }); return { docs, collection: (c) => ({ doc: (id) => mk(c + '/' + id) }) }; };

test('pathContent: tách nội dung nặng -> hồ sơ nhỏ hơn nhiều, mở Ải tải lại đầy đủ; Ải cũ (còn vocab) trả luôn; mất mạng -> missing', async () => {
    const lessons = attachAudiosToLessons(lessons8(), toFiles(makeAudioNames())), full = roadmapToNodes(buildStudyRoadmap(lessons, { totalDays: 45, difficulty: 'LUYEN_NGUC', rnd: seq(4) }));
    const { nodes, chunks, content } = splitHeavyLessons(full);
    assert.ok(bytesOf(nodes) < bytesOf(full) * 0.85); assert.ok(chunks.length >= 1); assert.equal(Object.keys(content).length, full.filter(n => n.lesson).length);
    const n0 = nodes.find(n => n.lesson); assert.ok(!n0.lesson.vocab && n0.lesson.words.length && n0.lesson.counts.v > 0 && n0.lesson.ref === 0 && n0.lesson.pages.length && n0.lesson.nos.length);
    const db = fakeDb(); await savePathContent(db, 'u1', 'k1', chunks); assert.ok(db.docs.has('users/u1/private/pathbook_k1_0'));
    clearContentCache(); const got = await loadLessonFull(db, 'u1', 'k1', n0), orig = full.find(n => n.id === n0.id).lesson;
    assert.deepEqual(got.vocab, orig.vocab); assert.deepEqual(got.sentences, orig.sentences); assert.deepEqual(got.gram || [], orig.gram); assert.equal(got.pages.length, orig.pages.length);
    assert.equal(await loadLessonFull(db, 'u1', null, full[0]) === full[0].lesson, true);   // Ải cũ: không ref -> trả nguyên
    clearContentCache(); const broken = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({ get: async () => { throw new Error('offline'); } }) }) }) }) };
    assert.equal((await loadLessonFull(broken, 'u1', 'k1', n0)).missing, true);
    const many = splitHeavyLessons(full, 3000); assert.ok(many.chunks.length > 3); assert.ok(Object.values(many.nodes.filter(n => n.lesson).map(n => n.lesson.ref)).every(r => r < many.chunks.length));
    const writeFail = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({ set: async () => { throw new Error('permission-denied'); } }) }) }) }) };
    await assert.rejects(() => savePathContent(writeFail, 'u1', 'k', chunks), /Không lưu được nội dung bài học/);
});

test('fitNodesToBudget + docBudgetFor: rút câu hỏi từng nấc cho vừa ngân sách; quá thì báo rõ; đo byte UTF-8 (không dùng .length)', () => {
    const lessons = lessons8(), nodes = splitHeavyLessons(roadmapToNodes(buildStudyRoadmap(lessons, { totalDays: 180, difficulty: 'LUYEN_NGUC', rnd: seq(8) }))).nodes;
    const size = bytesOf(nodes); assert.equal(fitNodesToBudget(nodes, size + 1), nodes);
    const fit = fitNodesToBudget(nodes, size * 0.6); assert.ok(bytesOf(fit) <= size * 0.6); assert.ok(fit.filter(n => n.type === 'lesson').every(n => n.questions.length >= 5)); assert.equal(fit.length, nodes.length);
    assert.throws(() => fitNodesToBudget(nodes, 1000), /KB.*1 MB/s);
    assert.equal(bytesOf('汉'), 5); assert.ok(bytesOf('汉语') > JSON.stringify('汉语').length);
    const bd = docBudgetFor({ uid: 'x', library: Array(500).fill('quiz'.repeat(100)), examPathSaves: [], examPath: { huge: 'x'.repeat(900000) } }, 940000);
    assert.equal(bd.top[0][0], 'library'); assert.ok(bd.budget > 700000 && bd.budget < 940000);   // examPath cũ sẽ bị thay nên không tính
});

test('END-TO-END (đúng ví dụ yêu cầu): batchResults + 01-1…08-4.mp3 -> lộ trình 45 ngày -> Ải; dung lượng hồ sơ nằm trong ngân sách ở 45/120/180 ngày', () => {
    const batchResults = makeHsk3Batches(), audioFiles = toFiles(makeAudioNames());
    const merged = mergeScanBatches(batchResults), withAudio = attachAudiosToLessons(merged, audioFiles);
    const roadmap = buildStudyRoadmap(withAudio, { totalDays: 45, difficulty: 'TU_LUYEN', autoFlashcard: true, rnd: seq(1) });
    assert.equal(roadmap.days.length, 45); assert.equal(roadmap.flashcards.length, 96);
    for (const [days, diff] of [[45, 'TU_LUYEN'], [120, 'KHO_LUYEN'], [180, 'LUYEN_NGUC']]) {
        const nodes = roadmapToNodes(buildStudyRoadmap(withAudio, { totalDays: days, difficulty: diff, rnd: seq(days) })), slim = splitHeavyLessons(nodes).nodes;
        assert.equal(nodes.length, days); assert.ok(bytesOf(fitNodesToBudget(slim, 600000)) <= 600000, days + ' ngày');
    }
});

test('legacyPageToBatch: nhập kết quả đọc của bản cũ (kho ocr) -> gộp ra đúng bài, trang bìa/phụ lục không làm bẩn bài', () => {
    const V = (o, t) => ({ original: o, pinyin: 'py', pos: 'dt.', translated: t, track: '1-4' });
    const old = [{ page: 1, kind: 'cover', lessonNo: null, vocab: [], sentences: [], grammar: [], tracks: [] },
        { page: 3, kind: 'lesson', lessonNo: 1, lessonTitle: '我们去机场接你们', vocab: [], sentences: [], grammar: [], tracks: ['1-1'] },
        { page: 4, kind: 'vocab', lessonNo: null, vocab: [V('行李', 'hành lý')], sentences: [], grammar: [], tracks: ['1-4'] },
        { page: 5, kind: 'text', lessonNo: null, vocab: [], sentences: [{ zh: '你好。', pinyin: 'Nǐ hǎo.', vi: 'Xin chào.', speaker: 'A', track: '1-2' }], grammar: [{ title: '把字句', note: 'giải thích', examples: ['x'] }], tracks: [] },
        { page: 9, kind: 'other', lessonNo: 1, lessonTitle: 'đáp án', vocab: [V('附录', 'phụ lục')], sentences: [], grammar: [], tracks: [] }];
    const L = mergeScanBatches(old.map(legacyPageToBatch));
    assert.equal(L.length, 1); assert.equal(L[0].lessonNumber, 1); assert.equal(L[0].title, '我们去机场接你们');
    assert.deepEqual(L[0].vocabulary.map(v => v.hanzi), ['行李']); assert.equal(L[0].vocabulary[0].meaningVi, 'hành lý'); assert.equal(L[0].keySentences[0].meaningVi, 'Xin chào.');
    assert.equal(L[0].grammarPoints[0].explanationVi, 'giải thích'); assert.deepEqual(L[0].pages, [3, 4, 5]); assert.ok(L[0].tracks.includes('1-4'));
});

import { cleanRegions, normalizeBatch as _nb } from './scanSchema.js';
import { buildStudyRoadmap as _bsr, roadmapToNodes as _r2n } from './studyRoadmap.js';
import { mergeScanBatches as _msb } from './scanMerge.js';
test('khung AI cắt: làm sạch toạ độ, đi từ batch -> bài -> Ải (lesson.pr)', () => {
    assert.deepEqual(cleanRegions([{ kind: 'vocab', x: -5, y: 100, w: 2000, h: 300 }, { kind: 'x', x: 10, y: 5, w: 10, h: 10 }, { kind: 'text', x: 0, y: 500, w: 500, h: 200 }]),
        [{ kind: 'vocab', x: 0, y: 100, w: 1000, h: 300 }, { kind: 'text', x: 0, y: 500, w: 500, h: 200 }]);
    const batch = { pageRange: '3-3', lessonHint: { lessonNumber: 1, title: 'T', isContinuation: false }, pageLessons: [{ page: 3, lessonNumber: 1, tracks: [], regions: [{ kind: 'vocab', x: 50, y: 100, w: 900, h: 400 }] }],
        vocabulary: [{ lessonNumber: 1, hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', partOfSpeech: '' }, { lessonNumber: 1, hanzi: '谢谢', pinyin: 'xièxie', meaningVi: 'cảm ơn', partOfSpeech: '' }, { lessonNumber: 1, hanzi: '再见', pinyin: 'zàijiàn', meaningVi: 'tạm biệt', partOfSpeech: '' }, { lessonNumber: 1, hanzi: '老师', pinyin: 'lǎoshī', meaningVi: 'giáo viên', partOfSpeech: '' }], grammarPoints: [], keySentences: [] };
    const lessons = _msb([batch]); assert.deepEqual(lessons[0].pageRegions[3], [{ kind: 'vocab', x: 50, y: 100, w: 900, h: 400 }]);
    const node = _r2n(_bsr(lessons, { totalDays: 3, difficulty: 'TU_LUYEN' })).find(n => n.type === 'lesson');
    assert.deepEqual(node.lesson.pr, { 3: [['v', 50, 100, 900, 400]] });
});

test('sách 8 bài xếp ít ngày (gộp bài): AI Ôn Tập vẫn đủ 8 bài, mỗi bài đúng từ của mình', async () => {
    const { lessonDecksFromNodes } = await import('../lessonDecks.js');
    const L = lessons8();
    for (const totalDays of [5, 45]) {
        const decks = lessonDecksFromNodes(roadmapToNodes(buildStudyRoadmap(L, { totalDays, difficulty: 'TU_LUYEN' })));
        assert.deepEqual(decks.map(d => d.lessonId), L.map(l => 'n' + l.lessonNumber), totalDays + ' ngày');
        assert.deepEqual(decks.map(d => d.items.map(i => i.original)), L.map(l => [...new Set(l.vocabulary.map(v => v.hanzi))]));
    }
});
