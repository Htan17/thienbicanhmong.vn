# Fox Runner — module độc lập cho TKBC

## Chạy độc lập
Mở qua máy chủ tĩnh (không mở `file://` vì dùng ES modules): `python -m http.server 8080` trong thư mục module, sau đó truy cập `http://localhost:8080`.

## Cấu trúc
- `index.html`: DOM và điểm khởi tạo.
- `style.css`: giao diện game và khung Hồi Sinh Tri Thức.
- `js/game.js`: điểm khởi tạo và engine gameplay/render/input; giữ nguyên luồng cửa hàng, vật phẩm, điểm, nhạc/SFX để tránh viết lại các hệ thống đã chạy.
- `js/catalog.js`: danh mục skin, cửa hàng, nâng cấp, bùa và vật phẩm.
- `js/storage.js`: lớp đọc/ghi an toàn, giữ nguyên khóa lưu cũ.
- `js/audio.js`: khởi tạo Web Audio độc lập; engine âm thanh hiện hữu tiếp tục điều phối nhạc/SFX.
- `js/tkbc-bridge.js`: giao thức postMessage độc lập với React/Firebase.
- `docs/INTEGRATION_TKBC.md`: hợp đồng tích hợp.

## Tích hợp
Nhúng `index.html` bằng iframe cùng origin với TKBC. Parent gửi `SESSION_STATE`, `REVIVE_QUESTION`, `REVIVE_RESULT`; xem tài liệu tích hợp để biết payload. Module không gọi `window.claude`, không tạo flashcard, không kết nối Firebase khi chưa được inject adapter.

## Dữ liệu
Save gameplay hiện dùng các khóa localStorage lịch sử `hr.save`, `hr.stats`, `hr.best` để không làm mất tiến trình cũ. Firebase và tài khoản TKBC là adapter tương lai; không có cấu hình giả. Leaderboard có thể được inject qua `window.FoxRunnerAdapters.leaderboard` với `getCurrentUserId()`, `subscribeTopScores(callback)` và `submitScore({uid, score})`.

## Cập nhật 07/12/2026
- Độ dài bối cảnh (`ZLEN` trong `js/game.js`): xuân/hạ/thu/đông 800 m, đầm lầy 700 m, sa mạc khô hạn 1100 m (trước đây tất cả 400 m).
- Đảo bay (`drawIslands`): mỗi bối cảnh một kiểu đảo + cây lơ lửng, rêu/dây/lá/băng rủ dưới đáy đảo. Chỉ là phông nền, không va chạm.
- Cây (`drawCanopy`): tán lá nhiều lớp, viền trên nhấp nhô, viền dưới là đầu lá nhọn rủ xuống; xuân/hạ/thu/đầm lầy có dải lá rủ.
- Mưa: nghỉ lâu hơn (50–100 s), chỉ 35% lần đến hạn mới mưa, mưa ngắn (7–13 s) và nhẹ.
- Vật phẩm Làm chậm (`spawnPickup`): ban ngày (NIGHT<0.5) chim mang tới, ban đêm rơi như sao băng; chỉ thả khi cách mọi chướng ngại ≥ `SLOW_CLEAR` (360 px) và chặn đặt chướng ngại sát nó.
