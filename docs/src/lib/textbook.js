// ============================================================
// 📘 GIÁO TRÌNH -> ĐẠO LỘ.  THUẦN HÀM (không chạm DOM/Firestore/mạng) -> dễ test (textbook.test.mjs).
//
// Luồng: văn bản giáo trình (.txt/.docx/dán tay)
//   -> splitIntoDays()      chia THUẦN CLIENT thành N phần theo đầu mục (第X课 / Bài X / Lesson X / Unit X...)
//   -> buildDayPrompt()     (AI) mỗi ngày 1 lời gọi: tóm tắt + từ vựng + ngữ pháp + câu hỏi
//   -> parseDayJson()       làm sạch JSON AI trả về (không tin AI: kiểm tra từng trường)
//   -> fallbackDay()        không có AI / AI lỗi -> vẫn ra bài: nhận diện từ vựng tại chỗ + câu hỏi trắc nghiệm từ từ vựng
//   -> buildTextbookNodes() ghép thành các Ải (lesson / review / boss) y hệt Đạo Lộ thường để Bát Quái Đồ,
//                           Đạo Hữu Bảng, Kho Đạo Lộ... dùng chung, không phải sửa.
// ============================================================

export const TEXTBOOK_LIMITS = Object.freeze({
    maxFileBytes: 200 * 1024 * 1024,   // tệp .docx/.txt tối đa 200 MB (trước 5 MB)
    maxChars: 300000,                // chỉ đọc 300k ký tự đầu (đủ cho cả 1 quyển HSK/giáo trình thường)
    maxDayChars: 9000,               // mỗi ngày gửi AI tối đa ngần này ký tự (tránh phản hồi bị cắt / quá tải)
    minDays: 3, maxDays: 45,
    maxVocabPerDay: 20, maxLocalVocabPerDay: 80, maxGrammarPerDay: 6, maxPathBytes: 420000   // ngân sách dữ liệu 1 Đạo Lộ trong hồ sơ Firestore
});

