# Thiên Kiêu Bí Cảnh — V15.0.0-rc.0

Ứng dụng web học tập theo cơ chế trò chơi chủ đề tu tiên: quiz, ôn thẻ lặp lại (SRS), học qua video, nhập đề từ DOCX, tạo câu hỏi bằng Gemini (khoá của người dùng), cửa hàng, gacha, Tông môn, mùa giải, bảng xếp hạng. Định hướng: dự án cá nhân/cộng đồng, phi thương mại, học tiếng Trung theo giáo trình HSK 3 (3.0).

> **Trạng thái: release candidate, NOT PRODUCTION READY.** Unit test (603: root 36, frontend 501, functions 66; chạy lại 19/12/2026) đạt; Emulator, Rules, Integration, E2E và load test **chưa có kết quả**; chưa có lockfile. Chi tiết trung thực: [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).

## Công nghệ
Frontend React tĩnh (build bằng esbuild từ `src/` ra `js/app.min.js`; React/Firebase SDK nạp qua CDN trong `app.html`) · Firebase Auth, Firestore, Cloud Functions (Node 22, region `asia-southeast1`), Hosting · Tailwind (build tuỳ chọn) · Gemini theo khoá của người dùng (BYOK).

## Yêu cầu
Node 22.x (`.nvmrc`), npm 10. Firebase Emulator cần Java và `firebase-tools` (có trong devDependencies sau khi cài).

## Cài đặt và chạy
```
npm install              # lần đầu (gói CHƯA có package-lock.json); sau khi commit lockfile thì dùng: npm ci
cd functions && npm install && cd ..
npm run check            # kiểm tra môi trường/cấu trúc (hiện báo FAIL lockfile cho tới khi tạo lockfile)
npm run build            # src/ -> js/app.min.js (và cập nhật ?v= trong app.html)
npm run build:check      # xác nhận bundle khớp src/ (cần đúng phiên bản esbuild đã build)
npm run test:all         # unit test (root + frontend + functions), không cần mạng/Emulator
npm run emulators        # Emulator Auth/Firestore/Functions/Hosting/Pub/Sub, project giả demo-tkbc
```
Khi Emulator đang chạy, ở terminal khác: `npm run emulators:seed`, `npm run test:integration`. `npm run test:rules` tự bật Firestore Emulator (cổng 8080), cần tắt Emulator đang chạy trước. Cấu hình client cho project của bạn: sao chép `js/firebase-config.example.js` thành `js/firebase-config.js` (đã nằm trong `.gitignore`). Hướng dẫn đầy đủ: [`docs/guides/LOCAL_DEVELOPMENT.md`](docs/guides/LOCAL_DEVELOPMENT.md).

## Cấu trúc thư mục
| Đường dẫn | Nội dung |
|---|---|
| `src/` | Mã nguồn React: `App.jsx` (điều phối, 293 dòng), `app/` (hook lõi/điều hướng/đồng bộ), `features/` (14 nhóm tính năng: hook + màn hình), `components/`, `lib/`, `config/`, và module theo tính năng `adaptive/`, `docx-import/`, `quiz-v2/` |
| `functions/` | Cloud Functions: `index.js`, `lib/` (logic thuần), `scripts/` (admin/di trú, chạy bằng Admin SDK), `test/` |
| `tests/` | `rules/` (Firestore Rules), `integration/` (Emulator), `fixtures/`, và test lọc nội dung/kiểm duyệt |
| `tools/` | Build, test runner, preflight, seed Emulator, sinh tài liệu; vài script một lần (xem `docs/FILE_INVENTORY.md`) |
| `index.html` | Trang giới thiệu (nút **Bắt đầu** → `app.html`) |
| `app.html`, `sw.js`, `js/`, `css/`, `dieu-khoan.html` | Ứng dụng + service worker (chạy offline) + trang điều khoản; `js/app.min.js` là **bản build**, `js/guard.js` kiểm tra thư viện/ngoại tuyến |
| `firebase*.json`, `firestore.rules`, `firestore.rules.hardened`, `firestore.indexes.json`, `.firebaserc.example`, `.env.example` | Cấu hình Firebase. `firestore.rules` là bản đang dùng; `firestore.rules.hardened` là bản siết chặt, chưa kích hoạt |
| `audio/` | Âm thanh mặc định: 17 hiệu ứng (`sfx/`) + 4 nhạc nền (`bgm/`), do `tools/gen-audio.py` sinh bằng tổng hợp số, không dùng mẫu bên thứ ba |
| `docs/` | Toàn bộ tài liệu, mục lục tại [`docs/README.md`](docs/README.md); tài liệu cũ ở `docs/archive/` |

