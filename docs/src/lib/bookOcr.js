// ============================================================
// 📚 SÁCH SCAN -> BÀI HỌC.  THUẦN HÀM (test ở bookOcr.test.mjs), không chạm DOM/mạng/IndexedDB.
//
// Vì sao không gửi nguyên PDF cho AI: PDF scan giáo trình thường 50-200 MB, vượt xa giới hạn ~20 MB của 1 yêu cầu Gemini.
// Cách làm: app chụp TỪNG TRANG thành ảnh nhỏ (~200 KB) ngay trên máy -> gửi AI đọc theo cụm vài trang -> gom kết quả theo bài.
// Dung lượng sách vì thế không còn là giới hạn (chỉ còn bộ nhớ trình duyệt để lưu ảnh trang).
//
//   buildPagesPrompt()  lời nhắc đọc 1 cụm trang      parsePagesJson()  làm sạch JSON AI trả về (không tin AI)
//   mergeLessons()      gom các trang thành Bài        lessonsToDays()   chia Bài thành N ngày học
//   dayQuestions()      câu hỏi dựng tại chỗ từ từ vựng/câu (không tốn thêm lượt AI)
//   buildBookDays()     ghép tất cả thành dữ liệu từng ngày cho buildTextbookNodes()
// ============================================================
import { extractJsonObject, vocabQuestions } from './textbook.js';

export const BOOK_LIMITS = Object.freeze({ renderWidth: 1400, jpegQuality: 0.75, pagesPerCall: 3, maxPages: 800, maxVocabPerPage: 60, maxSentencesPerPage: 60 });
const KINDS = ['lesson', 'vocab', 'text', 'grammar', 'exercise', 'cover', 'toc', 'other'];
const CONTENT_KINDS = new Set(['lesson', 'vocab', 'text', 'grammar', 'exercise']);

const str = (v, n) => (typeof v === 'string' ? v : (v == null ? '' : String(v))).replace(/\s+/g, ' ').trim().slice(0, n);
const trackOf = (v) => { const m = String(v == null ? '' : v).match(/(\d{1,3})\s*[-–_.]\s*(\d{1,3})/); return m ? parseInt(m[1], 10) + '-' + parseInt(m[2], 10) : ''; };

// Dấu vân tay tệp (tên|dung lượng|ngày sửa) -> cùng 1 tệp tải lại sẽ tìm lại ảnh trang + kết quả đọc đã lưu (tiếp tục dở dang).
export const fileFingerprint = (name, size, mtime) => { let h = 5381; const s = String(name) + '|' + size + '|' + (mtime || 0); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'b' + h.toString(36); };

export const buildPagesPrompt = (pageNos, bookTitle) => `Bạn là trợ lý số hoá giáo trình ngoại ngữ (sách tiếng Trung bản tiếng Việt, ví dụ New HSK). Các ảnh dưới đây là ${pageNos.length} TRANG LIÊN TIẾP của cuốn "${bookTitle || 'giáo trình'}", theo thứ tự, mỗi ảnh có nhãn "TRANG <số>". Đọc kỹ từng trang và trích xuất theo quy tắc:
- lessonNo / lessonTitle: số bài và tên bài in ở tiêu đề góc trên trang (vd "我们去机场接你们 | Bài 1" -> lessonNo 1, lessonTitle "我们去机场接你们"). Trang không in số bài thì lessonNo = null.
- kind: "lesson" (trang mở đầu bài), "vocab" (bảng từ mới 生词), "text" (bài khoá 课文/hội thoại/bài đọc), "grammar" (ngữ pháp/小语讲堂), "exercise" (bài tập), "cover", "toc" (mục lục), "other".
- vocab: MỌI mục trong bảng "Từ mới/生词": original (chữ Hán), pinyin, pos (loại từ viết tắt như dt., đgt., tt.), translated (nghĩa tiếng Việt in trong sách), track (mã audio của bảng đó, dạng "1-4").
- sentences: từng câu hội thoại hoặc câu của bài đọc (mỗi câu 1 mục, giữ thứ tự): zh (chữ Hán), pinyin (nếu sách không in thì tự viết), vi (bản dịch tiếng Việt: lấy bản in nếu có, KHÔNG có thì tự dịch), speaker (tên người nói nếu có), track (mã audio của đoạn đó nếu có). Ví dụ trong phần ngữ pháp cũng đưa vào sentences. Chỉ lấy câu là nội dung học, KHÔNG lấy câu hỏi bài tập điền chỗ trống.
- grammar: các điểm ngữ pháp: title, note (giải thích ngắn tiếng Việt), examples (tối đa 3 câu ví dụ chữ Hán).
- tracks: mọi mã audio xuất hiện trên trang (biểu tượng loa kèm số như "1-4", "1-5").
Không bịa nội dung không có trên trang; không chắc thì bỏ qua mục đó. Trang không có nội dung học thì để mảng rỗng.
Trả lời DUY NHẤT bằng JSON hợp lệ (không markdown): {"pages":[{"page":<số trang>,"kind":"...","lessonNo":<số hoặc null>,"lessonTitle":"","vocab":[{"original":"","pinyin":"","pos":"","translated":"","track":""}],"sentences":[{"zh":"","pinyin":"","vi":"","speaker":"","track":""}],"grammar":[{"title":"","note":"","examples":[""]}],"tracks":[""]}]}`;

