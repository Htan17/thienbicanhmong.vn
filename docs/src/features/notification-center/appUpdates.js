// THÔNG BÁO CẬP NHẬT (tệp riêng, sửa ở đây là hòm thư hiện ngay — không cần Firestore/Functions).
// Mỗi bản: id duy nhất (đổi id = người dùng thấy lại như mới), date, title, items (gạch đầu dòng).
export const APP_UPDATES = [
  { id: '2026-12-17c', date: '17/12/2026', title: 'Gộp bản: dấu AI từng từ, hộp sửa thẻ mới, luyện dày, âm thanh điện thoại',
    items: [
      '🤖 / ✏️ trên từng từ của giáo trình ở AI Sư Phụ: nghĩa do AI phân tích có nhãn 🤖 AI, từ bạn sửa có nhãn ĐÃ SỬA; đầu mỗi bộ và nhóm giáo trình cũng có nhãn.',
      'Hộp sửa thẻ dạng cửa sổ nổi (bàn phím không che): sửa nghĩa, phiên âm, loại từ, câu ví dụ + dịch, và nút ↺ khôi phục nghĩa gốc.',
      'Tab HỌC TỪ khi hết từ mới: xem lại từ đã học, chọn 15/18/20 lần/ngày và 🔁 Luyện dày 5 từ (cùng bộ đếm thành thạo với Khung Tu Luyện). Danh sách từ của bộ có thêm bộ lọc trạng thái.',
      'Điện thoại: mở khoá giọng đọc ở lần chạm đầu, đọc lại khi bị chặn, báo khi máy chưa có giọng; hiệu ứng âm thanh tự bật lại khi quay lại app và không tắt khi gạt im lặng (iPhone).',
    ] },
  { id: '2026-12-17b', date: '17/12/2026', title: 'Thành thạo từ vựng, sửa tab Từ vựng trống, âm thanh điện thoại, bảng quản trị',
    items: [
      '🏆 Thành thạo: làm đúng 15–20 lần trong 1 ngày (chọn 15/18/20) thì từ được ghi là thành thạo, rồi app nhắc gặp lại sau 2–3 ngày. Có chế độ “Cày thành thạo” và “Gặp lại từ cũ” trong 🎯 Luyện tập.',
      'Tab Từ vựng trong Khung Tu Luyện không còn trống: có giải thích, nút Tải lại, nút 🤖 AI đọc lại từ trang sách và nút Thêm từ thủ công. Có tìm kiếm, lọc, sửa / xoá / thêm từ ngay trong khung.',
      'Dấu nhận biết: 🤖 do AI nhận diện, ✏ bạn đã sửa, ＋ bạn tự thêm; huy hiệu nguồn nhận diện ở đầu khung và khung màu AI trên ảnh trang (nút 🤖 Dấu AI).',
      'Điện thoại: âm thanh phát ngay khi chạm (trước đây bị chặn), có nút gắn audio trên điện thoại, và tự dùng giọng đọc của máy khi chưa có tệp audio.',
      'Bảng quản trị: tìm kiếm, lọc loại, sắp xếp, chọn nhiều để bỏ qua hàng loạt, phân trang; bảng học viên ẩn danh có sắp xếp và xuất CSV.',
    ] },
  { id: '2026-12-17a', date: '17/12/2026', title: 'Học từ trước ôn sau, sửa nghĩa, nhóm giáo trình gọn, tab Ngữ pháp',
    items: [
      'Tab HỌC TỪ mới: từ mới của giáo trình phải học (xem, nghe, tập viết) rồi bấm “Đã học” mới vào lịch ôn. Bấm “Chưa học” để xem lại sau.',
      'Nút ✏️ SỬA NGHĨA ở ôn tập, học từ, chưa thuộc và danh sách từ của từng bộ (sửa nghĩa, phiên âm, loại từ). Sửa khi đang xem kết quả sai mà nghĩa bạn gõ khớp thì tính đúng.',
      'Giáo trình nhiều bài (VD HSK 3.0 Bài 1–18) gom thành 1 nhóm thu gọn: lưới ô bài, nút “Học bài tiếp theo” và bảng tổng kết mức thành thạo.',
      'Tab NGỮ PHÁP mới, nối với Đại Lộ: học theo bài, đánh dấu đã nắm, AI giải thích, mở thẳng bài trong Đại Lộ.',
      'Đại Lộ có dạng lưới gọn (mặc định) hoặc sơ đồ cây.',
      'Luyện viết tay: từ dài tự xuống dòng (ô luôn vuông), nét không lệch khi xoay màn hình/mở bàn phím, vẽ mượt hơn, bỏ qua lòng bàn tay khi dùng bút, và có nút 🎯 Chấm sơ bộ theo hình nét (tham khảo, chưa xét thứ tự nét).',
      'Điện thoại: khi bàn phím mở, thanh trên tự thu gọn để không che thẻ từ; thanh tab cuộn ngang.',
    ] },
  { id: '2026-12-15a', date: '15/12/2026', title: 'Đề chia ải, chọn đề, nghe Đúng/Sai, ngữ pháp',
    items: [
      'Tải đề Word (PART / Passage / Question) ở Trang Chủ: tự chia 8 ải theo phần hoặc 10 đề, mỗi đề 10 câu từ vựng.',
      'AI chỉ giải đáp án khi bạn mở ải/đề, có tự thử lại khi lỗi mạng.',
      'Phần nghe dạng Đúng/Sai; hết audio thì hiện đoạn văn nghe.',
      'Ải ngữ pháp có cấu trúc và ví dụ, ẩn/hiện để tự nhớ.',
      'Lưu điểm cao nhất từng đề, nút Làm đề tiếp theo, Sao lưu/Khôi phục đề.',
      'Đề lưu trên máy này; không ghi vào tài khoản.',
    ] },
  { id: '2026-12-13b', date: '13/12/2026', title: 'Bài tập giáo trình, file nghe, giao diện mới',
    items: [
      'AI cắt bài tập trong giáo trình thành Ải (cần API Key Gemini; nên đối chiếu đáp án).',
      'Canh nhịp audio bằng tay, tự lật trang theo audio.',
      'Thêm file nghe khi làm bài trắc nghiệm.',
      'Lộ trình chia 3 đại lộ: Giáo trình, Bài tập, Ôn & Boss.',
      'Làm mới khung học trên máy tính và điện thoại; tính thưởng gọn hơn.',
    ] },
  { id: '2026-12-13a', date: '13/12/2026', title: 'Luyện tập mới, chữ chạy theo audio, thông báo gọn hơn',
    items: [
      'Khung Tu Luyện có 4 dạng luyện: từ vựng, ghép câu, ngữ pháp, đánh máy.',
      'Phát audio thì dòng đang đọc được tô sáng (vị trí ước lượng).',
      'Điện thoại: tách tab Trang sách / Nội dung.',
      'Mỗi bản cập nhật là một khung riêng, đánh dấu đã đọc hoặc xoá được.',
      'Sửa lỗi lĩnh thưởng khi bấm Xem Kết Quả nhiều lần.',
    ] },
  { id: '2026-12-10d', date: '10/12/2026', title: 'Giáo trình scan: đọc cả cuốn PDF + Khung Tu Luyện',
    items: [
      'PDF scan dung lượng bất kỳ (50 MB trở lên): app chụp từng trang, AI đọc mỗi 3 trang rồi gom thành Bài và chia ngày. Đọc dở dang thì chọn lại đúng tệp PDF là đọc tiếp, không đọc lại từ đầu.',
      'Khung Tu Luyện mỗi ngày: TRÁI là ảnh trang sách gốc + nút ▶ phát audio của trang; PHẢI là từ vựng, bài khoá/ví dụ kèm phiên âm và bản dịch (có nút nghe, có nút ẩn bản dịch để tự kiểm tra).',
      'Audio đặt tên theo mã trên sách (ví dụ 1-4.mp3) sẽ gắn đúng trang; tên khác thì AI nghe để chọn ngày. Ảnh trang và audio lưu trên máy này.',
      'Giáo trình dạng chữ (.pdf có chữ/.docx/.txt) cũng có câu ví dụ kèm bản dịch cho từng từ vựng.',
    ] },
  { id: '2026-12-10b', date: '10/12/2026', title: 'Đạo Lộ giáo trình: tải được PDF + chọn audio cùng lúc',
    items: [
      'Tải giáo trình dạng PDF dung lượng lớn (không giới hạn 25 MB nữa): app đọc chữ ngay trên máy, hiện tiến độ theo trang. Audio cũng nhận tệp rất lớn.',
      'PDF scan/ảnh (không có chữ): cần API Key Gemini, AI đọc từng trang giúp bạn (không giới hạn dung lượng).',
      'Ngay trong bước tạo Đạo Lộ có ô “🎧 Chọn audio bài nghe”: chọn nhiều tệp cùng lúc với giáo trình, app tự gắn vào đúng ngày khi tạo xong (theo tên tệp “Bài 3”, “Day 5”…, không khớp thì AI nghe để chọn).',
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
