## 2027-01-01 (đợt 86) — Bản cài laptop/Android và thông báo ngoài app
- `push-server/` (Vercel): đẩy thông báo khi app đóng, không cần gói Blaze. Cần đặt `window.TKBC_PUSH_URL`. CHƯA triển khai, CHƯA thử gửi thật.
- Đã cài app mà chưa bật thông báo: hiện thẻ nhắc bật ở trang chủ.
- WebView/trình duyệt nhúng: báo rõ thay vì đăng nhập MXH lỗi. `sw.js` shell-100.

## 2027-01-01 (đợt 85) — Chia bộ từ theo bài giáo trình chữ
- Bài cắt qua nhiều ngày từng thành nhiều bộ “Ngày N”; nay gom theo bài. Bấm chia lại sẽ dọn bộ “Ngày” cũ.
- Không dùng AI: giữ tới 80 từ/ngày (trước 20, phần dư mất khỏi bộ thẻ). `sw.js` shell-99.

## 2027-01-01 (đợt 84) — Ảnh khi nhập Word
- Có bảng đáp án cuối file: dòng trùng chữ từng làm cắt cụt đề, mất câu và ảnh. Đã sửa.
- Màn làm bài hiện đủ mọi ảnh của câu (trước chỉ ảnh đầu). `sw.js` shell-98.

## 2027-01-01 (đợt 83) — Không âm thầm chấm đáp án A
- AI trả đáp án dạng "C", "2", "A,C" được hiểu đúng (trước đây thành A).
- Lưu / thêm câu từ văn bản: hỏi lại nếu có câu không đọc được đáp án. `sw.js` shell-97.

## 2027-01-01 (đợt 82) — Sửa tách đề khi dán chữ / nhập Word
- Phương án có dấu “?” (B, C, D) không còn bị tách thành câu mới.
- Dòng đề bắt đầu bằng “Da…/Dao…” không còn bị hiểu là dòng đáp án.
- “Đáp án: B. Cao nguyên” chỉ chấm B (trước đây thành A, B, C).
- Đề đã lưu sai không tự sửa: cần mở chỉnh sửa hoặc nhập lại. `sw.js` shell-96.

## 2027-01-01 (đợt 81) — Mục lục góc dưới trái
- `index.html`: màn hình hẹp, mục lục là nút góc dưới trái, bấm để mở. `sw.js` shell-95.

## 2027-01-01 (đợt 80) — Mục lục cột trái
- `index.html`: mục lục cột trái dính theo kiểu trang điều khoản, bỏ lưới mục lục và nút nổi. `sw.js` shell-94.

## 2027-01-01 (đợt 79) — Chữ hoa, mục lục lớn, tiếng Anh
- `index.html`: chữ in hoa, mục lục dạng lưới, lưới thẻ đều, nút English/Tiếng Việt. `sw.js` shell-93.

## 2027-01-01 (đợt 78) — Ảnh nền và hiệu ứng chữ
- `index.html`: ảnh nền Thần Mộc, chữ chuyển màu, đom đóm, thẻ hiện dần. `sw.js` shell-92.

## 2027-01-01 (đợt 77) — Dàn lại trang giới thiệu
- `index.html`: đủ nội dung, có mục lục, bỏ khung giả và hiệu ứng nền. `sw.js` shell-91.

## 2026-12-31 (đợt 76) — Trang giới thiệu
- `index.html` thay bằng đúng bản thiết kế gốc (đủ mục, đúng màu). Nút mở app trỏ `app.html`, điều khoản trỏ `dieu-khoan.html`. `sw.js` shell-90.

## 2026-12-31 (đợt 75) — Nhận thưởng bảng xếp hạng
- App đang mở mà máy khác chốt mùa thì tự nhận ngay (trước đây đợi mở lại app, điểm mùa mới có thể mất).
- Đã nhận rồi thì chỉ đọc 1 bảng thưởng thay vì 3. Đổi chữ nút ở popup. `sw.js` shell-89. CHƯA thử Firebase thật.

## 2026-12-31 (đợt 74) — Bật lại công tắc thông báo đẩy
- Công tắc “Thông báo đẩy ra thiết bị” trở lại (trước đây cố ý tắt). Chỉ đăng ký thiết bị; tự gửi khi thích/theo dõi vẫn cần máy chủ. `sw.js` shell-88.
- CHƯA thử gửi thật.

## 2026-12-31 (đợt 73) — Link thông báo đẩy mở đúng màn
- `app.html?open=notifications` từng rơi về trang chủ; nay đợi vào trang chủ rồi mở Thông báo. `sw.js` shell-87.

## 2026-12-31 (đợt 72) — Xoá tài khoản khi chưa có Cloud Function
- Đăng nhập quá 4 phút: yêu cầu đăng nhập lại TRƯỚC khi xoá bất cứ gì.
- Xoá thêm `private` (Gemini key), `devices`, `friendRequests`, `guildInvites`, `publicPrefs`; báo rõ hồ sơ còn lại. `sw.js` shell-86.
- CHƯA thử Firebase thật.

## 2026-12-31 (đợt 71) — Xoá tài khoản dọn đủ thông báo; mở đúng tab thông báo
- Đường xoá dự phòng xin 400 mục/lượt nên thông báo không bị xoá (Rules cho 100). Nay xoá theo đợt 100.
- Màn Thông báo mở tab “Của bạn” khi có tin chưa đọc, còn lại như cũ. `sw.js` shell-85. CHƯA thử Firebase thật.

## 2026-12-31 (đợt 70) — Sửa “Đọc hết” thông báo; đăng ký bằng tên chặn trùng
- “Đọc hết” xin 450 mục trong khi Rules chỉ cho 100 nên bị từ chối; nay đọc theo đợt 100. Không cần deploy Rules.
- Đăng ký tên + mật khẩu: tên đã có người đổi sang thì báo trùng. `sw.js` shell-84. CHƯA thử Firebase thật.

## 2026-12-31 (đợt 69) — Đăng ký email thật tránh trùng đạo hiệu
- Hỏi máy chủ trước khi đặt đạo hiệu mặc định (tối đa 800ms, lỗi thì như cũ). Không đổi dữ liệu cũ/Rules. `sw.js` shell-83.
- CHƯA thử đăng ký trên Firebase thật.

## 2026-12-31 (đợt 68) — Không còn tải hồ sơ của mọi người khi chỉ vào học
- Trước đây mở app là tải toàn bộ collection `users`. Nay chỉ tải khi mở: Bảng Xếp Hạng, Tông Môn, Cộng Đồng, Hộp Thư, Thông Báo,
  xem hồ sơ người khác, Đạo Hữu Bảng, hoặc khi hỏi đạo hiệu tài khoản mới. Rời các màn đó 2 phút thì ngừng nghe (`src/lib/lazyListener.js`).
  Màn mới nào dùng `core.allUsers` phải khai vào `USER_LIST_SCREENS`.
- Đổi giao diện: khung Top 5 sau bài học thành nút "Xem Top 5 mùa này". Muốn tự hiện lại thì thêm `'RESULT'` vào `USER_LIST_SCREENS` (tốn lượt đọc như cũ).
- Màn đang chờ dữ liệu hiện "Đang tải" thay vì báo "không tìm thấy" / "đã quy ẩn".
- Cấp Thẻ Vô Cực chỉ chép sang `users` khi đổi cấp. `sw.js` shell-82.
- Đã thử trên Chromium với Firebase giả (203 hồ sơ): trang chủ tải 1. CHƯA thử Firebase thật, chưa đo hoá đơn thật.

## 2026-12-30 (đợt 67) — Học rồi không còn bị báo mất chuỗi; kết bạn/mời Tông môn; siết Firestore Rules
**Cần deploy cả `firestore.rules` lẫn app.** Rules mới CHƯA chạy trên Emulator (chỉ kiểm cú pháp).
- Chuỗi: trước đây chỉ quiz đúng ≥1 câu hoặc mở app đủ 5 phút mới được tính. Nay ôn flashcard, video, Lật Thẻ, Fox Runner, ải ôn video tính ngay.
- `firestore.rules` thiếu nhánh `friendRequests`/`friends`/`guildInvites` mà app đang dùng: đã thêm (chép từ bản hardened).
- Công Trạng Tông môn đổi được ra Linh Thạch nhưng ai cũng đặt tuỳ ý: đã giới hạn (tạo mới = 0; học ≤300/lượt; chốt mùa; Bang Chủ chỉ được chi).
  Giới hạn còn lại: thành viên vẫn có thể ghi lặp nhiều lần ≤300 (muốn chặn hẳn phải chấm ở máy chủ).
- Thưởng mùa do máy khách lập bảng: chỉ nhận được tối đa 3000 Linh Thạch + 80 Danh Vọng.
- Người lạ không còn ghi đè `requests`/`friends` hay gỡ `guild` của người khác (chỉ Bang Chủ của tông đó).
- Bảng xếp hạng (`useLeaderboard.js`) dùng `firestore` mà quên import: đã thêm.
- Chấp nhận lời mời Tông môn xong thì xoá chiếu thư. `sw.js` shell-81.

## 2026-12-28 (đợt 66) — Thẻ Vô Cực: lên cấp nhanh gấp 3, mở là hiện ngay
- XP từ mọi nguồn và hạn mức ngày ×3 (`XP_BOOST` trong `src/lib/passXp.js`; đổi số này để chỉnh). Vẫn 100 XP = 1 cấp, XP đã có giữ nguyên,
  mỗi lần ghi vẫn ≤120 nên KHÔNG đổi Firestore Rules. Thần Mộc vẫn tính theo XP gốc (nhịp cây không đổi).
- Mở Thẻ: trước phải chờ đọc máy chủ; nay hiện bản đã nhớ trên máy rồi cập nhật sau; chưa có bản nhớ thì đọc sẵn 3 giây sau khi vào app.
- `sw.js` shell-71. Đã thử trên Chromium với Firebase giả; CHƯA thử Firebase thật.

## 2026-12-28 (đợt 65) — Ngữ pháp ẩn/hiện cho Bí Tịch tiếng Anh
- Tạo Bí Tịch (dán chữ, TXT, DOCX, bộ từ ở AI Sư Phụ) có câu tiếng Anh: AI (Gemini) thêm cho mỗi câu `gram: { s, vd }`
  (`src/lib/quizGrammar.js`). Chỉ câu nhận là tiếng Anh mới được gửi đi; 20 câu mỗi lần gọi, tối đa 2 lần cùng lúc.
- Lúc làm bài: khung "Cấu trúc ngữ pháp" nằm trên câu hỏi, bấm để ẩn/hiện, máy nhớ lựa chọn. Câu mà đáp án là chính từ đang học chỉ hiện sau khi trả lời.
- Bí Tịch cũ: nút "Thêm ngữ pháp (AI)" ở Tàng Kinh Các. AI lỗi thì dữ liệu giữ nguyên, bấm lại để làm tiếp.
- Cần API Key Gemini. Sửa nội dung một câu thì ngữ pháp của câu đó bị bỏ. Không đổi Firestore Rules.
- `sw.js` shell-70. Đã thử trên Chromium với AI và Firebase giả; CHƯA thử với Gemini và Firebase thật.

## 2026-12-27 (đợt 64) — Bỏ đăng nhập Microsoft, đăng nhập nhanh hơn trên điện thoại
- Bỏ nút Microsoft ở màn đăng nhập và ở Hồ sơ → Bảo mật; sửa chữ ở trang giới thiệu và Điều khoản.
  Tài khoản chỉ từng đăng nhập bằng Microsoft sẽ không còn nút để vào: kiểm tra ở Firebase Console → Authentication → Users.
