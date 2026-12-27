// Danh mục TOÀN BỘ âm thanh tổng hợp của app (khoá = khoá trong window.__synthSfx, lib/audio.js) để người dùng NGHE THỬ trong Cá nhân hóa.
// Test soundCatalog.test.mjs bảo đảm danh mục luôn khớp đúng các khoá thật trong audio.js (thêm âm mới mà quên nhãn là test đỏ).
export const SOUND_LABELS = Object.freeze({
    CLICK: 'Bấm nút (cổ điển)', TAP: 'Chạm nhẹ', TYPE: 'Gõ phím', DING: 'Ding nhẹ', SWOOSH: 'Vút', COIN: 'Xu rơi', LEVELUP: 'Lên cấp', HINT: 'Gợi ý',
    CORRECT: 'Trả lời đúng', WRONG: 'Trả lời sai', SUCCESS: 'Thành công', FAIL: 'Thất bại', GACHA: 'Quay thưởng', VICTORY: 'Chiến thắng lớn', COMBO: 'Combo',
    BUY: 'Mua đồ', EQUIP: 'Trang bị', TAB: 'Chuyển tab', OPEN: 'Mở bảng / chọn tệp', CLOSE: 'Đóng / quay lại', BUFF: 'Kích hoạt buff', REWARD: 'Nhận thưởng',
    RANKUP: 'Thăng hạng', ERROR: 'Lỗi', NOTIFY: 'Thông báo', TOGGLE: 'Bật / tắt công tắc', STREAK: 'Chuỗi ngày học', PRESS: 'Nút chính', SELECT: 'Chọn mục',
    SEND: 'Gửi', POP: 'Bong bóng', TICK: 'Kéo thanh trượt', WARN: 'Cảnh báo / xoá', DENY: 'Từ chối', FLIP: 'Lật thẻ', STAGEUP: 'Qua ải', FANFARE: 'Kèn mừng',
    COPIED: 'Đã chép', MAGIC: 'Phép thuật', SPARKLE: 'Lấp lánh', POWERUP: 'Tăng sức mạnh', WORD: 'Hiện từ', BLOOM: 'Nở hoa', PAGE: 'Lật trang', WHOOSH: 'Mở cửa sổ',
    ANALYZE: 'Phân tích', COMPLETE: 'Hoàn thành', UNDO: 'Hoàn tác', DELETE: 'Xoá', BELL: 'Chuông', GONG: 'Chiêng', STAR: 'Ngôi sao', DRUM: 'Trống',
    ZAP: 'Tia điện', SHIMMER: 'Ánh kim', LOCK: 'Khoá', UNLOCK: 'Mở khoá',
    COMBO_HOT: 'Combo x5 (nóng)', COMBO_FIRE: 'Combo x10 (bùng cháy)', COMBO_BREAK: 'Đứt combo', XP_GAIN: 'Nhận XP', QUEST_DONE: 'Hoàn thành nhiệm vụ', MISSION_TICK: 'Nhiệm vụ nhích tiến độ', MEDAL: 'Huy hiệu', PERFECT: 'Tuyệt đối (đúng hết)',
    COUNTDOWN: 'Đếm ngược', TIMER_LOW: 'Sắp hết giờ', GO: 'Bắt đầu!', LIKE: 'Thả tim', MAIL: 'Thư mới', POST: 'Đăng bài', PASS_CLAIM: 'Nhận quà Thẻ Vô Cực', CHEST: 'Mở rương',
    GATE_OPEN: 'Mở ải ôn bài', BOSS: 'Boss xuất hiện', MATCH: 'Ghép đúng cặp', MISMATCH: 'Ghép sai cặp', REC_START: 'Bắt đầu ghi âm', REC_STOP: 'Dừng ghi âm',
    WELCOME: 'Chào mừng', SHIELD: 'Khiên hộ thể', HEAL: 'Hồi phục',
});
export const SOUND_KEYS = Object.freeze(Object.keys(SOUND_LABELS));
