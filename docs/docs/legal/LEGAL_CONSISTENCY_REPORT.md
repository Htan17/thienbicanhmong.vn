# LEGAL_CONSISTENCY_REPORT — Đối chiếu mâu thuẫn pháp lý và tài liệu

Lập 19/12/2026. Không phải tư vấn pháp lý. Số dòng ghi theo gói v31 **trước** các chỉnh sửa của phiên này (sau chỉnh sửa số dòng đã dịch chuyển).

## A. Chuẩn dùng để đối chiếu

- Định hướng: dự án **cá nhân/cộng đồng, phi thương mại**, học tiếng Trung theo HSK 3 (3.0).
- Giấy phép mã nguồn: **ARR**, dòng bản quyền `Copyright (c) 2026 Trieu Quoc Doan (王天)` trong `LICENSE` **giữ nguyên, không đổi**.
- "Phi thương mại" (cách vận hành) và ARR (quyền sao chép/phân phối mã nguồn) **không mâu thuẫn**. Mâu thuẫn thật là khung "Commercial Edition / bán / người mua / bàn giao" còn rải trong tài liệu.

## B. Mâu thuẫn "thương mại / sạch thương mại" ↔ "phi thương mại"

| # | Vị trí (v31) | Nội dung | Xử lý |
|---|---|---|---|
| B1 | `README.md:1` | Tiêu đề "Clean Commercial Edition" | **Đã sửa**: bỏ cụm này; thêm dòng định hướng cá nhân/cộng đồng, HSK 3 (3.0) |
| B2 | `README.md:47-48` | Mục "Trạng thái thương mại" | **Đã sửa** thành "Trạng thái và phạm vi" (phi thương mại, không bán) |
| B3 | `README.md:39,41` | "Người mua", "bàn giao", `commercial/READINESS_AND_ROADMAP.md` ở danh sách đọc tiếp | **Đã sửa**: ghi rõ là tài liệu lịch sử |
| B4 | `package.json:6` | Mô tả "Commercial Edition"; trong khi `LICENSE_AND_ASSETS.md:14` ghi "Mô tả `package.json` đã đổi" (không đúng) | **Đã sửa** mô tả package.json; bỏ câu sai |
| B5 | `docs/legal/LICENSE_AND_ASSETS.md` | Dòng "Điều khoản phi thương mại" ghi như một mâu thuẫn cần xử lý; tiêu đề bảng "QUYỀN THƯƠNG MẠI CHƯA XÁC MINH"; "người mua/người bán" | **Đã sửa**: đánh dấu là KHỚP định hướng; đổi tiêu đề; thay "người mua/người bán" |
| B6 | `docs/commercial/*`, `docs/guides/DEPLOYMENT_AND_HANDOVER.md` | Toàn bộ khung người mua/người bán/bàn giao/định giá | **Đã thêm banner** "tài liệu lịch sử, định hướng hiện hành là cá nhân/cộng đồng"; nội dung giữ nguyên |
| B7 | `docs/README.md` (mục lục) | Mô tả "Triển khai Firebase của người mua, bàn giao…" | **Đã sửa** mô tả; thêm 3 tài liệu pháp lý mới |
| B8 | `docs/ARCHIVE_INDEX.md:7`, `docs/archive/README_V11.md:1` | Ghi "phi thương mại" là **mâu thuẫn với bản thương mại** | **Đã sửa** câu chữ: "phi thương mại" của V11 vẫn khớp; điểm không còn đúng là đường dẫn cũ và gợi ý giấy phép MIT |
| B9 | `docs/archive/README_V11.md:203` | "Chọn và ghi rõ giấy phép (ví dụ MIT)" — xung đột với ARR | **Đã ghi chú** ở banner đầu tệp (tài liệu lưu trữ, giữ nguyên thân) |
| B10 | `docs/technical/KNOWN_ISSUES.md:47` | "Còn tuyên bố phi thương mại… cần thay URL của người bán" | **Đã sửa** thành trạng thái hiện hành |
| B11 | `docs/FILE_INVENTORY.md:19,77`, `docs/CLEANUP_REPORT.md:54`, `docs/commercial/READINESS_AND_ROADMAP.md:26-27` | "URL của người bán", "người mua phải thay" | **Chưa sửa** (ảnh chụp lịch sử, đã có banner ở READINESS); URL `htan17.github.io/thienbicanhmong.vn` là địa chỉ của chính dự án |
| B12 | `.gitignore` (chú thích), `docs/FULL_RESTORE_REPORT_V17.md:26` | Nhắc "bản Commercial phải ignore…" | **Chưa sửa**: lịch sử khôi phục, không ảnh hưởng pháp lý |
| B13 | `dieu-khoan.html` mục 2 | Chỉ có nhãn "Mã nguồn mở" cho thư viện; **không nói gì về bản quyền của chính dự án** → người đọc có thể hiểu nhầm dự án là mã nguồn mở | **Đã sửa**: thêm mục "Bản quyền dự án" (ARR, Triệu Quốc Đoàn / Trieu Quoc Doan / 王天) và đổi nhãn thành "Thư viện và dịch vụ bên thứ ba" |
| B14 | `docs/technical/KNOWN_ISSUES.md:49`, `docs/commercial/READINESS_AND_ROADMAP.md:22,63` ↔ `LICENSE_AND_ASSETS.md` | Hai tài liệu còn liệt kê **Mixkit** trong khi `LICENSE`/`LICENSE_AND_ASSETS.md` đã bỏ | **Đã giải quyết 19/12/2026**: gỡ hotlink Mixkit khỏi code (thay bằng `audio/` sinh từ `tools/gen-audio.py`), hai tài liệu ghi "Mixkit đã gỡ" |