- Điện thoại/Safari: khung đăng nhập Google/X/Yahoo không còn chặn lúc mở app, được nạp ngầm; ba nút đó khoá tạm tới khi khung sẵn sàng
  (`src/config/popupHelper.js`, dùng thuộc tính nội bộ của Firebase compat 10.7.1 — nâng bản Firebase thì phải kiểm lại).
- Kết nối sớm tới máy chủ đăng nhập và Firestore.
- Service worker: `shell-69`.

## 2026-12-27 (đợt 63) — Hồ sơ người khác bị bóp cột · nút thích Cộng đồng
- Hồ sơ người khác từ 900px: luật tablet ép thẻ 460px đè lên bố cục 2 cột (cột phải còn ~46px). Nay 460px chỉ áp dụng 768–899px.
- Thẻ hồ sơ cao hơn màn hình: cuộn được (trước không tới được "Kết Giao"/"Đóng lại").
- Thích bài: tim đổi ngay, ghi ở nền; bị từ chối thì trả lại; đã thích từ máy khác thì giữ tim, không báo lỗi.
- `sw.js` shell-68. Đã thử trên Chromium với Firebase giả; CHƯA thử Firebase thật.

## 2026-12-27 (đợt 62) — Nút "Tải lại mục này"
- Nút 🔄 trên thanh trên cùng (màn hẹp dưới 410px: nằm trong menu ☰): dựng lại riêng màn đang mở, không tải lại trang.
- Giữ tab con ở Sư Phụ và Cộng Đồng; ở Học Qua Video thì gắn lại trình phát. Ẩn khi đang sửa đề, ở màn kết quả; lúc làm bài không có thanh trên.
- Không tải lại mã mới của app: sau khi deploy bản mới vẫn cần tải lại cả trang.
- `sw.js` shell-67. Đã thử trên Chromium với Firebase giả; CHƯA thử với Firebase thật và YouTube thật.

## 2026-12-27 (đợt 61) — Câu Đúng/Sai mất đoạn thông tin
- Lỗi: khi nhập đề (DOCX, TXT, dán văn bản) chỉ dòng đầu của đề được giữ; đoạn thông tin dưới "Đọc đoạn thông tin sau:" bị bỏ.
- Nay: các dòng trước phương án/đáp án đầu tiên đều thuộc đề; đoạn có dấu "?" không bị tách thành câu mới.
- Bí Tịch đã tạo trước đó không tự khôi phục: cần nhập lại tệp đề.
- `sw.js` shell-66. CHƯA thử trên trình duyệt và Firebase thật.

## 2026-12-27 (đợt 60) — Khoá bộ thẻ theo courseId/lessonId
- Lỗi của đợt 59: gom theo tên sách (trùng tên là nhập chung); Ải gộp nhiều bài chỉ tính vào bài đầu; từ trùng chỉ nằm ở một bài; bấm lưu có thể chuyển từ khỏi bài khác.
- Nay: khoá bộ = `courseId/lessonId` (`src/lib/lessonDecks.js`); thẻ có thêm `in[]` để nằm ở nhiều bài; bản đồng bộ cộng dồn `in[]`.
- Ải gộp cũ không lưu từ nào thuộc bài nào: tạo bộ "Bài a-b". Giáo trình chữ thiếu số bài hoặc đánh số lại: chia theo ngày.
- Từ đã bị đợt 59 chuyển khỏi bộ nằm ngoài lộ trình thì không tự khôi phục được.
- Chưa sửa: AI đọc sách loại mục không xác định được số bài; hai phần trong cùng một PDF cùng đánh số từ Bài 1 bị gộp ở bước đọc.
- `firestore.rules` không đổi. `sw.js` shell-65. CHƯA thử trên trình duyệt và Firebase thật.

## 2026-12-27 (đợt 59) — Từ vựng giáo trình chia theo từng bài (AI Sư Phụ)
- Trước: tạo Đạo Lộ từ giáo trình chỉ sinh 1 bộ thẻ gộp cả sách.
- Nay: mỗi bài một bộ, gom chung nhóm theo tên sách (các phần "Phần 1/2, 2/2" chung nhóm). Giáo trình chữ không có số bài thì chia theo ngày.
- Thêm nút "Chia từ vựng theo bài sang AI Sư Phụ" ở Đạo Đồ cho lộ trình đã có; chuyển thẻ từ bộ gộp cũ sang, giữ tiến độ. Nút "Lưu từ vựng ngày này" lưu vào đúng bộ của bài.
- Giới hạn: một từ chỉ nằm ở bài đầu tiên gặp nó; từ chưa có nghĩa chưa thành thẻ; Ải gộp nhiều bài tính vào bài đầu.
- `firestore.rules` không đổi. `sw.js` shell-64. CHƯA thử trên trình duyệt và Firebase thật.

## 2026-12-27 (đợt 58) — Giao diện máy tính, bảng màu dịu mắt, chuỗi ngày, sửa lỗi

### Máy tính bảng và máy tính (bố cục điện thoại giữ nguyên)
- Từ 1024px (cao từ 560px): thanh điều hướng bên trái (ẩn khi đang làm bài), thư viện và cửa hàng nhiều cột, hồ sơ và cá nhân hóa chia 2 cột, đáp án trắc nghiệm 2 cột.
- Từ 768px: nút điều hướng, bài đăng, vật phẩm, mục cá nhân hóa xếp 2 cột.
- Đang sửa Bí Tịch mà bấm sang mục khác: lưu trước rồi mới chuyển; lưu lỗi thì ở lại.

### Bảng màu "Dịu mắt" (mặc định)
- `css/calm.css` do `tools/palette.mjs` sinh khi build. Đổi lại màu đen–vàng cũ: Cá nhân hóa → Giao diện → Bảng màu.
- Chế độ Sáng (cả bảng màu cũ): sửa chữ chìm trên nền màu còn tối. Luật sinh bởi `tools/gen-light-theme.py`; chạy lại script không còn làm mất luật "Giảm hiệu ứng chuyển động".

### Chuỗi ngày
- Đồng bộ: chuỗi ngắn nhưng mới hơn trên máy đè mất chuỗi dài trên máy chủ (AI Sư Phụ, Thần Mộc) → gộp theo các ngày liên tiếp.
- Mở app 5 phút không còn tự khôi phục chuỗi đang chờ "học 1 Ải".
- Máy chủ từ chối ghi: trước đây im lặng và thử lại mỗi 5 giây → nay báo một lần mỗi ngày.
- Chuỗi đã đứt không còn hiện số cũ; hồ sơ ghi rõ hôm nay cần làm gì.
- CÒN TỒN TẠI: trạng thái "học 1 Ải để khôi phục" chưa có hạn (cần sửa `firestore.rules` và triển khai; chưa làm).

### Sửa lỗi khác
- API Key Gemini và thiết lập cá nhân không còn dùng chung giữa các tài khoản trên cùng trình duyệt.
- Câu điền số đọc được đơn vị và phân số, không còn chấm đúng khi chỉ trùng phần số đầu. Câu 2 lựa chọn: sai 1 lần là chốt.
- Phản hồi AI đến muộn không còn dán sang câu khác.
- Nhận thưởng khi mất mạng: hỏi thử lại (cùng mã, không cộng hai lần). Bấm đúp ở cửa hàng không chạy hai lần.
- Sao chép mã: trình duyệt chặn thì hiện mã để chép tay. Màn không tải được có thêm nút tải lại.

### Kiểm tra
- `node tools/run-tests.mjs all` pass (45 + 574 + 66); `build.mjs --check` và `check-globals` pass; bấm thử tự động 177 cảnh không lỗi JS.
- Chỉ thử trên Chromium với Firebase GIẢ. CHƯA thử: Firebase thật, Firestore Rules (không có emulator), điện thoại/máy tính thật, tính năng AI bằng Key thật.
- `firestore.rules` không đổi. `sw.js` shell-63.

## 2026-12-24 (đợt 57) — Nhận thưởng mùa BXH
- Lỗi: khi mùa hết hạn, `claimSeason` bị gọi mỗi giây, chồng với nút bấm tay; mùa cá nhân và tông môn dùng chung một bộ hãm.
- Sửa: tối đa 1 lần/20 giây, gộp các lượt nhận đang chạy, đọc song song, quá 8 giây báo đã ghi nhận, máy khác nhận trước thì báo "đã nhận".
- `firestore.rules` không đổi. `sw.js` shell-62. Chưa thử trên Firestore thật.

## 2026-12-23 (đợt 56) — Thần Mộc: đồng bộ nhiều thiết bị
- Lỗi cũ: ghi đè cả cây theo giờ máy (`t`), có thể mất tiến độ hoặc mất cây khi bấm nhận hạt trên máy mới.
- Nay: transaction đọc-gộp-ghi (`syncTree`, `mergeTree`), đẩy sau 3 giây và khi có mạng lại. `firestore.rules` không đổi. `sw.js` shell-61.
- Lần đầu sau khi cập nhật (chưa có mốc chung), hai cây lệch nhau thì giữ cây phát triển hơn.
- Đã thử bằng máy chủ giả trong test; CHƯA thử trên Firestore thật với hai thiết bị.

## 2026-12-23 (đợt 55) — Thần Mộc: UI/UX điện thoại và laptop
- Nút bấm cao tối thiểu 40px, chữ nhỏ nhất 11px; thẻ thuốc có thông báo tại chỗ; thiếu xu vẫn bấm được để biết còn thiếu bao nhiêu.
- Laptop (rộng trên 900px, cao từ 620px): cột cây dính khi cuộn.
- Phạm vi: chỉ tab Thần Mộc; đo trên Chromium giả lập 1366x768, 390x844, 360x640. `sw.js` shell-60.

## 2026-12-23 (đợt 54) — Thần Mộc: tối ưu hiệu ứng
- Đom đóm 16 → 8, bụi sáng 4 → 2 lớp (giữ nguyên số chấm), lớp trời vẽ chung với nền.
- Đo trên Chromium không GPU, khổ 390px, cây giai đoạn 5: khoảng 36–37 → 14 ms mỗi giây. Chưa đo trên điện thoại thật. `sw.js` shell-59.

## 2026-12-23 (đợt 53) — Gói npm và dung lượng ảnh
- Công cụ phát triển: vite 6.4, firebase 12, firebase-tools 16, @firebase/rules-unit-testing 5. `npm audit`: 27 → 12 (nghiêm trọng 2 → 0). Phần còn lại chỉ sửa được bằng bản yêu cầu Node 24 hoặc hạ cấp. Thư viện sản phẩm (`--omit=dev`): 0.
- CHƯA chạy `test:rules` và emulator sau khi nâng cấp (môi trường làm việc không tải được emulator): cần chạy `npm ci && npm run test:rules`.
- Nén 5 ảnh PNG trong `icons/` (256 màu): khoảng 1,66 MB → 0,53 MB. `sw.js` shell-58.

## 2026-12-23 (đợt 52) — Sổ Lá Thành Ngữ, bầu trời theo giờ
- Thần Mộc: 31 thành ngữ, số lá mở = số ngày sinh trưởng (không lưu thêm dữ liệu). Nút 🔊 dùng giọng đọc sẵn có của app.
- Lớp trời theo giờ Việt Nam (chỉ trang trí, cập nhật khi màn hình vẽ lại). `sw.js` shell-57.
- Thành ngữ, pinyin và bản dịch do AI soạn; nên có người biết tiếng Trung soát lại.

