// ============================================================
// 🧬 SCAN SCHEMA: cấu hình, lời nhắc, responseSchema và bộ làm sạch JSON cho 1 BATCH trang PDF scan.
// THUẦN HÀM (không chạm DOM/mạng/IndexedDB) -> test ở scanCurriculum.test.mjs.
//
//   SCAN_LIMITS          hằng số (5 trang/batch, 3 luồng, ảnh ~1200px, JPEG 0.75...)
//   SYSTEM_INSTRUCTION   vai trò + quy tắc OCR gửi qua systemInstruction của Gemini
//   RESPONSE_SCHEMA      responseSchema chặt chẽ (pageRange, lessonHint, vocabulary, grammarPoints, keySentences)
//   buildGenerationConfig(model)  generationConfig: JSON + schema + thinkingBudget 0 (chỉ model hỗ trợ tắt suy nghĩ)
//   computeRenderScale() tính scale pdf.js để chiều ngang ~1100-1300px
//   parseBatchJson()     text AI -> batch đã làm sạch (không tin AI)
// ============================================================
import { lessonNo } from '../textbook.js';
import { dedupeGrammar } from './grammarDedupe.js';

export const SCAN_LIMITS = Object.freeze({
    model: 'gemini-2.5-flash',          // model ưu tiên (lỗi/khai tử -> GeminiPool tự nhảy model dự phòng)
    pagesPerBatch: 5, concurrency: 3, maxAttempts: 4, maxConsecutiveFailures: 4,
    renderWidth: 1200, renderMinWidth: 1100, renderMaxWidth: 1300, maxPixels: 3200000, jpegQuality: 0.75,
    maxPages: 800, minDays: 3, maxDays: 180, maxOutputTokens: 32768
});

export const SYSTEM_INSTRUCTION = `Bạn là công cụ OCR số hoá giáo trình tiếng Trung (sách bản tiếng Việt, ví dụ New HSK / HSK 3.0). Mỗi lượt bạn nhận vài TRANG LIÊN TIẾP của sách scan, mỗi ảnh có nhãn "TRANG <số>". Hãy đọc thật kỹ và trích xuất DUY NHẤT những gì in trên trang theo quy tắc:
1. Chữ Hán: chép đúng từng nét chữ in trong sách (giữ nguyên giản thể/phồn thể như sách), tuyệt đối không bịa và không đoán chữ bị mờ - không chắc thì bỏ mục đó.
2. pinyin: có dấu thanh (vd "xíngli"). Sách không in thì tự viết cho đúng.
3. meaningVi: nghĩa tiếng Việt in trong sách. Câu hội thoại/bài đọc không có bản dịch in thì tự dịch ngắn gọn, tự nhiên.
4. partOfSpeech: loại từ viết tắt như in trong sách (dt., đgt., tt., pt.…); không in thì để chuỗi rỗng.
5. lessonNumber: số bài in ở tiêu đề trang (vd "第3课" hoặc "Bài 3" -> 3). Bìa, mục lục, phụ lục, đáp án, bảng từ tổng hợp cuối sách -> 0.
6. lessonHint: bài chiếm phần lớn các trang này. Nếu các trang chỉ là phần TIẾP của bài trước mà không in lại số bài thì lessonNumber = 0 và isContinuation = true.
7. vocabulary: MỌI mục trong bảng từ mới (生词 / Từ mới). keySentences: câu hội thoại, bài khoá, câu ví dụ là nội dung học (đúng thứ tự). KHÔNG lấy câu hỏi bài tập điền chỗ trống. grammarPoints: CHÉP ĐỦ và CHÍNH XÁC từng điểm ngữ pháp in trong sách: title (tên điểm, VD \"“把”字句\"), structure (công thức cấu trúc đúng như sách in, VD \"S + 把 + O + V + 其他成分\"; không có thì rỗng), explanationVi (giải thích đầy đủ bằng tiếng Việt theo sách, gồm cách dùng và lưu ý; không rút gọn mất ý), examples (TẤT CẢ câu ví dụ sách in cho điểm đó, tối đa 6; mỗi câu có hanzi, pinyin có dấu thanh, meaningVi). MỖI điểm ngữ pháp CHỈ ĐƯỢC LIỆT KÊ MỘT LẦN trong toàn bộ kết quả: nếu cùng một điểm xuất hiện lại (phần \"Tổng kết ngữ pháp\", bảng ôn cuối bài, trang tiếp theo) thì GỘP vào mục đã có, không tạo mục mới; hai tên viết khác nhau nhưng cùng một cấu trúc cũng chỉ là một mục. Không chép phần bài tập thành điểm ngữ pháp.
9. regions (mỗi trang): 1-4 khung chữ nhật BAO QUANH phần học chính của trang để app cắt ảnh cho người học: kind = \"vocab\" (bảng từ mới), \"text\" (bài khoá/hội thoại/bài đọc), \"grammar\" (ngữ pháp). Toạ độ chuẩn hoá 0-1000 theo ảnh trang (x,y = góc trên-trái; w,h = rộng, cao), ôm sát nội dung, bỏ lề trắng, tiêu đề đầu/cuối trang, số trang và phần bài tập. Trang không có nội dung học -> regions rỗng. Không chắc thì để rỗng, đừng đoán bừa.
8. track: mã audio in cạnh biểu tượng loa (vd "1-4"); không có thì "". pageLessons: mỗi trang 1 mục (số trang, bài của trang đó, các mã audio in trên trang).
Trang không có nội dung học thì để mảng rỗng. Chỉ trả về JSON đúng schema, không thêm lời giải thích.`;

