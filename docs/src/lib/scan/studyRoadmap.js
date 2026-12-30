// ============================================================
// 🗺️ CHIA LỘ TRÌNH HỌC.  THUẦN HÀM (test ở scanCurriculum.test.mjs).
//
//   buildStudyRoadmap(lessons, { totalDays, difficulty, autoFlashcard })
//        -> { days:[LESSON|REVIEW|BOSS], flashcards, stats, warnings }   (totalDays = TỔNG số ngày, đã gồm ngày Ôn Tập + Boss)
//   roadmapToNodes(roadmap)   chuyển thành các Ải (lesson/review/boss) đúng định dạng Đạo Lộ để Bát Quái Đồ, Đạo Hữu Bảng... dùng chung
// ============================================================
import { SCAN_LIMITS } from './scanSchema.js';
import { normHan, normPinyin } from './scanMerge.js';

// Khớp config/gameData.js (EXAM_DIFFICULTY) - có test đối chiếu để 2 nơi không lệch nhau.
export const DIFFICULTY_PROFILES = Object.freeze({
    NHAP_MON: { id: 'ez', name: 'Nhập Môn', qPerDay: 6, reviewEvery: 5, bossEvery: 0 },
    TU_LUYEN: { id: 'normal', name: 'Tu Luyện', qPerDay: 10, reviewEvery: 4, bossEvery: 7 },
    KHO_LUYEN: { id: 'hard', name: 'Khổ Luyện', qPerDay: 14, reviewEvery: 3, bossEvery: 5 },
    LUYEN_NGUC: { id: 'hardcore', name: 'Luyện Ngục', qPerDay: 20, reviewEvery: 2, bossEvery: 3 }
});
export const difficultyKeyOf = (idOrKey) => Object.keys(DIFFICULTY_PROFILES).find(k => k === idOrKey || DIFFICULTY_PROFILES[k].id === idOrKey) || 'TU_LUYEN';
const MIN_ITEMS_PER_PART = 4;   // 1 ngày học tách từ 1 bài cần >= ngần này từ+câu (đủ sinh câu hỏi trắc nghiệm)

// ---------- Bố cục các ngày ----------
/**
 * Sắp loại từng ngày: LESSON xen REVIEW (sau mỗi `reviewEvery` ngày học) và BOSS (sau mỗi `bossEvery` ngày học, thắng REVIEW khi trùng).
 * Ngày 1 luôn là LESSON; ngày cuối là BOSS (hoặc REVIEW tổng kết khi độ khó không có Boss); không bao giờ có 2 ngày đặc biệt liền nhau ở cuối.
 */
export function layoutRoadmapDays(totalDays, { reviewEvery, bossEvery }) {
    const n = Math.max(1, Math.floor(totalDays) || 1);
    if (n === 1) return ['LESSON'];
    if (n === 2) return ['LESSON', 'REVIEW'];
    const types = []; let studyCount = 0, since = 0;
    for (let d = 1; d < n; d++) {
        let t = 'LESSON';
        if (since > 0 && bossEvery > 0 && studyCount % bossEvery === 0) t = 'BOSS';
        else if (since > 0 && reviewEvery > 0 && since >= reviewEvery) t = 'REVIEW';
        if (t !== 'LESSON' && d === n - 1) t = 'LESSON';   // sát ngày cuối: học thêm thay vì chồng 2 ngày đặc biệt
        if (t === 'LESSON') { studyCount++; since++; } else since = 0;
        types.push(t);
    }
    types.push(bossEvery > 0 ? 'BOSS' : 'REVIEW');
    return types;
}

// ---------- Chia bài thành các phần học ----------
const chunkEven = (arr, k) => { const out = []; for (let i = 0; i < k; i++) out.push(arr.slice(Math.floor(arr.length * i / k), Math.floor(arr.length * (i + 1) / k))); return out; };
const weightOf = (l) => Math.max(1, l.vocabulary.length + l.keySentences.length + 2 * l.grammarPoints.length);
const partTracks = (p) => [...new Set([...p.pages.flatMap(pg => (p.pageTracks && p.pageTracks[pg]) || []), ...p.vocabulary.map(v => v.track), ...p.keySentences.map(s => s.track)].filter(Boolean))];
const titleOf = (l) => `Bài ${l.lessonNumber}${l.title ? ': ' + l.title : ''}`;