const cleanPage = (p, page) => {
    const kind = KINDS.includes(p && p.kind) ? p.kind : 'other';
    const ln = parseInt(p && p.lessonNo, 10);
    const vocab = (Array.isArray(p && p.vocab) ? p.vocab : []).map(v => ({ original: str(v && v.original, 40), pinyin: str(v && v.pinyin, 60), pos: str(v && v.pos, 12), translated: str(v && v.translated, 140), track: trackOf(v && v.track) }))
        .filter(v => v.original && v.translated).slice(0, BOOK_LIMITS.maxVocabPerPage);
    const sentences = (Array.isArray(p && p.sentences) ? p.sentences : []).map(s => ({ zh: str(s && s.zh, 200), pinyin: str(s && s.pinyin, 260), vi: str(s && s.vi, 300), speaker: str(s && s.speaker, 20), track: trackOf(s && s.track) }))
        .filter(s => s.zh).slice(0, BOOK_LIMITS.maxSentencesPerPage);
    const grammar = (Array.isArray(p && p.grammar) ? p.grammar : []).map(g => ({ title: str(g && g.title, 80), note: str(g && g.note, 300), examples: (Array.isArray(g && g.examples) ? g.examples : []).map(x => str(x, 160)).filter(Boolean).slice(0, 3) })).filter(g => g.title || g.note).slice(0, 8);
    const tracks = [...new Set([...(Array.isArray(p && p.tracks) ? p.tracks : []).map(trackOf), ...vocab.map(v => v.track), ...sentences.map(s => s.track)].filter(Boolean))];
    return { page, kind, lessonNo: Number.isInteger(ln) && ln > 0 && ln < 1000 ? ln : null, lessonTitle: str(p && p.lessonTitle, 80), vocab, sentences, grammar, tracks };
};

// Trả mảng kết quả theo từng trang yêu cầu (trang AI bỏ sót không có trong mảng -> gọi lại sau).
export const parsePagesJson = (resp, expectedPages) => {
    const d = extractJsonObject(resp);
    const arr = Array.isArray(d.pages) ? d.pages : (Array.isArray(d) ? d : []);
    const want = new Set(expectedPages), out = [], got = new Set();
    arr.forEach((p, i) => {
        let page = parseInt(p && p.page, 10);
        if (!want.has(page)) page = expectedPages.length === arr.length ? expectedPages[i] : NaN; // AI ghi sai số trang nhưng đủ số lượng -> theo thứ tự
        if (!want.has(page) || got.has(page)) return;
        got.add(page); out.push(cleanPage(p, page));
    });
    return out;
};

// ---------- Gom trang -> Bài ----------
const addUnique = (arr, items, keyOf) => { const seen = new Set(arr.map(keyOf)); items.forEach(it => { const k = keyOf(it); if (!seen.has(k)) { seen.add(k); arr.push(it); } }); };

