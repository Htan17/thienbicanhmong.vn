# Bản quyền, tài sản bên thứ ba và đóng góp của AI
> Tài liệu này là bản gộp từ nhiều file nhỏ (gộp ngày 13/11/2026). Nguồn gốc từng phần được ghi ở tiêu đề mục (vd. `## PRODUCT_OVERVIEW (13/11/2026)`). Các file nhỏ gốc còn nguyên trong ZIP gốc `THIEN_KIEU_BI_CANH_V15_COMMERCIAL_SOURCE.zip`.

## Quyền sở hữu & phạm vi chuyển nhượng — BẢN NHÁP, CHƯA XÁC MINH
Không phải tư vấn pháp lý. Chủ dự án và bên nhận chuyển nhượng/cấp phép (nếu có) nên nhờ luật sư xác nhận trước khi giao dịch.
| Nhóm | Mô tả | Trạng thái |
|---|---|---|
| Mã do chủ dự án viết | `src/`, `functions/`, `tools/`, CSS | Chủ dự án tự xác nhận quyền chuyển nhượng |
| Mã có AI hỗ trợ | Phần lớn dự án (chủ dự án cho biết có dùng AI) | Quyền sở hữu đầu ra AI phụ thuộc điều khoản của công cụ AI đã dùng và luật từng nước — CHƯA kiểm chứng; công cụ AI, phiên làm việc và điều khoản được ghi tại `docs/legal/AUTHORSHIP_LOG.md` (lập 19/12/2026, còn nhiều ô chờ chủ dự án bổ sung) |
| Thư viện mã nguồn mở | React, Firebase, esbuild, Tailwind, LZString, mammoth, HanziWriter… (CDN/npm) | Giữ nguyên giấy phép gốc của từng thư viện; chưa lập bảng giấy phép (cần mạng + lockfile) |
| Tài nguyên bên thứ ba | Biểu tượng DiceBear (index/boot.js), font/CDN, ảnh nền GIF | CHƯA kiểm kê; không khẳng định độc quyền. Gói không đính kèm tệp nhạc/âm thanh bản quyền (âm thanh do tác giả tự xây dựng/điều chỉnh) |
| Dữ liệu người dùng thật | Firestore production của dự án | KHÔNG nằm trong gói; chuyển giao chỉ khi có căn cứ pháp lý về dữ liệu cá nhân |
| Thương hiệu/tên miền/GitHub Pages | `htan17.github.io/thienbicanhmong.vn` | Không chuyển theo gói; bên nhận (nếu có) tự đặt |
| Điều khoản phi thương mại | `dieu-khoan.html` (mục 0 và phần Tóm tắt) và `index.html` (FAQ) nêu dự án là cá nhân, phi thương mại, chưa đăng ký; `docs/archive/README_V11.md` (lưu trữ) cũng ghi như vậy | KHỚP định hướng cá nhân/cộng đồng hiện hành. "Phi thương mại" (cách vận hành) và ARR (bản quyền) không mâu thuẫn. Nếu sau này bán/cấp phép thì cần văn bản riêng và viết lại điều khoản, chính sách riêng tư. Còn thiếu công bố một số dịch vụ ngoài: xem `LEGAL_CONSISTENCY_REPORT.md` |
Không có số liệu doanh thu/người dùng được kiểm chứng trong gói này; không nêu số liệu đó khi giới thiệu hoặc chuyển nhượng nếu không có bằng chứng.

