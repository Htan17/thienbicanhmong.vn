## 2026-12-07 — Tối ưu tải Fox Runner
- Ảnh khung hồi sinh PNG 2,3 MB -> WebP 190 KB (giảm ~92%), hình giữ nguyên chất lượng nhìn thấy.

## 2026-12-07 — Fox Runner: giảm thưởng nhiệm vụ hằng ngày
- Thưởng từng nhiệm vụ và thưởng hoàn thành cả ngày nhân `QUEST_REWARD_SCALE = 0.35` (vd. +483 -> ~170). Nhiệm vụ hôm nay đã lưu bản cũ nhưng chưa nhận cũng được hạ.

## 2026-12-07 — Khu GAME (tab game nhỏ) + chướng ngại Fox Runner dễ thấy hơn
- Màn hình mới `GAMES` (`src/features/games/GamesHub.jsx`): mỗi game là một tab nhỏ theo tên game; thêm game = thêm 1 phần tử vào `gameRegistry.js`. Nút trên Dashboard đổi thành "🎮 GAME · KHU TRÒ CHƠI". Fox Runner mở qua AI Sư Phụ để dùng phiên ôn thật + BXH.
- Fox Runner: cỏ nến (đầm lầy), bụi cây khô, cỏ lăn và cồn cát (chỉ xuất hiện khi BÃO CÁT) to hơn ~20%, màu đậm hơn, có viền tối/sáng; hitbox khớp hình.

## 2026-12-07 — Fox Runner: giới hạn 3 lần hồi sinh, BXH có tên, sửa layout
- Hồi Sinh Tri Thức tối đa 3 lần/ván (`KNOWLEDGE_REVIVE_MAX`); hiện lượt còn lại và lý do khi không hồi sinh được.
- Phiên ôn tính cả lúc vừa chấm xong một thẻ (hỏi thẻ kế tiếp); không lặp thẻ đã hỏi (`pickFoxCard`). Nút BẮT ĐẦU ÔN TẬP / VỀ PHIÊN ÔN ngay trong khung game.
- BXH: `foxRunnerScores/{uid}` (tên + điểm cao nhất, rules chặn điểm giảm); cầu nối postMessage `LB_*`, game không chạm Firebase. `src/lib/foxScores.js` + test.
- Khung game z-[9999] không bị header app đè. `ownerReward()` còn 9 biến let.

## 2026-12-07 — Sửa lỗi publish Firestore Rules (dòng 149)
- `ownerReward()` có 12 biến `let` (> giới hạn 10/hàm của Rules). Tách `rewardBefore(u)`, bỏ biến `u`/`od` -> còn 9 biến; logic không đổi. Đã quét mọi hàm trong `firestore.rules` và `.hardened`: không còn hàm > 10.

## 2026-12-07 — Tích hợp Fox Runner vào AI Sư Phụ (sửa đường dẫn + build lại bundle)
- Sửa lỗi chặn: module nằm ở `public/fox-runner/` nhưng Vercel/Firebase phục vụ thư mục gốc `.` nên iframe sẽ 404. Chuyển sang `fox-runner/` ở gốc; iframe dùng đường dẫn tương đối `fox-runner/index.html`.
- Sửa lỗi chặn: `js/app.min.js` chưa chứa mã Fox Runner (chỉ có ở `src/`). Đã `npm run build` (esbuild 0.28.2, hash 2db693bb90); `build:check` PASS.
- `firebase.json`: không deploy `fox-runner/tests`, `fox-runner/docs`, `fox-runner/README.md`. `sw.js`: VERSION -> `tkbc-v16-shell-13`.
- Kiểm thử: frontend 290/290, root 30/30, fox-runner bridge 6/6, check:globals OK; E2E trình duyệt thật: không có phiên ôn -> không hỏi; đúng -> hồi sinh, giữ điểm, lần chết thứ hai không hỏi lại; sai -> kết thúc lượt.

