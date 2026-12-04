# Kiến trúc ghi dữ liệu: Cloud Functions cho TIỀN, Firestore trực tiếp cho phần còn lại

Cập nhật theo mã nguồn thực tế (xem `CHANGELOG.md` mục "Thống nhất kiến trúc giao dịch kinh tế").

## Nguyên tắc
1. **Mọi giao dịch kinh tế chỉ do Cloud Functions làm** (Admin SDK): mua vật phẩm, đổi tên tốn phí, đột phá, bùa, gacha, kiếm/cộng Linh Thạch & Danh Vọng, mã quà. Server tự tra giá, kiểm tra số dư/sở hữu/giới hạn ngày, ghi trong MỘT transaction, chống lặp bằng `requestId` và ghi nhật ký `users/{uid}/ledger/{requestId}` (`functions/index.js`: `idempotent()` + `logTx()`).
2. **`firestore.rules` không có nhánh nào cho client đổi** `spirit`, `fame`, `inventory`, `dailyPurchases`, `buffs`, `rank`... (`protectedKeys()`). Đã XOÁ các hàm `ownerPurchase`, `purchaseDaily`, `ownerRename`, `shopPrices`, `stackableIds`, `buffIds`, `vnToday`. Hai cơ chế mua hàng không còn song song.
3. Client ghi thẳng Firestore chỉ những thứ **không phải tiền**: trang bị, tiến độ/hồ sơ, cài đặt, đặt tên lần đầu miễn phí.

## Bảng thao tác thực tế
| Thao tác | Đường đi | Nơi gọi | Offline |
|---|---|---|---|
| Mua vật phẩm | **Cloud Function `purchaseItem`** (`serverApi.purchaseItem(itemId, requestId)`) | `features/shop/useShop.js` | Không. Mất mạng giữa chừng: bấm lại dùng CÙNG `requestId` nên server không trừ tiền hai lần |
| Đổi tên tốn phí (1000 LT + 100 DV) | **Cloud Function `renameUser`** | `features/profile/useProfile.js` | Không |
| Bùa / đột phá / gacha / thưởng | Cloud Functions (`activateBuff`, `buyRank`, `rollGacha`, `claim*`) | `features/shop`, `quiz`, `video`... | Không |
| Trang bị / tháo | Firestore trực tiếp `equipItem(uid,slot,itemId)`; Rules `ownerEquip()` bắt buộc đang sở hữu trong `inventory` (inventory chỉ server ghi) | `features/profile/useProfile.js` | Có (hàng đợi + so sánh-và-ghi) |
| Đặt tên lần đầu (miễn phí, 1 lần) | Firestore trực tiếp `setInitialName(uid,name)`; tên duy nhất qua `usernames/{name}`; Rules `ownerInitialName()` | `features/profile/WelcomeNameModal.jsx` | Không |
| Tiến độ & hồ sơ cá nhân | Firestore trực tiếp `saveProgress` (chặn `PROTECTED_USER_KEYS` ở cả client và Rules) | `lib/userData.js`, `app/useAppCore.js` | Có nếu payload thuần dữ liệu |
| Cài đặt thông báo / cá nhân hóa / quyền riêng tư | `savePreference`, `savePublicPrefs` | `features/personalization` | Có (so `updatedAt`) |
| Đọc/đánh dấu/xóa thông báo | `markNotificationRead`, ... | `features/notification-center` | Không |

Vì sao trang bị không qua Functions: không liên quan tiền, Rules kiểm tra được sở hữu, và chạy được cả khi Functions chưa deploy/đang lỗi (từng gặp lỗi Firebase Messaging khi gọi `equipItem`). Cloud Function `equipItem` vẫn còn trong `functions/` nhưng client không gọi.

## Schema Firestore thực tế
`users/{uid}` (hồ sơ + `inventory`, `spirit`, `fame`, `dailyPurchases {date,count,x2,b}`, `nameSetup`...), `users/{uid}/ledger/{requestId}` (nhật ký giao dịch, server ghi), `users/{uid}/preferences/{notifications|personal}`, `users/{uid}/notifications/*`, `publicPrefs/{uid}`, `usernames/{name}` = `{uid}` (chỉ tạo cùng lúc hồ sơ của chính mình đổi sang tên đó; không liệt kê được).

## Hệ quả vận hành (không giấu)
- **Shop và đổi tên tốn phí KHÔNG hoạt động nếu Cloud Functions chưa deploy** (cần gói Blaze). Đó là chủ ý: không mở đường ghi trực tiếp vì sẽ cho phép gian lận. Màn Chẩn đoán kết nối máy chủ báo trạng thái Functions.
- Giá có ở 3 nơi: `functions/lib/catalog.js` (nguồn quyết định), `src/config/gameData.js` (hiển thị), và danh mục trang bị trong Rules (`frameIds()`, ...). `tests/rulesCatalog.test.mjs` và `functions/test/catalog-sync.test.mjs` bắt lệch.

## Giới hạn đã biết
1. Tên tự sinh lúc đăng ký chưa được đặt chỗ trong `usernames`; client bị sửa đổi vẫn có thể đặt trùng một tên tự sinh chưa đặt chỗ (chỉ trùng tên hiển thị, không liên quan tiền).
2. Các lỗ hổng không liên quan tiền tệ trong `SECURITY_AUDIT.md` (guild, điểm mùa, bạn bè kiểu cũ) CHƯA đổi; còn nhiều chỗ `safeUserUpdate` ghi trực tiếp các trường không bảo vệ.
3. Rules hiện hành không có `match` cho `users/{uid}/friends|friendRequests|guildInvites` (chỉ bản `.hardened` có): sai lệch có sẵn.
4. Kết quả chạy Rules Emulator: xem `CHANGELOG.md`/báo cáo, chỉ tin khi có log.
