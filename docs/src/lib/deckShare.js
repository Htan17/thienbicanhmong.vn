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
        .map(c => ({ o: clip(c.original, 80), t: clip(c.translated, 160), p: clip(c.pinyin, 80), e: clip(c.example, 200), s: clip(c.partOfSpeech, 30) })); // object (KHÔNG mảng lồng mảng: Firestore cấm)
    if (!d.length) return null;
    return { n: clip(meta && meta.name, 80) || 'Bộ từ', l: clip(meta && meta.lang, 40), m: MODES.includes(meta && meta.mode) ? meta.mode : 'BOTH', d };
}
// Ngược lại: dữ liệu từ Firestore (không tin tưởng) -> { name, lang, mode, items } cho SRS.addDeck. Null nếu hỏng.
export function unpackDeck(v) {
    if (!v || typeof v !== 'object' || !Array.isArray(v.d)) return null;
    // Nhận cả 3 dạng: object {o,t,p,e,s} (mới), mảng [o,t,p,e,s] và {_a:[...]} (mã cũ đã bị cleanForFirestore bọc lại - nguyên nhân "bị hỏng dữ liệu")
    const row = (r) => { if (Array.isArray(r)) return r; if (r && Array.isArray(r._a)) return r._a; if (r && typeof r === 'object') return [r.o, r.t, r.p, r.e, r.s]; return null; };
    const items = v.d.slice(0, DECK_SHARE_MAX).map(row).filter(r => r && clip(r[0], 80) && clip(r[1], 160))
        .map(r => ({ original: clip(r[0], 80), translated: clip(r[1], 160), pinyin: clip(r[2], 80), example: clip(r[3], 200), pos: clip(r[4], 30) }));
    if (!items.length) return null;
    return { name: clip(v.n, 80) || 'Bộ từ', lang: clip(v.l, 40), mode: MODES.includes(v.m) ? v.m : 'BOTH', items };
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
    const deck = unpackDeck(sd.data()); if (!deck) { const e = new Error('Bộ từ này bị hỏng dữ liệu.'); e.code = 'bad-code'; throw e; }
    return { ...deck, code, owner: (sd.data() || {}).owner || '' };
}
