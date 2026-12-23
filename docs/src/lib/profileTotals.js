// Thành tích hiển thị trong hồ sơ: tổng giờ học (studySecTotal, cộng dồn từ bộ đếm giờ học thật) và đỉnh Linh Thạch (spiritPeak).
// Đây là số liệu công khai do máy khách tự cộng (không phải trường kinh tế được Rules bảo vệ) → chỉ để khoe/ghi nhận, không dùng tính thưởng.
export const fmtStudyTime = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0)); if (s < 60) return s > 0 ? '<1 phút' : '0 phút';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h <= 0) return m + ' phút'; return h + ' giờ' + (m ? ' ' + m + ' phút' : '');
};
/** Đỉnh Linh Thạch hiển thị = số lớn hơn giữa đỉnh đã lưu và số dư hiện tại. */
export const spiritPeakOf = (u) => Math.max(Number(u && u.spiritPeak) || 0, Number(u && u.spirit) || 0);
const PEAK_GAP_MS = 60e3; let lastPeakWrite = 0;
/** Số dư vượt đỉnh đã lưu thì ghi đỉnh mới (tối đa 1 lần/phút, lỗi bỏ qua). Trả true nếu có gọi ghi. */
export const trackSpiritPeak = (db, user, now = Date.now()) => {
    try {
        const sp = Number(user && user.spirit) || 0; if (!user || !user.uid || sp <= (Number(user.spiritPeak) || 0)) return false;
        if (now - lastPeakWrite < PEAK_GAP_MS) return false; lastPeakWrite = now;
        db.collection('users').doc(user.uid).update({ spiritPeak: sp }).catch(() => {}); return true;
    } catch (e) { return false; }
};
export const _resetPeakThrottle = () => { lastPeakWrite = 0; };
