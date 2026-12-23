# Sản phẩm và ma trận tính năng

> **Ghi chú định hướng (19/12/2026):** tài liệu này thuộc đợt chuẩn bị bản thương mại V15. Định hướng hiện hành là dự án cá nhân/cộng đồng, phi thương mại, học HSK 3 (3.0), giấy phép ARR. Các nội dung "người mua/người bán/bàn giao" chỉ còn giá trị lịch sử.

> Tài liệu này là bản gộp từ nhiều file nhỏ (gộp ngày 13/11/2026). Nguồn gốc từng phần được ghi ở tiêu đề mục (vd. `## PRODUCT_OVERVIEW (13/11/2026)`). Các file nhỏ gốc còn nguyên trong ZIP gốc `THIEN_KIEU_BI_CANH_V15_COMMERCIAL_SOURCE.zip`.

## PRODUCT_OVERVIEW (13/11/2026)
**Thiên Kiêu Bí Cảnh** là ứng dụng web học tập theo cơ chế trò chơi, chủ đề tu tiên huyền huyễn: người học làm quiz, ôn thẻ lặp lại (SRS), học qua video, nhập bộ câu hỏi từ DOCX hoặc tạo câu hỏi bằng AI (Gemini, khoá của người dùng), nhận Linh Thạch/Danh Vọng/Cảnh giới, mua vật phẩm và trang bị trong cửa hàng, quay gacha, lập/gia nhập Tông môn, thi đua theo mùa và bảng xếp hạng. Quản trị viên có công cụ kiểm duyệt nội dung và thống kê nghiên cứu.
Kiến trúc: Firebase (Auth, Firestore, Cloud Functions, Hosting) + frontend React tĩnh. Chi tiết: `docs/technical/ARCHITECTURE.md`, `docs/commercial/PRODUCT_AND_FEATURES.md`.
**Mức hoàn thiện: NOT PRODUCTION READY** — xem `docs/commercial/READINESS_AND_ROADMAP.md` và `docs/PROJECT_STATUS.md`. Tài liệu này không đưa số liệu doanh thu, người dùng hay định giá vì chưa có dữ liệu được xác minh.

## FEATURE_MATRIX (13/11/2026)
Chú thích — **Server**: có Cloud Function xử lý nghiệp vụ nhạy cảm. **Test**: có test tự động (U = unit logic thuần đã chạy; I = integration viết nhưng CHƯA chạy; R = rules test CHƯA chạy). **Trạng thái** chỉ nói code đã có và mức kiểm chứng; KHÔNG có mục nào được xác nhận chạy đúng trên Emulator/Production.

| Tính năng | Server | Test | Trạng thái |
|---|---|---|---|
| Đăng ký / đăng nhập (Đạo Hiệu, Google, email thật xác minh) | Auth + Rules | — | Có code; sửa gần đây chưa chạy thử |
| Đổi tên (`renameUser`) | Có | U, I(chưa) | Có code |
| Quiz + thưởng (`startQuiz`, `claimQuizReward`) | Có (không xác minh đáp án) | U | Thưởng bị giới hạn, `verified:false` |
| Nhập DOCX | Không (client) | U (parser) | Có code + unit test; xuất DOCX: CHƯA kiểm chứng |
| Tạo câu hỏi bằng Gemini | Không (BYOK client) | — | Có code; không có key server |
| SRS (`claimSrsReward`) | Có | U | Có code |
| Video học + ải ôn tập (`claimVideoReward`, `claimVideoQuizRound`) | Có | U, I(chưa) | Điểm ải do client khai |
| Cửa hàng / Túi đồ (`purchaseItem`, `buyRank`, `activateBuff`) | Có | U | Có code |
| Trang bị (`equipItem`) | Có | U, I(chưa), R(chưa) | Mới thêm |
| Gacha (`rollGacha`) | Có | U, I(chưa) | Mới chuyển lên server |
| Tông môn (tạo/gia nhập/rời/trục xuất/truyền ngôi/giải tán/nâng cấp/đặc quyền) | Có | U, I(chưa) | Mới chuyển lên server; dữ liệu cũ theo tên cần di trú |
| Kết bạn / lời mời | Rules (subcollection) | R(chưa) | Client mới đổi, cần script di trú, CHƯA chạy |
| Mùa giải / bảng xếp hạng | 3 hàm lịch | U | Cần Pub/Sub Emulator; server tự khởi tạo `meta/*` (client không còn ghi) |
| Chuỗi ngày (`restoreStreak`) | Có | U | Có code |
| Mã quà (`redeemGiftCode`) | Có | U | Có code |
| Đạo Lộ / thi cử | Hàm lịch + rules | U | Có code |
| Kiểm duyệt + nhật ký (`adminModerate`, `adminAudit`) | Có | U, I(chưa), R(chưa) | Mới thêm |
| Thống kê nghiên cứu (`getResearchStats`) | Có (admin) | — | Có code |
| Xoá tài khoản (`deleteAccount`) | Có | — | Có UI; chưa dọn bản ghi bạn bè đối xứng |
| Thông báo / Analytics / ALEP / nhiệm vụ ngày / thành tựu | — | — | CHƯA audit trong phiên này |
