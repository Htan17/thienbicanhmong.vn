// Từ điển Việt -> Anh cho giao diện (dịch ở tầng DOM, xem js/boot.js). Mỗi mục: [tiếng Việt gốc, Anh (Bí Tịch), Anh (Học tập — nếu khác)].
// Khớp KHÔNG phân biệt hoa/thường và theo TOÀN BỘ chuỗi (không cắt giữa câu). Màn hình/chuỗi chưa có ở đây vẫn hiển thị tiếng Việt (an toàn, không vỡ giao diện).
// Chuỗi động (có số, tên) nằm trong mã và dùng T(vi, en) từ src/lib/i18n.js.
window.__EN_PAIRS = [
['📖 HỌC TỪ','📖 LEARN WORDS'],['📐 NGỮ PHÁP','📐 GRAMMAR'],['📚 Chọn bài','📚 Pick lesson'],['📊 Tổng kết','📊 Summary'],['▦ Lưới gọn','▦ Compact grid'],['🌳 Sơ đồ cây','🌳 Tree map'],['✅ ĐÃ HỌC →','✅ LEARNED →'],['📌 CHƯA HỌC','📌 NOT YET'],['✏️ SỬA NGHĨA','✏️ EDIT MEANING'],['💾 LƯU NGHĨA','💾 SAVE MEANING'],
// --- Điều hướng chung ---
['Bí Cảnh','Realm','Home'],['Quay lại Bí Cảnh','Back to Realm','Back to Home'],['Tông Môn','Sect','Study group'],['Tu Luyện Chi Lộ','Cultivation Path','Study path'],['Cửa Hàng','Shop'],
['Âm Thanh & Nhạc','Sound & Music'],['Âm thanh và nhạc','Sound and music'],['▶ Thử hiệu ứng','▶ Test effects'],['🎵 Danh Sách Phát','🎵 Playlist'],['+ Tải Thêm Nhạc Nền','+ Add background music'],
['Tải nhạc lên chỉ thay đổi nhạc nền. Hiệu ứng âm thanh vẫn giữ nguyên.','Uploading only changes the background music. Sound effects stay the same.'],['🔧 Sửa lỗi & đổi file hiệu ứng','🔧 Fix & replace effect files'],['🔄 Tải Lại Âm Thanh','🔄 Reload sounds'],['Đổi File','Change file'],
['Thư','Mail'],['Đóng','Close'],['Nhạc nền','Music'],['Hiệu ứng','Effects'],['Âm giao diện','UI sounds'],['Tua bài','Seek'],['Trộn bài','Shuffle'],['Bài trước','Previous'],['Phát/Tạm dừng nhạc','Play/Pause'],['Bài tiếp','Next'],
['Bật Tất Cả Âm','Unmute all'],['Tắt Tất Cả Âm','Mute all'],['Phát nhạc','Play music'],['Tạm dừng nhạc','Pause music'],
['Tàng Kinh Các','Scripture Library','Study Library'],['THIÊN BẢNG','Heaven Ranking','Leaderboard'],['ĐANG LUYỆN','IN PROGRESS'],['VÀO ẢI','ENTER','START'],['SỐ ẢI:','LEVELS:','ITEMS:'],
['AI SƯ PHỤ · ĐẠI ĐẠO ÔN TẬP','AI MENTOR · REVIEW HALL','AI TUTOR · REVIEW'],['📹 HỌC QUA VIDEO TIÊN ÂM','📹 LEARN FROM VIDEO'],['+ TẠO BÍ TỊCH MỚI','+ CREATE NEW QUIZ'],['HỦY CHẾ TẠO','CANCEL'],
['📷 QUÉT ẢNH ĐỀ THI (AI)','📷 SCAN EXAM PHOTO (AI)'],['TẢI NGỌC GIẢN (.TXT, .DOCX)','UPLOAD FILE (.TXT, .DOCX)'],['Chỉnh sửa ải','Edit quiz'],['Báo cáo Bí Tịch này','Report this quiz'],
// --- Sư Phụ ---
['AI Sư Phụ','AI Mentor','AI Tutor'],['SƯ PHỤ AI','AI MENTOR','AI TUTOR'],['Sư Phụ','Mentor','Tutor'],['Lời sư phụ','Mentor\'s note','Tutor\'s note'],['Đại Đạo Ôn Tập','Review Hall','Review'],['Thống kê','Statistics'],['Quay lại','Back'],
['Tất cả','All'],['Tổng thẻ','Total cards'],['Cần ôn','To review'],['Thành thạo','Mastered'],['Chế độ gõ văn bản','Typing mode'],['Gõ nghĩa','Type meaning'],['Gõ từ','Type word'],['Điền câu','Fill the blank'],['Nghe chép','Dictation'],['Hỗn hợp','Mixed'],
['Tự tăng độ khó theo cấp ghi nhớ của từng thẻ','Difficulty rises automatically with each card\'s memory level'],['Tự đọc từ: BẬT','Auto-read: ON'],['Tự đọc từ: TẮT','Auto-read: OFF'],['Tiếng gõ: BẬT','Key sounds: ON'],['Tiếng gõ: TẮT','Key sounds: OFF'],['Chính tả chặt: BẬT','Strict spelling: ON'],['Chính tả chặt: TẮT','Strict spelling: OFF'],
['TẠO BÍ TỊCH (QUIZ) TỪ THẺ TỪ VỰNG','CREATE A QUIZ FROM VOCABULARY CARDS'],['NHẬP TÀI LIỆU TỪ VỰNG (HỌC BẰNG GÕ CHỮ)','IMPORT VOCABULARY (LEARN BY TYPING)'],['Khai Nhãn','Eye-opening','Look & copy'],['Ngộ Nghĩa','Meaning','Guess meaning'],['Hồi Ức','Recall'],['Thử Luyện','Trial','Test'],
['Chép lại từ để khắc ghi','Copy the word to memorise it'],['Thấy từ, gõ nghĩa tiếng Việt','See the word, type its meaning'],['Thấy nghĩa, gõ lại từ','See the meaning, type the word'],['Nghe chép (hoặc điền câu)','Dictation (or fill the blank)'],
['Hai chiều','Both ways'],['Thấy nghĩa → gõ từ','See meaning → type word'],['Thấy từ → gõ nghĩa','See word → type meaning'],['Xen kẽ: thấy nghĩa gõ từ, thấy từ gõ nghĩa','Alternating: see meaning type word, see word type meaning'],
['CHÍNH XÁC','CORRECT'],['Cấp ghi nhớ của thẻ','Card memory level'],['TIẾP THEO','NEXT'],['NGHE','LISTEN'],['Nhớ','Got it'],['Quên','Missed'],['thẻ','cards'],['đến hạn','due'],['từ','words'],
['Nghĩa','Meaning'],['Từ','Word'],['Gợi ý','Hint'],['Kiểm tra','Check'],['Bỏ qua','Skip'],['Hủy','Cancel'],['Huỷ','Cancel'],['Lưu','Save'],['Xoá','Delete'],['Xóa','Delete'],['Xác nhận','Confirm'],['Đồng ý','OK'],['Tiếp tục','Continue'],['Hoàn tất','Done'],
['Tiếng Anh / Latinh','English / Latin'],['Tiếng Trung','Chinese'],['Tiếng Nhật','Japanese'],['Tiếng Hàn','Korean'],
// --- Hồ sơ ---
['Khắc Họa Chân Ngã','Edit Profile','Edit Profile'],['Đổi Ảnh','Change photo'],['Truyền Tiên Âm','Upload music'],['Đạo Hiệu Mới','New username'],['Đổi Đạo Hiệu','Change username'],['Bảo Mật','Security'],['Đổi Mật Mã','Change password'],
['Di ngôn:','Bio:'],['Viết di ngôn...','Write a bio...'],['LƯU LẠI ẤN KÝ','SAVE PROFILE'],['🛡️ BẢNG QUẢN TRỊ','🛡️ ADMIN PANEL'],['📊 Thống kê nghiên cứu','📊 Research statistics'],['ĐĂNG XUẤT','SIGN OUT'],['XOÁ TÀI KHOẢN VĨNH VIỄN','DELETE ACCOUNT PERMANENTLY'],['ĐÓNG HỒ SƠ','CLOSE PROFILE'],
['⚙ Cài đặt · Chế độ giao diện','⚙ Settings · Interface mode'],['🎨 Giao diện sáng / tối','🎨 Light / dark theme'],['📘 Học tập','📘 Study'],['🏯 Bí Tịch','🏯 Classic'],['🌙 Tối','🌙 Dark'],['☀️ Sáng','☀️ Light'],['🖥️ Tự động','🖥️ Auto'],
['Màu cơ bản, thuật ngữ học đường','Plain colours, school terminology'],['Phong cách tu tiên (Thiên Kiều)','Cultivation-fantasy style'],['Điều Khoản Dịch Vụ & Chính Sách Bảo Mật','Terms of Service & Privacy Policy'],
['Dự án phi thương mại · Linh Thạch là tiền tệ ảo, không quy đổi ra tiền thật','Non-commercial project · Points are virtual and cannot be exchanged for real money'],['Chưa thiết lập ảo cảnh nền','No background set'],['Đổi Ảo Cảnh Nền','Change background'],
['Hiện Key','Show key'],['Ẩn Key','Hide key'],['Thử Key','Test key'],['Đang thử...','Testing...'],
];
// Thuật ngữ rời: được dịch ngay trong câu dài (cụm ghép, ranh giới từ, ưu tiên cụm dài).
window.__EN_TERMS = [
['Linh Thạch','Spirit Stones','Points'],['Danh Vọng','Fame','Achievements'],['Đạo Hữu','Fellow cultivator','Study buddy'],['Phong Thần Bảng','Leaderboard'],['Bí Tịch','Quiz','Quiz set'],['Trân Bảo','Treasures','Items'],['Ải','Level','Lesson'],['Tu Luyện','Training','Practice'],

];
