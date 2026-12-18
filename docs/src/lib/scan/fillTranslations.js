// ============================================================
// 🌐 DỊCH BỔ SUNG NGHĨA TỪ + CÂU (tiếng Việt) và phiên âm cho giáo trình scan.
//
// Vì sao cần: lúc AI đọc ảnh trang sách, nhiều từ/câu bài khoá KHÔNG có bản dịch in trong sách (sách chỉ in tiếng Trung / tiếng Anh) nên
// `meaningVi` hay bị bỏ trống => tab Từ vựng / Bài khoá chỉ có chữ Hán trơ trọi, Quiz nghĩa không ra câu hỏi. Module này gom các mục còn thiếu,
// nhờ Gemini dịch theo từng lô nhỏ và điền lại, KHÔNG đụng vào mục đã có nghĩa (kể cả bản người dùng đã sửa).
//
// Phần THUẦN (tìm mục thiếu, dựng lời nhắc, đọc JSON, áp kết quả) test được ở fillTranslations.test.mjs.
// Việc gọi AI được tiêm vào (callModel(text) -> Promise<string>) nên không phụ thuộc mạng.
// ============================================================
import { extractJsonObject } from '../textbook.js';

export const TRANSLATE_BATCH = 40;
const t = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/\s+/g, ' ').trim().slice(0, n);

/** Từ/câu của 1 Ải (dạng lesson: vocab[{original,pinyin,translated}], sentences[{zh,pinyin,vi}]) -> các mục cần AI bổ sung. */
export function missingItems(lesson) {
    const out = [], L = lesson || {};
    (L.vocab || []).forEach((v, i) => { if (v && v.original && (!t(v.translated) || !t(v.pinyin))) out.push({ id: 'v' + i, kind: 'v', text: v.original, needVi: !t(v.translated), needPy: !t(v.pinyin) }); });
    (L.sentences || []).forEach((s, i) => { if (s && s.zh && (!t(s.vi) || !t(s.pinyin))) out.push({ id: 's' + i, kind: 's', text: s.zh, needVi: !t(s.vi), needPy: !t(s.pinyin) }); });
    return out;
}
/** Số mục còn thiếu NGHĨA (để hiện trên nút). */
export const countMissingVi = (lesson) => missingItems(lesson).filter(x => x.needVi).length;

export const buildTranslatePrompt = (items) => `Bạn là giáo viên tiếng Trung cho người Việt. Với MỖI mục dưới đây (id | loại | nội dung), hãy:
- "vi": nghĩa TIẾNG VIỆT. Từ vựng: ngắn gọn (như từ điển, có thể kèm loại từ nếu cần phân biệt). Câu: dịch tự nhiên, sát nghĩa, KHÔNG giải thích thêm.
- "py": phiên âm pinyin có dấu thanh, đúng ĐỌC TRONG NGỮ CẢNH (vd 长 trong 长得 đọc zhǎng, 行李 đọc xíngli). Chỉ cần điền khi mục ghi "cần pinyin"; ngược lại để "".
Giữ nguyên "id". Không bỏ sót mục nào, không thêm mục mới. Nếu thật sự không chắc nghĩa, vẫn đưa bản dịch hợp lý nhất.
Trả lời DUY NHẤT bằng JSON hợp lệ, không markdown: {"items":[{"id":"...","vi":"...","py":"..."}]}

DANH SÁCH:
${items.map(x => `${x.id} | ${x.kind === 'v' ? 'từ' : 'câu'} | ${x.text}${x.needPy ? ' | cần pinyin' : ''}${x.needVi ? '' : ' | (đã có nghĩa, chỉ cần pinyin)'}`).join('\n')}`;

/** Câu trả lời của AI -> Map id -> { vi, py }. Chỉ nhận id nằm trong danh sách hỏi. Ném lỗi nếu không phải JSON. */
export function parseTranslateJson(resp, items) {
    const d = extractJsonObject(resp), ok = new Set((items || []).map(x => x.id)), out = new Map();
    (Array.isArray(d.items) ? d.items : []).forEach(x => { const id = t(x && x.id, 20); if (!ok.has(id) || out.has(id)) return; const vi = t(x.vi || x.meaningVi || x.translated, 300), py = t(x.py || x.pinyin, 260); if (vi || py) out.set(id, { vi, py }); });
    return out;
}