## 2026-12-23 (đợt 51) — Thuốc nuôi cây, tiếng Anh, chỉ mục cơ sở dữ liệu
- Thần Mộc: 3 loại thuốc (Sinh Trưởng +20; Tăng Tốc x2 cho 60 điểm học tiếp theo; Tiến Hóa bù ≤40% điểm thiếu), mua bằng Túi xu (3 lọ/ngày) hoặc rơi khi thu hoạch. Không thuốc nào bỏ qua số ngày học.
- Thêm bụi sáng quanh cây (`.tm-glit`). Thử trên Chromium không GPU: thời gian vẽ tăng từ ~14 lên ~29 ms/giây ở cảnh nhiều lớp; chưa đo trên máy thật.
- Tiếng Anh: nhãn Thần Mộc ở Bảng điều khiển/Khu Game/tiêu đề tab, và mục cập nhật app của Thần Mộc (`titleEn`/`itemsEn`). Các mục cập nhật cũ khác vẫn chỉ có tiếng Việt.
- Firestore: `firestore.indexes.json` tắt chỉ mục đơn trường cho `users.library`, `videoNotes`, `examPath`, `examPathSaves`, `thanMoc` (không truy vấn nào dùng). Triển khai: `firebase deploy --only firestore:indexes`.
- Data Connect (PostgreSQL, thử nghiệm): thêm chỉ mục ghép `(level, hanzi)` cho `hsk_vocab`. Triển khai: `firebase deploy --only dataconnect`.
- `firestore.rules` không đổi. `sw.js` shell-56.

## 2026-12-22 (đợt 50) — Vân gỗ mới
- Bỏ vạch vàng đứt đoạn, thay bằng thớ gỗ liền uốn nhẹ. `sw.js` shell-55.

## 2026-12-22 (đợt 49) — Rễ liền thân
- Thay 3 nét rễ rời bằng rễ loe liền từ thân (giai đoạn 3–5). `sw.js` shell-54.

## 2026-12-22 (đợt 48) — Nhiều cành, liền mạch hơn
- Thêm cành từ thân tới từng cụm lá và nhiều nhánh nhỏ (giai đoạn 3–5). `sw.js` shell-53.

## 2026-12-22 (đợt 47) — Canh cây giữa vòng tròn nền
- Dịch cây sang phải và lên một chút; nền không còn trôi. `sw.js` shell-52.

## 2026-12-22 (đợt 46) — Cây đung đưa, phát sáng rõ hơn
- Tăng biên độ đung đưa, hào quang, lấp lánh; làm nhạt khối nền nâu giữa tán. `sw.js` shell-51. Chưa đo độ mượt.

## 2026-12-22 (đợt 45) — Âm bấm giống WebAudio
- `click` và 8 âm bấm sinh lại theo công thức WebAudio (`tools/gen-ui-audio.py`). `sw.js` shell-49.

## 2026-12-22 (đợt 44) — Âm bấm
- Thêm 8 tệp âm bấm (`tools/gen-ui-audio.py`); âm bấm mặc định phát bằng AudioBuffer để giảm trễ. `sw.js` shell-48. Chưa nghe thử trên máy thật.

## 2026-12-22 (đợt 43) — Tệp nhạc nền Thần Mộc
- `audio/thanmoc/than_moc.mp3` (48 s, lặp) sinh bằng `tools/gen-bgm.py`; lỗi tải thì dùng WebAudio như cũ. `sw.js` shell-47.

## 2026-12-22 (đợt 42) — Thần Mộc: giảm tải vẽ
- Điện thoại dùng ít lá hơn (~20%, lá to hơn chút); bỏ lớp làm mờ Gaussian; chỉ viền lá dải ngoài. `sw.js` shell-46. Chưa đo trên máy thật.

## 2026-12-22 (đợt 41) — Thần Mộc: lá li ti, lấp lánh quanh tán
- Lá giai đoạn 3–5 còn khoảng 60% cỡ cũ, số lá x1,9; lá mầm non nhỏ lại. Sao lấp lánh nhiều hơn (x3), bao quanh tán. `sw.js` shell-45. Chưa đo lại hiệu năng.

## 2026-12-22 (đợt 40) — Tối ưu cây Thần Mộc + làm lại lá cho giống ảnh gốc
- **Làm lại lá và tán** (`TreeSvg.jsx`, theo ảnh cây vàng của chủ dự án; lá cũ to, phẳng, thưa như kẹo): lá nhỏ hình trái xoan nhọn, dày gấp ~2,6 lần (giai đoạn 5 khoảng 1.100 lá), hướng lá thuận theo chiều tán; **tô theo độ cao** (trên sáng – dưới tối, bảng màu tự nội suy 5 sắc độ) nên tán có khối; viền lá sáng ở dải ngoài + vầng sáng mờ phía sau; tán xếp thành các "tầng" dẹt (thêm 2 tầng ở giai đoạn 5, tầng giai đoạn 4 dẹt hơn) thay vì một khối cầu; thân dày hơn, xoắn nhiều hơn, màu gỗ tối với vân vàng phát sáng thay cho vạch giữa thân. Bảng màu Ngũ Sắc vẫn theo góc tán nhưng có sắc độ sáng/tối. Dữ liệu SVG của cây giai đoạn 5 ~120 KB (vẽ một lần).
- **Đo trước/sau** (Chromium headless, cây giai đoạn 5, đo thời gian xử lý luồng chính qua CDP `Performance.getMetrics`, 5 giây/lần): **~333 → ~16 ms/giây (−95%)**; giai đoạn 3: ~256 → ~15 ms/giây. Vẫn 60 fps. Số đo từ máy chủ không GPU, chỉ để so sánh tương đối; chưa đo trên điện thoại thật.
- **Cảnh chính vẽ nhiều lớp `<svg>`** (`TreeSvg.jsx`): hào quang, tia sáng + vòng, thân + lá trong, lá giữa, lá ngoài, dây treo và 3 nhóm lấp lánh mỗi cái một lớp; hiệu ứng chỉ đổi `transform`/`opacity` trên cả lớp nên trình duyệt ghép bằng GPU, không phải vẽ lại cả tán lá mỗi khung hình (trước đây ~38 ngôi sao + 9 dây + 3 dải lá + vòng quay đều ép vẽ lại SVG ở 60 fps). Hình dạng, màu, vị trí lá giữ nguyên (cùng bộ số ngẫu nhiên).
- **Bỏ `filter: drop-shadow` trên SVG đang đung đưa** (bắt vẽ lại mỗi khung hình); bóng đã có sẵn trong nền đất. Nút TIẾN HÓA/THU HOẠCH "sẵn sàng" nhấp nháy bằng `opacity` của lớp phát sáng thay vì animate `box-shadow`.
- **Lịch trình 5 giai đoạn**: cây ở ô giai đoạn hiện tại không còn chạy hiệu ứng (trước đây là cây động thứ hai trùng với cảnh chính). `TreeSvg` bọc `React.memo`.
- **Tự tạm dừng**: cuộn cảnh ra khỏi màn hình hoặc ẩn tab thì mọi hiệu ứng dừng (`.tm-paused`, dùng IntersectionObserver, không render lại).
- **Chế độ nhẹ** (máy ≤2 nhân CPU hoặc ≤2 GB RAM, Tiết kiệm dữ liệu): chỉ còn cả cây đung đưa nhẹ, bỏ hiệu ứng bên trong tán; vẫn có đom đóm/nền trôi. Vẫn tôn trọng "giảm chuyển động".
- **Nhạc nền** (`treeAmbience.js`): danh sách nốt/hẹn giờ đổi sang `Set` và tự gỡ khi nốt kết thúc — trước đây mảng `nodes`/`timers` phình mãi khi để tab mở lâu (rò bộ nhớ chậm); kiểm tra âm lượng 1 s → 2 s/lần.
- Đánh đổi: lớp GPU xoay/dịch ảnh đã vẽ nên cạnh lá hơi mềm khi chuyển động (biên độ ≤1°); sao lấp lánh nay theo 3 nhóm (không còn từng ngôi sao nhấp nháy riêng); vệt vàng chạy dọc thân (`tm-flow`) chỉ còn ở chế độ 1 SVG. Tốn thêm vài MB bộ nhớ hiển thị cho các lớp (khoảng 9 lớp), máy yếu tự về chế độ nhẹ.
- Kiểm thử: thêm test cho cấu trúc nhiều lớp (không filter trên lớp chuyển động, memo, tạm dừng, nhạc không rò); root 43, frontend 537, functions 66 pass; `build.mjs --check` PASS. `sw.js` VERSION `tkbc-v16-shell-44`.

## 2026-12-22 (đợt 39) — THẦN MỘC · Mầm Sinh Trưởng (cây lớn theo việc học thật)
- **Tính năng mới** (`src/features/tree/`: `treeModel.js`, `treeStore.js`, `TreeSvg.jsx`, `ThanMocTab.jsx`, `treeAmbience.js`): tab "🌳 Thần Mộc" trong Khu Game + nút ở Bảng điều khiển. Nhận hạt giống → 5 giai đoạn (Hạt giống → Chồi non → Cây con → Trưởng thành → Thần Mộc), mỗi giai đoạn cần **đủ cả số ngày học lẫn điểm sinh trưởng** (0/0, 3 ngày/40, 8/150, 15/400, 31/1000).
- **Chỉ học thật mới lớn**: cây chỉ nghe sự kiện `tkbc:pass-xp` (quiz, ôn thẻ SRS, tra từ, video, ghép cặp, Fox Runner — đã có trần ngày của Thẻ Vô Cực). Đăng nhập, mở app, để máy treo đều **không** cộng điểm; không có bộ đếm giờ nào cộng điểm. "Ngày sinh trưởng" = ngày đạt ≥10 điểm từ việc học thật; bỏ lỡ một ngày thì chuỗi Ánh sáng về 0. Nhiệm vụ nhận thưởng (`quest`) và thu hoạch (`tree`) không được tính để khỏi cộng trùng/vòng lặp.
- **5 chức năng**: 💧 Tưới nước (quiz/video/ghép = 1 giọt, 10 lượt ôn thẻ = 1 giọt, tối đa 6 giọt/ngày, bình chứa 10, mỗi lần tưới +8 điểm); ☀️ Ánh sáng (chuỗi ngày học ×1.1 / ×1.2 / ×1.3 / ×1.5); 🍃 Lá ánh kim (6 bảng màu mở theo cấp: Ngọc Bích, Kim Quang, Thiên Thanh, Tử Hoàng Hôn, Anh Đào, Ngũ Sắc); 💎 Tiến hóa (nút bấm, mỗi lần một bậc khi đủ điều kiện); 🎁 Thu hoạch (mỗi ngày 1 lần sau khi đủ ngày sinh trưởng, từ giai đoạn 2: Điểm Thẻ Vô Cực + xu + Bùa May Mắn/Tha Lỗi, qua `studyXp('tree')` mới và `grantWallet` mới trong `studyPassDirect.js`).
- **Hình ảnh**: cây vẽ bằng SVG thủ tục (không tệp ảnh cây), tán lá đung đưa, hào quang thở, đom đóm, lấp lánh, mặt trăng/ánh sáng trôi; nền cảnh là `icons/thanmoc-scene.webp` (từ ảnh chủ dự án cung cấp). Tôn trọng `prefers-reduced-motion`.
- **Âm thanh nền** (`treeAmbience.js`): nhạc nền dịu tự tổng hợp bằng WebAudio (hợp âm pad, chuông ngũ cung ngẫu nhiên, gió), **chỉ phát trong tab Thần Mộc** (không đụng quyết định bỏ nhạc nền toàn app ở đợt 32), có nút 🎵 bật/tắt nhớ trong `localStorage` (`tkbc_tree_bgm_v1`), tuân theo công tắc/âm lượng hiệu ứng, dừng khi rời tab hoặc ẩn trang.
- **Lưu trữ**: `users/{uid}.thanMoc` (trường thường, chủ tài khoản tự ghi như `passLevel`) + bản nhớ máy `tkbc_tree_v1_<uid>`; ghi Firestore trễ 12 giây và xả khi ẩn trang. **Không đổi `firestore.rules`.**
- **Kiểm thử**: thêm 19 test (`src/features/tree/*.test.mjs`: mô hình, kho dữ liệu, nối dây, không tăng điểm theo giờ/đăng nhập, `firestore.rules` không chứa `thanMoc`). `node tools/run-tests.mjs`: root 43, frontend 536, functions 66 đều pass; `node tools/build.mjs --check` và `tools/check-globals.cjs` OK. Đã chụp màn hình thật bằng Chromium (máy tính + 390 px) cho các giai đoạn, không lỗi console.
- **Giấy phép / pháp lý**: `LICENSE` (+ `docs/LICENSE`) cập nhật ngày 22/12/2026 nêu rõ mã, hình vẽ thủ tục và âm thanh tự sinh của Thần Mộc thuộc ARR; ảnh cảnh do chủ dự án tạo bằng AI (theo lời chủ dự án) ghi riêng là "chưa xác minh quyền sở hữu". Cập nhật `docs/legal/LICENSE_AND_ASSETS.md` và `AUTHORSHIP_LOG.md` (M15). `sw.js` VERSION `tkbc-v16-shell-43`.
- Giới hạn đã biết: đồng bộ giữa nhiều máy theo "bản mới hơn thắng" (hai máy cùng học offline thì bên cũ có thể mất một ít điểm); phần thưởng hiện chỉ là Điểm Thẻ Vô Cực + xu/bùa của khu game (vật phẩm khác như Linh Thạch cần sửa Rules); chưa nghe được nhạc bằng tai thật trong môi trường này (chỉ kiểm bằng lint/test) — bạn nghe thử và báo nếu cần chỉnh; trình duyệt có thể chờ lần chạm đầu rồi mới phát nhạc; hai ảnh cảnh/timeline do AI tạo từ prompt của chủ dự án: chưa ghi công cụ + điều khoản, quyền bảo hộ ảnh AI chưa xác minh — cần bổ sung vào `AUTHORSHIP_LOG.md`.

