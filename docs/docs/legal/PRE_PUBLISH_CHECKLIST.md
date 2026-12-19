# PRE_PUBLISH_CHECKLIST — Dọn tài sản và rủi ro trước khi công bố/lưu trữ

Lập 19/12/2026. Chỉ liệt kê việc cần làm; chưa thay tài sản nào trong code. Không phải tư vấn pháp lý.

Mức: **CAO** = nên xử lý trước khi công bố · **KIỂM** = cần kiểm lại giấy phép/điều khoản · **THEO DÕI** = ghi nhận.

## 1. Tài sản rủi ro cao cần thay thế

| Mức | Tài sản | Vị trí | Việc cần làm |
|---|---|---|---|
| CAO | **GIF nền hotlink từ `i.pinimg.com`** (`.../ea/4b/c9/ea4bc925bb08de1f744e8f9cb3a5f4f8.gif`) — chưa rõ chủ sở hữu/giấy phép | `src/features/quiz/QuizScreen.jsx` (dòng 55), `src/features/video/VideoQuizModal.jsx` (dòng 10), bản build `js/chunks/QuizScreen-*.js`, `js/chunks/VideoQuizModal-*.js`; luật ẩn nền ở `css/styles.css:955`, `tools/gen-light-theme.py:163` | Thay bằng ảnh/nền CSS tự tạo hoặc tài nguyên có giấy phép rõ; tự lưu trong repo, không hotlink; sau đó build lại và xoá/chỉnh hai luật ẩn nền |
| ĐÃ XỬ LÝ 19/12/2026 | ~~Hotlink âm thanh/nhạc Mixkit~~ (7 URL, 10 khoá) | `src/lib/audio.js` (`AUDIO_URLS`) nay trỏ tới 10 tệp trong `audio/` do `tools/gen-audio.py` sinh; bundle đã build lại, không còn chuỗi "mixkit" trong `js/` | Còn lại: người thật nghe thử toàn bộ 21 tệp trong `audio/` (chưa ai nghe); quyết định giữ hay thay nhạc nền; `tests/audio-assets.test.mjs` canh tệp tồn tại |

## 2. Cần kiểm lại giấy phép / điều khoản

| Mức | Hạng mục | Tình trạng thấy được | Việc cần làm |
|---|---|---|---|
| KIỂM | **DiceBear** (`api.dicebear.com/7.x`) | `adventurer-neutral`: CC BY 4.0 (tác giả Lisa Wischofsky) — cần ghi công; `identicon`: CC0 1.0 (tra 19/12/2026 trên trang DiceBear và kho definitions). Không thấy mục ghi công trong repo. Dịch vụ ngoài: UID/tên hiển thị được gửi làm `seed` | Ghi công trong ứng dụng/tài liệu, hoặc thay bằng avatar tự tạo; cập nhật mục 3 của `dieu-khoan.html` (xem `LEGAL_CONSISTENCY_REPORT.md`, mục F). Xác nhận lại điều khoản của đúng phiên bản API đang gọi |
| KIỂM | **Font** (Google Fonts) | Be Vietnam Pro, Montserrat, Noto Sans (+ Math, Symbols, Symbols 2), Playfair Display, nạp từ `fonts.googleapis.com` | Xác nhận giấy phép từng họ font trên fonts.google.com; nên self-host (giảm phụ thuộc và lộ IP) |
| KIỂM | **CDN** | `app.html`: unpkg react/react-dom 18.3.1; cdnjs lz-string 1.4.4, mammoth 1.4.21; jsDelivr `hanzi-writer@3` (chưa ghim bản cụ thể); gstatic Firebase 10.7.1; không có SRI (`integrity`) | Lập bảng giấy phép từng gói; ghim `hanzi-writer` đúng phiên bản; cân nhắc SRI hoặc đóng gói cục bộ |
| KIỂM | **Lockfile** | Không có `package-lock.json` ở gốc và `functions/` (cần mạng để `npm install`) | Tạo và commit lockfile; sau đó chạy `npm audit` và công cụ kiểm kê giấy phép phụ thuộc; build lại bundle và `build:check` |
| KIỂM | `dieu-khoan.html`, `LICENSE`, chuỗi quyền sở hữu mã có AI hỗ trợ | Chưa được luật sư xác nhận; điều khoản các công cụ AI chưa đọc | Nhờ luật sư rà; điền `AUTHORSHIP_LOG.md` |
| KIỂM | YouTube, Gemini | Đã nêu ở `dieu-khoan.html` mục 2 và 5 | Giữ đồng bộ với điều khoản của YouTube/Google khi công bố |

## 3. Chi tiết bảo mật không để ở tài liệu công khai

- **Đã làm:** `README.md` không còn số chỗ client ghi trực tiếp, nhận định về lỗ hổng của rules, danh sách thiếu sót bảo mật, và không còn liên kết tới `SECURITY_AUDIT.md` / `KNOWN_ISSUES.md`. Nội dung đã chuyển sang `docs/internal/SECURITY_STATUS_PRIVATE.md`, và `docs/internal/` được thêm vào `.gitignore`.
- **Lưu ý:** tệp trong `docs/internal/` có trong zip này; **đừng commit/đẩy** thư mục đó. `.gitignore` không xoá được nội dung đã từng commit.
- **Chưa làm (cần chủ dự án quyết định):** một số tài liệu kỹ thuật vẫn nằm ở `docs/` và có chi tiết bảo mật hoặc trích dòng code: `docs/technical/SECURITY_AUDIT.md`, `docs/technical/KNOWN_ISSUES.md`, `docs/archive/FULL_SYSTEM_AUDIT_V14.md`, `docs/archive/KNOWN_ISSUES_V13_V14_HISTORY.md`, `docs/WORK_LOG.md` (mục 17–29), phần bảo mật của `docs/guides/DEPLOYMENT_AND_HANDOVER.md`. Trước khi công bố kho: chuyển sang `docs/internal/` hoặc rút gọn.
- `firestore.rules` nằm ngay trong repo; những gì có trong rules không thể giấu khi công bố.

## 4. Việc dọn khác trước khi công bố/lưu trữ

| Mức | Việc |
|---|---|
| THEO DÕI | Chuyển `RESTORE_STATUS_V16.md`, `RESTORE_REPORT_FIREBASE.md` ở thư mục gốc vào `docs/archive/` |
| THEO DÕI | `js/firebase-config.js` được commit (cấu hình web công khai). Hạn chế khoá bằng HTTP referrer trong Google Cloud Console như `.gitignore` đã ghi chú |
| THEO DÕI | Chốt cách đánh số phiên bản (`package.json` 15.0.0-rc.0, `sw.js` `tkbc-v16-shell-39`, tên gói v31) |
| THEO DÕI | Cập nhật `docs/PROJECT_STATUS.md` (ghi ngày 14/11/2026, số test 152) cho khớp số đo hiện tại (599) |
| THEO DÕI | Điền `AUTHORSHIP_LOG.md`: commit hash, ảnh phiên, công cụ AI, `ban4.html`/v8.6.0 |
| THEO DÕI | Không nêu số người dùng, doanh thu, định giá khi chưa có bằng chứng kiểm chứng được |