/** Áp kết quả vào lesson. Chỉ điền ô đang TRỐNG (không ghi đè). Trả { vocab, sentences, filled } (mảng mới, không sửa bản gốc). */
export function applyTranslations(lesson, map) {
    const L = lesson || {}; let filled = 0;
    const fix = (list, id, vi, py, fv, fp) => (list || []).map((x, i) => { const r = map.get(id + i); if (!r || !x) return x; const o = { ...x }; let ch = false;
        if (!t(x[fv]) && r.vi) { o[fv] = r.vi; ch = true; } if (!t(x[fp]) && r.py) { o[fp] = r.py; ch = true; } if (ch) { filled++; o.ai = o.ai || 1; } return ch ? o : x; });
    const vocab = fix(L.vocab, 'v', 'vi', 'py', 'translated', 'pinyin'), sentences = fix(L.sentences, 's', 'vi', 'py', 'vi', 'pinyin');
    return { vocab, sentences, filled };
}

/** Dịch theo lô. callModel(promptText) -> Promise<string>. onProgress(done, total). Lô lỗi được bỏ qua (trả về phần đã dịch được) và ghi vào errors. */
export async function translateItems(items, callModel, { batch = TRANSLATE_BATCH, onProgress } = {}) {
    const map = new Map(), errors = []; let done = 0;
    for (let i = 0; i < items.length; i += batch) {
        const part = items.slice(i, i + batch);
        try { const m = parseTranslateJson(await callModel(buildTranslatePrompt(part)), part); m.forEach((v, k) => map.set(k, v)); }
        catch (e) { errors.push((e && e.message) || String(e)); if (e && e.kind === 'auth') break; }
        done += part.length; if (onProgress) onProgress(Math.min(done, items.length), items.length);
    }
    return { map, errors };
}

// ---------- Lúc quét sách: bài gộp từ mergeScanBatches (vocabulary{hanzi,pinyin,meaningVi}, keySentences{hanzi,pinyin,meaningVi}) ----------
/** Điền nghĩa/pinyin còn thiếu cho TOÀN BỘ sách trước khi chia ngày. Trả { lessons (mới), filled, total, errors }. */
export async function fillScanLessons(lessons, callModel, { onProgress, batch } = {}) {
    const items = []; (lessons || []).forEach((l, li) => {
        (l.vocabulary || []).forEach((v, i) => { if (v.hanzi && (!t(v.meaningVi) || !t(v.pinyin))) items.push({ id: 'L' + li + 'v' + i, kind: 'v', text: v.hanzi, needVi: !t(v.meaningVi), needPy: !t(v.pinyin) }); });
        (l.keySentences || []).forEach((s, i) => { if (s.hanzi && (!t(s.meaningVi) || !t(s.pinyin))) items.push({ id: 'L' + li + 's' + i, kind: 's', text: s.hanzi, needVi: !t(s.meaningVi), needPy: !t(s.pinyin) }); });
    });
    if (!items.length) return { lessons, filled: 0, total: 0, errors: [] };
    const { map, errors } = await translateItems(items, callModel, { onProgress, batch });
    let filled = 0;
    const out = lessons.map((l, li) => {
        const fv = (list, k) => (list || []).map((x, i) => { const r = map.get('L' + li + k + i); if (!r) return x; const o = { ...x }; let ch = false;
            if (!t(x.meaningVi) && r.vi) { o.meaningVi = r.vi; ch = true; } if (!t(x.pinyin) && r.py) { o.pinyin = r.py; ch = true; } if (ch) filled++; return ch ? o : x; });
        return { ...l, vocabulary: fv(l.vocabulary, 'v'), keySentences: fv(l.keySentences, 's') };
    });
    return { lessons: out, filled, total: items.length, errors };
}
