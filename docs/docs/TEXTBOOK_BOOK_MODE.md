# Giáo trình scan -> Đạo Lộ (chế độ "Từ Giáo Trình")

Luồng: PDF scan -> chụp từng trang (pdf.js, `src/lib/pdfPages.js`) -> ảnh lưu IndexedDB (`src/lib/bookStore.js`) ->
AI đọc mỗi 3 trang/lần (`src/features/exam-path/bookPath.js`, prompt + parse ở `src/lib/bookOcr.js`) -> gom thành Bài
(`mergeLessons`) -> chia N ngày (`lessonsToDays`) -> Ải (`buildTextbookNodes`) -> Khung Tu Luyện (`ExamPathStudyFrame.jsx`).

- Không giới hạn dung lượng PDF/audio (chỉ bộ nhớ trình duyệt). Ảnh trang + kết quả AI lưu TRÊN MÁY; hồ sơ Firestore chỉ giữ
  nội dung chữ của từng Ải (`lesson.{pages,pt,tracks,vocab,sentences,gram}`) + `examPath.bookId`.
- Tiếp tục dở dang: khoá IndexedDB = dấu vân tay tệp (tên|size|mtime) nên chọn lại cùng PDF là đọc tiếp, không đọc lại trang đã có.
- Audio: tên tệp dạng `1-4.mp3` (bài-track, khớp mã in trên sách) -> gắn theo mã; tên khác -> AI nghe (<=8 MB nhúng trực tiếp,
  lớn hơn dùng Gemini Files API `geminiUploadFile`).
- Việc cần kiểm tra thủ công với Key thật: chất lượng JSON AI trả về trên trang thật, và `geminiUploadFile` (CORS/giao thức resumable).
