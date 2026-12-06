import { T } from '../../lib/i18n.js';

// Email thật = email đăng nhập của tài khoản khi KHÔNG phải email giả nội bộ. KHÔNG lưu vào Firestore (hồ sơ người dùng ai đăng nhập cũng đọc được).
export const looksLikeEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

export const realEmailOf = (fb) => { const e = (fb && fb.email) || ''; return e && !e.toLowerCase().endsWith('@thienkieu.com') ? e : ''; };

// Nhà cung cấp đăng nhập xã hội. `needs` = mục phải được BẬT trong Firebase Console → Authentication → Sign-in method.
export const SOCIAL = Object.freeze({
    google: { id: 'google.com', name: 'Google', needs: 'Google' },
    twitter: { id: 'twitter.com', name: 'X (Twitter)', needs: 'Twitter' },
    yahoo: { id: 'yahoo.com', name: 'Yahoo', needs: 'Yahoo' },
    microsoft: { id: 'microsoft.com', name: 'Microsoft', needs: 'Microsoft' },
});
export const makeProvider = (key) => {
    const fb = window.firebase.auth;
    if (key === 'google') return new fb.GoogleAuthProvider();
    if (key === 'twitter') return new fb.TwitterAuthProvider();
    if (key === 'yahoo') { const p = new fb.OAuthProvider('yahoo.com'); p.addScope('mail-r'); return p; }
    if (key === 'microsoft') { const p = new fb.OAuthProvider('microsoft.com'); p.setCustomParameters({ prompt: 'select_account' }); return p; }
    throw new Error('provider?');
};
// Gọi lúc cần (KHÔNG tính một lần khi nạp module: lúc đó chưa có người dùng nên luôn ra false — lỗi cũ của isGoogleLinked).
export const isProviderLinked = (fbUser, key) => { const id = SOCIAL[key] && SOCIAL[key].id; return !!id && ((fbUser && fbUser.providerData) || []).some((p) => p && p.providerId === id); };

// Dịch mã lỗi Firebase Auth sang thông báo dễ hiểu (Việt/Anh). `name` = tên nhà cung cấp nếu lỗi đến từ đăng nhập xã hội.
export const translateAuthError = (e, name) => {
    const code = (e && e.code) || '';
    const prov = name || '';
    if (code === 'auth/email-already-in-use') return T('Đạo hiệu/Email này đã có người dùng! Hãy đổi tên khác, hoặc chuyển sang Đăng nhập nếu đây là tài khoản của bạn.', 'This username/email is already in use. Choose another, or switch to Sign in if this is your account.');
    if (code === 'auth/weak-password') return T('Mật khẩu quá yếu! Cần ít nhất 6 ký tự.', 'Password is too weak. Use at least 6 characters.');
    if (code === 'auth/invalid-email') return T('Tên đăng nhập/Email không hợp lệ! Tên chỉ dùng chữ không dấu (a-z) và số, không khoảng trắng; email cần đúng dạng ten@mien.com.', 'Invalid username/email. Usernames use letters (a-z) and digits only; emails must look like name@domain.com.');
    if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials' || code === 'auth/invalid-credential') return T('Tên đăng nhập/Email hoặc mật khẩu không đúng!', 'Incorrect username/email or password.');
    if (code === 'auth/operation-not-allowed') return prov
        ? T('Đăng nhập bằng ' + prov + ' chưa được bật. Quản trị viên cần bật nhà cung cấp "' + prov + '" trong Firebase Console → Authentication → Sign-in method.', 'Sign-in with ' + prov + ' is not enabled yet. The admin must enable the "' + prov + '" provider in Firebase Console → Authentication → Sign-in method.')
        : T('Phương thức đăng nhập này đang bị khoá phía máy chủ! Hãy báo quản trị viên bật mục "Email/Password" trong Firebase Authentication.', 'This sign-in method is disabled on the server. Ask the admin to enable "Email/Password" in Firebase Authentication.');
    if (code === 'auth/timeout') return T('Máy chủ phản hồi quá lâu. Mạng đang chậm hoặc nhà cung cấp đăng nhập đang bận — hãy kiểm tra kết nối rồi thử lại.', 'The server took too long to respond. Your network is slow or the sign-in provider is busy — check your connection and try again.');
    if (code === 'auth/network-request-failed') return T('Lỗi kết nối mạng! Kiểm tra lại đường truyền.', 'Network error. Check your connection.');
    if (code === 'auth/api-key-not-valid.-please-pass-a-valid-api-key.' || code === 'auth/invalid-api-key') return T('Khoá API Firebase của bản triển khai này không hợp lệ (sai khoá, đã bị xoá, hoặc js/firebase-config.js không được nạp đúng). Hãy báo quản trị viên đối chiếu apiKey với Firebase Console → Project settings → Web app.', 'The Firebase API key of this deployment is invalid (wrong, deleted, or js/firebase-config.js failed to load). Ask the admin to check apiKey in Firebase Console → Project settings → Web app.');
    if (code === 'auth/unauthorized-domain') return T('Tên miền này chưa được cho phép đăng nhập. Quản trị viên cần thêm vào Firebase Console → Authentication → Settings → Authorized domains.', 'This domain is not authorised for sign-in. The admin must add it in Firebase Console → Authentication → Settings → Authorized domains.');
    if (code === 'auth/popup-blocked') return T('Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép popup cho trang này rồi thử lại.', 'Your browser blocked the sign-in pop-up. Allow pop-ups for this site and try again.');
    if (code === 'auth/too-many-requests') return T('Thử quá nhiều lần! Xin chờ ít phút rồi thử lại.', 'Too many attempts. Please wait a few minutes and try again.');
    if (code === 'auth/user-disabled') return T('Tài khoản này đã bị khoá.', 'This account has been disabled.');
    if (code === 'auth/account-exists-with-different-credential') return T('Email này đã được đăng ký bằng một cách đăng nhập khác (ví dụ Google hoặc Email/Mật khẩu). Hãy đăng nhập bằng cách cũ, rồi liên kết thêm ' + (prov || 'nhà cung cấp mới') + ' trong Hồ sơ → Bảo mật.', 'This email is already registered with a different sign-in method (e.g. Google or Email/Password). Sign in with the original method, then link ' + (prov || 'the new provider') + ' under Profile → Security.');
    if (code === 'auth/web-storage-unsupported') return T('Trình duyệt đang chặn lưu trữ cục bộ (chế độ riêng tư hoặc chặn cookie). Hãy bật lại rồi thử.', 'Your browser is blocking local storage (private mode or blocked cookies). Enable it and try again.');
    return T('Lỗi: ', 'Error: ') + ((e && e.message) || T('Không rõ nguyên nhân', 'Unknown cause'));
};

// Chuyển Đạo Hiệu (có thể chứa tiếng Việt có dấu, khoảng trắng...) thành chuỗi thuần
// a-z0-9 an toàn để ghép vào email giả (fakeEmail) gửi lên Firebase Auth. TRƯỚC ĐÂY thiếu bước
// này -> Đạo hiệu có dấu/khoảng trắng (VD: "Tiểu Long") sẽ tạo ra email không hợp lệ
// (VD: "tiểu long@thienkieu.com") khiến Firebase luôn trả lỗi auth/invalid-email và
// KHÔNG THỂ tạo tài khoản mới bằng Mật Mã, dù giao diện không báo rõ nguyên nhân thật sự.
export const slugifyName = (raw) => raw
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // bỏ dấu tiếng Việt
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ''); // chỉ giữ lại chữ không dấu và số

