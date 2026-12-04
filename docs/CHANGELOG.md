## Thống nhất kiến trúc giao dịch kinh tế (Cloud Functions) — 04/12
- Phát hiện: `RESTORE_REPORT_FIREBASE.md` mô tả mua/trang bị qua Cloud Functions (`requestId` + `ledger`) nhưng mã nguồn lúc đó mua thẳng bằng `runTransaction` và Rules có `ownerPurchase`: hai cơ chế song song. Đã chọn MỘT kiến trúc.
- Mua vật phẩm: `useShop.js` gọi `serverApi.purchaseItem(itemId, requestId)` (Cloud Function; giữ `requestId` khi lỗi đường truyền để không trừ tiền hai lần). Đổi tên tốn phí: `useProfile.js` gọi `serverApi.renameUser`.
- Gỡ khỏi `firebaseDataService.js`: `purchaseItem`, `planPurchase`, `renameUser`, `RENAME_COST`. Giữ: trang bị, tiến độ, cài đặt, thông báo, đặt tên lần đầu miễn phí.
- `firestore.rules`: xoá `ownerPurchase`, `purchaseDaily`, `ownerRename`, `shopPrices`, `stackableIds`, `buffIds`, `vnToday`. Client không còn đường nào đổi `spirit`/`inventory`/`dailyPurchases`. Hệ quả: Shop không chạy khi Functions chưa deploy.
- Test cập nhật: `rulesCatalog.test.mjs` (kiểm kiến trúc: Rules không còn nhánh mua, client dùng serverApi, `purchaseItem` có `requestId`/`idempotent`/`logTx`), `firebaseDataService*.test.mjs`, `tests/rules/dataService.rules.test.mjs` (mua/đổi tên tốn phí từ client phải BỊ CHẶN).
- Tài liệu viết lại đúng thực tế: `docs/technical/FIREBASE_DATA_SERVICE.md`; ghi chú cập nhật ở `RESTORE_REPORT_FIREBASE.md` và `SECURITY_AUDIT.md`.

## Đặt tên tài khoản mới + đổi tên qua Firestore trực tiếp
- `firebaseDataService.js`: thêm `checkNameAvailable`, `setInitialName` (miễn phí 1 lần, bật `nameSetup`) và `renameUser` (trừ đúng 1000 LT + 100 DV). Tên duy nhất qua `usernames/{name}` (collection có sẵn), giao dịch đọc trước ghi sau, không còn gọi Cloud Functions `setInitialName`/`renameUser`.
- `firestore.rules`: `ownerInitialName()`, `ownerRename()`, khối `usernames` (chỉ tạo khi hồ sơ của chính mình đổi sang đúng tên đó, không liệt kê, chỉ xoá chỗ của mình); `nameSetup` vào `protectedKeys` để client không tự hạ cờ đổi tên miễn phí nhiều lần.
- `WelcomeNameModal.jsx` làm lại: ô tên điền sẵn, kiểm tra tên ngay khi gõ (định dạng tức thì, trùng tên qua máy chủ sau 0,4s), gợi ý theo chính tên bị trùng, nút chính dính đáy (không bị bàn phím che), không tự bật bàn phím trên điện thoại, báo lỗi tiếng Việt, "Để sau" luôn hiện.
- Test: `firebaseDataService.name.test.mjs` (8), thêm ca Rules trong `tests/rules/dataService.rules.test.mjs` (CHƯA chạy được vì cần Firebase emulator), `rulesCatalog.test.mjs` kiểm khớp regex tên/mức phí.

## Bản gộp: Firestore trực tiếp + DOCX (đọc định dạng, ghép ảnh) + chống kẹt đăng nhập/FCM
- Nền: nhánh Firestore trực tiếp (`src/lib/firebaseDataService.js`, `firestore.rules`, `docs/technical/FIREBASE_DATA_SERVICE.md`). Phần trang bị của nhánh khác (equipCatalog) đã bỏ để dùng bản này.
- Nhập DOCX phần 2: ảnh đứng riêng sau dòng "Đáp án" của câu đã có ảnh riêng -> gắn vào câu kế tiếp (có cảnh báo); ảnh ngoài khối câu (mở đầu, cạnh tiêu đề phần, sau câu cuối) hiện rõ vị trí + gợi ý câu gần nhất, nút "Gán vào Câu N" một lần bấm, "Bỏ qua", "Bỏ qua tất cả".
- Nhập DOCX phần 1, chống kẹt đăng nhập, cách ly FCM: xem các mục bên dưới.

## Nhập DOCX — phần 1: đọc định dạng & nhận diện loại câu
- Đọc đậm / highlight / tô nền / màu / gạch chân và nhãn đánh số tự động trực tiếp từ DOCX (`docx-import/docxFormatReader.js`), suy luận đáp án khi KHÔNG có dòng "Đáp án" (`docxFormatAnswer.js`): 1 phương án tô = Trắc nghiệm 1 đáp án; >= 2 = nhiều đáp án (lưu kiểu Đúng/Sai từng ý, bắt xác nhận); nhãn → ĐÚNG/SAI cuối ý = Đúng/Sai; "Trả lời:" = Tự luận; tách phương án chung một dòng.
- Thiếu dòng đáp án vẫn phân loại theo phần/cấu trúc (không báo "loại chưa xác định"), chặn lưu cho đến khi có đáp án, có hàng "Chọn đáp án nhanh" trên thẻ câu của bản xem trước.
- DOCX chỉ chữ nhưng có đáp án nằm ở định dạng/nhãn giờ đi qua màn xem trước (trước đây bị lưu im lặng thành đáp án A).

