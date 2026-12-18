// ============================================================
// 🧩 GỘP KẾT QUẢ CÁC BATCH -> BÀI HỌC, rồi GẮN AUDIO theo bài.  THUẦN HÀM (test ở scanCurriculum.test.mjs).
//
//   mergeScanBatches(batchResults, report?)        gom theo lessonNumber, khử trùng lặp từ/ngữ pháp/câu
//   parseAudioName(pathOrName)                     "01-1.mp3" | "Bài 3" | "Day 5" | "Bài 3/2.mp3" -> { lessonNumber, trackOrder, trackCode }
//   attachAudiosToLessons(lessons, audioFiles, report?)  gắn mảng `audios` (sắp theo trackOrder) vào từng bài
// ============================================================
import { lessonNo } from '../textbook.js';
import { normalizeBatch, parsePageRange } from './scanSchema.js';
import { sameGrammar, mergeGrammarInto } from './grammarDedupe.js';

// ---------- Khoá khử trùng lặp ----------
const PUNCT = /[\s\u3000\-_.,;:!?'"`~()（）［］\[\]{}<>《》“”‘’、，。！？；：…—·•*]/g;
export const normHan = (s) => String(s || '').normalize('NFC').replace(PUNCT, '');
export const normPinyin = (s) => String(s || '').normalize('NFC').toLowerCase().replace(PUNCT, '');   // GIỮ dấu thanh: 还 hái ≠ 还 huán
export const normTitle = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/^\s*(\d+|[ivx]+)\s*[.)、:-]\s*/, '').replace(PUNCT, '');

const fill = (target, src, keys) => { keys.forEach(k => { if (!target[k] && src[k]) target[k] = src[k]; }); };
const longer = (a, b) => (String(b || '').length > String(a || '').length ? b : a);

// ---------- 1) Gộp batch -> bài ----------
/**
 * Gom các batch (đã sắp theo trang) thành danh sách bài học.
 * Quy tắc số bài của 1 mục: lessonNumber của chính mục -> lessonHint của batch -> (nếu isContinuation) bài đang mở từ batch trước.
 * Mục không xác định được bài (bìa/mục lục/phụ lục) bị bỏ và đếm vào report.orphanItems.
 * @param {object[]} batchResults JSON mỗi batch theo RESPONSE_SCHEMA (có thể chưa làm sạch)
 * @param {object} [report] đối tượng nhận thống kê: batches, badBatches, orphanItems, duplicatesRemoved
 * @returns {object[]} [{ lessonNumber, title, pages, pageRange, pageTracks, tracks, vocabulary, grammarPoints, keySentences }]
 */
