# firebaseDataService — ghi dữ liệu người dùng trực tiếp vào Firestore

File: `src/lib/firebaseDataService.js`. Dùng `config/firebase.js` hiện có, KHÔNG tạo collection/schema mới, KHÔNG gọi Cloud Functions.

## Đã chuyển sang Firestore trực tiếp
| Tính năng | Hàm | Nơi gọi | Offline |
|---|---|---|---|
| Mua vật phẩm | `purchaseItem(uid,itemId)` (transaction) | `features/shop/useShop.js` | Không (cần số dư thật) |
| Trang bị / tháo | `equipItem(uid,slot,itemId)` | `features/profile/useProfile.js` | Có (hàng đợi + CAS) |
| Tiến độ & hồ sơ cá nhân (library, videoNotes, examPath*, studySeconds, photo, bgImage, bio, theme, uiMode...) | `saveProgress(uid,payload)` | `lib/userData.js` (`safeUserUpdate`) và `app/useAppCore.js` (`syncUserData`) | Có nếu payload thuần JSON; payload dùng `FieldValue` (arrayUnion/increment/delete) offline sẽ báo lỗi |
| Cài đặt thông báo / cá nhân hóa | `savePreference(uid,'notifications'\|'personal',data)` | `features/personalization/usePersonalization.js` | Có (so `updatedAt`) |
| Quyền riêng tư công khai | `savePublicPrefs` | như trên | Có |
| Đọc/đánh dấu/xóa thông báo trong app | `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification` | `features/notification-center/useNotifications.js` | Không |

## VẪN do Cloud Functions (cố ý, không thể thay bằng Rules)
Mọi thao tác **CỘNG** quyền lợi: thưởng quiz/video/SRS (`claimQuizReward`, `claimVideoReward`, `claimVideoQuizRound`, `claimSrsReward`), mã quà, kích hoạt bùa (`activateBuff`), đột phá cảnh giới (`buyRank`), gacha, đổi tên tốn phí, khôi phục chuỗi, toàn bộ Tông Môn, xóa tài khoản, kiểm duyệt.
Lý do: Firestore Rules chỉ kiểm tra được dữ liệu client gửi, không biết người học có thật sự làm đúng bài hay không. Nếu cho client tự cộng tiền thì ai cũng cộng được. Nên Rules **cấm** client tăng `spirit/fame/...`.
Mua vật phẩm làm được vì chỉ là CHI TIÊU: Rules ép `spirit mới = spirit cũ − giá trong bảng giá của Rules` và thêm đúng 1 món.

## Cơ chế an toàn trong `firestore.rules`
- Chủ tài khoản không sửa được `protectedKeys()` (spirit, fame, inventory, rank, buffs, x2BoostExpiresAt, dailyPurchases, usedCodes, seasonScore, seasonLessons, examPathDailyScore, examPathTitles, streakCount, lastPlayedDate, streakRestorePending, name, currentSession, 6 ô trang bị) trừ qua `ownerPurchase()` / `ownerEquip()`.
- Bảng giá nằm trong Rules (`shopPrices()`), phải khớp `functions/lib/catalog.js` và `src/config/gameData.js`: **test `tests/rulesCatalog.test.mjs` bắt lệch** (đổi giá ở đâu cũng phải đổi cả 3 nơi, rồi deploy Rules).
- Bỏ nhánh cho bất kỳ ai tăng `spirit/fame` của người khác; `create` hồ sơ chỉ với giá trị khởi điểm; `delete` hồ sơ bị cấm (dùng `deleteAccount`).
- Không dùng `request.resource.data` nào để tin số dư: số dư luôn so với `resource.data` đang lưu.

## Offline & đồng bộ
Hàng đợi `localStorage['tkbc_dq_v1_<uid>']`. Mỗi thao tác mang giá trị "kỳ vọng" của server tại lúc tạo. Khi gửi lại trong transaction: server đã có đúng giá trị mới → bỏ qua; server vẫn bằng kỳ vọng → áp dụng; server đã khác → **bỏ thao tác (server mới hơn thắng)**, phát sự kiện `conflict`. Cài đặt (preferences) so `updatedAt`. Tự gửi lại khi sự kiện `online` và mỗi 30 giây (`dataService.attach(uid)` trong `useAppCore`).

## Giới hạn đã biết (không giấu)
1. Rules chưa được chạy trên emulator (môi trường soạn không có). Phải chạy `npm run test:rules` (có `tests/rules/dataService.rules.test.mjs`) rồi mới deploy.
2. Mua có `dailyPurchases` dùng giờ VN từ `request.time`; sát nửa đêm có thể bị từ chối, thử lại là được.
3. `activateBuff`/`buyRank` không chuyển được an toàn bằng Rules (không thể ép "xóa đúng 1 phần tử trùng lặp" trong mảng) nên vẫn qua Functions.
4. Các lỗ hổng không liên quan tiền tệ trong `SECURITY_AUDIT.md` (guild, điểm mùa, bạn bè kiểu cũ) CHƯA đổi.
5. Rules hiện hành không có `match` cho `users/{uid}/friends|friendRequests|guildInvites` mà `useFriends.js` dùng (chỉ bản `.hardened` có). Đây là sai lệch có sẵn, chưa sửa vì ngoài phạm vi.
6. Ghi lại phần thưởng vẫn cần Functions đã deploy (gói Blaze); nếu chưa deploy, mua/trang bị/cài đặt chạy bình thường nhưng nhận thưởng học tập thì không.
