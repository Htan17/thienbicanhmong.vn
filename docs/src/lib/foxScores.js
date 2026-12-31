// Bảng xếp hạng Fox Runner: mỗi tài khoản 1 tài liệu foxRunnerScores/{uid} = điểm CAO NHẤT + tên hiển thị.
// Game (iframe) không chạm Firebase; SuPhuHub làm cầu nối qua postMessage và dùng các hàm này.
export const FOX_SCORE_COL = 'foxRunnerScores';
export const FOX_SCORE_MAX = 1000000;
export const FOX_TOP_N = 10;

export const cleanFoxScore = (n) => { const v = Math.floor(Number(n)); return Number.isFinite(v) && v > 0 ? Math.min(v, FOX_SCORE_MAX) : 0; };
export const foxRowsFromSnapshot = (snap) => { const rows = []; snap.forEach(d => { const x = d.data() || {}; const score = cleanFoxScore(x.score); if (score > 0) rows.push({ id: d.id, name: String(x.name || 'Ẩn danh').slice(0, 40), score }); }); return rows; };

export function subscribeFoxTop(firestore, cb, onErr) {
  return firestore.collection(FOX_SCORE_COL).orderBy('score', 'desc').limit(FOX_TOP_N).onSnapshot(s => cb(foxRowsFromSnapshot(s)), e => { if (onErr) onErr(e); });
}
// Chỉ ghi khi phá kỷ lục của chính tài khoản (rules cũng chặn điểm giảm). Trả về true nếu đã ghi.
export async function submitFoxScore(firestore, FieldValue, user, score) {
  const sc = cleanFoxScore(score); if (!user || !user.uid || !sc) return false;
  const ref = firestore.collection(FOX_SCORE_COL).doc(user.uid);
  const cur = await ref.get(); const best = cur.exists ? cleanFoxScore((cur.data() || {}).score) : 0;
  if (sc <= best) return false;
  await ref.set({ name: String(user.name || 'Ẩn danh').slice(0, 40), score: sc, updatedAt: FieldValue.serverTimestamp() });
  return true;
}
// Chọn thẻ cho thử thách: thẻ hiện hành, nhưng ưu tiên thẻ CHƯA hỏi trong các lần hồi sinh trước để không lặp câu.
export function pickFoxCard(queue, index, askedIds) {
  const rest = (queue || []).slice(index).filter(Boolean);
  return rest.find(c => !askedIds.has(c.id)) || rest[0] || null;
}