## Sửa lỗi trang bị (FCM) + chống kẹt đăng nhập
- Trang bị/tháo trang bị ghi THẲNG Firestore (`src/lib/firebaseDataService.js#equipItemDirect`, catalog ở `src/lib/equipCatalog.js`), không còn đi qua Cloud Function `equipItem` nên không thể dính lỗi Firebase Messaging. `functions/` giữ nguyên.
- Cách ly FCM: `src/features/notifications/messagingGuard.js` (dùng chính `sw.js` theo đường dẫn tương đối, có timeout, chỉ log nhẹ); `fcmService.js` truyền `serviceWorkerRegistration` tường minh; `serverApi.js` thử lại 1 lần và không lộ lỗi Messaging ra UI.
- Đăng nhập: khóa chống bấm đúp, timeout + `finally` cho mật khẩu/popup/redirect, hủy listener hồ sơ khi đổi tài khoản, watchdog đọc hồ sơ, bỏ chờ cứng 1,5 giây cho tài khoản mạng xã hội, hoãn listener `users`/`guilds` đến sau khi hồ sơ cá nhân đã về, log thời gian (`src/lib/devTiming.js`, chỉ bật trên localhost / `?debug=1`).

# CHANGELOG
## V15.0.0-rc.0 — REV13 (phần 6) — Chẩn đoán kết nối máy chủ
- **Cá nhân hóa → Kết nối máy chủ** (`src/lib/diagnostics.js`, `diagnosticsModel.js`): chạy lần lượt mạng → đăng nhập → Firestore (đọc từ máy chủ) → mốc mùa giải `meta/season` → hàm `ping` → thông báo đẩy; mỗi bước nói rõ nguyên nhân khả dĩ + cách xử lý; có nút chép báo cáo.
- Hàm mới `ping` (functions/index.js). `deleteAccount` dọn thêm `publicPrefs/{uid}` và `pushQueue` của người dùng.
- `serverApi.js`: lỗi mạng của callable (`internal`/`unavailable`/`deadline-exceeded`) được thay bằng thông điệp tiếng Việt chỉ đường tới mục kiểm tra, vẫn giữ `error.code`.
## V15.0.0-rc.0 — REV13 (phần 5) — Cá nhân hóa: giao diện + quyền riêng tư thật
- **Màu nhấn** (Kim sắc / Ngọc bích / Thanh thiên / Tử điện / Chu sa) và **cỡ chữ** (90 / 100 / 115 / 130%) trong Cá nhân hóa → Giao diện, đồng bộ theo tài khoản. CSS ở cuối `css/styles.css` (đổi màu bằng `html[data-tk-accent]`, đổi cỡ chữ bằng `html.tk-fs`).
- **Quyền riêng tư có hiệu lực**: `publicPrefs/{uid}` (3 cờ công khai). Ẩn thống kê hồ sơ với người khác; không nhận theo dõi mới (Rules chặn `followers` mới khi `allowFollow=false`, người đã theo dõi vẫn giữ); ẩn tên trong danh sách "Ai đã thích" (tác giả thấy "Người dùng ẩn danh", admin vẫn thấy tên). **Cần deploy `firestore.rules`.**
## V15.0.0-rc.0 — REV13 (phần 4) — Thông báo đẩy FCM
- **Web Push (FCM)** dùng Firebase Messaging compat 10.7.1 và CHÍNH `sw.js` (không có service worker thứ hai): `src/features/notifications/fcmService.js`, VAPID public key ở `src/config/pushConfig.js`. Công tắc "Thông báo đẩy (thiết bị này)" trong Cá nhân hóa → Thông báo: bấm mới xin quyền (không tự xin khi đăng nhập), lưu `users/{uid}/devices/{deviceId}`, tắt = thu hồi token. Mở lại app tự làm mới token.
- `sw.js`: xử lý `push` (chỉ hiện thông báo hệ thống khi app không đang được nhìn thấy) và `notificationclick` (mở Trung tâm thông báo).
- **Server** (`functions/lib/push.js` + `index.js`): quyết định gửi ngay / hoãn theo khung giờ, múi giờ, ngày nghỉ, Không làm phiền; Thông minh gom hoạt động cộng đồng 10 phút, Tổng hợp gom 3 giờ; hàng đợi `pushQueue` + hàm lịch `flushPushQueue` (mỗi 5 phút, cần Cloud Scheduler); giới hạn 20 tin/giờ/người; xoá token hết hạn; bỏ tin quá 24 giờ. Lỗi đẩy không làm hỏng thông báo trong app.
- Rules: `users/{uid}/devices` (chỉ chủ), `pushQueue` (chỉ server). **Phải deploy rules + functions.**
## V15.0.0-rc.0 — REV13 (phần 3)
- **Chia sẻ bộ thẻ từ vựng bằng mã 8 ký tự** (`src/lib/deckShare.js`, collection `deckShares`): nút "📤 Chia sẻ bộ thẻ" ở mỗi bộ từ trong AI Sư Phụ + ô "📥 Nhận bộ thẻ bằng mã". Chỉ chia sẻ nội dung thẻ (từ, nghĩa, phiên âm, ví dụ, từ loại), KHÔNG kèm tiến độ học. Cộng đồng có thêm loại bài **Bộ thẻ từ vựng** (đăng mã, bấm "Dùng mã" sẽ mở sẵn ô nhận bộ), báo cáo/ẩn/xoá được như Bí Tịch. **Cần deploy `firestore.rules` + functions** (thêm loại `deck` vào kiểm duyệt).
- **Luyện viết tay chữ Hán/Nhật/Hàn** (`src/components/HandwritingPad.jsx`): trong phiên ôn của Sư Phụ, thẻ có chữ tượng hình hiện nút "✍️ Luyện viết tay chữ này": ô 米字格, viết bằng chuột/cảm ứng/bút, chữ mẫu mờ, hoàn tác nét, "Đối chiếu" phủ chữ mẫu xanh. KHÔNG chấm tự động, KHÔNG kiểm thứ tự nét.
- **Thư viện âm thanh** (Cá nhân hóa → Âm thanh): liệt kê đủ 57 âm tổng hợp để nghe thử (test đảm bảo danh mục luôn khớp `audio.js`).
- **Mục tiêu học hằng ngày hoạt động thật**: thanh tiến độ phút ôn thẻ hôm nay / mục tiêu + chuỗi ngày (đọc từ nhật ký SRS có sẵn).
- **Dữ liệu của tôi** (Cá nhân hóa, hàng thứ 6): tải tệp .json gồm hồ sơ, thẻ + bộ từ, Bí Tịch, bài đăng Cộng đồng, 100 thông báo gần nhất, thiết lập.
- **Logo mới**: làm sạch viền trong suốt nhiễu của ảnh gốc, tạo lại icon 32/64/180/192/512, maskable, logo-320, og-image.
## V15.0.0-rc.0 — REV13 (phần 2) — Trung tâm thông báo trong app
- **Trung tâm thông báo** (`src/features/notification-center/`, nút 🔔 + số chưa đọc trên thanh trên): danh sách theo thời gian thực, lọc Tất cả/Chưa đọc/theo nhóm, đánh dấu đã đọc/chưa đọc, đánh dấu tất cả, xoá, tải thêm 30/lần, bấm để mở Cộng đồng hoặc hồ sơ người theo dõi.
- **Cloud Functions mới** `notifyOnLike`, `notifyOnFollow` (`functions/lib/notify.js`, test `notify.test.js`): ghi `users/{uid}/notifications/{id}` phía máy chủ khi có người thích bài / theo dõi; tôn trọng cài đặt Cá nhân hóa (tắt tổng, tắt trong app, tắt nhóm Cộng đồng); id chống trùng, không tự thông báo cho mình. **Phải deploy functions + `firestore.rules`.**
- Rules: `users/{uid}/notifications` (client chỉ đọc, đổi field `read`, xoá; KHÔNG tạo được).
## V15.0.0-rc.0 — REV13 (đang làm dở, phần 1) — Cá nhân hóa
- **Mục Cá nhân hóa** (`src/features/personalization/`): màn hình 5 nhóm (Thông báo · Giao diện · Trải nghiệm học tập · Âm thanh và hiệu ứng · Quyền riêng tư), mở từ Hồ sơ hoặc menu ☰. Thiết lập lưu ở `users/{uid}/preferences/{notifications,personal}` và đồng bộ giữa thiết bị. **Cần deploy `firestore.rules`.**
- Hoạt động thật: âm thanh/nhạc, sáng/tối, phong cách, giảm chuyển động. Mới chỉ LƯU thiết lập (chưa có tác dụng gửi thông báo): thông báo, nhắc học, quyền riêng tư. Chi tiết: `docs/REV13_STATUS.md`.
## V15.0.0-rc.0 — REV12 (2026-11-30) — Cộng đồng: báo cáo, người thích, thống kê hồ sơ, theo dõi
- **Báo cáo bài đăng** (nút 🚩 trên mỗi bài, trừ bài của chính mình): dùng lại hệ thống báo cáo có sẵn (loại `quiz`/`video`, id = mã). Bảng Quản Trị có thêm nút **Xoá bài** (gỡ bài khỏi Cộng đồng + đóng báo cáo; mã gốc vẫn dùng được) bên cạnh **Ẩn nội dung** (ẩn cả mã). Bài đã bị ẩn không còn hiện trong Cộng đồng. Không cần deploy functions.
- **Người đăng xem ai đã thích** (nút "👥 Ai đã thích" trên bài của mình; admin cũng thấy): bấm vào tên để xem hồ sơ, đóng hồ sơ quay lại Cộng đồng. Tên tác giả trên mỗi bài cũng bấm được. Nút 🗑 xoá bài của chủ bài vẫn giữ nguyên.
- **Hồ sơ**: thêm 3 ô Bài đăng · Lượt thích nhận được · Theo dõi (hồ sơ của mình và hồ sơ người khác). Thêm nút **Theo dõi / Bỏ theo dõi** ở hồ sơ người khác (`users/{uid}/followers/{followerUid}`, `src/lib/profileStats.js`).
- **Phải deploy `firestore.rules`** (cả `.hardened`): `community/{id}/likes` cho tác giả/admin `list`; `users/{uid}/followers` mới. Chưa deploy thì danh sách người thích báo lỗi và ô Theo dõi hiện "—", app vẫn chạy bình thường.
## V15.0.0-rc.0 — REV11 (2026-11-30) — Logo mới + đặt tên lần đầu miễn phí
- **Logo**: thay icon/favicon bằng logo TKBC (`icons/`: 32/64/180/192/512, maskable, og-image, `logo-320.webp`), thêm `manifest.webmanifest` (cài lên màn hình chính), logo ở màn đăng nhập và trang giới thiệu, meta og:image.
- **Màn "Chào mừng đến Bí Cảnh"** (`WelcomeNameModal.jsx`, `src/lib/nameSetup.js`): tài khoản MỚI (<= 3 ngày, chưa đặt tên) tạo bằng Google/X/Yahoo/Microsoft/Email được đặt Đạo hiệu NGAY trước khi vào app: kiểm tra trực tiếp (độ dài, từ cấm, tên dành riêng, trùng tên), gợi ý tên, "Giữ tên gợi ý" để bỏ qua. MIỄN PHÍ đúng 1 lần; đổi sau đó ở Hồ sơ vẫn tốn 1000 LT + 100 DV. Người tự chọn tên lúc đăng ký bằng tên đăng nhập không bị hỏi lại.
- **Cloud Function mới `setInitialName`** (functions/index.js): ghi tên + cờ `nameSetup` phía máy chủ (không trừ phí, chỉ 1 lần/tài khoản, giữ `usernames/`). **Phải deploy functions** (`firebase deploy --only functions`); chưa deploy thì nút xác nhận sẽ báo lỗi (người dùng vẫn đóng được bằng cách tải lại, hoặc đổi ở Hồ sơ).
## V15.0.0-rc.0 — REV10 (2026-11-30) — Cộng đồng mã chia sẻ, màn kết ải mới, phông chữ & hiệu ứng, thêm âm thanh
- **Cộng Đồng** (`src/features/community`, `src/lib/community.js`, nút ở Tàng Kinh Các): đăng MÃ chia sẻ Bí Tịch/Video (không chứa nội dung bài), kiểm tra mã trước khi đăng, tiêu đề/mô tả/môn, lọc theo loại/môn/tìm kiếm, sắp xếp Mới/Nhiều tim, thích (1 lần/người), DÙNG MÃ (điền sẵn ô nhập rồi chuyển màn), chép mã, gỡ bài (chủ bài/admin). Bộ lọc từ cấm áp dụng cho tiêu đề+mô tả. **Cần deploy `firestore.rules` mới** (thêm `community/{id}` và `likes`); Bí Tịch chỉ chủ nhân mới đăng được, mã phải tồn tại.
- **Màn Kết Thúc Ải** (`QuizResultScreen.jsx`, `src/lib/resultGrade.js`): hạng S/A/B/C/D, 0-3 sao hiện lần lượt, lời nhận xét, % chính xác + thanh, số đếm tăng dần, pháo hoa khi 3 sao; chuỗi âm sao → âm theo hạng. Tôn trọng giảm chuyển động.
- **Phông chữ & hiệu ứng**: Be Vietnam Pro cho nội dung (hợp tiếng Việt), Playfair cho tiêu đề; nút nhấn co nhẹ, ô nhập có vòng sáng, focus-visible, popup trượt vào, skeleton, `prefers-reduced-motion`.
- **Âm thanh**: chuỗi đúng liên tiếp (COMBO ×3, STREAK ×5, POWERUP mỗi ×7), vào ải POWERUP, chuyển màn PAGE, thích/đăng/chép/gỡ ở Cộng đồng. Test mới: `community.test.mjs`, `resultGrade.test.mjs`.
## V15.0.0-rc.0 — REV9 (2026-11-30) — Tra từ không tốn token + thêm hiệu ứng âm thanh
- **Tra từ trong video**: lúc phân tích video, AI trả luôn `glossary` (nghĩa, từ loại, hoàn cảnh, ví dụ, phiên âm, trình độ cho tối đa 150 từ trong Văn Bản). Bấm từ là hiện nghĩa NGAY từ từ điển này, không gọi AI nữa (`src/lib/glossary.js`, khớp đúng/bỏ dấu câu/theo cụm). Chỉ khi từ không có trong glossary mới gọi AI như cũ. Glossary được lưu cùng Bí Tịch, nạp lại và mã chia sẻ (video cũ chưa có glossary vẫn dùng bộ nhớ tra từ + AI dự phòng).
- **Âm thanh**: thêm 16 âm tự sinh (WORD, BLOOM, PAGE, WHOOSH, ANALYZE, COMPLETE, UNDO, DELETE, BELL, GONG, STAR, DRUM, ZAP, SHIMMER, LOCK, UNLOCK); bảng/popup mở ra tự có tiếng WHOOSH; tra từ, tua video, bắt đầu/xong phân tích, xoá/hoàn tác thẻ đều có tiếng riêng. Test: `glossary.test.mjs`.
## V15.0.0-rc.0 — REV8 (2026-11-30) — Xoá nhóm ải, đăng nhập đa nhà cung cấp, tiếng Anh, đồng bộ thuật ngữ
- **AI Sư Phụ**: thêm nút xoá từng nhóm ngôn ngữ, xoá toàn bộ thẻ và Hoàn tác (`srs.removeLang/removeAll/undo`). Thẻ đã xoá được ghi bia mộ nên `migrate()` không còn hồi sinh chúng; hiển thị loại từ/ngôn ngữ đúng nhãn, bộ đếm lượt rõ nghĩa.
- **Màu chế độ Học tập**: thanh tiến độ dùng biến `--sp-a/b/c` theo chế độ + giao diện sáng/tối (`tools/gen-light-theme.py`).
- **Đăng nhập**: Google, X (Twitter), Yahoo, Microsoft, đăng ký bằng email (có email xác minh), quên mật khẩu; liên kết nhà cung cấp trong Hồ sơ. Cần bật Yahoo/Microsoft/X trong Firebase Console → Authentication → Sign-in method.
- **Tiếng Anh (VI/EN)**: `src/lib/i18n.js`, `js/lang-dict.js`, nút chuyển ngôn ngữ ở đăng nhập, Hồ sơ, trang giới thiệu, điều khoản. Các màn hình khác (Bang hội, Cửa hàng, Lộ trình thi, Video…) còn tiếng Việt.
- **Thuật ngữ chế độ Học tập**: mở rộng bảng thay thế trong `js/boot.js`.
- Viết lại `index.html` (giới thiệu đầy đủ hơn) và `dieu-khoan.html` (song ngữ, 9 mục). Test mới: `srsDelete.test.mjs`, `i18n.test.mjs`.
## V15.0.0-rc.0 — REV7 (2026-11-26) — Đăng nhập nhanh hơn trên mạng chặn WebChannel
- `src/config/firebase.js`: bật `experimentalAutoDetectLongPolling` cho Firestore (không áp dụng với Emulator) để tự chuyển sang long-polling khi kết nối streaming bị chặn/chậm — nguyên nhân thường gặp khiến đăng nhập "mãi mới vào được". Chưa kiểm chứng được trên mạng thật của người dùng.
- Chân trang `index.html` hiện "Bản dựng REV7" và `app.html` có `<meta name="app-build">` để đối chiếu bản đang chạy. `sw.js` VERSION → shell-2.
## V15.0.0-rc.0 — REV6 (2026-11-26) — Màn hình mở app mới, chạy khi mất mạng, trang giới thiệu có nút Bắt đầu
- **Trang giới thiệu mới (`index.html`)**: trang tĩnh, không phụ thuộc CDN (mở nhanh, vẫn hiện khi mạng yếu), có nút **Bắt đầu** dẫn sang **`app.html`** (ứng dụng). SEO (title/description/og/JSON-LD/canonical) chuyển về trang giới thiệu; `app.html` đặt `noindex`. Ứng dụng cũ giữ nguyên, chỉ đổi tên file `index.html` → `app.html`.
- **Màn hình mở app**: bỏ chữ tu tiên ("Đang tụ linh khí", "Dung hợp nguyên thần"…) và **thanh % giả** (random). Thay bằng tiêu đề đúng với ứng dụng học ngoại ngữ + các bước tải THẬT (Kết nối máy chủ → Xác thực tài khoản → Tải dữ liệu học tập) và thanh chạy không xác định. Bỏ ảnh nền hotlink pinimg (hỏng khi mất mạng).
- **Mất mạng không sập app**: (1) `js/guard.js` kiểm tra React/Firebase trước khi nạp app; thiếu thì hiện màn hình "Không có kết nối mạng / Chưa tải được" + nút **Thử lại**, tự tải lại khi có mạng; (2) màn hình tải báo "Không có kết nối mạng" hoặc "Kết nối chậm" (sau 8 giây) thay vì treo im lặng; (3) thanh thông báo mất/có mạng khi đang dùng; (4) lỗi Promise do mạng bị bỏ qua, không hiện banner đỏ; (5) `ErrorBoundary` bao ngoài app: lỗi render hiện thông báo + nút tải lại thay vì trắng màn hình; (6) **service worker `sw.js`**: sau lần mở đầu tiên có mạng, app và thư viện CDN được lưu đệm để mở lại khi ngoại tuyến (cần https hoặc localhost; thêm `?nosw=1` để tắt khi gỡ lỗi). Firestore/Auth vẫn cần mạng để đồng bộ dữ liệu.
- **Sửa lỗi sập khi render**: `App.jsx` dùng `appState` trước khi khai báo (TDZ) → `ReferenceError` ngay lần render đầu; đã đưa khối âm "vút" xuống sau khi lấy `appState` từ `core`.
- `loadProgress/setLoadProgress` được thay bằng `loadStage/setLoadStage` (0/1/2). Banner lỗi bỏ gợi ý dành cho lập trình viên; không hiện khi đang ngoại tuyến.
- Công cụ: `tools/build.mjs`, `preflight`, `smoke`, `tailwind.config.cjs` trỏ sang `app.html`; `firebase.json` thêm header `no-cache` cho `/sw.js`; `dieu-khoan.html` nút quay lại trỏ `app.html`.
## V15.0.0-rc.0 — REV3 (2026-11-25) — AI Sư Phụ: luyện gõ văn bản, tạo Bí Tịch từ thẻ, thanh tiến độ học tập
- **Luyện gõ văn bản (AI Sư Phụ → Đại Đạo Ôn Tập)**: 4 chế độ chọn được (nhớ lựa chọn trên máy): *Gõ nghĩa* (thấy từ gốc, gõ nghĩa tiếng Việt — hành vi cũ), *Gõ từ* (thấy nghĩa, gõ từ gốc theo đúng ngôn ngữ đang học), *Điền câu* (câu ví dụ khuyết từ, gõ từ còn thiếu), *Hỗn hợp* (tự tăng độ khó theo cấp ghi nhớ của từng thẻ). Chấm: bỏ qua hoa/thường, dấu câu, khoảng trắng; chữ Latin chấp nhận thiếu dấu hoặc sai 1 ký tự (từ ≥ 6 ký tự); chấp nhận phiên âm (pinyin/romaji) đã lưu trong thẻ để người chưa có bộ gõ Hán/Nhật/Hàn vẫn luyện được. Gợi ý/Bùa tha lỗi/EXP/SRS hoạt động như cũ ở mọi chế độ.
- **Nút "Tạo Bí Tịch từ thẻ từ vựng"** (tab Sư Phụ): chọn phạm vi (Từ yếu / Cần ôn / Tất cả theo ngôn ngữ đang lọc), số câu (10/20/30) và tên; tự sinh trắc nghiệm (nghĩa của từ, từ theo nghĩa, điền từ vào câu ví dụ) với đáp án nhiễu cùng ngôn ngữ; lưu vào `library` đúng định dạng Bí Tịch cũ (`{id,title,data,code}`), có lọc nội dung và chặn khi gần hết ngân sách tài liệu 900 KB.
- **Thanh tiến độ học tập**: tab Sư Phụ (ôn hôm nay/20 thẻ, độ ghi nhớ trung bình, thẻ đã bắt đầu, đã thành thạo, chuỗi tới mốc kế, tiến độ theo từng ngôn ngữ, từng nhiệm vụ ngày); trong phiên ôn (tiến độ phiên + thanh đúng/sai + cấp ghi nhớ của thẻ); tổng kết phiên; Thống kê (theo trạng thái thẻ, độ chính xác theo chế độ gõ 30 ngày).
- Tối ưu: Enter khi đang ghép chữ bằng bộ gõ Hán/Nhật/Hàn (IME) không còn gửi đáp án sớm; bấm Enter để sang thẻ tiếp theo sau khi chấm; các phép tính tiến độ nặng chỉ chạy ở tab Sư Phụ/Thống kê, không chạy lại mỗi phím gõ trong phiên ôn.
- UI/UX (di động/hệ điều hành): vùng chạm ≥ 44–48 px; ô nhập 16 px để iOS không tự phóng to; chiều cao `dvh` + chừa safe-area (tai thỏ/thanh home); nút chọn chế độ có biểu tượng; thẻ đổi viền xanh/đỏ/lam theo kết quả kèm hiệu ứng (tự tắt khi bật "giảm chuyển động" của hệ điều hành); rung nhẹ khi đúng/sai trên điện thoại; thanh tiến độ phiên dính đầu khung; cuộn về đầu khi đổi tab; viền focus bàn phím rõ; `aria-live` đọc kết quả cho trình đọc màn hình; chữ nhỏ 9 px nâng lên 10 px; trạng thái rỗng khi chưa có thẻ; gợi ý phím tắt Enter.
- Âm thanh: chế độ mới **Nghe chép** 🎧 (nghe phát âm, gõ lại từ; nút Nghe lại + Chậm; tự chuyển về Gõ từ nếu trình duyệt không đọc được tiếng); **Tự đọc từ** (đọc khi hiện thẻ ở Gõ nghĩa, đọc lại từ gốc sau khi chấm ở các chế độ khác, dùng giọng đúng ngôn ngữ của thẻ); **Tiếng gõ** phím; âm combo mỗi 5 câu đúng liên tiếp (chip 🔥 từ x3), âm mốc nửa chặng, âm kết thúc phiên (chiến thắng khi dọn hết thẻ hôm nay), âm khi tạo Bí Tịch, âm chuyển tab/đổi chế độ. Hai công tắc Tự đọc/Tiếng gõ lưu trên máy; mọi âm hiệu ứng vẫn theo nút tắt tiếng và Bộ âm thanh đã mua của app.
- **Nhập tài liệu từ vựng (AI Sư Phụ → "📥 Nhập tài liệu từ vựng")**: dán văn bản hoặc tải tệp `.txt .csv .tsv .md .docx` (bảng Word thành cột). Sư Phụ **tự nhận diện** cột từ gốc và cột nghĩa tiếng Việt (ký tự tách tự nhận: Tab, `|`, ` - `, `=`/`→`, `:`, `;`, CSV có ngoặc kép; bỏ số thứ tự, tiêu đề, dòng kẻ bảng; nhận loại từ, phiên âm IPA/pinyin/kana, câu ví dụ, nghĩa thứ hai; chữ Hán/Nhật/Hàn/Nga luôn là từ gốc). Có **cấu trúc lệnh** `@ten / @ngonngu / @huong / @tach / @luyen / @chude` (có nút Chèn mẫu và bảng hướng dẫn) và tuỳ chọn **Nhờ AI nhận diện** (Gemini, dùng API Key sẵn có; lỗi/không có key thì tự rơi về nhận diện thường). Xem trước có chỉnh sửa từng dòng, bỏ dòng, **Đảo cột** khi nhận nhầm chiều, rồi lưu thành **bộ từ**.
- **Luyện gõ theo bộ từ**: mỗi bộ có hướng luyện *Hai chiều* (xen kẽ), *Thấy nghĩa → gõ từ* (thấy "in" → gõ "print") hoặc *Thấy từ → gõ nghĩa*; phiên riêng cho bộ, thanh tiến độ riêng từng bộ, đổi hướng/xoá bộ bất cứ lúc nào. Thẻ có sẵn từ video/tra từ được nhận vào bộ và không bị xoá khi xoá bộ. Đồng bộ đám mây có "dấu đã xoá" để xoá bộ không bị máy khác khôi phục; dọn shard thừa. Giới hạn: 500 từ/lần nhập, 4000 thẻ tổng. Không đổi Firestore Rules (srs/* đã cho phép chủ tài khoản).
- Tối ưu: tổng hợp tiến độ/bộ từ được ghi nhớ theo thay đổi kho thẻ, không tính lại mỗi phím gõ trong ô dán tài liệu.
- Kiểm thử: thêm `vocabImport.test.mjs` (13 test) và `srsDecks.test.mjs` (5 test); frontend 117/117, root 11/11; giao diện Chromium (Firebase giả) 13/13 kịch bản nhập tài liệu + 14/14 kịch bản luyện gõ/âm thanh, 0 lỗi runtime. Chưa kiểm trên Firebase/Emulator thật, chưa kiểm đường gọi Gemini thật và tải .docx thật (đã kiểm bằng giả lập mammoth).
- **Ải học thuộc (tiến trình học thuộc từ của bộ từ)**: mỗi từ phải qua lần lượt **4 ải gõ chữ** — 👁️ Khai Nhãn (chép lại từ, thấy cả từ lẫn nghĩa), 🧠 Ngộ Nghĩa (thấy từ, gõ nghĩa), ⌨️ Hồi Ức (thấy nghĩa, gõ từ), ⚔️ Thử Luyện (nghe chép; máy không đọc được tiếng thì điền câu/gõ từ). Mỗi phiên lấy tối đa 8 từ (ưu tiên từ học dở); đúng → sang ải kế và gặp lại sau các từ khác, sai → lùi 1 ải (tối đa 5 lần sai/từ/phiên), dùng gợi ý ở ải 3–4 → chưa tính qua ải. Qua ải 4 = **Thuộc lòng** và chỉ khi đó mới ghi 1 lần vào lịch ôn cách quãng (SRS) nên các lần lặp liên tiếp không làm phình cấp ghi nhớ/phần thưởng. Tiến trình lưu ngay từng bước (`card.ls`, đồng bộ đám mây), thoát giữa chừng không mất.
- UI/UX/OS cho chế độ ải: thanh *tiến trình học thuộc* theo phiên + thang 4 ải đang ở đâu + ghi chú sau mỗi câu ("Qua ải 2! Tiếp: ải 3", "Lùi về ải 1", "Thuộc lòng!"); mỗi bộ có thanh tiến trình, 5 ô đếm số từ ở từng ải, nút VÀO ẢI/ÔN LỊCH SRS/HỌC LẠI TỪ ĐẦU; màn tổng kết liệt kê *từ cần chú ý* và nút **Vào ải tiếp**; nút **Tạm dừng & lưu tiến trình**; **giữ màn hình sáng** (Screen Wake Lock, tự xin lại khi quay về tab, tự nhả khi hết phiên); rung và âm LEVELUP khi một từ thuộc lòng, VICTORY khi cả lô thuộc; ô nhập tự cuộn vào giữa màn hình khi bàn phím điện thoại mở; ải 1 ẩn Gợi ý/Không nhớ.
- Mã: `srsTyping.js` thêm PATH_STAGES, stageMode, pathBatch, pathSummary, sessionPathPct, chế độ COPY; `srs.js` thêm deckCards/setStage/resetPath và thống kê ải trong deckList. Test: frontend 121/121, root 11/11; giao diện Chromium: 14/14 kịch bản hành trình 4 ải (qua ải, sai lùi ải, gợi ý, tạm dừng, wake lock, học lại), 0 lỗi runtime.
- **Âm thanh: tách 3 kênh + nhiều hiệu ứng hơn.** Lỗi cũ: nhạc nền và hiệu ứng dùng chung công tắc `isMuted` nên bấm tạm dừng nhạc là tắt luôn hiệu ứng. Nay có 3 kênh độc lập, lưu trên máy (`tkbc_audio_v2`): 🎵 *Nhạc nền*, 🔊 *Hiệu ứng* (đúng/sai, thưởng, lên cấp, combo...), 🖱️ *Âm giao diện* (chạm nút, gõ phím, chuyển trang, mở/đóng bảng; chỉ có tác dụng khi Hiệu ứng bật), mỗi kênh nhạc/hiệu ứng có thanh âm lượng riêng. Tải nhạc lên hoặc chọn bài chỉ bật kênh nhạc nền, không đụng tới hiệu ứng. Mục menu "Tắt/Bật Tất Cả Âm" vẫn còn.
- **Hiệu ứng âm thanh tự động cho mọi tương tác** (`lib/audio.js` + `lib/audioPrefs.js`, không phải sửa từng màn hình): nút thường=TAP, nút chính (Lưu/Kiểm tra/Bắt đầu/nền màu)=PRESS, công tắc/mở rộng=TOGGLE, tab=TAB, Đóng/Quay lại=CLOSE, Xoá=WARN, chọn tệp=OPEN, gõ phím trong ô nhập=TYPE, kéo thanh trượt=TICK, ô tích/hộp chọn=TOGGLE, thông báo role=alert/status=WARN/NOTIFY, đổi màn hình=SWOOSH. Nút có `data-sfx="KEY"` dùng đúng âm đó; ô nhập có `data-sfx="off"` không có tiếng gõ. 7 âm mới: PRESS, SELECT, SEND, POP, TICK, WARN, DENY.
- **Bảng "Âm Thanh & Nhạc"** vẽ qua portal ra `<body>`: điện thoại là bảng trượt từ đáy (chạm lớn, chừa vùng an toàn), máy tính là hộp nhỏ dưới thanh trên. Công tắc + thanh âm lượng + nút Thử hiệu ứng; mục sửa lỗi/đổi file hiệu ứng gập trong "🔧".
- **Khung điện thoại:** thanh trên cùng đổi tiêu đề giữa từ `absolute` (đè lên nút Quay lại và chip kim cương) sang cột flex tự co + cắt "…", tên dài được cắt; menu/nút ≥ 44 px; lớp CSS bảo vệ cuối `styles.css`: chặn tràn ngang, chữ 8–9px tăng lên 10px, ô nhập 16px (iOS không tự phóng to), chiều cao `dvh`, hàng "trái–phải" chật thì xuống dòng thay vì đè chữ, vùng chạm ≥ 36px trên màn cảm ứng, `touch-action: manipulation`, thu cỡ chữ tiêu đề rất lớn trên màn < 380px.
- Kiểm thử: `audioPrefs.test.mjs` (5 test; tổng frontend 126/126); Chromium 360px/320px với Tailwind biên dịch thật: 23/23 kịch bản âm thanh + khung, bộ dò chữ đè/tràn ngang trên các màn Sư Phụ = 0 lỗi. Chưa kiểm tra bằng mắt các màn khác (Dashboard, Cửa Hàng, Tông Môn...) và chưa nghe thử bằng loa thật.
- Mã: mới `src/lib/srsTyping.js` (hàm thuần, có test `srsTyping.test.mjs`, 8 test); `src/lib/srs.js` thêm `logMode/modeStats/cards/langProgress` (nhật ký ngày có thêm trường `modes`, tương thích dữ liệu cũ); `src/components/SuPhuHub.jsx` cập nhật giao diện. Không đổi Firestore Rules/Functions/schema. Build lại `js/app.min.js` bằng esbuild 0.28.2 (`build:check` PASS). Test frontend 99/99, root 11/11, `check:globals` OK; kiểm thử giao diện bằng Chromium với Firebase giả: 9/9 kịch bản đạt, 0 lỗi runtime (chưa kiểm trên Firebase/Emulator thật).

## V15.0.0-rc.0 — REV2 (2026-11-23) — kiểm chứng bản tách `App.jsx`; KHÔNG đổi số phiên bản, KHÔNG đổi logic ứng dụng
- Kiểm chứng độc lập bản `MODULAR`: unit 152/152 PASS, `build:check` PASS, đối chiếu tĩnh điểm ghi dữ liệu/hook/lời gọi server khớp, smoke giao diện 42/48 cảnh giống hệt (6 cảnh còn lại do công cụ smoke không ổn định). Chi tiết: `docs/technical/TEST_REPORT.md`, `docs/REFACTOR_REPORT.md`.
- `package.json`: pin `esbuild` từ `^0.25.0` thành `0.28.2` (đúng phiên bản đã build và xác minh `js/app.min.js`; nếu không `build:check` sẽ báo lệch trên máy người mua).
- `functions/package.json`: thêm `"version": "15.0.0-rc.0"` (khớp `package.json` gốc).
- Tài liệu: sửa số liệu cũ sau khi tách (`App.jsx` 4.757 → 268 dòng; 20 → 19 lời gọi `safeUserUpdate(`; số file/dòng theo `STRUCTURE_REPORT`); thêm 57 file còn thiếu vào `FILE_INVENTORY`; sinh lại `STRUCTURE_REPORT`.

## V15.0.0-rc.0 — đợt dọn dẹp & chuẩn hoá (14/11/2026) — KHÔNG đổi số phiên bản, KHÔNG thêm tính năng
- Build lại `js/app.min.js` (bản gói gốc lệch `src/`, thiếu các thay đổi client của rc.0); cập nhật `?v=` trong `index.html`. Build bằng esbuild 0.28.2, khác bản pin `^0.25.0`.
- Sửa `npm run test:integration` (Node 22 không nhận đường dẫn thư mục): dùng `tools/run-tests.mjs integration`.
- `package.json`: sửa mô tả từ "V14" thành V15 (số phiên bản giữ nguyên `15.0.0-rc.0`). `.gitignore`: thêm file rác OS/editor/coverage.
- Tài liệu: `docs/history/` chuyển thành `docs/archive/` kèm `docs/ARCHIVE_INDEX.md`; `KNOWN_ISSUES`, `NEXT_TASKS`, `TEST_REPORT`, README viết lại theo trạng thái thực đo; sửa số liệu mâu thuẫn (134/134, 151/151, 90/90, 33/33 → 152 = 11 + 91 + 50 đo lại); sửa dòng "Gộp từ" tự tham chiếu; thêm `PROJECT_STATUS`, `FILE_INVENTORY`, `CLEANUP_REPORT`, `CLEANUP_CHANGELOG`. Không xoá file nào.
- Chi tiết: `docs/CLEANUP_REPORT.md`, `docs/CLEANUP_CHANGELOG.md`.

## V15.0.0-rc.0 (12/11/2026) — NOT PRODUCTION READY
Thay đổi so với V14 gốc (kết hợp phiên Commercial Edition trước):
- Build tương thích Windows (tools/build.mjs), scripts test/check/emulators thật, Node 22 (.nvmrc, engines, runtime nodejs22).
- Firebase không còn hardcode project người bán; Emulator dùng project giả demo-tkbc; thêm Pub/Sub Emulator (8085) cho 3 hàm scheduled.
- Client nối renameUser/createGuild/leaveGuild qua server; gỡ chốt mùa ở client.
- Rules hardened (firestore.rules.hardened) + bộ test rules (CHƯA chạy).
- Tài liệu: buyer deployment, local development, audit, license nháp.
Chưa làm: xem docs/commercial/READINESS_AND_ROADMAP.md và NEXT_TASKS.md.

### rc.0 bổ sung (12/11/2026)
- Thêm Cloud Functions: joinGuild, rollGacha, claimVideoQuizRound; client không còn ghi trực tiếp gia nhập Tông môn, gacha, thưởng ải video.
- Kết bạn / lời mời Tông môn chuyển sang subcollection (friends, friendRequests, guildInvites) khớp rules hardened; thêm functions/scripts/migrate-friends-requests.js (dry-run mặc định). Chưa chạy thử.
- Thêm kickGuildMember, transferGuildLeader, dissolveGuild, rate limiting (rateGate); UI Truyền Ngôi.
- Admin: Custom Claims + adminModerate + adminAudit; nút Xoá tài khoản; rules hardened siết ghi trực tiếp của admin.
- Quiz: dấu vân tay nội dung + cờ repeat_content (chỉ ghi nhật ký). Chấm điểm server chưa làm (xem WORK_LOG mục 21).
- Thêm tools/analyze-structure.mjs, docs/technical/STRUCTURE_REPORT.md; gỡ 3 import thừa trong App.jsx.
- Auth: xác minh email khôi phục (verifyBeforeUpdateEmail), đăng nhập/quên mật khẩu bằng email thật, bỏ lưu recoveryEmail công khai; script scrub-recovery-email.js.
- Thêm tests/integration (Emulator) và script npm run test:integration (chưa chạy).
- equipItem (trang bị server-side) + siết rules trang bị; test parity giá trị trang bị.
- Hồ sơ chuyển nhượng Phase 11 (ARCHITECTURE, FEATURE_MATRIX, due diligence, performance, cost, backup, roadmap, overview).
- Server tự khởi tạo meta/* cho mùa giải; client không còn ghi meta.
- Sắp xếp lại thư mục: gốc gọn hơn, docs chia nhóm + mục lục, gộp 22 file tài liệu nhỏ thành 8 file, README viết lại, thêm npm run docs:api / docs:structure.

## Modular refactor
- `src/App.jsx` 4.757 → 268 dòng; tách thành `src/app/` và `src/features/*` (hook + màn hình). Không đổi hành vi, không đổi Rules/Functions. Xem `docs/REFACTOR_REPORT.md`.

## REV4 — Ghép chính tả tiếng Anh vào Sư Phụ AI (trên nền REV3)
- Mới `src/features/english-vocab/spelling.js` (+ test): chuẩn hoá, chấm chặt từng chữ, đánh dấu chữ sai (LCS).
- `SuPhuHub.jsx`: nút "✍️ Chính tả chặt" (mặc định TẮT, nhớ trong localStorage cùng nhóm tùy chọn âm thanh); khi gõ lại từ tiếng Anh sai/lệch chính tả sẽ hiện từ đúng với chữ sai gạch đỏ.
- Sửa lỗi có sẵn: nhấn Enter một lần vừa chấm vừa nhảy sang thẻ kế (listener Enter toàn cục nhận cùng phím) nên không thấy kết quả; nay Enter lần 1 chấm, lần 2 mới qua thẻ.
- Không đổi `srs.js`, thưởng, Cloud Functions, Rules, Firebase Project ID. Tab "VIẾT TỪ ANH" riêng bị bỏ vì trùng chế độ Gõ từ/Chép từ/bộ từ của REV3.
- Unit test: 192 pass (11 + 131 + 50).

## REV5 — Tối ưu màu giao diện
- Đo tương phản từ `css/styles.css` và sửa các chỗ dưới 4.5:1 ở nền sáng, nền tối (Học tập) và Học tập + be; chi tiết số liệu: `docs/technical/UI_COLOR_AUDIT.md`.
- `tools/gen-light-theme.py` quét toàn bộ `src/**`, thay khối đúng vị trí, idempotent. `tools/build.mjs` thêm `?v=` cho `css/styles.css`.
- Test mới `tests/uiContrast.test.mjs`; test:all 195 pass. Không đổi logic, Rules, Functions.
