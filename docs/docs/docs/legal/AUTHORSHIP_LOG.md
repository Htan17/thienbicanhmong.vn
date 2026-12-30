# AUTHORSHIP_LOG — Nhật ký bằng chứng tác giả

Lập ngày 19/12/2026, ghi nhận lúc 14:27 (GMT+7). Đây là sổ ghi chứng cứ, không phải tư vấn pháp lý và không thay cho xác nhận của luật sư.

- **Tác giả / chủ sở hữu ghi trong `LICENSE`:** Triệu Quốc Đoàn (Trieu Quoc Doan, 王天)
- **Kho mã (theo chủ dự án):** Htan17/Thienbicanhmong.vn
- **Giấy phép:** All Rights Reserved — xem `LICENSE`

## 0. Nguyên tắc đọc và ghi

1. Mỗi dòng có nhãn nguồn: **[CDA nêu]** = chủ dự án tự nêu, chưa có tệp chứng minh trong gói; **[Có trong gói]** = có tài liệu/tệp trong gói này; **[Chưa có]** = chưa có bằng chứng.
2. Việc dùng AI được ghi công khai. Không tự nhận 100% mã nguồn do người viết, và cũng không tự quy phần nào do AI viết khi thiếu bằng chứng: **tỷ lệ người/AI hiện chưa xác định.**
3. Gói v31 trước ngày 19/12/2026 **không có** file này, nên không có bản cũ để giữ nguyên từng chữ. Các mốc cũ dưới đây lấy từ (a) lời chủ dự án và (b) tài liệu có trong gói. Nếu bạn còn bản AUTHORSHIP_LOG cũ ở nơi khác, dán nguyên các dòng cũ vào mục 3 và mục 4, không sửa.
4. Gói không có `.git`: **chưa có commit hash** cho mọi mốc cũ. Giờ (GMT+7) chỉ ghi được khi nguồn có ghi; còn lại để "chưa ghi", không đoán.

## 1. Phân vai: người và AI

| Hạng mục | Phần của người (thiết kế / điều phối / kiểm thử) | Phần có AI hỗ trợ | Bằng chứng trong gói | Nhãn |
|---|---|---|---|---|
| Ý tưởng, định hướng sản phẩm, chủ đề "tu tiên", chọn tính năng | Chủ dự án quyết định | Chưa ghi AI có góp ý hay không | `CHANGELOG.md`, `docs/WORK_LOG.md` (nhiều đợt ghi "theo yêu cầu"); định hướng cá nhân/cộng đồng + HSK 3 (3.0) do chủ dự án nêu | [CDA nêu] [Có trong gói] |
| Điều phối nhiều nhánh làm song song, gộp bản | Chủ dự án điều phối (theo lời chủ dự án) | Người thực hiện từng lần gộp chưa ghi | `CHANGELOG.md`: đợt 11 (gộp `TKBC_fixed` + v10), đợt 14, đợt 18, đợt 22 (gộp v23_1 với nhánh AI Sư Phụ), đợt 26 (gộp v30_nua1, bỏ bản làm song song trùng việc) | [CDA nêu] [Có trong gói] |
| Kiểm thử thực tế, cung cấp ảnh chụp | Ảnh CMD Windows, Emulator UI, Firebase Console; thử nghiệm Fox Runner "sau thử nghiệm thật" — **cần chủ dự án xác nhận người chụp** | AI đọc ảnh, đối chiếu, sửa cấu hình | `docs/WORK_LOG.md` mục 11 và 28; `RESTORE_STATUS_V16.md`; `CHANGELOG.md` (07/12/2026). Ảnh gốc không nằm trong gói | [Có trong gói] ảnh: [Chưa có] |
| Mã client `src/` (React) | Phần tự viết: **chưa xác định** | Chủ dự án cho biết phần lớn dự án có AI hỗ trợ; tỷ lệ chưa xác định | `docs/legal/LICENSE_AND_ASSETS.md`; không có lịch sử commit để tách | [CDA nêu] |
| `functions/`, `firestore.rules*`, `tests/`, `tools/` | Phần tự viết: **chưa xác định** | Như trên | Như trên; `docs/WORK_LOG.md` ghi nhật ký kỹ thuật nhưng không ghi tên tác nhân thực hiện | [CDA nêu] |
| Tài liệu trong `docs/` | Chưa ghi người soạn từng tài liệu | Chưa ghi AI soạn tài liệu nào; riêng ngày 19/12/2026 xem dòng M11–M12 | `docs/WORK_LOG.md`, `docs/CLEANUP_REPORT.md` | [Chưa có] |
| Quyết định giấy phép và nội dung pháp lý (ARR, tóm tắt tiếng Việt, danh sách bên thứ ba, khẳng định âm thanh tự xây dựng) | Chủ dự án quyết định và cung cấp nội dung (19/12/2026) | AI soạn/chỉnh văn bản và tệp theo yêu cầu | Phiên làm việc 19/12/2026 (chưa có ảnh chụp, xem mục 4) | [CDA nêu] |

