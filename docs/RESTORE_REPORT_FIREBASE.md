# TKBC_FULL_RESTORED — Báo cáo khôi phục kết nối Firebase

Ngày: 2026-12-03. Nền: `TKBC_FULL_REV13_part6` (bản FULL đang phát triển, KHÔNG phải Commercial).

## 1. Kết luận đối chiếu 3 gói
| Gói | Vai trò thực tế | Quyết định |
|---|---|---|
| `TKBC_FULL_REV13_part6.zip` (348 file, 03/12) | Bản mới nhất, đã có đủ Firebase + tính năng mới (bạn gọi là "Part 5"; file thực là **part6**) | **Lấy làm nền** |
| `THIEN_KIEU_BI_CANH_V13_FULL_SOURCE.zip` (10/11) | Bản cũ, chỉ để đối chiếu | Không ghép đè |
| `thienkieubicanh_V11_quiz_engine_v2.zip` (05/11) | Bản cũ hơn nữa (gói bạn đưa là V11, không phải bản "chưa thương mại") | Không ghép đè |

Lý do không ghép đè: V13 cũ dùng schema `dailyPurchases = {day, counts}` trong `functions/lib/economy.js`, còn client + part6 dùng `{date, count, x2, b}`. Ghép V13 vào sẽ làm hỏng giới hạn mua hằng ngày (hồi quy).

## 2. Trạng thái các file Firebase (đối chiếu, kết quả: đã đúng sẵn trong part6)
| File | Trạng thái |
|---|---|
| `js/firebase-config.js` | Đúng project `thienbicanhmong`; apiKey khớp giá trị Console ghi trong `docs/FULL_RESTORE_REPORT_V17.md` (…ZOwVc…cIe…). Là Web config công khai, không phải bí mật |
| `src/config/firebase.js` | Khởi tạo 1 lần, kiểm tra config, long-polling tự động, Emulator chỉ khi localhost |
| `.firebaserc` | `default = thienbicanhmong` |
| `firebase.json` | Firestore rules + indexes, Functions Node 22, Hosting, Emulator |
| `firestore.rules` | Bản đang tương thích client (còn lỗ hổng, xem mục 5) |
| `firestore.rules.hardened` | Bản đích an toàn, CHƯA kích hoạt |
| `firestore.indexes.json` | Rỗng; các truy vấn trong `src/` chỉ dùng orderBy/where đơn trường nên chưa cần composite index |
| `functions/` | 30+ hàm, gồm `purchaseItem`, `equipItem`, `buyRank`, `activateBuff`, `rollGacha`, `finalizeSeason` |

**Mã nguồn KHÔNG bị sửa** trong lần này; chỉ thêm file báo cáo này. Không xóa/ghi đè dữ liệu, không tạo project/database mới.

## 3. Đã kiểm chứng thật (chạy trong phiên này)
- `node tools/run-tests.mjs all`: root 14/14, frontend 195/195, functions 66/66 (**275 pass, 0 fail**).
- `node tools/check-firebase-config.mjs`: định dạng cấu hình OK. `check-globals`: OK.
- Quét bí mật: không có private key, service account, `.env` thật.
- `preflight`: 2 FAIL (thiếu `package-lock.json` ở root và `functions/`), 3 WARN.

## 4. KHÔNG kiểm chứng được (môi trường không có mạng)
- `npm install` / `esbuild` không chạy được → **không build lại** `js/app.min.js` và không chạy `build --check`.
- Không có Firebase Emulator/Java rules test → `npm run test:rules`, integration test **chưa chạy**.
- Không kết nối được Firebase thật → chưa xác nhận đăng nhập, ghi/đọc Firestore, gọi Functions.

## 5. Trạng thái từng phần (xác nhận riêng)
| Phần | Mã nguồn | Chạy thật |
|---|---|---|
| **Shop / mua đồ** | Có. Client gọi `purchaseItem` (server tính giá, kiểm tra số dư, transaction, `requestId` idempotent + `ledger`). Không có nhánh ghi trực tiếp. Chặn mua trùng vật phẩm không stackable, giới hạn mua/ngày | **Chưa xác nhận.** Chỉ chạy được sau khi deploy Functions |
| **Inventory / ví** | `inventory`, `spirit`, `fame` ghi trong cùng transaction với giao dịch; có nhật ký `users/{uid}/ledger` | **Chưa xác nhận** (cùng điều kiện) |
| **Equipment** | `equipItem` kiểm tra ô + sở hữu trước khi ghi, có rate limit | **Chưa xác nhận** |
| **Leaderboard** | Client đọc realtime toàn bộ `users` rồi sắp xếp theo `seasonScore`/`fame`. Thưởng mùa do hàm lịch `finalizeSeason` (5 phút/lần) | Đọc BXH cần đăng nhập + rules cho `read`; **trao thưởng chưa chạy được** khi Functions chưa deploy |
| **Đồng bộ nhiều tài khoản** | Qua Firestore `onSnapshot` | **Chưa kiểm chứng** |