## C. Tham chiếu sai trạng thái và đường dẫn

| # | Vị trí (v31) | Lỗi | Xử lý |
|---|---|---|---|
| C1 | `docs/legal/LICENSE_AND_ASSETS.md:9` | Ghi "ghi lại công cụ/điều khoản vào `docs/legal/LICENSE_AND_ASSETS.md` (chưa tạo)" — chính file đang tồn tại | **Đã sửa**: trỏ tới `docs/legal/AUTHORSHIP_LOG.md` |
| C2 | `docs/legal/LICENSE_AND_ASSETS.md:14` | "dòng ~28, 34" của `dieu-khoan.html`; thực tế là mục 0 và phần Tóm tắt (dòng 33, 35) | **Đã sửa**: trỏ theo mục, không theo số dòng |
| C3 | `docs/legal/LICENSE_AND_ASSETS.md` bảng bên thứ ba | Ghi "Tailwind CDN không nên dùng cho production" — thực tế `app.html` nạp `css/tailwind.css` build sẵn, không nạp CDN | **Đã sửa** |
| C4 | `LICENSE`, `LICENSE_AND_ASSETS.md` | Thiếu **HanziWriter** (nạp từ jsDelivr, có trong `dieu-khoan.html`) | **Đã thêm** |
| C5 | `docs/archive/README_V11.md` (2 liên kết) | liên kết tới `dieu-khoan.html` sai đường dẫn tương đối khi đứng ở `docs/archive/` | **Đã sửa** thành `../../dieu-khoan.html` |
| C6 | `docs/legal/LICENSE_AND_ASSETS.md:2` và các tài liệu gộp | Trỏ tới zip gốc `THIEN_KIEU_BI_CANH_V15_COMMERCIAL_SOURCE.zip` không nằm trong gói | **Chưa sửa**: đúng như ghi ("ngoài thư mục làm việc"); chỉ cần biết khi tra cứu |
| C7 | `docs/legal/LICENSE_AND_ASSETS.md:9` (cũ) | Hứa tạo `AUTHORSHIP`/ghi công cụ AI nhưng chưa có | **Đã lập** `AUTHORSHIP_LOG.md` |
| C8 | Thư mục gốc: `RESTORE_STATUS_V16.md`, `RESTORE_REPORT_FIREBASE.md` | Tài liệu lịch sử nằm ở gốc, ngoài `docs/archive/` | **Chưa chuyển**: ghi vào checklist |

## D. Con số mâu thuẫn giữa các tài liệu

| Chỉ số | Nơi ghi | Đo lại 19/12/2026 | Xử lý |
|---|---|---|---|
| Số unit test | `README.md`: 195 · `docs/PROJECT_STATUS.md`: 152 · `CHANGELOG.md` đợt 25–26: frontend 488–491, root 32, functions 66 | root 32 + frontend 501 + functions 66 = **599**, đều pass | **README đã sửa** (599); `PROJECT_STATUS.md` (ghi ngày 14/11/2026) **chưa sửa** |
| Số dòng `src/App.jsx` | `README.md`: 268 · `docs/FULL_RESTORE_REPORT_V17.md`: 272 | **293** | **README đã sửa** |
| Số chỗ `safeUserUpdate(` | `README.md` (cũ): 19 | 26 lần xuất hiện trong `src/` (không tính file test) | Đã chuyển sang tài liệu nội bộ (mục F) |
| Phiên bản | `package.json`: 15.0.0-rc.0 · `sw.js`: `tkbc-v16-shell-39` · tên gói: v31 · `CHANGELOG` tới 18/12/2026 | — | **Chưa sửa**: cần chủ dự án chốt cách đánh số phiên bản |