## 2026-12-21 (đợt 38) — Rà soát & tối ưu ngôn ngữ (Việt/Anh)
- **Quét bằng trình duyệt thật** (`tools/scan-untranslated.mjs` mới + `tools/smoke/scan-untranslated.eval.js`, `tools/smoke/shot.mjs`): mở 18 màn chính (cả Cửa Hàng, Tông Môn, Cá nhân hóa, trình tạo Quiz) ở chế độ English và liệt kê chữ Việt còn sót hoặc dịch nửa vời. Trước: ~297 chuỗi (kể cả kiểu lai như "TRAINING CHI LỘ", "FELLOW CULTIVATOR BẢNG", "Chuỗi training:", "Mastered (đã thuộc):"). Sau: 0 chuỗi sót ở 18 màn.
- **Từ điển** (`js/lang-dict.js`): +370 mục cả chuỗi (gồm tên/mô tả toàn bộ vật phẩm Cửa Hàng, cảnh giới, Tông Môn) và 9 thuật ngữ rời (Chi Lộ, Sư Phụ, Đại Đạo Ôn Tập, Bùa May Mắn/Tha Lỗi, Túi xu, Tàng Kinh Các, Đạo Lộ). Phủ Thẻ Vô Cực (nhiệm vụ ngày/tuần, quà, mùa), AI Sư Phụ (4 nhóm tab, thống kê, gợi ý), Bảng xếp hạng, Tu Luyện Chi Lộ, Học qua video, Thông báo/Hòm thư, Khu Game, ô nhập và nhãn trợ năng (`aria-label`, `placeholder`, `title`).
- **Sửa lỗi hiển thị chữ** (`js/boot.js` → `caseLike`): bản dịch của chuỗi bắt đầu bằng emoji (vd "🌱 Chưa có thẻ…") bị ép toàn chữ thường vì xét ký tự đầu là emoji; nay xét chữ cái đầu tiên.
- **Trạng thái đồng bộ** (`SuPhuHub.jsx`): "Đang lưu… / Đã đồng bộ hh:mm / Chờ mạng / Chưa đồng bộ" nay bọc `T(vi, en)` (chuỗi động có giờ không dịch được qua từ điển).
- **`sw.js`**: VERSION `tkbc-v16-shell-42` để máy đã cài tải lại từ điển và `boot.js` mới.
- **Chống tái phát** (`src/lib/langDict.test.mjs`): mục từ điển đủ [Việt, Anh], bản Anh không lẫn dấu Việt, không thêm khoá trùng mâu thuẫn. Muốn quét lại sau khi thêm màn/chữ mới: `node tools/scan-untranslated.mjs`.
- Phạm vi: bản dịch Anh viết tay theo ngữ cảnh học tập, chưa qua người bản ngữ duyệt; chỉ quét 18 màn chính ở trạng thái dữ liệu mẫu (chưa có thẻ/bài), các màn sâu hơn (Hồ sơ, Quiz đang làm, Bí Tịch đang sửa, Nhập docx…) có thể còn chuỗi sót.

## 2026-12-20 (đợt 37) — Cân độ to âm thanh theo số đo thật, nâng tương phản vài nút màu
- **Cân độ to âm thanh** (`audio.js` → `SFX_TRIM`, `tools/measure-sfx.mjs` mới, `sfxTrim.test.mjs`): đo từng âm bằng OfflineAudioContext (RMS cửa sổ 400 ms) thấy độ to giữa các âm chênh ~30 dB (âm giao diện) và ~25 dB (hiệu ứng): tiếng gõ phím/tick/chạm gần như không nghe thấy, còn GONG/LEVELUP/REWARD to gấp hàng chục lần. Mỗi khoá nay có hệ số nhân riêng: dải chênh còn ~17 dB (giao diện) / ~15 dB (sự kiện), hiệu ứng lớn trung vị cao hơn giao diện ~8 dB, đỉnh cao nhất 0,25 FS (không vỡ tiếng). Đo trên bộ âm mặc định; bộ âm mua riêng giữ nguyên tương quan. Chạy lại bảng: `node tools/measure-sfx.mjs`.
- **Tương phản màu** (quét bằng trình duyệt thật + so bảng màu Tailwind): chữ trắng trên nền emerald-600 / cyan-600 (3,7:1) đổi nền sang emerald-700 / cyan-700 (≥5,4:1), chữ đen trên nền purple-600 (3,9:1) đổi nền sang purple-500; tổng 15 chỗ nút trong `SuPhuHub`, `ResearchDashboard`, `DocxImportPreview`, `ClickableSentence`, `VideoLearnScreen`... Chữ xám phụ đã đạt chuẩn từ các đợt trước nên không đổi.
- Chưa nghe được bằng tai thật trong môi trường này: số đo chỉ đảm bảo độ to đều nhau, còn "hay hay không" cần bạn nghe thử; nếu muốn một nhóm âm to/nhỏ hơn thì chỉnh hệ số trong `SFX_TRIM`.

## 2026-12-20 (đợt 36) — Hồ sơ có Thành tích, huy hiệu Thẻ Vô Cực công khai, gợi ý khi Rules chưa deploy
- **Khung "Thành tích" trong hồ sơ** (`ProfileAchievements.jsx` mới, `ViewProfileScreen.jsx`, `ProfileScreen.jsx`): tổng giờ học, đỉnh Linh Thạch, điểm mùa, chuỗi ngày — hiện cả ở hồ sơ người khác lẫn hồ sơ mình.
- **Tổng giờ học** (`researchLog.js`): mỗi lần bộ đếm giờ học thật ghi nhật ký (5 phút/lần) cũng cộng dồn `users/{uid}.studySecTotal`. Chỉ tính từ bản này trở đi (giờ học cũ không có số liệu để cộng lại).
- **Đỉnh Linh Thạch** (`profileTotals.js` + test, `useAppCore.js`): lưu `spiritPeak` khi số dư vượt đỉnh cũ (tối đa 1 lần/phút). Là số liệu hiển thị do máy khách tự ghi, không dùng tính thưởng.
- **Huy hiệu Thẻ Vô Cực** (`PassLevelBadge.jsx`): khi chủ hồ sơ mở hồ sơ mình, bù lại `passLevel`/`passTitle` công khai nếu chưa có hoặc lệch (trước đây tài khoản lên cấp trước khi có bản sao công khai thì người khác không thấy huy hiệu). Thêm dòng tên mùa (❄️ Mùa Đông · Mùa Băng Giá 2026) và chip danh hiệu kiểu băng.
- **Lỗi mua đồ "Máy chủ từ chối"** (`useShop.js`, `economyDataService.js`): thông báo mua thất bại nay nhắc deploy lại `firestore.rules` (bản Rules trong gói khớp bảng giá `sfx_*`; lỗi này xảy ra khi Rules trên Firebase còn bản cũ).
- `index.html`: chân trang ghi "All Rights Reserved" (LICENSE ARR đã có từ trước).

## 2026-12-20 (đợt 35) — Rules: gọn lại luồng MUA vật phẩm
- `firestore.rules` (`ownerPurchase`): dựng bảng giá `shopPrices()` một lần thay vì ba lần mỗi giao dịch mua (ít lượt đánh giá biểu thức hơn, logic kiểm tra giữ nguyên: đúng 1 món cuối túi, trừ đúng giá, giới hạn bùa/ngày). Sửa ghi chú đầu file cho đúng thực tế (gacha, đổi tên, mã quà, thưởng mùa, Thẻ Vô Cực đã ghi trực tiếp qua các nhánh owner*).
- Đã đối chiếu tự động 47 vật phẩm phía app với bảng giá trong Rules (giá, mã kho đồ, mã trang bị): khớp hết; `tests/rulesCatalog.test.mjs` 10/10. Chưa chạy được Rules Emulator trong môi trường này (cần Java + tải emulator), nên cần chạy `npm run test:rules` trên máy bạn.

## 2026-12-20 (đợt 34) — Tab nào cũng mượt hơn (tối ưu theo từng tab, chưa đo được trên máy thật)
- **Nạp ngầm gần như mọi màn** (`lazyScreens.jsx`): ngoài nhóm hay dùng, nay còn nạp sẵn Hồ sơ người khác, Thông báo, Cá nhân hóa, Học qua video, Khung học, Sửa Bí Tịch và các cửa sổ phụ khi trình duyệt rảnh (bỏ qua nếu Tiết kiệm dữ liệu/mạng 2G). Màn quản trị, nghiên cứu, nhập docx hiếm dùng nên không nạp sẵn. Khung chờ khi chưa tải xong đổi từ chữ "Đang tải…" sang khung xương.
- **Bộ nhớ đệm có hạn dùng** (`ttlCache.js` mới + test, `profileStats.js`): thống kê hồ sơ (đếm bài đăng + tải tới 500 bản ghi người theo dõi) giữ 45 giây, cờ riêng tư công khai giữ 5 phút, các lần gọi trùng gộp làm một; theo dõi/bỏ theo dõi xoá bản nhớ. Lỗi hoặc kết quả rỗng do mất mạng/quyền không được nhớ.
- **Bảng xếp hạng Tông môn** (`LeaderboardScreen.jsx`): tìm trưởng môn bằng bảng tra O(1) thay vì quét cả danh sách người dùng cho từng tông môn mỗi lần vẽ.
- Kèm các đợt 31–33: bỏ nhạc nền + làm lại âm thanh, cắt trường nặng của người khác khỏi danh sách người dùng chung, bộ nhớ đệm tab Cộng đồng, nạp sớm màn Cộng đồng.