**Nguyên nhân Shop/thưởng mùa không hoạt động theo Console của bạn: Cloud Functions chưa được deploy** (đã ghi trong V17 §7). Không sửa bằng cách cho client ghi thẳng, vì sẽ mở cửa gian lận.

## 6. Rủi ro bảo mật còn tồn tại (trung thực)
- `firestore.rules` đang deploy cho phép chủ tài khoản tự `update` hồ sơ của mình, **kể cả `spirit`, `inventory`** → người dùng rành kỹ thuật có thể tự cộng tiền. Chống gian lận hoàn chỉnh chỉ có khi chuyển sang `firestore.rules.hardened`.
- **Chưa thể chuyển ngay**: còn **20 chỗ client ghi trực tiếp** (`safeUserUpdate(`) ở: SuPhuHub (2), Dashboard (1), exam-path (6), Guild (1), quiz editor (1), quiz library (3), profile (1), quiz (1), video (1+3). Bật hardened khi chưa chuyển sẽ làm hỏng các tính năng này.
- Leaderboard đọc toàn bộ collection `users` mỗi client (tốn đọc, lộ các trường hồ sơ cho mọi người đăng nhập). Cần thiết kế lại khi người dùng đông.
- Web API key cần giới hạn referrer/API trong Google Cloud Console; chưa bật App Check.

## 7. Thông tin còn thiếu — cần bạn cung cấp / thực hiện
1. Xác nhận Cloud Functions đã deploy chưa (Console của bạn trước đó: chưa) và project đã bật gói **Blaze**.
2. Cloud Scheduler đã bật (cho `finalizeSeason`, `flushPushQueue`...).
3. Authorized domains (Authentication → Settings): domain deploy thực tế, `localhost`.
4. Danh sách referrer/API restriction đang đặt cho Web API key.
5. VAPID public key thật cho FCM (`src/config/pushConfig.js`) nếu dùng thông báo đẩy — mình không kiểm chứng được giá trị này.
6. Xác nhận Twitter/Anonymous: Console bật nhưng mã nguồn chưa có luồng đăng nhập hai loại này.
7. `package-lock.json` (root + `functions/`): cần chạy `npm install` có mạng.

## 8. Hướng dẫn chạy và kiểm tra thực tế (máy Windows có mạng)
```
npm install
cd functions && npm install && cd ..
npm run test:all
npm run build            # build lại js/app.min.js
npm run build:check
node tools/check-firebase-config.mjs --online
npm run emulators        # terminal 1 (cần Java)
npm run emulators:seed   # terminal 2
npm run test:integration
npm run test:rules       # tắt Emulator trước khi chạy
```
Deploy (chỉ sau khi **export/backup Firestore**):
```
firebase deploy --only functions --project thienbicanhmong
```
Kiểm tra Shop sau deploy, dùng 2 tài khoản thử A và B:
1. Hồ sơ → Cá nhân hóa → Kết nối máy chủ: mọi bước phải xanh (có `ping`).
2. A mua 1 vật phẩm khung: Linh Thạch giảm đúng giá; Console → `users/A.inventory` có `inventoryId`; `users/A/ledger/{requestId}` có bản ghi.
3. A bấm mua lại cùng vật phẩm: phải báo "Đã sở hữu", số dư không đổi.
4. Bấm mua nhanh 2 lần: chỉ 1 lần trừ tiền.
5. A trang bị rồi tải lại / đăng nhập thiết bị khác: trang bị còn nguyên.
6. B đăng nhập: thấy A với khung/điểm mới trong Thiên Bảng.
7. Chờ `finalizeSeason` chạy: kiểm tra thưởng mùa.
Chỉ khi cả 7 bước đạt mới coi Shop/Inventory/Equipment/Leaderboard là hoạt động.
Việc chuyển sang `firestore.rules.hardened` là bước riêng, làm sau khi 20 điểm ghi trực tiếp được chuyển sang Functions và `test:rules` đạt.
