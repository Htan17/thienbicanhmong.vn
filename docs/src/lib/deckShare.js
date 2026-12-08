// Chia sẻ BỘ THẺ TỪ VỰNG bằng mã 8 ký tự (Firestore 'deckShares', cùng kiểu quizShares). Chỉ chia sẻ NỘI DUNG thẻ
// (từ, nghĩa, phiên âm, ví dụ, từ loại) - KHÔNG kèm tiến độ học của người chia sẻ. Người nhận nhập vào bộ từ riêng qua SRS.addDeck.
import { makeShortCode } from './shareCode.js';
import { saveShareDoc } from './shareSafe.js';

export const DECK_SHARE_MAX = 500;
export const normDeckCode = (s) => String(s || '').trim().toUpperCase().replace(/[\s-]/g, '');
export const isDeckCode = (s) => /^[A-Z2-9]{8}$/.test(normDeckCode(s));
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const MODES = ['WORD', 'MEANING', 'BOTH'];

// cards: [{ original, translated, pinyin?, example?, partOfSpeech? }] -> dữ liệu gói gọn để lưu. Null nếu không có thẻ hợp lệ.
export function packDeck(meta, cards) {
    const d = (cards || []).filter(c => c && clip(c.original, 80) && clip(c.translated, 160)).slice(0, DECK_SHARE_MAX)
        .map(c => [clip(c.original, 80), clip(c.translated, 160), clip(c.pinyin, 80), clip(c.example, 200), clip(c.partOfSpeech, 30)]);
    if (!d.length) return null;
    return { n: clip(meta && meta.name, 80) || 'Bộ từ', l: clip(meta && meta.lang, 40), m: MODES.includes(meta && meta.mode) ? meta.mode : 'BOTH', d };
}
// Ngược lại: dữ liệu từ Firestore (không tin tưởng) -> { name, lang, mode, items } cho SRS.addDeck. Null nếu hỏng.
// Khoan dung với dữ liệu cũ/khác dạng: hàng có thể là mảng [từ, nghĩa, phiên âm, ví dụ, từ loại] HOẶC object {original|word|term, translated|meaning, pinyin, example, pos};
// danh sách có thể nằm ở d | cards | items | words, là mảng, map hoặc chuỗi JSON. Trước đây chỉ nhận đúng mảng-của-mảng nên bộ từ dạng khác bị báo "hỏng dữ liệu".
const rowOf = (r) => {
    if (r && typeof r === 'object' && Array.isArray(r._a)) r = r._a;      // shareSafe.cleanForFirestore bọc mảng-trong-mảng thành {_a:[…]} (Firestore cấm mảng lồng): PHẢI mở ra — đây là nguyên nhân thật của "Bộ từ này bị hỏng dữ liệu"
    if (Array.isArray(r)) return [r[0], r[1], r[2], r[3], r[4]];
    if (r && typeof r === 'object') return [r.original ?? r.word ?? r.term ?? r.o ?? r.front, r.translated ?? r.meaning ?? r.t ?? r.back ?? r.definition, r.pinyin ?? r.p ?? r.reading, r.example ?? r.e ?? r.ex, r.pos ?? r.partOfSpeech];
    return [];
};
const listOf = (v) => {
    let l = v && (v.d ?? v.cards ?? v.items ?? v.words);
    if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = null; } }
    if (l && !Array.isArray(l) && typeof l === 'object') l = Object.values(l);
    return Array.isArray(l) ? l : null;
};
export function unpackDeck(v) {
    if (!v || typeof v !== 'object') return null;
    const list = listOf(v); if (!list) return null;
    const items = list.slice(0, DECK_SHARE_MAX).map(rowOf).filter(r => clip(r[0], 80) && clip(r[1], 160))
        .map(r => ({ original: clip(r[0], 80), translated: clip(r[1], 160), pinyin: clip(r[2], 80), example: clip(r[3], 200), pos: clip(r[4], 30) }));
    if (!items.length) return null;
    return { name: clip(v.n ?? v.name ?? v.title, 80) || 'Bộ từ', lang: clip(v.l ?? v.lang, 40), mode: MODES.includes(v.m ?? v.mode) ? (v.m ?? v.mode) : 'BOTH', items };
}
export async function publishDeckShare(fs, uid, meta, cards) {
    const pk = packDeck(meta, cards); if (!pk) { const e = new Error('Bộ từ trống, không có gì để chia sẻ.'); e.code = 'empty'; throw e; }
    const code = await saveShareDoc(fs, 'deckShares', () => makeShortCode(8), { ...pk, owner: uid, createdAt: Date.now() });
    return { code, count: pk.d.length };
}
// Ném Error có .code = 'bad-code' | 'not-found' | 'permission-denied' (bị ẩn)
export async function fetchDeckShare(fs, raw) {
    const code = normDeckCode(raw);
    if (!isDeckCode(code)) { const e = new Error('Mã bộ từ gồm 8 ký tự chữ và số.'); e.code = 'bad-code'; throw e; }
    const sd = await fs.collection('deckShares').doc(code).get();
    if (!sd.exists) { const e = new Error('Không tìm thấy bộ từ với mã ' + code + '.'); e.code = 'not-found'; throw e; }
    const deck = unpackDeck(sd.data()); if (!deck) { const e = new Error('Mã này có dữ liệu nhưng không đọc được thành bộ từ (không có cặp từ–nghĩa hợp lệ). Nếu đây là mã Bí Tịch (quiz), hãy nhập ở ô “Nhận Bí Tịch bằng mã”.'); e.code = 'bad-code'; throw e; }
    return { ...deck, code, owner: (sd.data() || {}).owner || '' };
}
