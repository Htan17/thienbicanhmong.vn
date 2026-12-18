// 🤖 AI ĐỌC LẠI TỪ VỰNG của các trang sách (dùng khi tab Từ vựng của 1 ngày bị trống vì lần đọc đầu AI bỏ sót bảng từ mới).
// Phần THUẦN (prompt, parse, gộp) test được ở vocabReread.test.mjs; phần gọi Gemini + đọc ảnh trang chạy trên trình duyệt.
import { extractJsonObject } from '../../lib/textbook.js';

const s = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/\s+/g, ' ').trim().slice(0, n);
export const REREAD_MAX_PAGES = 4;

export const buildRereadPrompt = (pages) => `Đây là ${pages.length} trang giáo trình ngoại ngữ (trang sách số ${pages.join(', ')}). Hãy tìm BẢNG TỪ MỚI / TỪ VỰNG và chép lại CHÍNH XÁC từng từ, đúng thứ tự trên trang.
Chỉ lấy từ vựng, KHÔNG lấy câu bài khoá, ngữ pháp hay bài tập. Mỗi từ: original (chữ gốc, ví dụ chữ Hán), pinyin (phiên âm có dấu nếu sách in), pos (loại từ nếu có, ví dụ "đgt.", "dt."), translated (nghĩa TIẾNG VIỆT; nếu sách chỉ in tiếng Anh thì dịch sang tiếng Việt ngắn gọn).
Trả lời DUY NHẤT bằng JSON hợp lệ, không markdown: {"vocab":[{"original":"...","pinyin":"...","pos":"...","translated":"..."}]}
Nếu trang không có bảng từ mới, trả {"vocab":[]}. Không bịa thêm từ không có trên trang.`;

/** Phân tích câu trả lời của AI -> mảng từ đã làm sạch, mỗi từ gắn ai:1 (dấu nhận biết "do AI đọc"). Ném lỗi nếu không phải JSON. */
export const parseRereadVocab = (resp) => {
    const d = extractJsonObject(resp), seen = new Set(), out = [];
    (Array.isArray(d.vocab) ? d.vocab : []).forEach(x => {
        const original = s(x && (x.original || x.hanzi), 80), translated = s(x && (x.translated || x.meaningVi || x.meaning), 200);
        if (!original || !translated || seen.has(original)) return; seen.add(original);
        out.push({ original, pinyin: s(x.pinyin, 80), translated, ...(s(x.pos || x.partOfSpeech, 40) ? { pos: s(x.pos || x.partOfSpeech, 40) } : {}), ai: 1 });
    });
    return out.slice(0, 120);
};

/** Gộp từ AI mới vào danh sách hiện có: giữ nguyên từ đã có (kể cả bản người dùng đã sửa), chỉ thêm từ chưa có. Trả { list, added }. */
export const mergeVocab = (cur, incoming) => {
    const have = new Set((cur || []).map(v => v.original)), add = (incoming || []).filter(v => v && v.original && !have.has(v.original));
    return { list: [...(cur || []), ...add], added: add.length };
};

// ---------- phần chạy trên trình duyệt ----------
const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được ảnh trang')); r.readAsDataURL(blob); });
/** pages: số trang sách; getBlob(n) -> Blob ảnh trang (kho trên máy); callGemini(parts) -> text. Trả { vocab, used:[trang đã gửi], missing:[trang không có ảnh trên máy này] }. */
export async function rereadVocab({ pages, getBlob, callGemini }) {
    const used = [], missing = [], parts = [];
    for (const n of (pages || []).slice(0, REREAD_MAX_PAGES)) { const b = await getBlob(n); if (!b) { missing.push(n); continue; } used.push(n); parts.push({ text: 'TRANG ' + n + ':' }, { inline_data: { mime_type: b.type && /^image\//.test(b.type) ? b.type : 'image/jpeg', data: await blobToBase64(b) } }); }
    if (!used.length) return { vocab: [], used, missing };
    const text = await callGemini([{ text: buildRereadPrompt(used) }, ...parts]);
    return { vocab: parseRereadVocab(text), used, missing };
}