export function mergeScanBatches(batchResults, report = {}) {
    Object.assign(report, { batches: 0, badBatches: 0, orphanItems: 0, duplicatesRemoved: 0 });
    const batches = [];
    (Array.isArray(batchResults) ? batchResults : []).forEach((raw, i) => {
        try { const b = normalizeBatch(raw); const r = parsePageRange(b.pageRange); batches.push({ i, b, start: r ? r[0] : Infinity, range: r }); }
        catch (e) { report.badBatches++; }
    });
    batches.sort((x, y) => x.start - y.start || x.i - y.i);
    report.batches = batches.length;

    const byNo = new Map(); let carry = 0;
    const lessonOf = (no) => { let l = byNo.get(no); if (!l) { l = { lessonNumber: no, title: '', pageSet: new Set(), pageTracks: {}, pageRegions: {}, vocabulary: [], grammarPoints: [], keySentences: [], gIdx: new Map() }; byNo.set(no, l); } return l; };

    for (const { b, range } of batches) {
        const hint = b.lessonHint, base = hint.lessonNumber || (hint.isContinuation ? carry : 0), no = (n) => n || base;
        if (hint.lessonNumber && hint.title) { const l = lessonOf(hint.lessonNumber); if (!l.title) l.title = hint.title; }

        // trang -> bài (ưu tiên pageLessons; thiếu thì gán toàn khoảng trang cho bài của batch)
        let lastLesson = 0;
        if (b.pageLessons.length) {
            for (const p of [...b.pageLessons].sort((x, y) => x.page - y.page)) {
                const n = no(p.lessonNumber); if (!n) continue;
                const l = lessonOf(n); l.pageSet.add(p.page); lastLesson = n;
                if (p.regions && p.regions.length) l.pageRegions[p.page] = p.regions;
                if (p.tracks.length) l.pageTracks[p.page] = [...new Set([...(l.pageTracks[p.page] || []), ...p.tracks])];
            }
        } else if (base && range) { const l = lessonOf(base); for (let p = range[0]; p <= range[1]; p++) l.pageSet.add(p); lastLesson = base; }

        for (const v of b.vocabulary) {
            const n = no(v.lessonNumber); if (!n) { report.orphanItems++; continue; }
            const l = lessonOf(n); lastLesson = n;
            const hit = l.vocabulary.find(x => normHan(x.hanzi) === normHan(v.hanzi) && (!x.pinyin || !v.pinyin || normPinyin(x.pinyin) === normPinyin(v.pinyin)));
            if (hit) { fill(hit, v, ['pinyin', 'meaningVi', 'partOfSpeech', 'track']); report.duplicatesRemoved++; }
            else l.vocabulary.push({ hanzi: v.hanzi, pinyin: v.pinyin, meaningVi: v.meaningVi, partOfSpeech: v.partOfSpeech, track: v.track });
        }
        for (const g of b.grammarPoints) {
            const n = no(g.lessonNumber); if (!n) { report.orphanItems++; continue; }
            const l = lessonOf(n); lastLesson = n;
            // Khử trùng mờ (cùng lõi tên / tên rất giống / cùng giải thích) thay vì khoá chính xác -> “把”字句 và 把字句 là MỘT điểm.
            const hit = l.grammarPoints.find(x => sameGrammar(x, g));
            if (hit) { mergeGrammarInto(hit, g); report.duplicatesRemoved++; }
            else l.grammarPoints.push({ title: g.title, structure: g.structure, explanationVi: g.explanationVi, examples: [...g.examples], exampleDetails: [...(g.exampleDetails || [])] });
        }
        for (const s of b.keySentences) {
            const n = no(s.lessonNumber); if (!n) { report.orphanItems++; continue; }
            const l = lessonOf(n); lastLesson = n;
            const hit = l.keySentences.find(x => normHan(x.hanzi) === normHan(s.hanzi));
            if (hit) { fill(hit, s, ['pinyin', 'meaningVi', 'speaker', 'track']); report.duplicatesRemoved++; }
            else l.keySentences.push({ hanzi: s.hanzi, pinyin: s.pinyin, meaningVi: s.meaningVi, speaker: s.speaker, track: s.track });
        }
        if (lastLesson) carry = lastLesson; else if (base) carry = base;
    }

    const ordered = [...byNo.values()].sort((a, b) => a.lessonNumber - b.lessonNumber);
    return ordered.map(({ gIdx, pageSet, ...l }) => {
        const pages = [...pageSet].sort((x, y) => x - y);
        const tracks = [...new Set([...Object.values(l.pageTracks).flat(), ...l.vocabulary.map(v => v.track), ...l.keySentences.map(s => s.track)].filter(Boolean))];
        return { ...l, pages, pageRange: pages.length ? [pages[0], pages[pages.length - 1]] : null, tracks };
    }).filter(l => l.pages.length || l.vocabulary.length || l.keySentences.length || l.grammarPoints.length);
}

// ---------- 2) Nhận diện tên tệp audio ----------
export const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|aac|flac|opus|wma)$/i;
const DAY_RE = /(?:^|[^a-z0-9])(?:ngày|ngay|day)[\s_.\-]*0*(\d{1,3})(?![0-9])/i;
const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

/**
 * Nhận diện số bài + thứ tự track từ tên/đường dẫn tệp. Thứ tự ưu tiên:
 *   1) cặp "bài-track": 01-1.mp3, HSK3_08-4.mp3, Lesson 3 - 2.mp3      -> lesson 1/8/3, track 1/4/2
 *   2) từ khoá trong tên: "Bài 3.mp3", "第3课", "Lesson 03", "Day 5"/"Ngày 5" (Day/Ngày được hiểu là SỐ BÀI)
 *   3) thư mục chứa số bài: "Bài 3/2.mp3", "HSK3/03/Track 02.mp3"        -> lesson 3, track = số cuối tên tệp
 *   4) tên tệp chỉ gồm số: "05.mp3"                                        -> bài 5
 * Trả { lessonNumber, trackOrder, trackCode, how } (trackCode '' nếu tên không có số track) hoặc null.
 */