## 2026-12-06 — AI Sư Phụ: nút đổi chiều gõ (khỏi đổi bộ gõ của máy)
- `SuPhuHub.jsx`: thanh "🔄 GÕ BẰNG: 🇻🇳 Tiếng Việt | 🈶 <ngoại ngữ> | 🎲 Tự động" ngay trong phiên Đại Đạo Ôn Tập (đổi thẻ hiện tại + mọi thẻ sau) và mục "Chiều gõ khi ôn" ở tab Sư Phụ; ghi nhớ ở localStorage `suphu_dir_v1`. Áp dụng cả Ải Học Thuộc và ôn theo bộ từ.
- `srsTyping.js`: thêm `forceDir` (chỉ đổi MEANING↔WORD; COPY/LISTEN/SENTENCE giữ nguyên) + test. Frontend 287/287, build + build:check PASS.

## Firestore trực tiếp: Chuyển BXH, mua, trang bị, bùa, đột phá, thưởng, điểm danh/chuỗi sang Firestore trực tiếp (không cần Cloud Functions / Spark)
- Mua vật phẩm, trang bị/tháo: `firebaseDataService.js` (GIỮ NGUYÊN, không sửa). Phần còn lại: module mới `src/lib/economyDataService.js` (logic thuần `src/lib/economyPlans.js`, mã yêu cầu `src/lib/requestId.js`): kích hoạt bùa, đột phá, thưởng Vượt Ải + điểm mùa BXH + chuỗi điểm danh (một Firestore Transaction), thưởng lưu video (1 lần/link, `users/{uid}/claims`), ôn video, SRS, khôi phục chuỗi (study/dismiss/shield/spirit/fame), đọc BXH. Ledger `users/{uid}/ledger/{requestId}` (create-only) chống nhận lặp.
- `firestore.rules`: thêm `ownerActivate`, `ownerRank`, `ownerReward`+`streakOk`, `ownerRestoreStreak`; ngày VN tính từ `request.time`; trần thưởng/ngày ở `users/{uid}/rewardState/daily` (30000 LT, 1500 DV, 1500 điểm mùa, 1200 phút Đạo Hữu) buộc khớp độ tăng spirit/fame/điểm mùa; subcollection `ledger`, `claims`, `rewardState`. Siết: trước đây BẤT KỲ ai đăng nhập cũng reset được `seasonScore/seasonLessons/examPathDailyScore` và ghi `examPathTitles` của người khác — nay chỉ chủ tài khoản được reset về 0, danh hiệu chỉ Admin SDK.
- Hooks đã đổi: useShop, useStreakRestore, useQuiz (bỏ `startQuiz`; mã phiên = requestId), useVideoNotes, useVideoQuiz, srs.js, useLeaderboard (dùng `rankBoard`). Cloud Functions `functions/` giữ nguyên; `serverApi.js` còn dùng cho gacha, đổi tên tốn phí, Tông Môn, mã quà, xóa tài khoản, kiểm duyệt.
- GIỚI HẠN THẬT: số câu đúng/thời gian học do client khai báo — Rules chỉ chặn trần/ngày và giá trị phi lý (không chứng minh được học thật). Gacha cần số ngẫu nhiên đáng tin nên KHÔNG chuyển. Trao thưởng cuối mùa (`finalizeSeason`) vẫn cần Cloud Functions/Blaze; BXH vẫn đọc/ghi điểm thật, chỉ không tự trao thưởng + reset mùa khi chưa deploy hàm.
- Kiểm thử: `node tools/run-tests.mjs all` = root 30/30, frontend 286/286, functions 66/66; `build` + `build:check` PASS (esbuild 0.28.2). **`npm run test:rules` (Rules Emulator) CHƯA CHẠY ĐƯỢC** (môi trường không có mạng/firebase-tools): `tests/rules/economy.rules.test.mjs` (16 test) và `dataService.rules.test.mjs` viết sẵn nhưng chưa thực thi — phải chạy trước khi deploy rules.