// Audio của 1 bài chia cho các phần: audio có mã track khớp nội dung phần nào -> phần đó, còn lại chia đều theo thứ tự track.
function distributeAudios(parts, audios) {
    if (!audios.length) return;
    const owner = audios.map(a => (a.trackCode ? parts.findIndex(p => p.tracks.includes(a.trackCode)) : -1));
    const rest = audios.map((_, i) => i).filter(i => owner[i] < 0);
    rest.forEach((ai, k) => { owner[ai] = Math.min(parts.length - 1, Math.floor(k * parts.length / rest.length)); });
    parts.forEach((p, j) => { p.audios = audios.filter((_, i) => owner[i] === j); });
}

/**
 * Chia các bài thành đúng k "phần học" (mỗi phần = nội dung 1 ngày LESSON).
 *  - k <= số bài: gộp bài liên tiếp, cân theo khối lượng.
 *  - k  > số bài: mỗi bài >= 1 phần, ngày thừa chia theo khối lượng (mỗi phần >= MIN_ITEMS_PER_PART mục).
 * Có thể trả ÍT hơn k phần khi nội dung không đủ để chia nhỏ hơn nữa (không bao giờ tạo ngày rỗng).
 */
export function splitLessonsIntoParts(lessons, k) {
    const L = lessons.length; k = Math.max(1, Math.floor(k) || 1);
    if (!L) return [];
    const make = (g, src) => { const p = { lessonNumbers: g.map(l => l.lessonNumber), title: src.title, pages: src.pages, pageTracks: Object.assign({}, ...g.map(l => l.pageTracks || {})), pageRegions: Object.assign({}, ...g.map(l => l.pageRegions || {})), vocabulary: src.vocabulary, grammarPoints: src.grammarPoints, keySentences: src.keySentences, audios: src.audios || [] }; p.tracks = partTracks(p); return p; };
    if (k <= L) {
        const total = lessons.reduce((a, l) => a + weightOf(l), 0), out = []; let i = 0, cum = 0;
        for (let d = 0; d < k; d++) {
            const remain = k - d - 1, g = [], target = total * (d + 1) / k;
            if (d === k - 1) while (i < L) g.push(lessons[i++]);
            else do { g.push(lessons[i]); cum += weightOf(lessons[i]); i++; } while (i < L - remain && cum < target);
            out.push(make(g, {
                title: g.length === 1 ? titleOf(g[0]) : `Bài ${g[0].lessonNumber}-${g[g.length - 1].lessonNumber}`,
                pages: g.flatMap(l => l.pages), vocabulary: g.length > 1 ? g.flatMap(l => l.vocabulary.map(v => ({ ...v, lessonNumber: l.lessonNumber }))) : g.flatMap(l => l.vocabulary), grammarPoints: g.flatMap(l => l.grammarPoints),
                keySentences: g.flatMap(l => l.keySentences), audios: g.flatMap(l => l.audios || [])
            }));
        }
        return out;
    }
    const cap = lessons.map(l => Math.max(1, Math.floor((l.vocabulary.length + l.keySentences.length) / MIN_ITEMS_PER_PART)));
    const sumW = lessons.reduce((a, l) => a + weightOf(l), 0), extra0 = k - L;
    const want = lessons.map(l => extra0 * weightOf(l) / sumW), count = lessons.map(() => 1);
    for (let extra = extra0; extra > 0; extra--) {   // mỗi ngày thừa -> bài đang "thiếu suất" nhất và còn chỗ chia
        let best = -1, score = -Infinity;
        count.forEach((c, i) => { if (c < cap[i] && want[i] - (c - 1) > score) { score = want[i] - (c - 1); best = i; } });
        if (best < 0) break;
        count[best]++;
    }
    const out = [];
    lessons.forEach((l, i) => {
        const p = count[i], pg = chunkEven(l.pages, p), vo = chunkEven(l.vocabulary, p), se = chunkEven(l.keySentences, p), gr = chunkEven(l.grammarPoints, p);
        const parts = Array.from({ length: p }, (_, j) => make([l], { title: titleOf(l) + (p > 1 ? ` (${j + 1}/${p})` : ''), pages: pg[j], vocabulary: vo[j], keySentences: se[j], grammarPoints: gr[j] }));
        distributeAudios(parts, l.audios || []);
        out.push(...parts);
    });
    return out;
}