const S = (description) => ({ type: 'STRING', description });
const I = (description) => ({ type: 'INTEGER', description });
const arr = (items) => ({ type: 'ARRAY', items });
const obj = (properties, required) => ({ type: 'OBJECT', properties, required, propertyOrdering: Object.keys(properties) });

export const RESPONSE_SCHEMA = obj({
    pageRange: S('Khoảng trang của batch, dạng "16-20".'),
    lessonHint: obj({
        lessonNumber: I('Số bài chiếm phần lớn các trang; 0 nếu không rõ/không phải trang bài học.'),
        title: S('Tên bài (chữ Hán hoặc tiếng Việt in ở tiêu đề), rỗng nếu không có.'),
        isContinuation: { type: 'BOOLEAN', description: 'true nếu các trang là phần tiếp của bài trước và không in lại số bài.' }
    }, ['lessonNumber', 'title', 'isContinuation']),
    pageLessons: arr(obj({
        page: I('Số trang.'), lessonNumber: I('Bài của trang này, 0 nếu không phải trang bài học.'),
        tracks: arr({ type: 'STRING' }),
        regions: arr(obj({
            kind: S('vocab | text | grammar'), x: I('Góc trên-trái, 0-1000.'), y: I('Góc trên-trái, 0-1000.'), w: I('Rộng, 0-1000.'), h: I('Cao, 0-1000.')
        }, ['kind', 'x', 'y', 'w', 'h']))
    }, ['page', 'lessonNumber', 'tracks'])),
    vocabulary: arr(obj({
        lessonNumber: I('Bài chứa từ này, 0 nếu không rõ.'), hanzi: S('Chữ Hán.'), pinyin: S('Phiên âm có dấu thanh.'),
        meaningVi: S('Nghĩa tiếng Việt.'), partOfSpeech: S('Loại từ viết tắt hoặc rỗng.'), track: S('Mã audio dạng "1-4" hoặc rỗng.')
    }, ['hanzi', 'pinyin', 'meaningVi', 'partOfSpeech'])),
    grammarPoints: arr(obj({
        lessonNumber: I('Bài chứa điểm ngữ pháp, 0 nếu không rõ.'), title: S('Tên điểm ngữ pháp.'),
        structure: S('Công thức cấu trúc như sách in, hoặc rỗng.'), explanationVi: S('Giải thích đầy đủ bằng tiếng Việt (cách dùng, lưu ý).'),
        examples: arr(obj({ hanzi: S('Câu ví dụ chữ Hán.'), pinyin: S('Phiên âm có dấu thanh.'), meaningVi: S('Nghĩa tiếng Việt.') }, ['hanzi', 'meaningVi']))
    }, ['title', 'explanationVi', 'examples'])),
    keySentences: arr(obj({
        lessonNumber: I('Bài chứa câu này, 0 nếu không rõ.'), hanzi: S('Câu chữ Hán.'), pinyin: S('Phiên âm.'),
        meaningVi: S('Bản dịch tiếng Việt.'), speaker: S('Người nói nếu có, ngược lại rỗng.'), track: S('Mã audio hoặc rỗng.')
    }, ['hanzi', 'pinyin', 'meaningVi']))
}, ['pageRange', 'lessonHint', 'vocabulary', 'grammarPoints', 'keySentences']);