## 2026-12-20 (đợt 33) — Tối ưu bộ nhớ danh sách người dùng
- **Cắt trường nặng của người khác** (`src/lib/slimUser.js` mới, `useRealtimeSync.js`): listener `users` tải hồ sơ MỌI người; mỗi bản sao giữ cả Bí Tịch (`library`), ghi chú video (`videoNotes`) và bản lưu Đạo Lộ (`examPathSaves`) — những thứ chỉ chủ tài khoản đọc. Nay các trường này bị bỏ khỏi bản của NGƯỜI KHÁC ngay khi nhận (bản của chính mình giữ nguyên), nên danh sách chung nhẹ hơn nhiều trong bộ nhớ và mỗi lần có người đổi điểm bớt phải sao chép/so sánh dữ liệu lớn. Không cắt `examPath` vì Đạo Hữu Bảng đọc tiến độ của người khác. Đã rà: không có chỗ nào đọc `library`/`videoNotes`/`examPathSaves` của người khác. **Chưa giảm lượng tải qua mạng** (SDK Firestore web không chọn trường được); muốn giảm tải mạng cần bước 3 của kế hoạch tách thư viện (bỏ `library` khỏi hồ sơ gốc, xem `libraryMirror.js`) hoặc một collection hồ sơ công khai riêng — cần đổi phía máy chủ và thử trên Firestore thật nên chưa làm.

## 2026-12-19 (đợt 32) — Bỏ nhạc nền + làm lại chất lượng âm thanh
- **Bỏ nhạc nền** (`useAudio.js`, `AppHeader.jsx`, `ProfileScreen.jsx`, `PersonalizationScreen.jsx`, `useAuth.js`, `App.jsx`, `audio.js`): xoá thư mục `audio/thanmoc/` (−3,7 MB), danh sách phát, nút tải nhạc, công tắc Nhạc nền, thanh báo lỗi nhạc nền và việc tự phát nhạc sau đăng nhập. Menu còn "Âm Thanh" (Hiệu ứng + Âm giao diện). Cài đặt cũ `bgmOn`/`bgmVol` giữ nguyên trong dữ liệu đã lưu nhưng không còn tác dụng.
- **Bộ tạo âm WebAudio v2** (`audio.js`, áp dụng cho cả 82 khoá — phần lớn âm giao diện trước đây chỉ là 1 dao động trần nghe như tiếng bíp): mỗi nốt nhiều lớp (hoà âm bậc 2–3 tắt nhanh hơn, hai lớp lệch ±6 cent cho độ dày), sóng vuông/răng cưa qua bộ lọc thông thấp (hết chói), hồi âm ConvolverNode tạo 1 lần (hiệu ứng sự kiện có hồi âm, âm giao diện gần như khô), bộ nén ở cuối để nhiều nốt chồng không vỡ tiếng. Âm cực ngắn dồn dập (gõ phím, chạm) giữ 1 dao động cho nhẹ máy. Test mới `tests/audioSynth.test.mjs` chạy thật bộ tạo âm trên AudioContext giả cho mọi khoá × mọi bộ âm.
- **Làm lại 17 tệp mp3 + thêm 8 tệp mới** (`tools/gen-audio.py`): giọng chuông FM (chỉ số điều biến giảm dần) + lớp lệch tần lung linh + nhịp "chạm" đầu nốt + hồi âm, mở rộng stereo nhẹ, 96 kbps; phổ sáng hơn (tâm phổ tăng khoảng 0,5–1,3 kHz, cắt trên 7,5 kHz cho đỡ gắt). Mới: `COIN`, `RANKUP`, `MEDAL`, `PERFECT`, `PASS_CLAIM`, `GATE_OPEN`, `STREAK`, `STAGEUP` (đã đăng ký trong `AUDIO_URLS` và `sw.js`). Tổng 25 tệp ≈ 0,34 MB.
- Lưu ý: toàn bộ âm vẫn do mã tự tổng hợp (không dùng mẫu thu sẵn) nên không thể y hệt âm thu thật; muốn đúng chất âm mong muốn thì dùng nút "Đổi File" ở bảng Âm Thanh với tệp có bản quyền rõ ràng.

## 2026-12-19 (đợt 31) — UI/UX theo thiết bị + âm thanh nhanh hơn, nhiều âm hơn
- **Âm thanh nhanh hơn** (`src/lib/audio.js`): bảng ~65 âm và 8 bộ âm trước đây bị dựng lại **mỗi lần bấm/gõ phím**; nay nằm ở cấp module (chỉ tạo 1 lần). Thêm bộ chống "nổ âm": âm giao diện cùng loại trong 30 ms bị bỏ, và không để quá 36 nốt cùng lúc (hết rè/giật khi spam bấm trên máy yếu).
- **+17 âm mới** (65 → 82): `COUNTDOWN`, `TIMER_LOW`, `GO`, `LIKE`, `MAIL`, `POST`, `PASS_CLAIM`, `CHEST`, `GATE_OPEN`, `BOSS`, `MATCH`, `MISMATCH`, `REC_START`, `REC_STOP`, `WELCOME`, `SHIELD`, `HEAL` (có nhãn trong Cá nhân hóa; `LIKE`/`MAIL`/`REC_*` thuộc kênh âm giao diện). **Đã gắn**: nhận quà Thẻ Vô Cực, thả tim + đăng bài (Cộng đồng), ghép đúng/sai (game ghép thẻ), mở/vào ải ôn bài, quiz đúng 100% (`PERFECT`). 10 âm còn lại chưa gắn vì chưa có tính năng tương ứng (đếm giờ, hòm thư, rương, boss, ghi âm...).
- **Laptop**: phím tắt khi làm quiz — `1-4` hoặc `A-D` chọn đáp án, `Enter`/`Space` sang câu kế tiếp (không chặn khi đang gõ, khi 1 nút đang focus, hay khi giữ Ctrl/Alt/Cmd). Màn ≥1440px chữ/khung nở 6%, ≥1920px nở 19%. Con trỏ bàn tay + viền focus rõ cho mọi phần tử bấm được.
- **Điện thoại**: vùng chạm tối thiểu 40px (trước 36px); chừa tai thỏ khi xoay ngang; xoay ngang màn thấp thì khung/bảng không còn cao hơn màn hình; tôn trọng chế độ "giảm chuyển động" của hệ điều hành. **`app.html`: bỏ `user-scalable=no` và `maximum-scale=1`** để người dùng phóng to được (tiêu chuẩn truy cập); ô nhập vẫn ép 16px nên iOS không tự zoom. Muốn trả lại như cũ thì thêm lại 2 thuộc tính đó vào thẻ viewport.
- **Sửa lỗi** (`ResearchDashboard.jsx`): hàm `errMessage` được gọi nhưng chưa khai báo (check-globals báo) -> khi tải thống kê thất bại sẽ ném ReferenceError che mất lỗi thật. Đã khai báo.
- Kèm các đợt trước của bản này: Khu Game cuộn được + Thẻ Vô Cực to nhiều màu, khung Cày thành thạo kiểu Bí Tịch (không lộ bảng từ), ải ôn bài ở tab Ôn & Boss, bộ nhớ đệm tab Cộng đồng, listener `hiddenContent` dùng chung, `LICENSE` All Rights Reserved.

## 2026-12-19 (đợt 30) — Gộp Bảng Quản Trị thành một
- **Gộp 2 màn thành 1** (`src/components/AdminHub.jsx` mới, `App.jsx`, `ProfileScreen.jsx`, `lazyScreens.jsx`): trước đây Hồ sơ có 2 nút (🛡️ Bảng Quản Trị = Kiểm duyệt, 📊 Thống kê nghiên cứu) mở 2 màn cùng tên. Nay chỉ còn 1 nút → 1 màn **Bảng Quản Trị** có 2 tab: 🛡️ Kiểm duyệt (chỉ admin) và 📊 Thống kê (admin hoặc tài khoản nghiên cứu). Chỉ có một quyền thì không hiện thanh tab. Tab đã mở được giữ nên chuyển qua lại không tải lại số liệu; tab chưa mở thì chưa đọc Firestore. Hai state cũ `MODERATION` / `RESEARCH_DASHBOARD` giữ nguyên (cùng mở màn này) nên không đổi nơi gọi khác.
- **Gộp Toàn server + Toàn đại lục** (`ResearchDashboard.jsx`): bỏ nút chuyển phạm vi; dải số liệu hiện cả 12 thẻ (Học + Bí Tịch), ba bảng xếp hạng (giờ học, streak, điểm mùa) cùng hiện, bảng học viên có đủ cột Giờ học + Điểm mùa + Streak, nhật ký nghiên cứu hiện cả hai chế độ. Số liệu và cách tính không đổi (vẫn một lần tải), chỉ đổi cách hiển thị. `ResearchLogSection` vẫn nhận `STUDY`/`CONTINENT` như cũ, thêm `ALL`.
- `ModerationPanel`/`ResearchDashboard` thêm prop `embedded` (ẩn tiêu đề/nút quay lại riêng khi nằm trong tab). Không đổi Cloud Functions, `firestore.rules`, dữ liệu Firestore hay lịch sử SRS.
- Test: `tests/adminMerge.render.test.mjs` (5 ca, render thật). Root 41, frontend 502, functions 66 đều pass; `build:check` pass (mã băm `134707b350`).

## 2026-12-19 (đợt 29) — Sửa Thẻ Vô Cực che hết tab game
- **Sửa lỗi** (`src/features/games/GamesHub.jsx`): trong Khu Game, khi mở tab Thẻ Vô Cực (nội dung cao) thì hàng tab game bị ép xẹp còn vài pixel (hàng tab có `overflow-x-auto` nên được phép co về 0 trong cột flex có cuộn). Thêm `flex-shrink-0` cho hàng tiêu đề, hàng tab và dòng ghi chú; chỉ đổi class, không đổi logic. Test mới trong `gamesHub.test.mjs`.

## 2026-12-19 (đợt 28) — Tối ưu âm thanh, thêm 8 hiệu ứng và 3 bản nhạc nền
- **Tối ưu** (`tools/gen-audio.py`): chuẩn hoá độ to theo RMS từng nhóm với trần đỉnh −1,5 dBFS (bộ giới hạn mềm), lọc bỏ âm dưới 35 Hz, cắt đuôi im lặng của hiệu ứng, ghi tiêu đề Xing/LAME để trình duyệt cắt độ trễ bộ mã hoá (nhạc nền dài đúng 80,00 giây, lặp liền mạch), lọc tuần hoàn để điểm nối vòng lặp không bị tách. Hiệu ứng mono 80 kbps (còn ~2–23 KB/tệp), nhạc nền stereo 96 kbps (~0,9 MB/bài; bản đầu trước là 1,1 MB).
- **Thêm 8 hiệu ứng** cho các âm sự kiện được gọi nhiều nhưng trước chỉ có bản WebAudio: `ERROR` (46 chỗ gọi), `REWARD`, `LEVELUP`, `FANFARE`, `DING`, `MAGIC`, `BUY`, `QUEST_DONE`. Tổng 17 hiệu ứng; `AUDIO_URLS` có 18 khoá.
- **Thêm 3 bản nhạc nền** (`tinh-tam`, `hao-khi`, `son-thuy`) vào danh sách phát mặc định `BGM_TRACKS` (cùng bài `tien-am-co-phong`): 4 bài, mỗi bài 80 giây, tự chuyển bài khi hết, có nút Trộn bài/Bài trước/Bài tiếp. Chỉ bài đang phát được tải.
- `useAudio.js`: chuyển bài tự động khi hết không còn phát tiếng click như nút Bài Tiếp.
- `sw.js`: lưu sẵn 17 hiệu ứng (≈190 KB), VERSION `tkbc-v16-shell-41`. Thêm `audio/README.md`.
- Test: `tests/audio-assets.test.mjs` cập nhật (18 khoá, 4 bài nhạc). Root 36, frontend 501, functions 66 đều pass; `build:check` pass (mã băm `fcc2608da7`).
- Chưa có người nghe thử; các bản nhạc là phối tự động.