### Công cụ AI đã dùng

| Công cụ | Phiên bản | Vai trò | Giai đoạn dùng | Đã đọc điều khoản? | Nguồn |
|---|---|---|---|---|---|
| Claude (Anthropic) | Claude Sonnet 5.5 | Trợ lý rà soát kỹ thuật–tài liệu; chỉnh sửa tệp theo yêu cầu | Chắc chắn: phiên 19/12/2026. Các giai đoạn trước: chưa ghi | Chưa | [CDA nêu] |
| AI coding agent | Tên và phiên bản chưa ghi | Viết/sửa mã theo yêu cầu | Chưa ghi | Chưa | [CDA nêu] |
| (công cụ khác nếu có) | | | | | |

Quyền sở hữu đầu ra AI phụ thuộc điều khoản của từng công cụ và luật từng nước; **chưa kiểm chứng** (xem `LICENSE_AND_ASSETS.md`).

## 2. Giới hạn của bộ chứng cứ hiện có

- Không có `.git` → không có commit hash, không có tác giả/ngày commit từng thay đổi.
- Nguồn trong gói chủ yếu ghi ngày, không ghi giờ.
- Không có ảnh chụp prompt/phiên làm việc nào nằm trong gói.
- Các tệp `ban4.html` và bản v8.6.0 không có trong gói, nên chưa có hash cho chúng.

## 3. Dòng thời gian các mốc