// ---------- Câu hỏi & thẻ ----------
const shuffle = (arr, rnd) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// ---------- Câu hỏi trắc nghiệm của 1 ngày học ----------
// Đáp án nhiễu ưu tiên lấy từ CÙNG bài, thiếu thì lấy từ cả sách -> ngày chỉ có 1-2 từ vẫn ra câu hỏi đủ 4 đáp án.
const mcq = (q, right, near, far, rnd) => {
    const wrong = [...new Set([...shuffle(near, rnd), ...shuffle(far, rnd)].filter(x => x && x !== right))].slice(0, 3);
    if (!right || wrong.length < 3) return null;
    const o = shuffle([right, ...wrong], rnd); return { q, type: 'single', o, c: o.indexOf(right) };
};
export function partQuestions(part, book, qCount, rnd = Math.random) {
    const near = (arr, key) => arr.filter(x => part.lessonNumbers.includes(x.lessonNumber)).map(x => x[key]);
    const mean = book.vocabulary.map(v => v.meaningVi), nearMean = near(book.vocabulary, 'meaningVi');
    const pin = book.vocabulary.map(v => v.pinyin), nearPin = near(book.vocabulary, 'pinyin');
    const sent = book.keySentences.map(s => s.meaningVi), nearSent = near(book.keySentences, 'meaningVi');
    const meaningQs = shuffle(part.vocabulary, rnd).map(v => mcq(`Nghĩa của "${v.hanzi}"${v.pinyin ? ' (' + v.pinyin + ')' : ''} là gì?`, v.meaningVi, nearMean, mean, rnd));
    const pinyinQs = shuffle(part.vocabulary.filter(v => v.pinyin), rnd).map(v => mcq(`Phiên âm của "${v.hanzi}" là gì?`, v.pinyin, nearPin, pin, rnd));
    const sentQs = shuffle(part.keySentences.filter(s => s.meaningVi && s.hanzi.length >= 2), rnd).map(s => mcq(`Câu "${s.hanzi}" có nghĩa là gì?`, s.meaningVi, nearSent, sent, rnd));
    const nV = Math.ceil(qCount * 0.5), nP = Math.floor(qCount * 0.2);
    const out = []; const seen = new Set();
    const take = (list, n) => { for (const q of list) { if (out.length >= qCount || n <= 0) break; if (q && !seen.has(q.q)) { seen.add(q.q); out.push(q); n--; } } };
    take(meaningQs, nV); take(pinyinQs, nP); take(sentQs, qCount - nV - nP);
    take(meaningQs, qCount); take(sentQs, qCount); take(pinyinQs, qCount);   // thiếu thì bù từ loại còn dư
    return out.length ? shuffle(out, rnd) : [{ q: `Bạn đã học xong phần "${part.title}" chưa?`, type: 'single', o: ['Rồi, mình đã học xong', 'Chưa học'], c: 0 }];
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sample = (recent, older, n, rnd) => [...shuffle(recent, rnd), ...shuffle(older, rnd)].slice(0, n);
const rangeTitle = (nos) => { const u = [...new Set(nos)].sort((a, b) => a - b); return !u.length ? '' : (u.length === 1 ? 'Bài ' + u[0] : `Bài ${u[0]}-${u[u.length - 1]}`); };

// Thẻ Flashcard: mỗi từ (khử trùng hanzi+pinyin) kèm 1 câu ví dụ trong chính bài nếu có - cùng định dạng SRS.addDeck.
export function buildFlashcards(lessons) {
    const seen = new Set(), out = [];
    lessons.forEach(l => l.vocabulary.forEach(v => {
        const k = normHan(v.hanzi) + '|' + normPinyin(v.pinyin); if (seen.has(k)) return; seen.add(k);
        const ex = l.keySentences.find(s => s.hanzi.includes(v.hanzi));
        out.push({ original: v.hanzi, translated: v.meaningVi, pinyin: v.pinyin || '', example: ex ? (ex.meaningVi ? ex.hanzi + ' — ' + ex.meaningVi : ex.hanzi) : '', pos: v.partOfSpeech || '' });
    }));
    return out;
}

// ---------- Lộ trình ----------
/**
 * @param {object[]} lessonsWithAudios kết quả attachAudiosToLessons (hoặc mergeScanBatches, khi không có audio)
 * @param {{totalDays?:number, difficulty?:string, autoFlashcard?:boolean, rnd?:function}} opts
 *        difficulty: NHAP_MON | TU_LUYEN | KHO_LUYEN | LUYEN_NGUC (cũng nhận id cũ ez/normal/hard/hardcore)
 * @returns {{totalDays:number, difficulty:string, days:object[], flashcards:object[], stats:object, warnings:string[]}}
 */
export function buildStudyRoadmap(lessonsWithAudios, { totalDays = 45, difficulty = 'TU_LUYEN', autoFlashcard = false, rnd = Math.random } = {}) {
    const lessons = (lessonsWithAudios || []).filter(l => l && l.lessonNumber > 0).sort((a, b) => a.lessonNumber - b.lessonNumber);
    if (!lessons.length) throw new Error('Không có bài học nào để xếp lộ trình.');
    const key = difficultyKeyOf(difficulty), prof = DIFFICULTY_PROFILES[key], warnings = [];
    let n = Math.floor(Number(totalDays)) || 45; const clamped = clamp(n, 1, SCAN_LIMITS.maxDays);
    if (clamped !== n) warnings.push(`Số ngày ${n} nằm ngoài giới hạn, đã đổi thành ${clamped}.`); n = clamped;

    const types = layoutRoadmapDays(n, prof);
    const studySlots = types.filter(t => t === 'LESSON').length;
    const parts = splitLessonsIntoParts(lessons, studySlots);
    if (parts.length < studySlots) warnings.push(`Nội dung chỉ đủ chia thành ${parts.length} ngày học; ${studySlots - parts.length} ngày còn lại chuyển thành ngày Ôn Tập.`);

    const qCount = Math.max(5, prof.qPerDay), reviewQ = clamp(Math.round(prof.qPerDay * 0.8), 6, 16), bossQ = clamp(prof.qPerDay + 4, 10, 24);
    const bookPool = { vocabulary: lessons.flatMap(l => l.vocabulary.map(v => ({ ...v, lessonNumber: l.lessonNumber }))), keySentences: lessons.flatMap(l => l.keySentences.map(x => ({ ...x, lessonNumber: l.lessonNumber }))) };
    const days = []; let allQ = [], recentQ = [], recentDays = [], recentNos = [], partIdx = 0, bossCount = 0;
    const pick = (needed) => { const older = allQ.filter(q => !recentQ.includes(q)); const qs = sample(recentQ, older, needed, rnd); return qs.length ? qs : [{ q: 'Bạn đã ôn xong phần này chưa?', type: 'single', o: ['Rồi, mình đã ôn xong', 'Chưa ôn'], c: 0 }]; };
    types.forEach((t, i) => {
        const day = i + 1;
        if (t === 'LESSON' && partIdx < parts.length) {
            const p = parts[partIdx++], questions = partQuestions(p, bookPool, qCount, rnd);
            days.push({ day, type: 'LESSON', title: p.title, lessonNumbers: p.lessonNumbers, pages: p.pages, pageTracks: p.pageTracks, pageRegions: p.pageRegions, tracks: p.tracks, vocabulary: p.vocabulary, grammarPoints: p.grammarPoints, keySentences: p.keySentences, audios: p.audios, questions });
            allQ = allQ.concat(questions); recentQ = recentQ.concat(questions); recentDays.push(day); recentNos.push(...p.lessonNumbers);
            return;
        }
        const isBoss = t === 'BOSS';
        days.push({ day, type: isBoss ? 'BOSS' : 'REVIEW', title: isBoss ? `Ải Boss - Chặng ${++bossCount}` : `Ôn Tập - Ngày ${day}`, lessonNumbers: [...new Set(recentNos)], covers: [...recentDays], questions: pick(isBoss ? bossQ : reviewQ) });
        recentQ = []; recentDays = []; recentNos = [];   // mốc ôn/Boss kế tiếp ưu tiên câu hỏi MỚI học, câu cũ chỉ để bù cho đủ số
    });
    return {
        totalDays: n, difficulty: key, days, warnings,
        flashcards: autoFlashcard ? buildFlashcards(lessons) : [],
        stats: { lessons: lessons.length, lessonDays: days.filter(d => d.type === 'LESSON').length, reviewDays: days.filter(d => d.type === 'REVIEW').length, bossDays: days.filter(d => d.type === 'BOSS').length,
            vocabulary: lessons.reduce((a, l) => a + l.vocabulary.length, 0), audios: lessons.reduce((a, l) => a + (l.audios || []).length, 0) }
    };
}

// ---------- Roadmap -> các Ải của Đạo Lộ ----------
const reviewTopics = ['Ôn Tập'];
/** Mỗi ngày -> 1 Ải cùng định dạng buildTextbookNodes(); id tb{day}-lesson|review|boss. Audio để dạng kế hoạch {sourceIndex} cho persistPlannedAudios(). */
export function roadmapToNodes(roadmap) {
    return roadmap.days.map((d, i) => {
        const base = { day: d.day, questions: d.questions, status: i === 0 ? 'unlocked' : 'locked', bestScore: null, lastAttemptAt: null };
        if (d.type === 'REVIEW') return { id: `tb${d.day}-review`, title: d.title, type: 'review', topics: reviewTopics, ...base };
        if (d.type === 'BOSS') return { id: `tb${d.day}-boss`, title: d.title, type: 'boss', topics: ['Ải Boss', ...reviewTopics], ...base };
        const v = d.vocabulary, s = d.keySentences, g = d.grammarPoints;
        const pt = Object.fromEntries(d.pages.filter(pg => d.pageTracks[pg] && d.pageTracks[pg].length).map(pg => [pg, d.pageTracks[pg]]));
        const pr = Object.fromEntries(d.pages.filter(pg => d.pageRegions && d.pageRegions[pg] && d.pageRegions[pg].length).map(pg => [pg, d.pageRegions[pg].map(r => [r.kind[0], r.x, r.y, r.w, r.h])]));   // trang -> [[loại(v/t/g),x,y,w,h]] (khung AI cắt, toạ độ 0-1000)
        return { id: `tb${d.day}-lesson`, title: d.title, type: 'lesson', topics: [v.length ? 'Từ vựng' : null, s.length ? 'Bài khoá' : null, g.length ? 'Ngữ pháp' : null].filter(Boolean).slice(0, 3), ...base,
            lesson: {
                src: 'scan',   // dấu nhận biết: nội dung do AI ĐỌC ẢNH TRANG sách (hiện huy hiệu 🤖 trong Khung Tu Luyện)
                summary: `${v.length} từ mới · ${s.length} câu${g.length ? ' · ' + g.length + ' điểm ngữ pháp' : ''} · ${d.pages.length} trang sách.`, nos: d.lessonNumbers,
                vocab: v.map(x => ({ original: x.hanzi, pinyin: x.pinyin, translated: x.meaningVi, ...(x.partOfSpeech ? { pos: x.partOfSpeech } : {}), ...(x.track ? { track: x.track } : {}), ...(d.lessonNumbers.length > 1 && x.lessonNumber ? { ln: x.lessonNumber } : {}) })),
                grammar: g.map(x => (x.title ? x.title + (x.explanationVi ? ': ' + x.explanationVi : '') : x.explanationVi).slice(0, 220)),
                pages: d.pages, pt, ...(Object.keys(pr).length ? { pr } : {}), tracks: d.tracks,
                sentences: s.map(x => ({ zh: x.hanzi, pinyin: x.pinyin, vi: x.meaningVi, ...(x.speaker ? { sp: x.speaker } : {}), ...(x.track ? { track: x.track } : {}) })),
                gram: g.map(x => ({ title: x.title, note: x.explanationVi, examples: x.examples, ...(x.structure ? { pattern: x.structure } : {}), ...((x.exampleDetails || []).some(d => d.pinyin || d.meaningVi) ? { exd: x.exampleDetails.map(d => ({ zh: d.hanzi, py: d.pinyin || '', vi: d.meaningVi || '' })) } : {}) }))
            },
            audio: d.audios.map(a => ({ name: a.fileName.slice(0, 80), size: a.size, how: a.how, ...(a.trackCode ? { track: a.trackCode } : {}), sourceIndex: a.sourceIndex })) };
    });
}
