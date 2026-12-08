// THÔNG BÁO CẬP NHẬT (tệp riêng, sửa ở đây là hòm thư hiện ngay — không cần Firestore/Functions).
// Mỗi bản: id duy nhất (đổi id = người dùng thấy lại như mới), date, title, items (gạch đầu dòng).
export const APP_UPDATES = [
  { id: '2026-12-08', date: '08/12/2026', title: 'Cập nhật lớn: Khu Game, Tông Môn, Hòm thư',
    items: [
      'Khu Game mới: Fox Runner (hồi sinh bằng ôn tập) và Lật Thẻ Ghép Nghĩa có Shop bùa gợi ý/xóa bỏ, kỷ lục & xu đồng bộ theo tài khoản.',
      'Hòm thư nay nhận thông báo khi có người thích bài, theo dõi hoặc báo cáo bạn.',
      'Chốt mùa giải Phong Thần Bảng tự động, nhận thưởng ngay khi mở app.',
      '3 bộ âm thanh mới ở Cửa Hàng: Trúc Cầm, Tinh Hà, Chiến Cổ.',
      'Khung Bí Tịch (làm quiz) thiết kế lại với hiệu ứng mới.',
    ] },
  { id: '2026-12-07', date: '07/12/2026', title: 'Sửa lỗi & tối ưu',
    items: ['Đăng bộ thẻ từ vựng lên Cộng đồng đã hết lỗi quyền.', 'Lưu Bí Tịch có ảnh báo rõ khi vượt dung lượng.', 'Tối ưu tốc độ tải dữ liệu và game trên điện thoại.'] },
];
export const UPDATES_SEEN_KEY = 'tkbc_updates_seen';
export const latestUpdateId = () => (APP_UPDATES[0] && APP_UPDATES[0].id) || '';
export function hasNewUpdate() { try { return localStorage.getItem(UPDATES_SEEN_KEY) !== latestUpdateId(); } catch (e) { return false; } }
export function markUpdatesSeen() { try { localStorage.setItem(UPDATES_SEEN_KEY, latestUpdateId()); } catch (e) {} }