// Lời nhắc (lượt user) đi kèm ảnh. pageNos: các trang gửi trong batch này.
export const buildBatchPrompt = (pageNos, bookTitle) =>
    `Giáo trình "${bookTitle || 'giáo trình'}" - ${pageNos.length} trang liên tiếp: ${pageNos.join(', ')}. Trích xuất theo đúng schema; pageRange phải là "${pageNos[0]}-${pageNos[pageNos.length - 1]}".`;

// generationConfig theo từng model. thinkingBudget 0 (tắt suy nghĩ để OCR nhanh) chỉ gửi cho họ 2.5-flash:
// 2.5-pro không cho tắt, còn họ 3.x dùng tham số khác (thinkingLevel) và không được gửi cùng thinkingBudget -> bỏ để không bị 400.
export const buildGenerationConfig = (model) => ({
    temperature: 0.1, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, maxOutputTokens: SCAN_LIMITS.maxOutputTokens,
    ...(/2\.5-flash/.test(String(model || '')) ? { thinkingConfig: { thinkingBudget: 0 } } : {})
});

// Scale pdf.js để chiều ngang ~renderWidth (1100-1300px); trang quá cao thì hạ để tổng điểm ảnh <= maxPixels nhưng không dưới renderMinWidth.
export const computeRenderScale = (widthPts, heightPts, cfg = SCAN_LIMITS) => {
    const w = Number(widthPts) > 0 ? Number(widthPts) : 595, h = Number(heightPts) > 0 ? Number(heightPts) : 842;
    const target = Math.min(cfg.renderMaxWidth, Math.max(cfg.renderMinWidth, cfg.renderWidth));
    let scale = target / w;
    if (w * scale * h * scale > cfg.maxPixels) scale = Math.max(Math.sqrt(cfg.maxPixels / (w * h)), cfg.renderMinWidth / w);
    return Math.max(0.3, Math.min(scale, 6));
};

// ---------- Làm sạch JSON ----------
const clean = (v, n = 200) => (typeof v === 'string' ? v : (v == null ? '' : String(v))).replace(/\s+/g, ' ').trim().slice(0, n);
const lessonInt = (v) => { const n = parseInt(v, 10); return Number.isInteger(n) && n > 0 && n < 1000 ? n : 0; };
export const trackCodeOf = (v) => { const m = String(v == null ? '' : v).match(/(\d{1,3})\s*[-–_.]\s*(\d{1,3})/); return m ? parseInt(m[1], 10) + '-' + parseInt(m[2], 10) : ''; };
const jsonError = (msg) => { const e = new Error(msg); e.kind = 'json'; return e; };