## 2026-12-19 (đợt 27) — Âm thanh mặc định tự tạo, bỏ hotlink Mixkit
- **Âm thanh** (`src/lib/audio.js`, `audio/`, `tools/gen-audio.py`): `AUDIO_URLS` (BGM, CORRECT, WRONG, SUCCESS, FAIL, CLICK, GACHA, HINT, VICTORY, COMBO) trỏ tới 10 tệp .mp3 trong `audio/` thay cho 7 URL Mixkit. Các tệp do `tools/gen-audio.py` sinh bằng tổng hợp số (không dùng mẫu/nhạc có sẵn); HINT/VICTORY/COMBO có tệp riêng thay vì dùng chung với CLICK/SUCCESS/GACHA. Nhạc nền 80 giây phong cách cổ phong (thang ngũ cung), lặp liền mạch. Đường dẫn tương đối, quy về tuyệt đối bằng `document.baseURI` để khớp với `audio.src` khi so sánh bài mặc định trong danh sách phát.
- **Service worker** (`sw.js`): lưu sẵn 9 hiệu ứng (≈150 KB) để dùng offline; nhạc nền (≈1 MB) không precache. VERSION `tkbc-v16-shell-40`.
- Sửa chú thích/thông báo còn nhắc Mixkit (`audio.js`, `useAudio.js`, `gameData.js`, `App.jsx`); bundle build lại (mã băm `aa7019670a`).
- Test: thêm `tests/audio-assets.test.mjs` (tệp tồn tại, đúng MP3, không hotlink, precache đúng). Root 35, frontend 501, functions 66 đều pass.
- Chưa có người nghe thử các tệp âm thanh; nếu không hợp tai, sửa `tools/gen-audio.py` rồi chạy lại, hoặc dùng nút "Đổi File" / "Tải Thêm Nhạc Nền" trong app.

## 2026-12-18 (đợt 26) — Gộp v30_nua1 với bản sửa nhận thưởng BXH
- **Nhận thưởng mùa BXH** (`lib/seasonDirect.js`, `LeaderboardScreen.jsx`): sửa lỗi người KHÔNG có tên trong bảng thưởng bị rules `ownerSeasonClaim` từ chối khi đánh dấu đã nhận (rules đòi `seasonScore`/`seasonLessons` về 0 sau khi nhận) và mọi lỗi bị nuốt im. Thêm `peekSeasonClaim`, `claimSeasonDetailed` (trả trạng thái + mã lỗi) và nút **NHẬN THƯỞNG MÙA TRƯỚC** trên Phong Thần Bảng báo rõ kết quả/lỗi. `claimSeason` cũ vẫn chạy ngầm khi mở app nhưng nay ghi `console.warn` khi lỗi.
- Các phần còn lại (Thẻ Vô Cực ngang, lưới bài, hồ sơ rộng, tick Admin, Data Connect) giữ NGUYÊN theo bản v30_nua1; bản làm song song trùng việc đã bỏ (không có 2 module Data Connect).
- Test: frontend 491, root 32 đều pass.

## 2026-12-18 (đợt 25) — Thẻ Vô Cực nằm ngang, Ôn từ vựng dạng lưới, hồ sơ rộng, tick Admin, Data Connect thử nghiệm
- **Thẻ Vô Cực** (`StudyPassTab.jsx`, `GamesHub.jsx`, `css/styles.css`): bố cục 2 cột trên laptop/PC (trái: điểm + nhận thưởng + giải đặc biệt; phải: nhiệm vụ + dải thưởng 5×2, chia trang 10 cấp), không cần cuộn ngang; điện thoại xếp dọc gọn.
- **Bảng xếp hạng** (`LeaderboardScreen.jsx`): hiện rõ dòng "Nếu chốt mùa ngay: X💎 +Y⭐" và giải thích thưởng mùa tự cộng khi hết mùa (hộp "Lãnh thưởng").
- **Ôn từ vựng** (`lib/deckGroups.js`, `SuPhuDeckGroups.jsx`): bộ "<giáo trình> Bài N" luôn vào nhóm gọn (kể cả mới có 1 bài) và các ô bài xếp lưới tự co giãn như Đại Lộ.
- **Xem hồ sơ người khác** (`ViewProfileScreen.jsx`): PC/laptop chia 2 cột, rộng tới 960px.
- **Tick Admin** (`config/verified.js`, `useRealtimeSync.js`): thêm UID admin, tự nhận diện chữ l/I và 0/O dễ nhầm; tài khoản đang đăng nhập là admin thật cũng hiện tick.
- **Giới hạn 1 MB** (`lib/scan/pathContent.js`): thêm `guardChunk` kiểm tra mảnh nội dung bài trước khi ghi thêm từ/câu, báo lỗi dễ hiểu thay vì lỗi Firestore.
- **Data Connect (thử nghiệm, tách biệt)**: `dataconnect/` (schema HskVocab + connector `example`), `firebase.dataconnect.json`, `src/experimental/dataconnect/hskVocabDC.js` (+ test). Không sửa Auth/Hosting/`firebase.json`.
- Test: frontend 488, root 32, functions 66 đều pass.

## 2026-12-18 (đợt 24) — Phát âm đúng từ, Cày thành thạo, Thẻ Vô Cực combo/nhiệm vụ, huy hiệu xác minh, Bí Tịch Đúng/Sai, nhật ký nghiên cứu, chia bundle
- **Âm thanh học bài** (`features/exam-path/audioSplit.js`, `studyAudio.js`, `ExamPathStudyFrame.jsx`): cắt clip bằng căn chỉnh DP theo độ dài chữ (hết lỗi 长 → 像), phát bằng Web Audio chính xác từng mẫu (hết nhảy/vướng), độ tin cậy thấp thì đọc bằng TTS; có test.
- **Cày thành thạo** (`StudyPractice.jsx`): bố cục 3 cột (thống kê phiên · thẻ · từ sai/danh sách), phím tắt A–D/1–4/Enter.
- **AI Sư Phụ**: tab chia 4 nhóm (Sư Phụ · Học · Ôn tập · Thống kê) + tab con. **Dịch nghĩa thiếu** khi tải đề lên Bí Tịch (`lib/scan/fillTranslations.js`, nút 🌐 trong khung học).
- **Thẻ Vô Cực**: COMBO điểm (`lib/passCombo.js`), nhiệm vụ ngày/tuần (`lib/missions.js`), 8 âm thanh mới, huy hiệu hồ sơ thiết kế lại (`PassLevelBadge.jsx`).
- **Dấu xác minh** (`config/verified.js`, `components/VerifiedBadge.jsx`): tick xanh Admin, tick vàng Kỳ cựu (UID cấu hình) hiện cạnh tên ở mọi nơi dùng `UserName`. Chỉ là hiển thị; quyền admin thật vẫn do `admins/{uid}`.
- **Nhập DOCX Đúng/Sai** (`docx-import/docxInlineTf.js`): ý (1)(2)(3)(4) nằm trong câu dẫn kèm "→ ĐÚNG/SAI - lý do" được tách thành A–D + đáp án + lời giải riêng (lưu ở `e`), không còn dồn vào câu hỏi.
- **Nhật ký nghiên cứu** (`lib/researchLog.js`, rules `researchSnapshots`, `activityLogs`): giờ học thật theo ngày, chế độ Học/Bí Tịch, bài bắt đầu/hoàn thành; ResearchDashboard hiển thị khi có dữ liệu. **Cần deploy `firestore.rules` mới.**
- **Chia bundle theo màn hình** (`tools/build.mjs`, `src/app/lazyScreens.jsx`): `js/app.min.js` là ES module ~331 KB (trước 1,19 MB) + `js/chunks/*`; màn hình nặng tải khi mở lần đầu, nạp ngầm các màn hay dùng. `sw.js` v39 cache-first cho chunk. Smoke Chromium: 0 lỗi, DOM khớp bản cũ.
- Test: frontend 484, root 32, functions 66 đều pass; `tests/rules/research.rules.test.mjs` cần emulator (chưa chạy được ở đây).

## 2026-12-17 (đợt 23 — nửa 1) — Âm thanh điện thoại, đồng bộ Firestore, Ngữ pháp không lặp + quiz
- **Phát âm trên điện thoại** (`src/lib/ttsOnline.js`, `tts.js`): máy KHÔNG có giọng Web Speech cho ngôn ngữ cần đọc (Android chưa cài giọng, iPhone, trình duyệt nhúng) nay tự dùng giọng dự phòng: (1) file đọc qua mạng bằng thẻ <audio> dùng chung (mở khoá ở lần chạm đầu), (2) Gemini TTS bằng API Key người dùng. `ttsOk()` = giọng tích hợp HOẶC dự phòng -> Quiz nghe/Nghe chép không còn bị tắt trên điện thoại. Chỉ báo "không phát được" khi cả hai đều thất bại (mất mạng).
- **Đồng bộ Firestore cho AI Sư Phụ** (`src/lib/srs.js`): trước đây lỗi ghi chỉ `console.warn`, chỉ kéo dữ liệu 1 lần lúc mở, thoát app trong 3 giây đầu là mất. Nay: trạng thái đồng bộ (nút ☁ ở đầu Sư Phụ: Đang lưu / Đã đồng bộ giờ / Chờ mạng / Chưa đồng bộ · bấm thử lại), tự thử lại 4s→60s, đẩy NGAY khi ẩn trang/đóng app (`visibilitychange`, `pagehide`), kéo + gộp dữ liệu máy khác khi quay lại app (>20s) hoặc có mạng lại. Tiến độ **Ngữ pháp "đã nắm"** và **lời AI giải thích** chuyển từ localStorage sang `users/{uid}/srs/gram` (rules `srs/{docId}` đã cho chủ tài khoản); dấu cũ trong localStorage được chuyển sang tự động 1 lần.
- **Ngữ pháp từ giáo trình scan** (`scanSchema.js`, `scanMerge.js`, `grammarDedupe.js`): prompt AI yêu cầu chép ĐỦ (tên, `structure` công thức, giải thích tới 700 ký tự, tối đa 6 ví dụ có hanzi/pinyin/nghĩa) và mỗi điểm CHỈ MỘT LẦN; khử trùng mờ (“把”字句 = 把字句 = 3. 把字句 (Câu chữ 把)) ngay trong batch, khi gộp các batch, trong 1 bài (các phần 1/3..), và giữa các bài (ghi "cũng xuất hiện ở…"). Dữ liệu cũ (ví dụ dạng chuỗi) vẫn đọc được.
- **Tab Ngữ pháp** (`GrammarStudy.jsx`): hiện cấu trúc 📐, giải thích, ví dụ kèm phiên âm/nghĩa; **🤖 AI bổ sung nghĩa & ví dụ** cho sách cũ chưa có; tab **🎮 Luyện** có 3 dạng (`src/lib/grammarQuiz.js`): 🔗 Ghép nối (câu↔nghĩa, điểm↔câu), 🧩 Sắp xếp câu, ✅ Chọn câu đúng (+ Trộn); phạm vi bài đang chọn / điểm chưa nắm / tất cả; cuối phiên: ôn lại điểm sai, đánh dấu "nắm" điểm làm đúng hết. Khung học (`ExamPathStudyFrame`) cũng hiện cấu trúc + nghĩa ví dụ và khử trùng.
- Test mới: `ttsOnline.test.mjs`, `grammarQuiz.test.mjs`, `grammarDedupe.test.mjs`. `npm run test:frontend` 435/435; đã build lại `js/app.min.js` (esbuild 0.28.2).
- **Chưa làm (nửa 2):** chia nhỏ bundle theo màn hình, đổi cách chia tab AI Sư Phụ, dịch nghĩa từ/câu khi tải đề lên Bí Tịch.

