// THÔNG BÁO CẬP NHẬT (tệp riêng, sửa ở đây là hòm thư hiện ngay — không cần Firestore/Functions).
// Mỗi bản: id duy nhất (đổi id = người dùng thấy lại như mới), date, title, items (gạch đầu dòng).
export const APP_UPDATES = [
  { id: '2026-12-10c', date: '10/12/2026', title: 'Giáo trình: PDF không giới hạn, học 2 cột (ảnh trang sách + từ vựng)',
    items: [
      'Tải PDF giáo trình dung lượng bất kỳ (sách 50 MB trở lên cũng được). PDF có chữ: đọc ngay trên máy. PDF scan/ảnh: AI đọc từng đợt 4 trang, có nút “Dừng đọc”, tự dừng khi đủ ~300.000 ký tự.',
      'Màn học mỗi ngày chia 2 cột: TRÁI là ảnh đúng các trang sách của bài + nút ▶ phát audio bài đọc (đổi tốc độ 0.75x/1x/1.25x); PHẢI là từ vựng, câu ví dụ từng từ và bản dịch (có nút 🔊 đọc).',
      'Chọn audio ngay lúc tạo Đạo Lộ, app tự gắn vào đúng ngày. Audio và ảnh trang lưu trên máy này.',
      'Từ vựng kèm câu ví dụ + dịch được đưa vào bộ Flashcard.',
    ] },
  { id: '2026-12-10', date: '10/12/2026', title: 'Đạo Lộ từ Giáo Trình + audio bài nghe',
    items: [
      'Đạo Lộ: chọn “📘 Từ Giáo Trình”, tải tệp .txt/.docx (hoặc dán nội dung) — app chia thành các ngày theo bài (第1课 / Bài 1 / Lesson 1…), mỗi ngày có tóm tắt, từ vựng, ngữ pháp và câu hỏi.',
      'Có thể tự tạo bộ Flashcard từ từ vựng của giáo trình, hoặc lưu từ vựng từng ngày thành bộ thẻ.',
      'Gắn audio bài nghe (mp3/m4a/wav…) vào đúng ngày: app tự ghép theo tên tệp (VD “Bài 3”, “Day 5”), không khớp thì nhờ AI nghe để chọn ngày. Audio lưu trên máy bạn, đổi máy cần gắn lại.',
      'Không có API Key Gemini vẫn chia ngày được, nhưng sẽ ít câu hỏi hơn.',
    ] },
  { id: '2026-12-09', date: '09/12/2026', title: 'Thẻ Vô Cực gọn hơn, XP từ mọi mục học, Fox Runner mượt hơn',
    items: [
      'Thẻ Vô Cực thiết kế lại: gọn, cùng tông màu app, có nút NHẬN QUÀ rõ ràng; lỗi vào Thẻ đã được sửa (nếu lỗi, chỉ riêng tab Thẻ báo kèm chi tiết).',
      'XP về Thẻ từ mọi mục học: quiz/Bí Tịch, flashcard & AI Sư Phụ, tra từ, video, Lật Thẻ, Fox Runner hồi sinh, nhiệm vụ ngày (xem “Cách kiếm XP”).',
      'Mỗi mùa có 1 khung Vô Cực (cấp 100) và danh hiệu mùa, ví dụ “Mùa Băng Giá 2026”, hiện trong Hồ sơ.',
      'Chuỗi điểm danh tự lên khi bạn ở trong app đủ 5 phút hoặc có học bài.',
      'Fox Runner: cây thấp hơn và liền thân, nhảy đôi mượt, nấm đủ màu mùa thu, nút Gỡ trong cửa hàng; điện thoại chạy bản nhẹ, hết đứng hình.',
      'Học qua video: báo rõ khi video riêng tư/tắt nhúng, kèm nút mở trên YouTube.',
      'Hộp thư: thêm nút ✕ ẩn “Có gì mới” và “Xoá tất cả”; thông báo chỉ hiện trong app.',
    ] },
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