## Tài liệu nên đọc tiếp
1. [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) — trạng thái hiện hành và bằng chứng
2. [`docs/guides/DEPLOYMENT_AND_HANDOVER.md`](docs/guides/DEPLOYMENT_AND_HANDOVER.md) — triển khai Firebase riêng và sao lưu/khôi phục (phần người mua/bàn giao chỉ còn giá trị lịch sử)
3. [`docs/technical/ARCHITECTURE.md`](docs/technical/ARCHITECTURE.md) · [`API_DOCUMENTATION.md`](docs/technical/API_DOCUMENTATION.md) · [`TEST_REPORT.md`](docs/technical/TEST_REPORT.md)
4. [`docs/legal/LICENSE_AND_ASSETS.md`](docs/legal/LICENSE_AND_ASSETS.md) · [`AUTHORSHIP_LOG.md`](docs/legal/AUTHORSHIP_LOG.md) · [`PRE_PUBLISH_CHECKLIST.md`](docs/legal/PRE_PUBLISH_CHECKLIST.md) · [`docs/commercial/READINESS_AND_ROADMAP.md`](docs/commercial/READINESS_AND_ROADMAP.md) (lịch sử)
5. [`docs/NEXT_TASKS.md`](docs/NEXT_TASKS.md) · [`CHANGELOG.md`](CHANGELOG.md) · [`docs/CLEANUP_REPORT.md`](docs/CLEANUP_REPORT.md)

## Giới hạn hiện tại
Chưa sẵn sàng production: còn hạng mục bảo mật, kiểm thử và pháp lý đang xử lý; chi tiết kỹ thuật không công bố ở README. `App.jsx` đã tách (4.757 → 293 dòng đếm lại 19/12/2026, xem [`docs/REFACTOR_REPORT.md`](docs/REFACTOR_REPORT.md)). Tài nguyên bên thứ ba và quyền sở hữu chưa xác minh hết (đã có file `LICENSE` — All Rights Reserved — nhưng chưa được luật sư xác nhận); xem [`docs/legal/PRE_PUBLISH_CHECKLIST.md`](docs/legal/PRE_PUBLISH_CHECKLIST.md).

## Trạng thái và phạm vi
Dự án cá nhân/cộng đồng, phi thương mại, không bán. Chưa đủ điều kiện vận hành như sản phẩm ổn định. Không có số liệu người dùng, doanh thu hay định giá được kiểm chứng trong gói này.

## Cập nhật 13/12/2026

- Khung Tu Luyện: tab Từ vựng / Bài khoá / Luyện tập / Bài tập, canh nhịp audio, tự lật trang.
- AI cắt bài tập thành Ải (cần khoá Gemini). Bài tập và nhịp audio lưu ở localStorage của máy.
- Đợt này không đổi `firestore.rules`. Nếu dự án chưa deploy rules hiện hành: `firebase deploy --only firestore:rules`.
- Build: `npm ci && npm run build`.

## Giấy phép
**All Rights Reserved (ARR) — bảo lưu mọi quyền.** Bản quyền © 2026 Trieu Quoc Doan (王天). Xem [`LICENSE`](/LICENSE). Không được sao chép, chỉnh sửa, phân phối, triển khai hay bán lại nếu chưa có văn bản đồng ý của chủ sở hữu. Thư viện và tài nguyên bên thứ ba giữ giấy phép riêng ([`docs/legal/LICENSE_AND_ASSETS.md`](docs/legal/LICENSE_AND_ASSETS.md)).

Điều khoản dành cho người dùng ứng dụng nằm ở [`dieu-khoan.html`](dieu-khoan.html); đó là điều khoản sử dụng dịch vụ, khác với giấy phép mã nguồn ở trên.
