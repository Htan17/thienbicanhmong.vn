# Tích hợp Fox Runner vào Thiên Kiêu Bí Cảnh

## 1. Nhúng module
Đặt thư mục module tại `fox-runner/` ở **thư mục gốc** dự án (Vercel/Firebase Hosting phục vụ thư mục gốc `.`; `public/` KHÔNG được phục vụ). Từ React render iframe `src="fox-runner/index.html"` (đường dẫn tương đối so với `app.html`, chạy được cả khi deploy ở thư mục con) và giữ ref tới iframe. Nên mở game trong panel/modal riêng.

## 2. Giao thức postMessage
Tất cả thông điệp phải cùng origin; module kiểm tra `event.origin` và `event.source === window.parent`.

| Hướng | type | Payload |
|---|---|---|
| Game → TKBC | `READY` | `{source:'FOX_RUNNER'}` |
| TKBC → Game | `SESSION_STATE` | `{source:'TKBC', active:boolean}` |
| Game → TKBC | `REVIVE_REQUEST` | yêu cầu thử thách |
| TKBC → Game | `REVIVE_QUESTION` | `{prompt:string}` lấy từ thẻ hiện hành thực |
| Game → TKBC | `REVIVE_ANSWER` | `{answer:string}` |
| TKBC → Game | `REVIVE_RESULT` | `{ok:boolean}` kết quả do `checkAnswer` thật của TKBC xác định |
| TKBC → Game | `REVIVE_UNAVAILABLE` | không có phiên hợp lệ |

## 3. Nguồn dữ liệu flashcard
Trong `SuPhuHub`, chỉ coi phiên đang hoạt động khi `tab === 'REVIEW'`, `sess != null`, thẻ hiện tại `sess.q[sess.i]` tồn tại và `sess.res == null`. Không dùng danh sách thẻ toàn cục, không tự tạo dữ liệu. Khi nhận `REVIVE_REQUEST`, kiểm tra lại điều kiện này rồi dựng câu hỏi từ thẻ hiện hành. Ví dụ chế độ nghĩa: `Nghĩa của: ${card.original}`. Khi nhận `REVIVE_ANSWER`, kiểm tra lại cùng phiên/thẻ và gọi hàm `checkAnswer('MEANING', answer, card)` hoặc hàm xác thực phù hợp với mode thật. Chỉ trả `{ok:true}` khi kết quả thật là đúng. Không gọi `SRS.grade`, không tăng/giảm tiến trình flashcard vì đây là thử thách hồi sinh ngoài lượt ôn.

## 4. Quy tắc gameplay
- Chỉ yêu cầu hồi sinh tri thức khi có phiên flashcard đang hoạt động và chưa dùng hồi sinh tri thức ở lượt game hiện tại.
- Đúng: giữ điểm, xu, quãng đường và tiến trình; tiếp tục tại chỗ; miễn nhiễm 2 giây.
- Sai hoặc hủy: kết thúc lượt.
- Cờ hồi sinh tri thức reset ở đầu lượt.
- Bùa hồi sinh cũ giữ nguyên nhánh xử lý riêng, vẫn dùng được độc lập.

## 5. Firebase / tài khoản
Module không chứa SDK Firebase hoặc schema giả. Khi TKBC muốn đồng bộ điểm/xếp hạng, inject `window.FoxRunnerAdapters.leaderboard` với `getCurrentUserId()`, `subscribeTopScores(callback)` và `submitScore({uid, score})`. Adapter này do TKBC cấp, có thể bọc Firebase Auth/Firestore hiện hữu; game không truy cập trực tiếp SDK hoặc biến toàn cục của framework khác.

## 6. Lưu ý bảo mật
Không dùng `*` làm target origin trong triển khai thật. Hợp đồng hiện tại yêu cầu cùng origin; nếu tách domain, thay `location.origin` bằng origin allowlist cấu hình tường minh và kiểm tra cả `origin` lẫn `source`.