## 2026-12-17 (đợt 22) — Gộp bản v23_1 với nhánh AI Sư Phụ (học từ / sửa nghĩa / nhóm giáo trình)
- Nền: v23_1 (VocabPanel, `vocabMastery.js`, `SRS.drill`, ModerationPanel nâng cấp). Cách tính **thành thạo chỉ còn một nguồn**: `vocabMastery.js` (đúng 15–20 lần/ngày -> `mastered`, gặp lại 2/3/7/14/30 ngày); AI Sư Phụ dùng `SRS.drill / drillInfo / remeetDue / masteryStats`.
- Thêm từ nhánh kia: `SRS.aiOf` (🤖 AI / ✏️ ĐÃ SỬA từng từ), `editCard` giữ nghĩa gốc `t0` + `restore` + `exampleVi`, `addDeck({ai:1})`, hộp sửa thẻ dạng cửa sổ nổi, xem lại từ đã học khi tab HỌC TỪ trống, 🔁 Luyện dày 5 từ, bộ lọc danh sách từ.
- Điện thoại: `tts.js` mở khoá giọng đọc ở lần chạm đầu + thử lại + thông báo thiếu giọng (`tkbc-tts-novoice`); `audio.js` đánh thức AudioContext khi quay lại app, phiên âm thanh `playback` cho iOS.
- Dựng lại `css/tailwind.css` bằng Tailwind 3.4.17 để có đủ class mới.

## 2026-12-17 (đợt 21) — Thành thạo 15–20 lần/ngày, tab Từ vựng không trống, âm thanh điện thoại, tối ưu bảng admin
- **Thành thạo từ vựng** (`src/lib/vocabMastery.js`, có test): đúng 15–20 lần trong 1 ngày (giờ VN) -> `mastered`, gặp lại sau 2 / 3 / 7 / 14 / 30 ngày; sai khi đến hạn thì mất thành thạo. `SRS.drill / drillInfo / remeetDue / masteryStats`.
- **Luyện tập**: thêm chế độ 🔥 Cày thành thạo và 🔁 Gặp lại từ cũ; mọi câu trả lời từ vựng đều ghi tiến độ.
- **VocabPanel** (tab Từ vựng): tìm kiếm, lọc, phân trang, sửa/xoá/thêm từ (lưu vào bài), trạng thái rỗng có Tải lại / AI đọc lại / Thêm từ; dấu 🤖 ✏ ＋. `loadLessonFull` không còn nhớ kết quả rỗng khi mất mạng.
- **Dấu nhận biết AI**: `lesson.src` (scan / ai / local / text), huy hiệu ở đầu khung, khung vùng AI trên ảnh trang.
- **Âm thanh điện thoại**: play() chạy đồng bộ trong cú chạm, mở khoá bằng touchend/click, khôi phục `type` của Blob (iOS), giải mã nhẹ bằng OfflineAudioContext, giọng đọc TTS dự phòng, nút gắn audio hiện trên điện thoại.
- **Bảng admin**: ModerationPanel (tìm, lọc, sắp xếp, chọn nhiều, phân trang, không dùng alert); ResearchDashboard thêm bảng học viên ẩn danh (sắp xếp, tìm, CSV); SuPhuHub: tìm trong bộ, sửa câu ví dụ, nhãn thành thạo.
- Không dựng lại `css/tailwind.css` (không có Tailwind trong môi trường); class mới chỉ dùng class đã có hoặc style trực tiếp.

## 2026-12-13 (đợt 20) — Chia sách dài thành nhiều lộ trình, Khung học làm mặc định, AI cắt ảnh trang, audio ZIP ở mọi nơi gắn audio
- **Sách scan > 10 bài** -> hỏi chia thành nhiều lộ trình (mỗi cái <= 10 bài, chia đều: 15 bài = 8+7). Phần 1 học ngay, các phần sau vào Kho Đạo Lộ; mỗi phần có nội dung nặng riêng nên không vượt hồ sơ 1 MB (`planBookParts`, `createBookPartPaths`).
- **Ải bài học**: nút **📖 HỌC BÀI** (Khung Tu Luyện) đi cùng **⚔ QUIZ**; trong khung có nút **🎧 Nghe cả bài** (phát lần lượt các audio theo mã track) và **⚔ Quiz**.
- **AI cắt ảnh trang**: schema thêm `regions` (vocab/text/grammar, toạ độ 0-1000) -> `lesson.pr`; khung học hiện phần đã cắt, nút ✂ chuyển Cả trang / Phần AI cắt. Sách đọc bằng bản cũ chưa có khung -> hiện cả trang.
- **Audio**: các nút "Gắn audio" trong khung học / chi tiết Ải nhận cả .ZIP (tối đa 500 tệp), không còn giới hạn 60 tệp.
- Đã build lại `js/app.min.js` (esbuild 0.28.2, `npm run build:check` PASS).

## 2026-12-13 (đợt 19) — Module sách scan: batch 5 trang × 3 luồng, schema chặt, lộ trình theo ngày, audio ZIP, và SỬA LỖI hồ sơ > 1 MB
- **Sửa lỗi "Khai mở Lộ trình thất bại… exceeds the maximum allowed size (1,048,576 bytes)"**: `user.examPath` nằm trong document `users/{uid}` (giới hạn 1 MiB, dùng chung với Bí Tịch + Kho Đạo Lộ). Nay sách scan tách phần NẶNG (từ vựng, câu, ngữ pháp) sang `users/{uid}/private/pathbook_{key}_{n}` (rules hiện có đã cho chủ tài khoản đọc/ghi), hồ sơ chỉ giữ phần nhẹ + câu hỏi; mở Ải thì tải đúng mảnh (`src/lib/scan/pathContent.js`). Ngân sách tính bằng byte UTF-8 thật (bản cũ dùng `.length` nên đếm thiếu ~3 lần với chữ Hán/Việt), tự rút câu hỏi theo nấc nếu vẫn vượt, báo rõ trường nào đang chiếm chỗ. Xoá/Reset Đạo Lộ tự dọn tài liệu mồ côi.
- **Đọc sách**: chụp trang canvas `alpha:false` nền trắng, scale động ~1200px, JPEG 0.75, giải phóng canvas ngay; 5 trang/batch, pool 3 luồng (429 → giảm luồng + chờ lũy tiến, ổn lại → tăng luồng); Gemini `gemini-2.5-flash` + `systemInstruction` + `responseSchema` + `thinkingBudget: 0` (chỉ gửi cho họ 2.5-flash). JSON cắt cụt → tự chia đôi batch.
- **Resume theo từng batch** (IndexedDB `tkbc-book` v2, kho `batches`): dừng rồi chọn lại cùng PDF chỉ đọc trang còn thiếu. Kết quả đọc của bản cũ (kho `ocr`) được nhập tự động → không tốn thêm lượt AI.
- `mergeScanBatches` (khử trùng hanzi+pinyin / tiêu đề ngữ pháp / câu), `attachAudiosToLessons` (`01-1.mp3`, `Bài 3`, `Day 5`, `第3课`, thư mục `Bài 3/2.mp3`), `buildStudyRoadmap` (totalDays = TỔNG số ngày gồm Ôn Tập + Boss; 4 độ khó; tối đa 180 ngày), `roadmapToNodes`.
- Audio: chọn nhiều tệp hoặc 1 tệp **.zip** (giải nén tại máy bằng `DecompressionStream`, `src/lib/scan/zipReader.js`, tối đa 500 tệp); audio xếp đúng ngày chứa track.
- `gemini.js`: `geminiGenerateContent(..., opts)` thêm `systemInstruction`, `preferModel`, `genConfigFor` (tương thích ngược). `AUDIO_LIMITS.maxPerDay` 6 → 20.
- Test: `src/lib/scan/scanCurriculum.test.mjs` (26 test). Ví dụ chạy thử: `node tools/scan-demo.mjs [ngày] [độ khó]`.
- ⚠️ Phải `npm ci && npm run build` để `js/app.min.js` nhận thay đổi (môi trường soạn thảo không có esbuild/mạng).

## 2026-12-10 (đợt 18) — GỘP `v18_book_scan` (chế độ sách scan) + ví dụ/bản dịch cho giáo trình dạng chữ
- Gốc = `TKBC_merged_v18_book_scan`: PDF scan → chụp trang (`pdfPages.js`) → IndexedDB (`bookStore.js`) → AI đọc mỗi 3 trang (`bookOcr.js`, `bookPath.js`) → gom Bài → chia ngày → Khung Tu Luyện (`ExamPathStudyFrame.jsx`); đọc tiếp được, audio theo mã `1-4.mp3`. Tài liệu: `docs/TEXTBOOK_BOOK_MODE.md`.
- Bỏ bản trùng chức năng của đợt 17 (OCR theo đợt 4 trang, `textbookPages.js`, modal 2 cột) vì chế độ sách scan đầy đủ hơn. Giữ lại: prompt/parse `example` + `exampleTranslated` cho từ vựng giáo trình dạng chữ (hiện trong Khung Tu Luyện, gộp “ví dụ — dịch” vào Flashcard), `maxPathBytes` 420k (bớt ví dụ trước khi bớt từ vựng), test, mục “Có gì mới” 10/12 (d). `sw.js` không đổi.

## 2026-12-10 (đợt 16) — Bỏ giới hạn dung lượng nhỏ cho giáo trình/audio
- PDF: trần 25 MB → 1 GB (3000 trang); audio mỗi tệp 50 MB → 1 GB; .docx/.txt 5 MB → 200 MB. Giữ giới hạn của AI (PDF scan ≤15 MB, audio nhờ AI nghe ≤8 MB) vì API Gemini không nhận tệp lớn hơn. Sửa lại thông báo “Có gì mới” 10/12 (b).

## 2026-12-10 (đợt 15) — Đạo Lộ giáo trình: PDF + audio chọn song song
- `src/lib/pdfText.js` (+ test): đọc PDF bằng pdf.js tải từ cdnjs khi cần (3.11.174), ghép dòng theo toạ độ, tối đa 25 MB/600 trang/300k ký tự; PDF scan → Gemini chép chữ (≤15 MB, cần API Key).
- Bước tạo Đạo Lộ “Từ Giáo Trình”: nhận `.pdf`, thêm ô chọn nhiều audio; audio tự gắn vào ngày ngay sau khi tạo (`attachAudioFiles(files, null, examPath)` trả về tóm tắt).
- Đã thêm mục “Có gì mới” 10/12 (b). `sw.js` không đổi.

## 2026-12-10 (đợt 14) — Gộp bản `v14_textbook_audio` với Thẻ Vô Cực gọn (đợt 13)
- Gốc = `TKBC_merged_v14_textbook_audio` (Đạo Lộ từ giáo trình + gắn audio vào ngày). Ghép lại: Thẻ Vô Cực thiết kế lại, cô lập lỗi tab Thẻ + “Chi tiết kỹ thuật” ở màn lỗi, mục “Có gì mới” (thêm mục giáo trình/audio). `sw.js` giữ `tkbc-v16-shell-35`.

## 2026-12-09 (đợt 13) — Thẻ Vô Cực thiết kế lại gọn + cô lập lỗi + thông báo cập nhật trong app
- **Thẻ Vô Cực** viết lại giao diện: đầu thẻ (mùa + cấp) → thanh XP → nút NHẬN QUÀ → dải quà cuộn ngang → quà lớn cấp 100 → mục gập “Cách kiếm XP” / “Danh hiệu mùa”. Màu theo tông app (đen, viền xám, xanh da trời; vàng chỉ khi có quà; xanh lá = đã nhận). Bỏ hiệu ứng nghiêng 3D/phát sáng. Đã thử dựng với 8 dạng dữ liệu Thẻ (thiếu/cũ/chuỗi/hết mùa…) đều không lỗi.
- **Cô lập lỗi**: lỗi bất ngờ trong tab Thẻ chỉ làm hỏng riêng tab (nút “Thử lại” + dòng chi tiết), màn “Có lỗi xảy ra” toàn app cũng hiện “Chi tiết kỹ thuật” để báo lỗi chính xác.
- **Thông báo cập nhật trong app**: thêm mục 09/12/2026 vào “Có gì mới” (`appUpdates.js`). Từ nay mỗi lần cập nhật đều thêm mục tại đây.
- Không đổi phiên bản `sw.js` (giữ `tkbc-v16-shell-35`) theo yêu cầu.

