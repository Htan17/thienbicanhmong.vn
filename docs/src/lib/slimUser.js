// ⚡ Danh sách người dùng chung (allUsers) chỉ cần thông tin CÔNG KHAI của người khác (tên, điểm, streak, ảnh, tông môn...).
// Các trường nặng dưới đây chỉ chủ tài khoản đọc (Bí Tịch, ghi chú video, bản lưu Đạo Lộ) nên cắt khỏi bản của NGƯỜI KHÁC ngay khi nhận:
// bớt bộ nhớ + bớt việc sao chép/so sánh mỗi lần có người đổi điểm (listener `users` bắn rất dày). Bản của chính mình giữ nguyên.
// Chưa cắt `examPath` vì Đạo Hữu Bảng đọc tiến độ của người khác (economyPlans.js).
export const SELF_ONLY_HEAVY = ['library', 'videoNotes', 'examPathSaves'];
export const slimOther = (u, selfUid) => {
    if (!u || u.uid === selfUid) return u;
    let out = null;
    for (const k of SELF_ONLY_HEAVY) if (k in u) { out = out || { ...u }; delete out[k]; }
    return out || u;
};