## THIRD_PARTY_ASSETS (quét source 12/11/2026, đối chiếu lại 19/12/2026 — GIẤY PHÉP CHƯA XÁC MINH ĐẦY ĐỦ)
| Tài sản | Nguồn trong code | Trạng thái |
|---|---|---|
| GIF nền | i.pinimg.com/originals/ea/4b/c9/ea4bc925bb08de1f744e8f9cb3a5f4f8.gif — `src/features/quiz/QuizScreen.jsx`, `src/features/video/VideoQuizModal.jsx` (và bản build trong `js/chunks/`) | Pinterest: chưa rõ chủ sở hữu/license. RỦI RO CAO. Thay bằng tài nguyên có license rõ hoặc nền tự tạo |
| Avatar | api.dicebear.com/7.x (adventurer-neutral, identicon) — `src/app/useRealtimeSync.js`, `src/features/auth/useAuth.js`, `src/features/guild/GuildScreen.jsx`, `src/lib/userData.js` | Dịch vụ ngoài, phụ thuộc runtime. Theo DiceBear (tra 19/12/2026): adventurer-neutral là bản remix tác phẩm của Lisa Wischofsky, CC BY 4.0 (yêu cầu ghi công — gói này chưa có mục ghi công); identicon: CC0 1.0. Cần chốt: ghi công, hoặc thay bằng avatar tự tạo |
| Font | Google Fonts: Be Vietnam Pro, Montserrat, Noto Sans (kèm Noto Sans Math/Symbols/Symbols 2), Playfair Display — `app.html`, `index.html` | Thường là OFL; chưa xác nhận từng họ font; nên self-host |
| Thư viện nạp từ CDN (`app.html`) | unpkg: react@18.3.1, react-dom@18.3.1 · cdnjs: lz-string 1.4.4, mammoth 1.4.21 · jsDelivr: hanzi-writer@3 · gstatic: Firebase SDK 10.7.1 (compat) | Cần kiểm kê giấy phép từng gói. `hanzi-writer@3` chưa ghim phiên bản cụ thể; chưa dùng SRI (`integrity`) |
| Tailwind | `css/tailwind.css` build sẵn (`npm run build:css`); `app.html` không nạp Tailwind CDN (chỉ còn ghi chú và tên host trong `sw.js`) | Giữ giấy phép riêng của Tailwind; chưa có bảng giấy phép (cần lockfile) |
| YouTube | Nhúng qua trình phát IFrame chính thức | Theo Điều khoản YouTube (`dieu-khoan.html` mục 2) |
| Google Gemini | Khoá API do người dùng tự cung cấp (BYOK) | Theo điều khoản Google; đã nêu ở `dieu-khoan.html` mục 5 |
Nhạc/âm thanh: gói này không đính kèm tệp nhạc hay âm thanh có bản quyền của bên thứ ba. Từ 19/12/2026 các tệp trong `audio/` (4 nhạc nền `bgm/*.mp3`: tien-am-co-phong, tinh-tam, hao-khi, son-thuy + 17 hiệu ứng `sfx/*.mp3`; xem `audio/README.md`) được sinh bởi `tools/gen-audio.py` bằng tổng hợp số (sóng sin, nhiễu, thuật toán Karplus-Strong), không dùng mẫu âm hay nhạc có sẵn; `src/lib/audio.js` (`AUDIO_URLS`) trỏ tới các tệp này và không còn hotlink Mixkit. Âm giao diện còn lại tự sinh bằng WebAudio trong `src/lib/audio.js`. Script do AI (Claude Sonnet 5.5) soạn theo yêu cầu của chủ dự án; các bản nhạc nền là bản phối tự động theo thang ngũ cung, chưa được người nghe thẩm định và chưa đăng ký tác quyền riêng. Không lập mục bên thứ ba cho nhạc/âm thanh.

## AI_CONTRIBUTION_RECORD
Theo chủ dự án: một người phát triển chính từ 04/2026, có dùng AI hỗ trợ lập trình. Source không có .git nên KHÔNG có lịch sử commit để phân tách phần AI/phần người. Cần chủ dự án bổ sung: công cụ AI đã dùng, điều khoản của từng công cụ, phần nào do AI viết. Không khẳng định quyền sở hữu khi chưa có chứng cứ. Mẫu ghi và các mốc đã biết: `docs/legal/AUTHORSHIP_LOG.md`.

## Giấy phép của dự án (18/12/2026)
Mã nguồn và tài liệu do chủ dự án tạo được phát hành theo **All Rights Reserved (ARR)** — xem file `LICENSE` ở thư mục gốc. Giấy phép này KHÔNG áp dụng cho thư viện/tài nguyên bên thứ ba ở các bảng trên; chúng giữ giấy phép riêng. Dòng Copyright của `LICENSE` ghi tên Trieu Quoc Doan (王天); nếu cần dùng tên pháp lý khác thì sửa lại cho khớp giấy tờ. Lưu ý: `dieu-khoan.html` đang tuyên bố dự án "phi thương mại"; khớp với định hướng cá nhân/cộng đồng; nếu định bán hoặc cấp phép thì phải viết lại. Không phải tư vấn pháp lý.
