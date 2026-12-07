// Logic thuần của game "Lật thẻ ghép nghĩa" (kiểm thử được, không phụ thuộc React).
export const MATCH_PAIRS = 6;
export const MATCH_LEVELS = Object.freeze([{ id: 'easy', pairs: 4, vi: 'DỄ', en: 'EASY' }, { id: 'mid', pairs: 6, vi: 'VỪA', en: 'MEDIUM' }, { id: 'hard', pairs: 8, vi: 'KHÓ', en: 'HARD' }]);
export const MATCH_COLORS = Object.freeze(['#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ec4899']);
const clean = (s) => String(s == null ? '' : s).trim();
export const usableCards = (cards) => (cards || []).filter(c => c && clean(c.original) && clean(c.translated) && clean(c.original).length <= 28 && clean(c.translated).length <= 40 && clean(c.original).toLowerCase() !== clean(c.translated).toLowerCase());
export const shuffle = (arr, rnd = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Chọn tối đa MATCH_PAIRS thẻ thật (ưu tiên thẻ cần ôn), tạo 2 ô mỗi thẻ: từ gốc + nghĩa.
export function buildBoard(cards, rnd = Math.random, pairs = MATCH_PAIRS) {
  const pool = usableCards(cards); if (pool.length < 3) return null;
  const seen = new Set(), uniq = pool.filter(c => { const k = clean(c.original).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (uniq.length < 3) return null;
  const picked = shuffle(uniq, rnd).slice(0, pairs);
  const tiles = []; picked.forEach((c, i) => { tiles.push({ key: i + 'a', pair: i, side: 'word', text: clean(c.original), pinyin: clean(c.pinyin) }, { key: i + 'b', pair: i, side: 'mean', text: clean(c.translated), pinyin: '' }); });
  return { pairs: picked.length, tiles: shuffle(tiles, rnd), cards: picked };
}
export const isMatch = (a, b) => !!a && !!b && a.key !== b.key && a.pair === b.pair;
// Điểm: 100/cặp, trừ lượt thừa và thời gian chậm, cộng thưởng chuỗi ghép liên tiếp (combo) — không âm.
export const scoreFor = (pairs, moves, seconds, maxCombo = 0) => Math.max(0, Math.round(pairs * 100 - Math.max(0, moves - pairs) * 12 - Math.max(0, seconds - pairs * 6) * 2 + Math.max(0, maxCombo - 1) * 15));