## 2026-12-09 (đợt 12) — Sửa lỗi “Có lỗi xảy ra” khi vào Thẻ Vô Cực + video riêng tư
- **Thẻ Vô Cực**: hook `useRef/useEffect` (cuộn tới cấp hiện tại) nằm SAU `return` sớm lúc đang tải → khi dữ liệu về React ném “Rendered more hooks than during the previous render” và cả app sập. Đã đưa hook lên trước return + test `studyPassHooks.test.mjs` chặn tái phát. Đã tái hiện và xác nhận bằng trình duyệt thật (có lỗi → sửa → dựng bình thường 101 cột quà).
- **Học qua video**: khi YouTube báo lỗi (riêng tư/đã xoá 100, tắt nhúng 101/150, link sai 2) hiện hộp hướng dẫn tiếng Việt + nút “Mở trên YouTube” và “Tải lại trình phát” (trước đây chỉ có khung đen “Video không có sẵn”).

## 2026-12-09 (đợt 11) — GỘP `TKBC_fixed` + bản v10 (Thẻ Vô Cực/XP/Fox Runner)
Gốc = `TKBC_fixed` (giữ: chuỗi online ≥5 phút `useDailyPresence` + rules `ownerStreakTick`, `passLevel` công khai, `DismissibleNote`, deck code → Sư Phụ, tổng kết Thế Lực ≥2 tông môn, push chỉ trong app, `firebaseDataService` đã duyệt). Thêm từ bản v10:
- **XP Thẻ Vô Cực từ mọi mục học** (`passXp.js`: quiz, flashcard/Sư Phụ, tra từ, video, Lật Thẻ, Fox Runner hồi sinh, nhiệm vụ ngày) + bảng NGUỒN XP; ghi XP vẫn cập nhật `passLevel` công khai.
- **Thẻ**: 1 hàng quà, bố cục rộng; **mỗi mùa 1 khung** (cấp 100) + **danh hiệu mùa** (“Mùa Băng Giá 2026”) hiện ở hồ sơ (`passTitle` công khai, chỉ hiện đúng tên mùa có thật).
- **Bảng quản trị**: 2 tab **Toàn Server · Học** / **Toàn Đại Lục · Bí Tịch**, đọc thẳng Firestore (giới hạn 5000 users), chia sẻ cộng đồng từ bảng `community`.
- **Pháp Bảo Các**: trang bị đổi ngay (lạc quan), mua món đã sở hữu không báo lỗi. **Thông báo**: ✕ ẩn “Có gì mới”, “Xoá tất cả”. **Xoá tài khoản**: dự phòng phía máy khách.
- **Fox Runner** (nhánh đầy đủ: đảo bay, Làm chậm, nấm mùa thu, nhảy đôi `jumpCount`, nút Gỡ, thân cây nối tán, chống hình đứng mobile): cây thấp theo bản fixed (cổ thụ 158–184, cây cao 100–128); mobile mặc định bản nhẹ, PC đầy đủ.
- E2E Playwright: `npm run test:e2e`.

## 2026-12-08 (đợt 8) — Giao diện Thẻ Vô Cực kiểu bảng Pass
- Bảng quà cuộn ngang theo cấp (hàng CƠ BẢN: bùa/xu, hàng SƯU TẦM: khung/bộ Vô Cực), ô sáng nhấp nháy khi sẵn sàng nhận, ✔ đã nhận, 🔒 chưa mở, vạch tiến độ vàng, panel quà lớn có hiệu ứng nghiêng 3D theo ngón tay/chuột. Màu vàng–tím. `StudyPassTab.jsx` + CSS `.tkbc-pc*`, `.tkbc-pass-*`.
- Sửa Rules: `passOk` bị khai báo 2 lần (đã xóa bản trùng).

## 2026-12-08 (đợt 7b) — Sửa lỗi Rules: passOk bị khai báo 2 lần (xóa bản trùng, viết lại không dùng toán tử ba ngôi trên map)

## 2026-12-08 (đợt 7) — Tách thư viện: BƯỚC 2 (chép dữ liệu cũ)
- Mỗi lần mở app (1 lần/phiên, sau 4 giây), app đối chiếu `users/{uid}/private/library` với thư viện gốc; thiếu hoặc lệch thì chép lại. KHÔNG xóa gì ở hồ sơ gốc. `ensureMirror` trong `libraryMirror.js`, nối ở `useRealtimeSync.js`. Không cần dán lại luật.

## 2026-12-08 (đợt 6) — Tách thư viện Bí Tịch: BƯỚC 1 (chép dự phòng)
- Mỗi lần lưu/sửa/xóa Bí Tịch, app ghi thêm 1 bản sao vào `users/{uid}/private/library` (chỉ chủ tài khoản thấy; Rules `private` có sẵn, KHÔNG cần dán lại). App vẫn đọc ở chỗ cũ nên không có gì đổi với người dùng. `src/lib/libraryMirror.js` (+test), nối ở `safeUserUpdate`.
- Bước 2 (chuyển dữ liệu cũ) và Bước 3 (đọc chỗ mới, bỏ tải thư viện người khác) làm sau khi bước 1 chạy ổn.

## 2026-12-08 (đợt 5) — Tối ưu tải dữ liệu Firestore
- Listener toàn bộ `users` + `guilds` (phần nặng nhất) hoãn 1,2 giây sau khi hồ sơ cá nhân về; tab ẩn >2 phút thì ngắt, quay lại nối lại (cache chỉ tải phần đổi). `useRealtimeSync.js`.
- `firebaseDataService.saveProgress`: ghi hồ sơ 1 lượt gọi (bỏ transaction đọc+ghi); test khóa file đã cập nhật hash.
- Thẻ Vô Cực theo mùa (Đông hết 31/12/2026, Xuân từ 01/01/2027).

## 2026-12-08 (đợt 4) — Thẻ Vô Cực, hòm thư, khung Bí Tịch
- ♾️ Thẻ Vô Cực mùa học tập (tab trong Khu GAME): +2 XP mỗi câu đúng, 100 XP = 1 cấp. Cấp 1–99 xoay vòng: 🍀 Bùa May Mắn / 🕊 Bùa Tha Lỗi (= Bùa Gợi Ý / Xóa Bỏ của Lật Thẻ) → 🎁 Túi xu trò chơi → 🖼 Khung trang trí (33 khung). Cấp 100: Khung ảnh Vô Cực + Chủ đề nền Vô Cực + Bộ âm thanh Vô Cực (độc quyền, không bán). Vượt cấp 100: mỗi cấp 10–50 Linh Thạch HOẶC Danh Vọng.
- Dữ liệu: `studyPass/{uid}`; code `src/lib/studyPass.js` (+test), `studyPassDirect.js`, `features/games/StudyPassTab.jsx`. Rules: `passOk`, `ownerPassBonus`, `ownerPassFinale`, 3 vật phẩm mới (vocuc, theme-vocuc, sfx_vocucam).
- Hòm thư: thích bài / theo dõi / báo cáo giờ ghi thông báo thẳng Firestore; thẻ "Có gì mới" ghim đầu hòm thư (appUpdates.js).
- Khung Bí Tịch: thanh tiến độ, viền góc vàng, nền cực quang xoay, đáp án hiện lần lượt, đúng thì sáng xanh / sai thì rung, điểm nảy khi đúng (tôn trọng giảm chuyển động).
- Mùa: Đông hết 31/12/2026, Xuân từ 01/01/2027 (studyPass.js SEASONS; đổi mùa reset XP/cấp, giữ khung trang trí).
- sw.js: tkbc-v16-shell-31. PHẢI dán lại firestore.rules.

## 2026-12-08 (đợt 3) — 3 bộ âm thanh mới, riêng biệt hơn
- Cửa hàng thêm: 🎋 Trúc Cầm (900 LT, marimba tre ép về thang ngũ cung), 🛸 Tinh Hà (1200, laser nốt trượt xuống), 🥁 Chiến Cổ (1400, trống chiến trầm có độ rơi cao độ). `audio.js` xử lý nốt riêng từng bộ (penta/glide/vol) thay vì chỉ đổi dạng sóng. Đồng bộ `gameData.js`, `functions/lib/catalog.js`, `firestore.rules` (`shopPrices`, `sfxIds`). **Cần publish lại rules.**
- sw.js: tkbc-v16-shell-30.

## 2026-12-08 (đợt 2) — Tối ưu điện thoại cho khu Game
- Fox Runner: tự hạ độ phân giải canvas khi máy yếu (trung bình >22ms/khung trong ~90 khung, chỉ hạ, không tăng lại); nút Cửa hàng chuyển xuống góc trái dưới ở điện thoại ngang (không còn đè thanh tiến độ). Đã chạy thử giả lập iPhone 13 ngang: không lỗi.
- Lật Thẻ: vùng chạm ≥44px, chặn zoom đúp/bôi chọn, `contain` cho thẻ, tôn trọng tai thỏ/safe-area, thanh nút hoàn thành gọn ở màn ngang.
- sw.js: tkbc-v16-shell-29.

## 2026-12-08 — Chốt mùa giải GHI THẲNG Firestore (không cần Cloud Function)
- `src/lib/seasonDirect.js`: hết giờ thì client đầu tiên chốt bằng transaction (chụp top 300 đủ ≥3 bài -> `seasonResults/{mốc cũ}`, đẩy `meta/season.nextReset`); mỗi người tự nhận thưởng + reset điểm mùa của mình (`claimSeason`, hiện khung nhận giải). Mùa Tông Môn: top 3 cộng Công Trạng 5000/3000/1000 cùng cách. Test: `seasonDirect.test.mjs`.
- `firestore.rules`: `meta/*` chỉ tạo mốc tương lai (≤8 ngày) hoặc đẩy mốc khi ĐÃ quá hạn (trước đây ai cũng ghi tùy ý); `seasonResults` tạo 1 lần đúng khóa mùa vừa hết, không sửa/xóa; `ownerSeasonClaim` chỉ cộng đúng số trong bảng đã chốt và chỉ nhận mùa mới hơn lần trước. **Cần publish lại rules; chưa kiểm bằng emulator.**
- Giới hạn: bảng xếp hạng chụp do client tính (người dùng cố ý gian có thể ghi bảng giả); Đạo Hữu Bảng (danh hiệu ngày) chưa chuyển. Hàm `finalizeSeason` trong `functions/` giữ nguyên, không cần deploy.
- sw.js: tkbc-v16-shell-28.

## 2026-12-07 (đợt 9)
- Lật Thẻ: khi hoàn thành hiện thanh nút cố định dưới màn hình: ▶ VÁN TIẾP THEO (dễ→vừa→khó), ↻ CHƠI LẠI, ✕ THOÁT; tự cuộn tới khung kết quả. sw.js: tkbc-v16-shell-27.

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


## 15/12/2026
- Đề chia ải: tách PART/Passage/Question bằng quy tắc (src/lib/examParse.js), AI chỉ giải đáp án theo lô, song song 3 lô, tự thử lại.
- Chế độ Chọn đề (10 câu từ vựng mỗi đề), điểm cao nhất, Sao lưu/Khôi phục.
- Nghe Đúng/Sai + đoạn văn sau khi nghe; cấu trúc ngữ pháp ẩn/hiện.
- Tailwind build sẵn (css/tailwind.css); `npm run build` gồm cả build:css.

## 13/12/2026
- Sửa lĩnh thưởng khi bấm lặp; đọc song song trong transaction thưởng.
- Luyện tập, bài tập AI, file nghe, 3 đại lộ, khung thông báo cập nhật, tối ưu điện thoại.