## E. Câu chữ / lỗi dịch máy trong `dieu-khoan.html`

| # | Lỗi | Xử lý |
|---|---|---|
| E1 | Mục lục tiếng Việt viết hoa từng chữ (`Trợ Lý Ai Và Khoá Api`, `Thông Tin Về Dự Án`…): dấu hiệu tự động hoá tiêu đề, "AI/API" bị viết thành "Ai/Api" | **Đã sửa**: chữ hoa đầu câu; AI, API viết đúng |
| E2 | Mục lục tiếng Anh: `Ai Assistant And Api Key`, `Accounts And Sign-In`… | **Đã sửa**: `AI assistant and API key`, `Accounts and sign-in`… |
| E3 | Mục 9 có trong nội dung nhưng **thiếu trong mục lục**; lại nằm sau mục 8 "Thay đổi điều khoản" | **Đã thêm vào mục lục**. Chưa đổi thứ tự (đổi số mục sẽ làm lệch các tham chiếu; để chủ dự án quyết định) |
| E4 | Nhãn "Đăng ký/giấy phép" / "Registration/licences" dễ bị đọc nhầm là giấy phép phần mềm | **Đã sửa** thành "Đăng ký hoạt động" / "Registration" |
| E5 | Nhãn "Mã nguồn mở / Open source" cho phần thư viện | **Đã sửa** (xem B13) |
| E6 | Ngày/phiên bản "18/12/2026, 1.2" | **Đã nâng** lên 19/12/2026, phiên bản 1.3 vì có thêm mục bản quyền dự án. Nếu bạn không muốn đổi số phiên bản điều khoản, đặt lại ở hai dòng đầu trang |

## F. Chỗ dieu-khoan.html chưa khớp hành vi thực tế (chưa sửa — cần quyết định)

`dieu-khoan.html` mục 3 nói dữ liệu "chỉ được xử lý bởi nhà cung cấp hạ tầng cần thiết (Google Firebase, GitHub Pages) và nhà cung cấp đăng nhập bạn chọn". Thực tế code còn gọi: **DiceBear** (`seed` là UID hoặc tên hiển thị, gửi tới `api.dicebear.com`), **Google Fonts**, **unpkg / jsDelivr / cdnjs / gstatic** (CDN, lộ IP và User-Agent), **YouTube** (nhúng) và **Gemini** (đã nêu ở mục 5).

Bản sửa ngắn đề xuất (chèn vào cuối mục "Dữ liệu thu thập" hoặc "Không mua bán dữ liệu"), chưa áp dụng:

- VI: *Để hiển thị ứng dụng, trình duyệt của bạn còn tải thư viện và phông chữ từ các CDN (unpkg, jsDelivr, cdnjs, Google Fonts) và ảnh đại diện mặc định từ DiceBear (kèm mã định danh tài khoản hoặc tên hiển thị làm hạt giống ảnh). Các bên này có thể thấy địa chỉ IP của bạn theo chính sách riêng của họ.*
- EN: *To display the app, your browser also loads libraries and fonts from CDNs (unpkg, jsDelivr, cdnjs, Google Fonts) and default avatars from DiceBear (using your account ID or display name as the image seed). These parties may see your IP address under their own policies.*

Hoặc thay avatar DiceBear bằng avatar tự tạo (khi đó không cần câu này cho DiceBear).

## G. Chưa làm và không xác minh

- Không xác minh pháp lý nào; không luật sư nào đã xác nhận `LICENSE`, `dieu-khoan.html` hay các bảng giấy phép.
- Không thêm số người dùng, doanh thu, định giá; không tạo đường dẫn/tệp ngoài những tệp đã liệt kê.
- Không sửa logic game, Cloud Functions, `firestore.rules`. Ngoại lệ có yêu cầu riêng ngày 19/12/2026: gắn âm thanh tự tạo vào app (`AUDIO_URLS`, `sw.js`) và build lại `js/app.min.js` (xem AUTHORSHIP_LOG M13).
- `dieu-khoan.html` không có trong `PRECACHE` của `sw.js`. Nếu thiết bị cũ vẫn hiện bản điều khoản cũ do cache, đổi `VERSION` trong `sw.js` (chưa làm vì ngoài phạm vi).
