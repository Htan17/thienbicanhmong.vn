# Bản cài laptop (exe) và Android (apk)

Cả hai mở web đang chạy ở https://htan17.github.io/thienbicanhmong.vn/ nên sửa web là app tự cập nhật.

## Việc cần làm để thông báo ra ngoài app chạy được
1. Đăng mã nguồn mới lên GitHub Pages như thường lệ.
2. Firebase Console → Project settings → Service accounts → Generate new private key. File này là BÍ MẬT: không commit, không gửi cho ai.
3. Đưa thư mục `push-server/` lên Vercel thành một project riêng (Root Directory = push-server). Thêm biến môi trường:
   - `FIREBASE_SERVICE_ACCOUNT` = toàn bộ nội dung file JSON ở bước 2
   - `ALLOWED_ORIGIN` = https://htan17.github.io
4. Trong `js/firebase-config.js`: `window.TKBC_PUSH_URL = 'https://<tên-project>.vercel.app/api/push';` rồi đăng lại.
5. Người NHẬN bật “Thông báo đẩy ra thiết bị” trên máy của họ. Thử bằng 2 tài khoản: A theo dõi B, máy B đã đóng app.

Nếu đã deploy Cloud Functions (notifyOnFollow/notifyOnLike) thì KHÔNG dùng push-server, tránh gửi trùng.
Máy chủ này gửi theo khung giờ nhận của người dùng (mặc định 07:00–22:00); ngoài giờ thì không đẩy, tin vẫn nằm trong app.
Chế độ gom/tổng hợp không áp dụng ở đây (không có hàng đợi).

## Ẩn thanh địa chỉ trong APK
Tạo repo `htan17.github.io` (gốc tên miền), đặt file `installers/android/assetlinks.json` tại `.well-known/assetlinks.json`,
thêm file rỗng `.nojekyll` để GitHub Pages phục vụ thư mục `.well-known`.
Chưa làm bước này thì app vẫn chạy, chỉ là có thanh địa chỉ ở trên.

## Build lại
- Exe: `cd installers/windows && python3 art.py ../../icons art && makensis -INPUTCHARSET UTF8 setup.nsi`
- Apk: `cd installers/android && KEYSTORE=... KSPASS=... ./build.sh` (giữ khoá ký; mất khoá thì không cập nhật đè được). Tăng `versionCode` mỗi bản.