export function parseAudioName(pathOrName) {
    const segs = String(pathOrName || '').replace(/\\/g, '/').split('/').filter(Boolean);
    const file = segs.pop() || '', base = file.replace(/\.[^.]+$/, '');
    const re = /(^|[^A-Za-z0-9])(\d{1,3})\s*[-_.]\s*(\d{1,3})(?![0-9])/g; let m;   // không dùng lookbehind (Safari cũ)
    while ((m = re.exec(base))) { const l = parseInt(m[2], 10), t = parseInt(m[3], 10); if (l > 0 && t > 0) return { lessonNumber: l, trackOrder: t, trackCode: l + '-' + t, how: 'cặp bài-track' }; }
    const kw = lessonNo(base); if (kw) return { lessonNumber: kw, trackOrder: 1, trackCode: '', how: 'từ khoá Bài/Lesson' };
    const d = base.match(DAY_RE); if (d && parseInt(d[1], 10) > 0) return { lessonNumber: parseInt(d[1], 10), trackOrder: 1, trackCode: '', how: 'từ khoá Day/Ngày' };
    for (let i = segs.length - 1; i >= 0; i--) {
        const dm = segs[i].match(DAY_RE);
        const ln = lessonNo(segs[i]) || (dm && parseInt(dm[1], 10)) || (/^\d{1,3}$/.test(segs[i]) ? parseInt(segs[i], 10) : 0);
        if (ln > 0) { const t = base.match(/(\d{1,3})\s*$/); const to = t ? parseInt(t[1], 10) : 0; return { lessonNumber: ln, trackOrder: to || 1, trackCode: to ? ln + '-' + to : '', how: 'thư mục chứa số bài' }; }
    }
    if (/^\d{1,3}$/.test(base) && parseInt(base, 10) > 0) return { lessonNumber: parseInt(base, 10), trackOrder: 1, trackCode: '', how: 'tên tệp là số bài' };
    return null;
}

// ---------- 3) Gắn audio vào bài ----------
/**
 * Gắn mảng `audios` vào từng bài (bản sao, không sửa mảng gốc), mỗi mảng sắp theo trackOrder rồi theo tên (số tự nhiên).
 * @param {object[]} mergedLessons kết quả mergeScanBatches
 * @param {Array<{name:string,size?:number,type?:string,zipPath?:string}>} audioFiles File hoặc đối tượng giống File (zipPath = đường dẫn trong ZIP)
 * @param {object} [report] nhận: matched, unmatched[{name,reason}], unmatchedIndexes[], skipped[], duplicates[]
 * @returns {object[]} bài học kèm audios: [{ fileName, path, size, mime, lessonNumber, trackOrder, trackCode, how, sourceIndex }]
 */
export function attachAudiosToLessons(mergedLessons, audioFiles, report = {}) {
    Object.assign(report, { matched: 0, unmatched: [], unmatchedIndexes: [], skipped: [], duplicates: [] });
    const lessons = (mergedLessons || []).map(l => ({ ...l, audios: [] }));
    const byNo = new Map(lessons.map(l => [l.lessonNumber, l]));
    (audioFiles || []).forEach((f, idx) => {
        const path = f && (f.zipPath || f.webkitRelativePath || f.path || f.name); if (!path) return;
        const fileName = String(path).replace(/\\/g, '/').split('/').pop();
        if (!AUDIO_EXT.test(fileName) && !/^audio\//.test((f && f.type) || '')) { report.skipped.push(fileName); return; }
        const info = parseAudioName(path);
        const miss = (reason) => { report.unmatched.push({ name: fileName, reason }); report.unmatchedIndexes.push(idx); };
        if (!info) return miss('không nhận ra số bài trong tên tệp');
        const lesson = byNo.get(info.lessonNumber); if (!lesson) return miss('giáo trình chưa có Bài ' + info.lessonNumber);
        lesson.audios.push({ fileName, path: String(path), size: f.size || 0, mime: f.type || '', ...info, sourceIndex: idx });
        report.matched++;
    });
    lessons.forEach(l => {
        l.audios.sort((a, b) => a.trackOrder - b.trackOrder || natural(a.fileName, b.fileName));
        const seen = new Set(); l.audios.forEach(a => { if (!a.trackCode) return; if (seen.has(a.trackCode)) report.duplicates.push(a.fileName + ' (trùng mã ' + a.trackCode + ')'); seen.add(a.trackCode); });
    });
    return lessons;
}