// pages: kết quả cleanPage theo từng trang (bất kỳ thứ tự). Trả về các Bài theo thứ tự trang.
// Quy tắc: trang có số bài mới (lớn hơn mọi bài trước) mở bài mới; trang không có số bài nối vào bài đang mở nếu liền trang và là
// trang nội dung; số bài NHỎ hơn bài đã gặp (phụ lục/đáp án in lại tiêu đề) bị bỏ qua để không làm bẩn bài cũ.
export const mergeLessons = (pages) => {
    const sorted = [...(pages || [])].filter(p => p && !p.failed).sort((a, b) => a.page - b.page);
    const lessons = []; let cur = null, maxNo = 0, last = -1;
    for (const p of sorted) {
        let join = false;
        if (p.lessonNo != null) {
            if (p.lessonNo > maxNo) { cur = { no: p.lessonNo, title: p.lessonTitle, pages: [], pageTracks: {}, vocab: [], sentences: [], grammar: [] }; lessons.push(cur); maxNo = p.lessonNo; join = true; }
            else if (cur && p.lessonNo === cur.no) join = true;
            else { cur = null; }
        } else if (cur && CONTENT_KINDS.has(p.kind) && p.page === last + 1) join = true;
        else if (!CONTENT_KINDS.has(p.kind)) cur = p.kind === 'other' ? cur : null;
        if (!join) { last = p.page; continue; }
        if (!cur.title && p.lessonTitle) cur.title = p.lessonTitle;
        cur.pages.push(p.page); cur.pageTracks[p.page] = p.tracks;
        addUnique(cur.vocab, p.vocab, v => v.original); addUnique(cur.sentences, p.sentences, s => s.zh); cur.grammar.push(...p.grammar);
        last = p.page;
    }
    return lessons.map(l => ({ ...l, tracks: [...new Set(Object.values(l.pageTracks).flat())] }));
};

// ---------- Chia Bài -> N ngày ----------
const weight = (l) => Math.max(1, l.vocab.length + l.sentences.length + l.grammar.length * 2);
const chunks = (arr, k) => { const out = []; for (let i = 0; i < k; i++) out.push(arr.slice(Math.floor(arr.length * i / k), Math.floor(arr.length * (i + 1) / k))); return out; };
const dayOf = (title, nos, pages, pageTracks, vocab, sentences, grammar) => ({ title, nos, pages, vocab, sentences, grammar,
    pt: Object.fromEntries(pages.filter(pg => pageTracks && pageTracks[pg] && pageTracks[pg].length).map(pg => [pg, pageTracks[pg]])),   // trang -> mã audio in trên trang đó
    tracks: [...new Set([...pages.flatMap(pg => (pageTracks && pageTracks[pg]) || []), ...vocab.map(v => v.track), ...sentences.map(s => s.track)].filter(Boolean))] });

export const lessonsToDays = (lessons, days) => {
    const L = lessons.length; if (!L) return [];
    days = Math.max(1, Math.floor(days) || 1);
    if (days < L) { // gộp các bài liên tiếp, cân theo khối lượng
        const total = lessons.reduce((a, l) => a + weight(l), 0), out = []; let i = 0, cum = 0;
        for (let k = 0; k < days; k++) {
            const remain = days - k - 1, g = []; const target = total * (k + 1) / days;
            if (k === days - 1) { while (i < L) g.push(lessons[i++]); }
            else { do { g.push(lessons[i]); cum += weight(lessons[i]); i++; } while (i < L - remain && cum < target); }
            const nos = g.map(l => l.no), pageTracks = Object.assign({}, ...g.map(l => l.pageTracks));
            out.push(dayOf(g.length === 1 ? `Bài ${g[0].no}: ${g[0].title || ''}`.trim() : `Bài ${nos[0]}-${nos[nos.length - 1]}`, nos, g.flatMap(l => l.pages), pageTracks, g.flatMap(l => l.vocab), g.flatMap(l => l.sentences), g.flatMap(l => l.grammar)));
        }
        return out;
    }
    // days >= L: mỗi bài >= 1 ngày; ngày thừa chia theo khối lượng (không quá ~3 mục/ngày, không quá số trang)
    const cap = lessons.map(l => Math.max(1, Math.min(l.pages.length, Math.ceil((l.vocab.length + l.sentences.length) / 3))));
    const parts = lessons.map(() => 1); let extra = days - L;
    const sumW = lessons.reduce((a, l) => a + weight(l), 0);
    const want = lessons.map((l, i) => ({ i, q: extra * weight(l) / sumW }));
    want.forEach(w => { const add = Math.min(Math.floor(w.q), cap[w.i] - 1); parts[w.i] += add; extra -= add; });
    want.sort((a, b) => (b.q - Math.floor(b.q)) - (a.q - Math.floor(a.q)));
    for (let r = 0; extra > 0 && r < L * 3; r++) { const w = want[r % L]; if (parts[w.i] < cap[w.i]) { parts[w.i]++; extra--; } }
    const out = [];
    lessons.forEach((l, i) => {
        const k = parts[i];
        if (k === 1) { out.push(dayOf(`Bài ${l.no}: ${l.title || ''}`.trim(), [l.no], l.pages, l.pageTracks, l.vocab, l.sentences, l.grammar)); return; }
        const cp = chunks(l.pages, k), cv = chunks(l.vocab, k), cs = chunks(l.sentences, k), cg = chunks(l.grammar, k);
        for (let j = 0; j < k; j++) out.push(dayOf(`Bài ${l.no}: ${l.title || ''} (${j + 1}/${k})`.trim(), [l.no], cp[j], l.pageTracks, cv[j], cs[j], cg[j]));
    });
    return out;
};

