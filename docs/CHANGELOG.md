## 2026-12-07 (đợt 9) — Fox Runner: mùa dài hơn, đảo bay, tán lá, mưa ít, vật phẩm Làm chậm
- Độ dài bối cảnh: xuân/hạ/thu/đông 800 m, đầm lầy 700 m, sa mạc khô hạn 1100 m (trước 400 m).
- Đảo bay có cây lơ lửng, rêu/dây/lá/băng rủ ở mọi bối cảnh (phông nền, không va chạm).
- Cây và bụi có tán lá nhiều lớp, viền lá rủ (thay cho khối tròn).
- Mưa ít, ngắn, nhẹ hơn.
- Vật phẩm Làm chậm: ban ngày do chim mang tới, ban đêm rơi như sao băng; luôn cách chướng ngại ≥ 360 px.
- Thông báo cập nhật trong màn hình đầu game. sw.js: tkbc-v16-shell-27.
- CHƯA làm: chốt mùa BXH/Tông Môn/Đạo Hữu ghi thẳng Firestore (mới ở mức thiết kế). Chưa chạy lại bộ test của repo sau đợt này.

## 2026-12-07 (đợt 8) — Tông Môn ghi thẳng Firestore (khôi phục cách ghi của bản docs cũ)
- Đối chiếu `docs.zip` (bản cũ không có Functions): tông môn ghi trực tiếp `guilds/*` + `users.guild`. Đã chuyển cả 9 thao tác (lập bang, gia nhập, rời, trục xuất, chuyển ngôi, giải tán, nâng cấp, trang hoàng, đổi Công Trạng) sang `src/lib/directApi.js` (cùng chữ ký), `useGuild.js` import từ đó. Logic kiểm tra (sức chứa, quyền Bang Chủ, giá perk, điều kiện nâng cấp) nằm ở `src/lib/guildPlans.js`, có test đối chiếu `functions/lib` (`guildPlans.test.mjs`). **Không xóa file nào trong `functions/`.**
- `firestore.rules`: thêm `ownerGuildPay` (chỉ được TRỪ Linh Thạch ≤5000/lần cho lập bang/phạt rời bang/trang hoàng) và `ownerGuildExchange` (đổi Công Trạng lấy quà: `guilds.exp` phải giảm đúng giá cùng giao dịch, phần nhận khớp bảng quà). Các nhánh kick (`guild=null`) và `guilds` vốn đã có. **Cần deploy lại rules; chưa kiểm bằng emulator.**
- Vẫn qua Functions (cố ý): xóa tài khoản, kiểm duyệt admin, thống kê nghiên cứu (cần quyền server).
- Giới hạn đã biết: giá lập bang/phạt/perk do máy khách khai, rules chỉ chặn việc cộng tiền và giới hạn mức trừ.
- sw.js: tkbc-v16-shell-26.

## 2026-12-07 (đợt 7) — Sửa lỗi từ video: đăng bộ thẻ, Bộ đề >1 MB, game lật thẻ, hồi sinh, tốc độ
- **Đăng bộ thẻ từ vựng lên Cộng đồng báo "Missing or insufficient permissions"**: `firestore.rules` (`community` create) chỉ kiểm tra mã tồn tại cho `quiz`/`video`, thiếu nhánh `deck` nên luôn bị từ chối. Đã thêm kiểm tra `deckShares/{code}` (cả `firestore.rules.hardened`). **Cần deploy lại rules.**
- **Lưu Bộ đề có ảnh lỗi "document size exceeds 1 MiB"**: Tàng Kinh Các nằm trong 1 document `users/{uid}`. Bí Tịch lớn nay chỉ giữ `data` (bỏ bản nén `code` trùng lặp, giảm ~50%), kiểm tra dung lượng trước khi lưu và báo rõ ràng thay vì lỗi kỹ thuật (`shareSafe.js`: `buildLibraryEntry`, `libraryFits`).
- **BXH hiện mãi "Đang chốt mùa giải..."**: nguyên nhân là hàm `finalizeSeason` (Cloud Function) chưa được deploy nên không ai chốt mùa. Khi quá hạn >10 phút, giao diện nói đúng tình trạng thay vì quay mãi. Muốn tự chốt cần deploy `functions` (không xóa file nào).
- **Hồi Sinh Tri Thức**: nền mới là cổng torii + trăng + cáo (SVG gốc, `fox-runner/assets/revive-torii.svg`), khung nhập nằm giữa cổng, giảm làm mờ nền; bỏ ảnh khung cũ lệch.
- **Lật Thẻ**: thanh công cụ dính trên cùng (nút THOÁT luôn thấy, hết bị che ở chế độ 8 cặp), thẻ thấp hơn ở 16 ô; **Shop bùa** (💡 Gợi Ý 25 xu: làm sáng một cặp 2 giây; 🧹 Xóa Bỏ 60 xu: tự ghép một cặp); xu game kiếm khi hoàn thành ván; ví/bùa/kỷ lục đồng bộ theo tài khoản (`matchBest/{uid}`, rules cập nhật).
- **Tốc độ Firebase**: bật cache IndexedDB (`enablePersistence`, nhiều tab), gộp cập nhật danh sách người dùng (tối đa 1 lần dựng lại/500ms thay vì mỗi thay đổi).
- sw.js: tkbc-v16-shell-25.