| ID | Ngày (GMT+7) | Mốc / phiên bản | Việc chính (theo nguồn) | Người / AI | Nguồn | Nhãn |
|---|---|---|---|---|---|---|
| M0 | 04/2026 (chưa rõ ngày) | Khởi đầu phát triển | Một người phát triển chính, có dùng AI hỗ trợ lập trình | Chủ dự án; AI hỗ trợ (công cụ chưa ghi) | `LICENSE_AND_ASSETS.md` (AI_CONTRIBUTION_RECORD) | [CDA nêu] |
| M1 | Chưa ghi | Bản đơn `ban4.html` | Bản một tệp HTML ban đầu | Chưa ghi | Chủ dự án nêu; `docs/archive/README_V11.md` có mô tả cài đặt đơn file. **Tệp `ban4.html` không có trong gói** | [CDA nêu] [Chưa có] tệp |
| M2 | Chưa ghi | v8.6.0 "Fix Tối Ưu" | Bản sửa tối ưu | Chưa ghi | Chủ dự án nêu. **Tệp không có trong gói** | [CDA nêu] [Chưa có] tệp |
| M3 | Chưa ghi | V11 | README đầy đủ của V11 (mô tả, cài đặt đơn file, lịch sử vá) | Chưa ghi | `docs/archive/README_V11.md` | [Có trong gói] |
| M4 | 12/11/2026 (V14) | V13 (WIP) → V14 | Báo cáo V13 và đối chiếu báo cáo cũ với source ở V14 | Chưa ghi | `docs/archive/FINAL_REPORT_V13.md`, `docs/archive/FULL_SYSTEM_AUDIT_V14.md` | [Có trong gói] |
| M5 | 12–13/11/2026 | V15.0.0-rc.0, phiên "Commercial Edition" (offline) | Build/test/Emulator, sửa phía server, sửa đăng nhập, sắp xếp lại thư mục tài liệu (mục 1–30 của WORK_LOG) | Người: yêu cầu, ảnh CMD/Emulator (mục 11, 28), yêu cầu "gọn gàng, ít file nhỏ" (mục 30). Người thực hiện kỹ thuật từng bước: không ghi tên | `docs/WORK_LOG.md` | [Có trong gói] |
| M6 | 14/11/2026 | Dọn dẹp và chuẩn hoá V15 | Build lại bundle, chạy lại test, đổi tên `docs/history/` → `docs/archive/`; không xoá file, không deploy | Không ghi tên tác nhân | `docs/CLEANUP_REPORT.md`, `docs/CLEANUP_CHANGELOG.md` | [Có trong gói] |
| M7 | 23/11/2026 | Tách `App.jsx` thành `src/app/`, `src/features/*` | Kiểm chứng độc lập bản modular (unit 152/152, `build:check` PASS) | Không ghi tên tác nhân | `docs/WORK_LOG.md` mục 32, `docs/REFACTOR_REPORT.md` | [Có trong gói] |
| M8 | Chưa ghi | V16 / V17 (khôi phục bản FULL) | Audit, tìm nguyên nhân lỗi `auth/api-key-not-valid`, sửa khởi tạo Firebase | Ảnh Console do người cung cấp (người chụp chưa ghi) | `RESTORE_STATUS_V16.md`, `docs/FULL_RESTORE_REPORT_V17.md` | [Có trong gói] |
| M9 | 06–18/12/2026 | Các đợt trong `CHANGELOG.md` (đợt 2 đến đợt 26) | AI Sư Phụ, Fox Runner/Khu Game, Thẻ Vô Cực, tách thư viện Bí Tịch, Đạo Lộ giáo trình PDF + audio, module sách scan, đồng bộ Firestore, Ngữ pháp + quiz, nhật ký nghiên cứu, Data Connect thử nghiệm | Không ghi tên tác nhân; có dấu vết điều phối nhiều nhánh (đợt 11, 14, 18, 22, 26) | `CHANGELOG.md` | [Có trong gói] |
| M10 | 18/12/2026 | Thêm `LICENSE` ARR; `dieu-khoan.html` v1.2 | Giấy phép ARR, ghi tên Trieu Quoc Doan (王天) | Chủ dự án quyết định; tác nhân soạn: chưa ghi | `LICENSE`, `LICENSE_AND_ASSETS.md`, `dieu-khoan.html` | [Có trong gói] |
| M11 | 19/12/2026 (giờ chưa ghi) | Cập nhật ARR (phiên đầu trong ngày) | Đồng bộ `LICENSE` và `docs/LICENSE`; cập nhật tóm tắt tiếng Việt; thu gọn mục bên thứ ba; sửa liên kết `/LICENSE` ở README | Người: đưa nội dung tóm tắt và danh sách bên thứ ba, khẳng định âm thanh tự xây dựng. AI (Claude Sonnet 5.5): sửa tệp, tạo `docs/LICENSE`, đóng gói zip | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M12 | 19/12/2026 14:27 (GMT+7) | Rà soát tài liệu–pháp lý (phiên này) | Lập `AUTHORSHIP_LOG.md`, `LEGAL_CONSISTENCY_REPORT.md`, `PRE_PUBLISH_CHECKLIST.md`; dọn mâu thuẫn trong README/LICENSE_AND_ASSETS/dieu-khoan.html; tách chi tiết bảo mật khỏi README. Không sửa logic game, Cloud Functions, `firestore.rules` | Người: giao 3 đầu việc và phạm vi. AI (Claude Sonnet 5.5): rà soát, soạn và sửa tệp | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M13 | 19/12/2026 (giờ chưa ghi) | Âm thanh tự tạo gắn vào app (phiên cuối trong ngày) | Rà soát nơi tạo/phát âm thanh (`src/lib/audio.js`, `useAudio.js`, `AppHeader.jsx`, `sw.js`); viết `tools/gen-audio.py` (tổng hợp số); sinh 10 tệp `audio/**/*.mp3`; đổi `AUDIO_URLS` sang tệp cục bộ; thêm SFX vào precache `sw.js` (VERSION → `tkbc-v16-shell-40`); thêm `tests/audio-assets.test.mjs`; build lại bundle | Người: yêu cầu "rà soát nơi tạo âm thanh, tạo tệp tương ứng và gán vào app"; **chưa nghe thử**. AI (Claude Sonnet 5.5): viết script, chạy, kiểm tra số liệu (không clip, hai đầu về 0, spectrogram), sửa code, build | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M14 | 19/12/2026 (giờ chưa ghi) | Tối ưu âm thanh, thêm tệp mới | Chuẩn hoá độ to, cắt đuôi, giảm bitrate, sửa điểm nối vòng lặp; thêm 8 hiệu ứng (`error`, `reward`, `levelup`, `fanfare`, `ding`, `magic`, `buy`, `quest_done`) và 3 nhạc nền (`tinh-tam`, `hao-khi`, `son-thuy`); `BGM_TRACKS` trong `src/lib/audio.js`; chuyển bài tự động không phát click (`useAudio.js`); `sw.js` VERSION `tkbc-v16-shell-41`; cập nhật test; build lại bundle | Người: yêu cầu "tối ưu tất cả âm thanh, tạo thêm vài tệp" (câu chữ bị cụt; mình hiểu là tạo thêm một số tệp), **chưa nghe thử**; chọn cụ thể 8 hiệu ứng/3 bài là do AI đề xuất; người đã duyệt toàn bộ phạm vi này ngay trong phiên (19/12/2026) và sẽ nghe thử rồi điều chỉnh sau. AI (Claude Sonnet 5.5): thiết kế, sinh, kiểm tra số liệu, sửa code, build | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M15 | 22/12/2026 (giờ chưa ghi) | Thần Mộc – Mầm Sinh Trưởng; cập nhật ARR | Tính năng cây phát triển theo việc học thật (`src/features/tree/`), nhạc nền WebAudio riêng cho tab, hiệu ứng đung đưa/phát sáng, nút ở Dashboard, `thanMoc` trong hồ sơ người dùng, 19 test mới; `LICENSE`/`docs/LICENSE`, `LICENSE_AND_ASSETS.md`, `CHANGELOG.md`, `appUpdates.js`; `sw.js` VERSION `tkbc-v16-shell-43`; build lại bundle | Người: đưa đặc tả tính năng, 2 ảnh tham khảo (theo chủ dự án: **do AI tạo từ prompt của chủ dự án**; công cụ, prompt gốc và điều khoản chưa ghi — xem `LICENSE_AND_ASSETS.md`), yêu cầu thêm nhạc nền/hiệu ứng, ghi nhật ký, thông báo app, cập nhật ARR. AI (Claude Sonnet 5.5): thiết kế mô hình điểm, viết mã/CSS/test, vẽ SVG thủ tục, chụp thử bằng Chromium, sửa tệp, build, đóng gói; **chưa nghe thử nhạc** | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M16 | 22/12/2026 (giờ chưa ghi) | Tối ưu hiệu ứng cây Thần Mộc | Chia cảnh cây thành nhiều lớp `<svg>` chạy bằng GPU, bỏ filter trên phần tử đang chuyển động, tạm dừng khi ngoài màn hình, chế độ nhẹ cho máy yếu, sửa rò bộ nhớ nhạc nền, làm lại lá/tán cho giống ảnh gốc, thêm test; `sw.js` VERSION `tkbc-v16-shell-44` | Người: yêu cầu "tối ưu lại cái cây hiệu ứng này nọ". AI (Claude Sonnet 5.5): đo, sửa mã/CSS, test, build, đóng gói | Phiên làm việc (chưa có ảnh chụp) | [CDA nêu] |
| M17 | 22/12/2026 (giờ chưa ghi) | Lá và hiệu ứng Thần Mộc, tệp nhạc nền, âm bấm | Chủ dự án yêu cầu; Claude (AI, qua claude.ai) viết thay đổi mã và script sinh âm (đợt 41–45, xem CHANGELOG) |