// ---------- Câu hỏi dựng tại chỗ ----------
const shuffle = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mcq = (q, right, wrongPool, rnd) => { const wrong = shuffle([...new Set(wrongPool.filter(x => x && x !== right))], rnd).slice(0, 3); if (wrong.length < 3) return null; const o = shuffle([right, ...wrong], rnd); return { q, type: 'single', o, c: o.indexOf(right) }; };

export const pinyinQuestions = (vocab, n, rnd = Math.random) => { const pool = (vocab || []).filter(v => v.pinyin); const all = pool.map(v => v.pinyin);
    return shuffle(pool, rnd).slice(0, n).map(v => mcq(`Phiên âm của "${v.original}" là gì?`, v.pinyin, all, rnd)).filter(Boolean); };
export const sentenceQuestions = (sentences, n, rnd = Math.random) => { const pool = (sentences || []).filter(s => s.zh && s.vi && s.zh.length >= 2); const all = pool.map(s => s.vi);
    return shuffle(pool, rnd).slice(0, n).map(s => mcq(`Câu "${s.zh}" có nghĩa là gì?`, s.vi, all, rnd)).filter(Boolean); };

export const dayQuestions = (day, qCount, rnd = Math.random) => {
    const nV = Math.ceil(qCount * 0.5), nP = Math.floor(qCount * 0.2), nS = qCount - nV - nP;
    let qs = [...vocabQuestions(day.vocab, nV, rnd), ...pinyinQuestions(day.vocab, nP, rnd), ...sentenceQuestions(day.sentences, nS, rnd)];
    if (qs.length < qCount) qs = [...qs, ...vocabQuestions(day.vocab, qCount, rnd).filter(q => !qs.some(x => x.q === q.q))].slice(0, qCount);
    if (!qs.length) qs = [{ q: `Bạn đã học xong phần "${day.title}" chưa?`, type: 'single', o: ['Rồi, mình đã học xong', 'Chưa học'], c: 0 }];
    return shuffle(qs, rnd).slice(0, qCount);
};

// Ghép thành dữ liệu từng ngày cho buildTextbookNodes(). days: kết quả lessonsToDays().
export const buildBookDays = (days, qCount, rnd = Math.random) => days.map(d => ({
    title: d.title || 'Bài học', nos: d.nos,
    topics: [d.vocab.length ? 'Từ vựng' : null, d.sentences.length ? 'Bài khoá' : null, d.grammar.length ? 'Ngữ pháp' : null].filter(Boolean).slice(0, 3),
    summary: `${d.vocab.length} từ mới · ${d.sentences.length} câu${d.grammar.length ? ' · ' + d.grammar.length + ' điểm ngữ pháp' : ''} · ${d.pages.length} trang sách.`,
    vocab: d.vocab.map(v => ({ original: v.original, pinyin: v.pinyin, translated: v.translated, ...(v.pos ? { pos: v.pos } : {}), ...(v.track ? { track: v.track } : {}) })),
    grammar: d.grammar.map(g => (g.title ? g.title + (g.note ? ': ' + g.note : '') : g.note).slice(0, 220)),
    questions: dayQuestions(d, qCount, rnd),
    lessonExtra: { pages: d.pages, pt: d.pt, tracks: d.tracks, sentences: d.sentences.map(s => ({ zh: s.zh, pinyin: s.pinyin, vi: s.vi, ...(s.speaker ? { sp: s.speaker } : {}), ...(s.track ? { track: s.track } : {}) })), gram: d.grammar }
}));

// Bộ thẻ Flashcard: mỗi từ kèm 1 câu ví dụ lấy từ chính bài khoá nếu có câu chứa từ đó.
export const bookDeckItems = (days) => { const seen = new Set(), out = [];
    days.forEach(d => d.vocab.forEach(v => { const k = v.original.toLowerCase(); if (seen.has(k)) return; seen.add(k);
        const ex = d.sentences.find(s => s.zh.includes(v.original)); out.push({ original: v.original, translated: v.translated, pinyin: v.pinyin || '', example: ex ? ex.zh : '', pos: v.pos || '' }); }));
    return out; };