// "16-20" | "16–20" | "16" | [16,20] | {start,end} -> [16,20] hoặc null
export const parsePageRange = (v) => {
    const nums = (Array.isArray(v) ? v.join(' ') : (v && typeof v === 'object' ? [v.start, v.end].join(' ') : String(v == null ? '' : v))).match(/\d+/g);
    if (!nums) return null;
    let a = parseInt(nums[0], 10), b = parseInt(nums[nums.length - 1], 10);
    if (b < a) [a, b] = [b, a];
    return a > 0 ? [a, b] : null;
};
export const formatPageRange = (pages) => { const p = [...pages].sort((x, y) => x - y); return p.length ? p[0] + '-' + p[p.length - 1] : ''; };

// Chuẩn hoá 1 batch (idempotent: chuẩn hoá lại kết quả đã chuẩn hoá vẫn ra đúng nó). Ném lỗi nếu không phải object.
const REGION_KINDS = ['vocab', 'text', 'grammar'];
// Khung cắt ảnh do AI đề xuất -> chỉ nhận khung hợp lý (nằm trong trang, không quá nhỏ), tối đa 4 khung/trang, sắp từ trên xuống.
export const cleanRegions = (v) => (Array.isArray(v) ? v : []).map(r => {
    const n = (k) => Math.round(Number(r && r[k])), kind = REGION_KINDS.includes(r && r.kind) ? r.kind : 'text';
    let x = n('x'), y = n('y'), w = n('w'), h = n('h');
    if (![x, y, w, h].every(Number.isFinite)) return null;
    x = Math.max(0, Math.min(960, x)); y = Math.max(0, Math.min(960, y)); w = Math.min(w, 1000 - x); h = Math.min(h, 1000 - y);
    return w >= 80 && h >= 40 ? { kind, x, y, w, h } : null;
}).filter(Boolean).sort((a, b) => a.y - b.y).slice(0, 4);

export function normalizeBatch(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw jsonError('Batch không phải đối tượng JSON');
    const h = raw.lessonHint && typeof raw.lessonHint === 'object' ? raw.lessonHint : { title: raw.lessonHint };   // chấp nhận cả chuỗi "Bài 3: ..."
    const hintText = clean(h.title, 80);
    const lessonHint = { lessonNumber: lessonInt(h.lessonNumber) || (typeof raw.lessonHint === 'string' ? lessonInt(lessonNo(raw.lessonHint)) : 0), title: hintText, isContinuation: h.isContinuation === true };
    const list = (v) => (Array.isArray(v) ? v : []);
    const pageLessons = list(raw.pageLessons).map(p => ({ page: parseInt(p && p.page, 10), lessonNumber: lessonInt(p && p.lessonNumber), tracks: [...new Set(list(p && p.tracks).map(trackCodeOf).filter(Boolean))], regions: cleanRegions(p && p.regions) }))
        .filter(p => Number.isInteger(p.page) && p.page > 0);
    const vocabulary = list(raw.vocabulary).map(v => ({ lessonNumber: lessonInt(v && v.lessonNumber), hanzi: clean(v && v.hanzi, 40), pinyin: clean(v && v.pinyin, 60), meaningVi: clean(v && v.meaningVi, 140), partOfSpeech: clean(v && v.partOfSpeech, 12), track: trackCodeOf(v && v.track) }))
        .filter(v => v.hanzi && (v.meaningVi || v.pinyin));
    // examples chấp nhận CẢ chuỗi (bản cũ) lẫn đối tượng {hanzi, pinyin, meaningVi} (bản mới); luôn ra: examples = mảng chữ Hán, exampleDetails = chi tiết có phiên âm/nghĩa.
    const grammarPoints = dedupeGrammar(list(raw.grammarPoints).map(g => {
        const det = list(g && g.examples).map(x => (x && typeof x === 'object') ? { hanzi: clean(x.hanzi || x.zh, 160), pinyin: clean(x.pinyin, 200), meaningVi: clean(x.meaningVi || x.vi, 200) } : { hanzi: clean(x, 160), pinyin: '', meaningVi: '' }).filter(d => d.hanzi).slice(0, 6);
        const old = list(g && g.exampleDetails).map(x => ({ hanzi: clean(x && x.hanzi, 160), pinyin: clean(x && x.pinyin, 200), meaningVi: clean(x && x.meaningVi, 200) })).filter(d => d.hanzi);
        const all = det.map(d => (d.pinyin || d.meaningVi) ? d : (old.find(o => o.hanzi === d.hanzi) || d)); old.forEach(d => { if (!all.some(x => x.hanzi === d.hanzi)) all.push(d); });
        return { lessonNumber: lessonInt(g && g.lessonNumber), title: clean(g && g.title, 100), structure: clean(g && g.structure, 120), explanationVi: clean(g && g.explanationVi, 700), examples: all.map(d => d.hanzi).slice(0, 6), exampleDetails: all.slice(0, 6) };
    }).filter(g => g.title || g.explanationVi)).list;
    const keySentences = list(raw.keySentences).map(s => ({ lessonNumber: lessonInt(s && s.lessonNumber), hanzi: clean(s && s.hanzi, 200), pinyin: clean(s && s.pinyin, 260), meaningVi: clean(s && s.meaningVi, 300), speaker: clean(s && s.speaker, 20), track: trackCodeOf(s && s.track) }))
        .filter(s => s.hanzi);
    let range = parsePageRange(raw.pageRange);
    if (!range && pageLessons.length) range = [Math.min(...pageLessons.map(p => p.page)), Math.max(...pageLessons.map(p => p.page))];
    return { pageRange: range ? range[0] + '-' + range[1] : '', lessonHint, pageLessons, vocabulary, grammarPoints, keySentences };
}