## 4. Sổ bằng chứng số (commit, giờ, SHA-256, ảnh phiên)

| ID | Commit hash | Ngày giờ (GMT+7) | SHA-256 bản build / zip | Ảnh chụp prompt/phiên (tên tệp + SHA-256) | Ghi chú |
|---|---|---|---|---|---|
| M0–M4 | Chưa có | Chưa ghi | Chưa có | Chưa có | Chờ chủ dự án bổ sung |
| M5 | Chưa có (gói không có `.git`) | 12–13/11/2026, giờ chưa ghi | Chưa có | Chưa có | |
| M6 | Chưa có (gói không có `.git`) | 14/11/2026, giờ chưa ghi | Zip nguồn `THIEN_KIEU_BI_CANH_V15_COMMERCIAL_SOURCE.zip`: `3169f8dd3b92802f84d97c7a1f01fb96389a2244b84b87f36437849e76fa011c` (theo `CLEANUP_REPORT.md`; tệp zip này không có trong gói nên không tự kiểm lại được) | Chưa có | |
| M7 | Chưa có | 23/11/2026, giờ chưa ghi | Mã băm nội dung bundle `6f513e1dc9` (do `build:check` ghi; không phải SHA-256 của tệp, và đã cũ so với v31) | Chưa có | |
| M8–M10 | Chưa có | Chưa ghi giờ | Chưa có | Chưa có | |
| Gói v31 (đầu vào của phiên 19/12) | Chưa có | 19/12/2026, giờ nhận chưa ghi | Zip `TKBC_merged_v31.zip`: `ecd5b8c8e58cf2f59a80235811b3c85741b35a69f6bd418c8abefeade4eb0f0c`; `js/app.min.js`: `165f8f27cc77ea1174ca249acf48dcb4a36470a320e04204ac273ffd2118a40f` | Chưa có | Test chạy lại 19/12/2026: root 32, frontend 501, functions 66 (đều pass) |
| M11 | Chưa có | 19/12/2026, giờ chưa ghi | Xem dòng M12 (cùng zip đầu ra theo thứ tự) | Chưa có | |
| M12 | Chưa có | 19/12/2026 14:27:31 (GMT+7) | Zip đầu ra `TKBC_merged_v31.zip`: SHA-256 **tính sau khi đóng gói** (một tệp không thể chứa hash của chính zip chứa nó) — chạy lệnh ở dưới rồi dán vào đây | Chưa có | Sau M13 `js/app.min.js` đã build lại (xem dòng M13) |
| M13 | Chưa có | 19/12/2026, giờ chưa ghi | (đã bị thay thế bởi M14; giữ để đối chiếu) `js/app.min.js` (sau build): `aa7019670a7ccf41e5d74907f929c5c4270e5ba8b55da9dc4e761add0f247da1` (mã băm nội dung build `aa7019670a`). Tệp âm thanh (SHA-256): `bgm/tien-am-co-phong.mp3` `5802422150af936e90de4f3d1f8281e92d94e1905d51c9e5ff556288060460e2`; `sfx/click` `c40ecf6ddaf6bee63e896638fd06e3af53a43e9848be0bb0d4c87ddfffdd079c`; `sfx/combo` `50f994951b5aaa73344bf0b4544bcde6bd81ae139e5ca2893233b7a1f7b0fa17`; `sfx/correct` `7789cdbd57d3bc69147076815748fefb14d02556508088ef8b94bb24e2dabf05`; `sfx/fail` `b19fa37af8a1e965b0e38dae6d1dfd803879840e18066576c645165e1db1d1eb`; `sfx/gacha` `c3225dced3b43aadec383a0f2212ef2ebc2f3465e40989503cd865c23e8e7913`; `sfx/hint` `533f799dc5972060c4e188eea5ecc2fb355194d06421d8264981cc5a94a69268`; `sfx/success` `8bad83187f14d8972e4a5763984aa4bea60c5b7b6ca16196f102139ffd1edf9c`; `sfx/victory` `e37a05988d4b06132adcd45bb91375a691fc17fca06beff315ce9d037a83b2c3`; `sfx/wrong` `cf08dc90bc1bb7461ef7803dc2b567e38f1dbae88a9dfdc7d8c57e24beb1aabb` | Chưa có | Test chạy lại: root 35, frontend 501, functions 66 (đều pass). Chạy lại `tools/gen-audio.py` cho cùng nội dung nhạc (mã hoá mp3 có thể khác byte nếu khác phiên bản ffmpeg) |
| M14 | Chưa có | 19/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `fcc2608da779359e446873750682fc1ef94d44cfb3d0527438174f83ac456480` (mã băm nội dung build `fcc2608da7`). Tệp âm thanh (SHA-256, thay thế danh sách ở M13): `bgm/hao-khi.mp3` `58575b00c975d823869ba93050d9890b9334a771c55fca3ce92a9e919367610a`; `bgm/son-thuy.mp3` `f2c16e34e83548596fc908e1ec20ef6153823eb1e5a0091d4ae6db17c5ae3c2c`; `bgm/tien-am-co-phong.mp3` `8a77bbd7cabf2ec64bcc724f49036b1b40fd1be1f2ca7672cd4d83699456ed20`; `bgm/tinh-tam.mp3` `87a3f1a0b2e691bd7fa3df4929f2661a6cb9a234d808ba25bafbf7e6f8e8c467`; `sfx/buy.mp3` `29c8ca02f0671a4b1d38b137f2992531de3c3177c4586c9358f17121a88fd368`; `sfx/click.mp3` `2ea479189998614b0e97ac8d5e25ecd6dfedd4fe0abf46085e7ecc56a7510d5a`; `sfx/combo.mp3` `4d2bbecd83e938bf8fa6279d2c78903c925ff34033dd6e54470f91e0b48c5536`; `sfx/correct.mp3` `8bb2fa84a76c465940e185b5645d2447c70d8febef463141e55726f7d94fe03e`; `sfx/ding.mp3` `6846ac3b1b3303a2ff84b4f3fee09dc66aa2c0f96ee14cb3c661a5a5e2cbe2a8`; `sfx/error.mp3` `fa09fa6d05dbd7fbf18e67f9c3e0d1bb64d77f55ef7ceb9b3ca8390f09fe605e`; `sfx/fail.mp3` `0ca6f46422584f945c38b1f7e5a39987b2f66218ba63863f971aff258e4f136b`; `sfx/fanfare.mp3` `01b88b19afd4d41459a1dd7fb09784452963771ba050676278b7c396f0d499d2`; `sfx/gacha.mp3` `f5ae70886dcc92da1880c9fcfb2e574d066db184f11d953e77e0067bf009a228`; `sfx/hint.mp3` `a44d6664892612b9ab24fbd0b5ba169eff035abc744f3bc78de208114938d3e5`; `sfx/levelup.mp3` `9f5eab39e070cc096c7f9edc1874d59195d3b8bf79e9c7a4e2fe69ea79407f1d`; `sfx/magic.mp3` `3a7dea5e967e14d816cbbecef920cb01c1b2d83a537e50b6e99e7d92523809dc`; `sfx/quest_done.mp3` `705bc37dc15086f3f15814aa5cfba5bb54858719eb783a978e71890286a89089`; `sfx/reward.mp3` `de7720ea8181ef8197f2138c35f5a948067bcfbe79f54269341829e0fec87de5`; `sfx/success.mp3` `618e9b6ec388eb05d31eeb9fd29d59abb5d814d4e9d49c1e5532331bf2eb8d19`; `sfx/victory.mp3` `74acb51dc5a810f085af572bbb348df6f1aa7d8ba62d8ba2b5d1439d0c14e7c9`; `sfx/wrong.mp3` `6b51b34b2389d8c1f9ea7aaba384d4f04aa49c40b2e31a4704b86a08d7d919b6` | Chưa có | Test chạy lại: root 36, frontend 501, functions 66 (đều pass). Mã hoá mp3 có thể khác byte nếu khác phiên bản ffmpeg |
| M15 | Chưa có | 22/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `5c00248786eca462b503008b2c6a59a7c982734716576111ad0db68e60b8f496` (mã băm nội dung build `5c00248786`). Zip đầu ra: SHA-256 tính sau khi đóng gói (xem tin nhắn bàn giao) | Chưa có | Test chạy lại: root 43, frontend 536, functions 66 (đều pass); `build.mjs --check` PASS |
| M16 | Chưa có | 22/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `67ae13ef1a3a5fe5afab9bb2ac3404925297067061c8cf53c41c0fbe790e9fe6` | Chưa có | Test: root 43, frontend 537, functions 66 pass; `build.mjs --check` PASS |
| M17 | Chưa có | 22/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `57f7c46ee7b8fb0e576ca126640d8304650ee4ac246d034ecd6a6190754e89db` | Chưa có | Test: root 43, frontend 537, functions 66 pass; chưa thử trên máy thật |
| M18 | Chưa có | 23/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `741e9eb971b7470470754335ee94b4ee0c54762bf8c51d3b63d5c18ee1564d2b`. Thuốc Thần Mộc, tiếng Anh, chỉ mục Firestore/Data Connect; soạn với hỗ trợ AI (Claude Sonnet 5.5 và 5.6) | Chưa có | Test: root 45, frontend 547, functions 66 pass; `build.mjs --check` PASS; chưa triển khai, chưa thử trên máy thật |
| M19 | Chưa có | 23/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `d6341d30381bd1f2cb9e9ca0f15a9fc5b419824cdffbee961023b6795df384dd`. Sổ Lá Thành Ngữ, trời theo giờ; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | Xem test bàn giao; chưa thử trên máy thật |
| M20 | Chưa có | 23/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `d50d7c966091593c588accf4b07151288377b7898ade9cb8ee500961bc23d3c2`. Nâng gói phát triển, nén ảnh `icons/*.png`; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | root 45, frontend 550, functions 66 pass; chưa chạy test rules |
| M21 | Chưa có | 23/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `89ce0135461ace876021e04772125736c08d76bcfc7377ebade8106b0394d45a`. Tối ưu hiệu ứng Thần Mộc; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | root 45, frontend 550, functions 66 pass |
| M22 | Chưa có | 23/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `69d283eeb9bbf769fe4794ac3505f41e25c4efc940743fa9e939fdab6ec5a619`. UI/UX và đồng bộ nhiều thiết bị cho Thần Mộc; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | Chưa thử trên Firestore thật |
| M23 | Chưa có | 24/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `23115db98416ea2e14da754d76fd12c035f2d8ca66ab91cd4c387fb71e55ab54`. Sửa nhận thưởng mùa BXH; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | Chưa thử trên Firestore thật |
| M24 | Chưa có | 27/12/2026, giờ chưa ghi | `js/app.min.js` (sau build): `d1169d7239e68fa77978c38632e4505acff508675ae3e18105c1336c040a1459`. Bố cục máy tính bảng/máy tính, bảng màu dịu, sửa chuỗi ngày và một số lỗi; soạn với hỗ trợ AI (Claude Sonnet 5.6) | Chưa có | root 45, frontend 574, functions 66 pass; chỉ thử Firebase giả, chưa triển khai |

