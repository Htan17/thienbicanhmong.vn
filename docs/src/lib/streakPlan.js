// Hàm thuần của chuỗi điểm danh tự lên (tách riêng để test không cần Firebase).
const vnDate = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(ms));
// Hàm thuần: trả { streakCount, lastPlayedDate } cần ghi hoặc null nếu hôm nay không cần/không được tick.
export function streakTickPlan(u, now = Date.now()) {
  if (!u || u.streakRestorePending) return null;
  const today = vnDate(now), yest = vnDate(now - 864e5), ol = u.lastPlayedDate || '', oc = u.streakCount || 0;
  if (ol === today) return null;                                  // hôm nay đã tính
  if (!(ol === yest || ol === '' || oc === 0)) return null;      // chuỗi đã đứt (còn số > 0): phải qua khôi phục
  return { streakCount: ol === yest ? oc + 1 : 1, lastPlayedDate: today };
}