const HEAD_RE = /^\s*(?:第\s*[0-9０-９一二三四五六七八九十百]+\s*[课課章单單元节節]|(?:bài|bai|lesson|unit|chapter|chương|chuong|lecture|module)\s*[0-9ivx]+\b|#{1,3}\s+\S)/i;
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g;

export const cleanText = (raw) => String(raw || '').replace(INVISIBLE, '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const toInt = (x) => { x = String(x || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)); if (/^\d+$/.test(x)) return parseInt(x, 10);
    if (/^[一二三四五六七八九十]+$/.test(x)) { if (x === '十') return 10; if (x.length === 2 && x[0] === '十') return 10 + CN[x[1]]; if (x.length === 2 && x[1] === '十') return CN[x[0]] * 10; if (x.length === 3 && x[1] === '十') return CN[x[0]] * 10 + CN[x[2]]; if (x.length === 1) return CN[x]; } return null; };
// Số bài trong 1 dòng/tên tệp: 第3课 / Bài 3 / Lesson 03 / Unit 3 ... -> 3 (không có -> null)
export const lessonNo = (text) => { const t = String(text || ''); let m = t.match(/第\s*([0-9０-９一二三四五六七八九十]+)\s*[课課章单單元节節]/); if (m) return toInt(m[1]);
    m = t.match(/(?:bài|bai|lesson|unit|chapter|chương|chuong|lecture|module)[\s_.\-]*([0-9]+)/i); return m ? parseInt(m[1], 10) : null; };

const isHeading = (line) => HEAD_RE.test(line) && line.trim().length <= 80;

// Cắt văn bản thành các "đơn vị" (đầu mục -> 1 đơn vị; không có đầu mục -> theo đoạn).
export const splitUnits = (text) => {
    const lines = cleanText(text).split('\n');
    const heads = []; lines.forEach((l, i) => { if (isHeading(l)) heads.push(i); });
    let units = [];
    if (heads.length >= 2) {
        if (heads[0] > 0) units.push(lines.slice(0, heads[0]).join('\n'));
        heads.forEach((h, k) => units.push(lines.slice(h, k + 1 < heads.length ? heads[k + 1] : lines.length).join('\n')));
    } else units = [lines.join('\n')];
    return units.map(u => u.trim()).filter(Boolean);
};

// Tách nhỏ 1 đơn vị quá to thành các đoạn (theo dòng trống, rồi theo dòng), mỗi mảnh ~target ký tự.
const shred = (unit, target) => {
    const parts = unit.split(/\n\s*\n/).flatMap(p => p.length > target ? p.split('\n') : [p]);
    const out = []; let cur = '';
    parts.forEach(p => { if (cur && (cur.length + p.length + 1) > target) { out.push(cur); cur = p; } else cur = cur ? cur + '\n' + p : p; });
    if (cur) out.push(cur);
    return out.map(s => s.trim()).filter(Boolean);
};

// Chia giáo trình thành `days` phần liên tiếp, cân theo độ dài. Trả { days, parts:[{title,text}] }.
// Ít đơn vị hơn số ngày muốn -> tách nhỏ theo đoạn; vẫn thiếu -> giảm số ngày (không bao giờ tạo ngày rỗng).
export const splitIntoDays = (text, days) => {
    const t = cleanText(text).slice(0, TEXTBOOK_LIMITS.maxChars);
    days = Math.max(1, Math.floor(days) || 1);
    let units = splitUnits(t);
    if (units.length < days) {
        const target = Math.max(200, Math.ceil(t.length / (days * 1.5)));
        units = units.flatMap(u => u.length > target ? shred(u, target) : [u]);
    }
    if (!units.length) return { days: 0, parts: [] };
    days = Math.min(days, units.length);
    const total = units.reduce((a, u) => a + u.length, 0);
    const parts = []; let i = 0, cum = 0;
    for (let k = 0; k < days; k++) {
        const remain = days - k - 1, b = [], target = total * (k + 1) / days;
        if (k === days - 1) { while (i < units.length) b.push(units[i++]); }
        else { do { b.push(units[i]); cum += units[i].length; i++; } while (i < units.length - remain && cum < target); }
        const body = b.join('\n');
        const headLine = body.split('\n').find(l => isHeading(l));
        const nos = [...new Set(body.split('\n').filter(l => isHeading(l)).map(lessonNo).filter(n => n != null))];
        parts.push({ nos, title: (headLine || '').replace(/^#+\s*/, '').trim().slice(0, 60) || ('Phần ' + (k + 1)), text: body });
    }
    return { days, parts };
};

// Gắn số bài (ln) cho từng từ của giáo trình chữ: theo bài của dòng chứa từ đó; ngày không có đầu mục là phần tiếp của bài trước.
export const tagLessonNos = (parts, vocabs) => {
    const heads = parts.flatMap(p => p.text.split('\n').filter(isHeading).map(lessonNo).filter(n => n != null));
    if (!heads.length || heads.some((n, i) => i && n < heads[i - 1])) return vocabs; // số bài quay lại từ đầu: không đoán
    let cur = null;
    return parts.map((p, i) => {
        const lines = p.text.split('\n').map(l => { const n = isHeading(l) ? lessonNo(l) : null; if (n != null) cur = n; return { t: l.toLowerCase(), no: cur }; });
        return (vocabs[i] || []).map(v => {
            const k = String(v.original).toLowerCase(), has = x => x.no != null && x.t.includes(k);
            const hit = lines.find(x => has(x) && x.t.replace(/^[\s\d.)\-•*]+/, '').startsWith(k)) || lines.find(has), no = hit ? hit.no : cur;
            return no != null ? { ...v, ln: no } : v;
        });
    });
};

// ---------- AI ----------
export const buildDayPrompt = ({ dayText, day, totalDays, qCount, bookTitle }) => {
    const body = String(dayText || '').slice(0, TEXTBOOK_LIMITS.maxDayChars);
    return `Bạn là giáo viên ngoại ngữ. Học viên đang học giáo trình "${bookTitle || 'giáo trình'}" theo lộ trình ${totalDays} ngày. Dưới đây là NỘI DUNG GIÁO TRÌNH của NGÀY ${day}/${totalDays}. Hãy soạn bài học cho ngày này, BÁM SÁT nội dung được cung cấp (không bịa thêm từ/ngữ pháp không có trong đó). Giải thích bằng tiếng Việt.
Trả lời DUY NHẤT bằng JSON hợp lệ, không markdown, theo cấu trúc:
{"title":"tên ngắn gọn bài học (dưới 8 từ)","topics":["1-3 nhãn chủ đề ngắn, 1-3 từ mỗi nhãn"],"summary":"tóm tắt 2-3 câu nội dung ngày học","vocab":[{"original":"từ gốc","pinyin":"phiên âm nếu có, không thì để rỗng","translated":"nghĩa tiếng Việt","example":"1 câu ví dụ ngắn dùng từ này (ưu tiên lấy từ bài, ngôn ngữ gốc)","exampleTranslated":"dịch câu ví dụ sang tiếng Việt"}],"grammar":["điểm ngữ pháp/cấu trúc quan trọng kèm 1 ví dụ ngắn"],"questions":[{"q":"...","type":"single","o":["A","B","C","D"],"c":0}]}
Yêu cầu: tối đa ${TEXTBOOK_LIMITS.maxVocabPerDay} từ vựng quan trọng nhất; ${qCount} câu trắc nghiệm 4 đáp án (c là CHỈ SỐ đáp án đúng, bắt đầu từ 0), trộn câu hỏi nghĩa từ vựng, ngữ pháp và cách dùng; đáp án sai phải hợp lý, không trùng nhau.

NỘI DUNG NGÀY ${day}:
${body}`;
};

export const extractJsonObject = (resp) => {
    let s = String(resp || '').replace(/```json|```/gi, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('AI không trả về JSON.');
    return JSON.parse(s.slice(a, b + 1));
};

const str = (v, n) => (typeof v === 'string' ? v : (v == null ? '' : String(v))).replace(/\s+/g, ' ').trim().slice(0, n);

export const sanitizeQuestion = (q) => {
    if (!q || typeof q !== 'object') return null;
    const text = str(q.q, 400); const o = Array.isArray(q.o) ? q.o.map(x => str(x, 160)).filter(Boolean) : [];
    const c = Number(q.c);
    if (!text || o.length < 2 || o.length > 6 || !Number.isInteger(c) || c < 0 || c >= o.length) return null;
    if (new Set(o.map(x => x.toLowerCase())).size !== o.length) return null; // đáp án trùng nhau -> bỏ
    return { q: text, type: 'single', o, c };
};

export const parseDayJson = (resp) => {
    const d = extractJsonObject(resp);
    const vocab = (Array.isArray(d.vocab) ? d.vocab : []).map(v => ({ original: str(v && v.original, 80), pinyin: str(v && v.pinyin, 80), translated: str(v && v.translated, 160), example: str(v && v.example, 120), exampleTranslated: str(v && v.exampleTranslated, 120) }))
        .filter(v => v.original && v.translated).slice(0, TEXTBOOK_LIMITS.maxVocabPerDay);
    return {
        title: str(d.title, 60), topics: (Array.isArray(d.topics) ? d.topics : []).map(x => str(x, 30)).filter(Boolean).slice(0, 3),
        summary: str(d.summary, 600), vocab, grammar: (Array.isArray(d.grammar) ? d.grammar : []).map(x => str(x, 220)).filter(Boolean).slice(0, TEXTBOOK_LIMITS.maxGrammarPerDay),
        questions: (Array.isArray(d.questions) ? d.questions : []).map(sanitizeQuestion).filter(Boolean)
    };
};

// ---------- Không AI / AI lỗi ----------
const shuffle = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Câu hỏi "nghĩa của X là gì?" dựng từ danh sách từ vựng (cần >= 4 từ có nghĩa khác nhau để có đáp án nhiễu).
export const vocabQuestions = (vocab, n, rnd = Math.random) => {
    const pool = (vocab || []).filter(v => v && v.original && v.translated);
    const meanings = [...new Set(pool.map(v => v.translated))];
    if (meanings.length < 4) return [];
    return shuffle(pool, rnd).slice(0, n).map(v => {
        const wrong = shuffle(meanings.filter(m => m !== v.translated), rnd).slice(0, 3);
        const o = shuffle([v.translated, ...wrong], rnd);
        return { q: `Nghĩa của "${v.original}"${v.pinyin ? ' (' + v.pinyin + ')' : ''} là gì?`, type: 'single', o, c: o.indexOf(v.translated) };
    });
};

// parseVocab: hàm nhận diện từ vựng thuần (vd parseVocabText của vocabImport.js) được tiêm từ ngoài để file này không phụ thuộc.
export const fallbackDay = ({ part, day, qCount, parseVocab, rnd = Math.random }) => {
    let vocab = [];
    try { const r = parseVocab ? parseVocab(part.text) : null; vocab = ((r && r.items) || []).map(v => ({ original: str(v.original, 80), pinyin: str(v.pinyin, 80), translated: str(v.translated, 160) })).filter(v => v.original && v.translated).slice(0, TEXTBOOK_LIMITS.maxLocalVocabPerDay); } catch (e) { vocab = []; }
    let questions = vocabQuestions(vocab, qCount, rnd);
    if (!questions.length) questions = [{ q: `Bạn đã đọc xong phần "${part.title}" (Ngày ${day}) chưa?`, type: 'single', o: ['Rồi, mình đã đọc xong', 'Chưa đọc'], c: 0 }];
    return { title: part.title, topics: ['Giáo Trình'], summary: part.text.replace(/\s+/g, ' ').slice(0, 220), vocab, grammar: [], questions, local: true };
};

// Bổ sung câu hỏi từ từ vựng nếu AI trả thiếu (< 3 câu), để ngày học không quá trống.
export const topUpQuestions = (dayData, qCount, rnd = Math.random) => {
    if (dayData.questions.length >= Math.min(3, qCount)) return dayData;
    const extra = vocabQuestions(dayData.vocab, qCount - dayData.questions.length, rnd);
    return { ...dayData, questions: [...dayData.questions, ...extra] };
};

// ---------- Ghép thành Ải ----------
// dayResults: mảng kết quả từng ngày {title,topics,summary,vocab,grammar,questions}. diff: { reviewEvery, bossEvery } (getExamDifficulty).
export const buildTextbookNodes = (dayResults, diff, rnd = Math.random) => {
    const nodes = []; let seen = [];
    dayResults.forEach((r, idx) => {
        const day = idx + 1;
        seen = seen.concat(r.questions);
        nodes.push({ id: `tb${day}-lesson`, day, title: r.title || `Ngày ${day}`, type: 'lesson', topics: r.topics && r.topics.length ? r.topics : ['Giáo Trình'], questions: r.questions,
            lesson: { summary: r.summary || '', src: r.local ? 'local' : 'ai', vocab: r.vocab || [], grammar: r.grammar || [], ...(r.nos && r.nos.length ? { nos: r.nos } : {}), ...(r.lessonExtra || {}) }, status: day === 1 ? 'unlocked' : 'locked', bestScore: null, lastAttemptAt: null });
        if (diff.reviewEvery > 0 && day % diff.reviewEvery === 0 && day < dayResults.length) {
            nodes.push({ id: `tb${day}-review`, day, title: `Ôn Tập - Ngày ${day}`, type: 'review', topics: ['Ôn Tập'], questions: shuffle(seen, rnd).slice(0, Math.min(8, seen.length)), status: 'locked', bestScore: null, lastAttemptAt: null });
        }
        if (diff.bossEvery > 0 && day % diff.bossEvery === 0) {
            nodes.push({ id: `tb${day}-boss`, day, title: `Ải Boss - Chặng ${Math.ceil(day / diff.bossEvery)}`, type: 'boss', topics: [...new Set(nodes.flatMap(n => n.topics))].slice(0, 4), questions: shuffle(seen, rnd).slice(0, Math.min(12, seen.length)), status: 'locked', bestScore: null, lastAttemptAt: null });
        }
    });
    return nodes;
};

export const estimateBytes = (v) => { try { return new Blob([JSON.stringify(v)]).size; } catch (e) { return JSON.stringify(v).length * 2; } };

// Ví dụ + bản dịch gộp 1 chuỗi cho thẻ Flashcard.
export const exampleText = (v) => { const e = (v && v.example) || '', t = (v && v.exampleTranslated) || ''; return e ? (t ? e + ' — ' + t : e) : ''; };

// Gom từ vựng của mọi ngày (bỏ trùng theo từ gốc) để tạo bộ thẻ Flashcard cho AI Sư Phụ.
export const collectDeckItems = (dayResults) => {
    const seen = new Set(), out = [];
    dayResults.forEach(r => (r.vocab || []).forEach(v => { const k = v.original.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push({ original: v.original, translated: v.translated, pinyin: v.pinyin || '', example: exampleText(v), pos: '' }); }));
    return out;
};