### Lệnh lấy bằng chứng (chạy trên máy của bạn)

```
sha256sum TKBC_merged_v31.zip js/app.min.js        # macOS: shasum -a 256 <tệp>
git rev-parse HEAD                                  # commit hash hiện tại
git log --format="%H %cI %an %s" > git-log.txt      # lịch sử commit đầy đủ (kho GitHub)
TZ=Asia/Ho_Chi_Minh date -Iseconds                  # thời điểm GMT+7
```

### Quy cách lưu ảnh chụp prompt/phiên

- Tên tệp gợi ý: `AAAAMMDD-HHMM_gmt7_<mô-tả-ngắn>.png`; ghi cả SHA-256 của tệp ảnh vào bảng trên.
- Ảnh có thể chứa khoá API, email, UID hoặc dữ liệu riêng: che các phần đó trước khi lưu, và **lưu ngoài kho công khai** (ổ riêng/kho riêng). Trong kho chỉ giữ tên tệp và hash.

## 5. Mẫu mục nhập cho phiên mới

```
### Mxx — <ngày giờ GMT+7> — <tên phiên bản/việc>
- Người (thiết kế/điều phối/kiểm thử): <đã làm gì, đã yêu cầu gì, đã kiểm thử gì>
- AI (công cụ + phiên bản): <đã viết/sửa gì, tệp nào>
- Commit hash: <hash hoặc "chưa commit">
- SHA-256 zip/build: <hash>
- Ảnh chụp prompt/phiên: <tên tệp + SHA-256, lưu ngoài kho công khai>
- Nhãn nguồn: [CDA nêu] / [Có trong gói] / [Chưa có]
```

## 6. Việc chủ dự án cần bổ sung
0. (M15) Công cụ tạo ảnh AI cho 2 ảnh Thần Mộc: tên, phiên bản, ngày tạo, prompt gốc, điều khoản sử dụng và ảnh chụp phiên (kèm hash).

1. Ngày và tệp của `ban4.html` và v8.6.0 "Fix Tối Ưu" (nếu còn), kèm SHA-256.
2. Nếu kho GitHub có lịch sử: xuất `git log` (lệnh ở mục 4) và dán commit đầu tiên, commit của từng mốc M5–M10.
3. Tên và phiên bản của "AI coding agent", các công cụ AI khác từng dùng, giai đoạn dùng, và điều khoản của từng công cụ.
4. Ảnh chụp prompt/phiên quan trọng (đã che thông tin nhạy cảm) và hash của chúng.
5. Phần mã/tài liệu do chính bạn viết tay hoặc viết lại (nếu có thể liệt kê theo tệp), để tách khỏi phần AI soạn.