// Kết quả đọc từng trang của BẢN CŨ (kho 'ocr': kind/lessonNo/vocab{original,translated}/sentences{zh,vi}/grammar{note}) -> batch 1 trang theo schema mới,
// để người đã đọc dở/đã đọc xong bằng bản cũ KHÔNG phải tốn thêm lượt AI. Trang bìa/mục lục/phụ lục không nhận số bài (tránh làm bẩn bài cũ).
export function legacyPageToBatch(p) {
    const kind = (p && p.kind) || 'other', content = ['lesson', 'vocab', 'text', 'grammar', 'exercise'].includes(kind), no = content ? lessonInt(p && p.lessonNo) : 0, page = parseInt(p && p.page, 10);
    const list = (v) => (Array.isArray(v) ? v : []);
    return normalizeBatch({
        pageRange: page + '-' + page, lessonHint: { lessonNumber: no, title: p && p.lessonTitle, isContinuation: content && !no },
        pageLessons: [{ page, lessonNumber: no, tracks: list(p && p.tracks) }],
        vocabulary: list(p && p.vocab).map(v => ({ lessonNumber: no, hanzi: v.original, pinyin: v.pinyin, meaningVi: v.translated, partOfSpeech: v.pos, track: v.track })),
        grammarPoints: list(p && p.grammar).map(g => ({ lessonNumber: no, title: g.title, explanationVi: g.note, examples: g.examples })),
        keySentences: list(p && p.sentences).map(s => ({ lessonNumber: no, hanzi: s.zh, pinyin: s.pinyin, meaningVi: s.vi, speaker: s.speaker, track: s.track }))
    });
}

// Text AI trả về -> batch đã làm sạch. Lỗi JSON (rỗng/cắt cụt/sai cú pháp) ném Error có kind='json' để pipeline chia nhỏ batch rồi thử lại.
export function parseBatchJson(text) {
    const s = String(text || '').replace(/```json|```/gi, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) throw jsonError('AI không trả về JSON');
    let d; try { d = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw jsonError('JSON AI trả về bị lỗi hoặc bị cắt cụt: ' + e.message); }
    return normalizeBatch(d);
}