## 2026-12-07 (đợt 6) — Lưu/chia sẻ mã Bí Tịch ổn định + khung hoàn thành/nhận giải mới
- `src/lib/shareSafe.js` (mới): làm sạch dữ liệu (bỏ undefined/NaN), chặn >900 KB với thông báo rõ, chống trùng mã, tự thử lại khi mạng chập chờn, đọc lại xác nhận mã đã lưu. `quizShare.js`, `deckShare.js`, `SuPhuHub.jsx`, `useQuizLibrary.js` dùng chung; lỗi không còn bị nuốt im lặng. Test: `shareSafe.test.mjs`.
- Thiết kế lại khung "Hoàn thành phiên học" (SuPhuHub) và khung "Nhận thưởng mùa giải" (SeasonRewardModal): thẻ thống kê, hiệu ứng, tôn trọng giảm chuyển động, gọn trên màn ngang.
- Chuỗi (streak) đã ghi thẳng Firestore (`users.streakCount/lastPlayedDate`, SRS ở `users/{uid}/srs/meta`). Bộ đếm mùa giải chạy mỗi giây từ `meta/season`.
- Kỷ lục Lật Thẻ Ghép Nghĩa đồng bộ theo tài khoản: `matchBest/{uid}` (`src/lib/matchSaves.js`, rules chỉ chủ đọc/ghi, ≤100000/mức). Fox Runner đã đồng bộ từ trước (`foxRunnerSaves`, `foxRunnerScores`).
- Fox Runner âm thanh: bus master có nén động (hết vỡ tiếng khi nhiều SFX chồng), giới hạn 18 giọng đồng thời, tự suspend AudioContext khi ẩn tab. Đồ họa: canvas `alpha:false` + `desynchronized` (giảm độ trễ/chi phí compose).
- sw.js: tkbc-v16-shell-24.

## 2026-12-07 (đợt 5) — Chuyển ghi dữ liệu từ Cloud Functions sang Firestore trực tiếp
- `src/lib/directApi.js` (mới): **đặt tên lần đầu, đổi tên (-1000 LT/-100 DV), quay gacha, nhập mã quà** ghi thẳng Firestore bằng transaction, cùng chữ ký với `serverApi.js`. Mua đồ/trang bị/thưởng/BXH đã trực tiếp từ trước.
- `firestore.rules`: thêm `ownerSetName`, `ownerRename`, `ownerGacha` (chỉ 4 kết cục khớp `gachaOutcome`), `ownerRedeem` + `giftOk`; collection mới `usernames/{name}` (tên duy nhất) và `giftCodes/{code}` (đọc từng mã, `uses` chỉ +1 khi chính người đó vừa thêm mã vào `usedCodes`). Mã quà do admin tạo trong Console: `{s, f, maxUses?, uses?, expiresAt?(ms), disabled?}`, id = mã IN HOA.
- **Giữ nguyên toàn bộ thư mục `functions/`** (không xóa). Vẫn gọi Functions: tông môn (9 hàm), `deleteAccount`, `adminModerate`, `getResearchStats`.
- Test: `directRules.test.mjs` (kết cục gacha khớp `functions/lib/economy.js`), cập nhật 2 test kiến trúc/rules.

## 2026-12-07 (đợt 4) — Âm thanh + khung hình thích ứng cho Khu Game
- Lật Thẻ Ghép Nghĩa dùng bộ âm thanh của app (tôn trọng tắt tiếng/âm lượng): lật thẻ, ghép đúng, combo, sai, hoàn thành, kỷ lục; Khu Game có âm đổi tab/mở/thoát.
- Khung hình: lưới thẻ theo màn Windows rộng (≥1100px), điện thoại dọc (3 cột) và điện thoại ngang (1–2 hàng), safe-area, ô chạm ≥ 52px, chặn zoom khi chạm đúp.

## 2026-12-07 (đợt 3) — Tối ưu Lật Thẻ Ghép Nghĩa
- 3 độ khó (4/6/8 cặp), kỷ lục riêng từng độ khó; chuỗi ghép đúng (combo 🔥) cộng điểm; hiệu ứng lật, rung khi sai, nảy khi đúng (tắt khi bật giảm chuyển động); đổi độ khó/ván mới xáo lại thẻ thật.

## 2026-12-07 (đợt 2) — Sửa lỗi Fox Runner sau thử nghiệm thật + game mới
- Hồi sinh tri thức: gõ được dấu cách (game không còn chiếm phím khi đang nhập), nút 💡 GỢI Ý, giải thích nghĩa (+ví dụ) cả khi đúng lẫn sai, **TỪ BỎ không còn kẹt/hỏi lại** (kết thúc lượt ngay, host nhận `REVIVE_CANCEL`), hộp thoại cuộn được trên màn ngang/điện thoại.
- Màn game: lớp phủ render bằng portal lên trên cả thanh app; ẩn mọi thanh, chỉ còn nút ✕ ở góc trái (+ nút bật ôn tập khi chưa có phiên).
- Dữ liệu game theo TÀI KHOẢN: `foxRunnerSaves/{uid}` (rules + `src/lib/foxSaves.js`, khóa localStorage `hr.*.<uid>`, dữ liệu cũ của máy được nhận MỘT lần), đồng bộ lên Firestore sau mỗi lần lưu.
- Game mới 🃏 Lật Thẻ Ghép Nghĩa (flashcard thật từ kho thẻ, ≥ 3 thẻ; không dữ liệu giả). Chưa làm: game câu cá/bắn bóng.
- Logo: trang chủ `index.html` và màn loading/xác minh tài khoản dùng logo thật; khung "Chào mừng đặt tên" cuộn/gọn trên màn ngang.
- `dieu-khoan.html` v1.1 (7/12/2026): thêm mục dữ liệu Khu Game. Rules: thêm `foxRunnerSaves`.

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

