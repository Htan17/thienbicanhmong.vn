import { auth, firestore, socialWarmup } from '../../config/firebase.js';
import { deleteAccount } from '../../lib/serverApi.js';
import { nameTaken } from '../../lib/directApi.js';
import { generateGameId } from '../../lib/userData.js';
import { isPublicTextBlocked, isReservedName } from '../../lib/contentFilter.js';
import { shortErr } from '../../lib/format.js';
import { looksLikeEmail, translateAuthError, slugifyName, realEmailOf, SOCIAL, makeProvider } from './authHelpers.js';
import { T } from '../../lib/i18n.js';
import { AUTH_TIMEOUT, createSingleFlight, withTimeout } from './authFlow.js';
import { tend, tlog, tstart } from '../../lib/devTiming.js';

const { useState, useEffect, useRef } = React;

export function useAuth({ core, audio }) {
    const { allUsers } = core;
    const { playSfx } = audio;
    const [pwdModal, setPwdModal] = useState({ show: false, val: '', oldVal: '' });
    // 🔥 KHÔI PHỤC CHUỖI ĐIỂM DANH: nếu bỏ lỡ quá 24h (không chơi hôm qua), thay vì âm thầm reset
    // về 1 như trước, hiện 3 lựa chọn: Học để khôi phục / Dùng Linh Thạch / Dùng Danh Vọng (Sao).
    const [agreeTerms, setAgreeTerms] = useState(false);
    // Auth State
    const [authMode, setAuthMode] = useState('login');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPwd, setShowPwd] = useState(false);
    // Cách đăng ký: 'name' = Danh xưng + mật khẩu (email giả nội bộ, như trước) | 'email' = Email thật + mật khẩu (có thư xác minh, tự khôi phục được mật khẩu).
    const [regMethod, setRegMethod] = useState('name');
    const [busyProv, setBusyProv] = useState('');
    // Điện thoại: khung đăng nhập Google/X/Yahoo đang nạp ngầm -> tạm khoá 3 nút đó (ô mật khẩu vẫn dùng ngay được).
    const [socialPreparing, setSocialPreparing] = useState(() => !!(socialWarmup && socialWarmup.pending));
    useEffect(() => { let on = true; if (socialWarmup) socialWarmup.promise.then(() => { if (on) setSocialPreparing(false); }); return () => { on = false; }; }, []);
    // Khóa DUY NHẤT cho mọi thao tác đăng nhập/đăng ký (mật khẩu, mạng xã hội): chống bấm đúp & hai luồng chạy chồng nhau. Luôn nhả ở finally.
    const [authBusy, setAuthBusy] = useState(false);
    const flightRef = useRef(null); if (!flightRef.current) flightRef.current = createSingleFlight((b) => setAuthBusy(b));
    // Trình duyệt chặn popup -> đã chuyển sang trang đăng nhập (redirect): khi quay lại cần đọc kết quả/lỗi.
    useEffect(() => { let on = true; tstart('auth:redirectResult'); try { auth.getRedirectResult().then(() => tend('auth:redirectResult')).catch((e) => { tend('auth:redirectResult', 'lỗi ' + ((e && e.code) || '')); if (on && e && e.code !== 'auth/no-auth-event') alert(translateAuthError(e)); }); } catch (e) { /* SDK cũ */ } return () => { on = false; }; }, []);
    // ✉️ EMAIL KHÔI PHỤC MẬT MÃ: đăng ký bằng Đạo Hiệu dùng email giả nội bộ nên không tự khôi
    // phục được. Cho phép liên kết thêm 1 email thật để gửi LIÊN KẾT khôi phục khi quên mật mã.
    const [recoveryEmailInput, setRecoveryEmailInput] = useState('');
    // Xoá tài khoản vĩnh viễn: xác nhận 2 lớp (hộp thoại + gõ chính xác "XOA"); máy chủ xoá hồ sơ, dữ liệu con, tên đăng nhập và tài khoản Auth.
    const handleDeleteAccount = async () => {
        if (!await askConfirm(T("XOÁ VĨNH VIỄN tài khoản? Toàn bộ hồ sơ, Linh Thạch, vật phẩm, Bí Tịch sẽ mất và KHÔNG THỂ khôi phục.", "PERMANENTLY delete your account? Your profile, points, items and quizzes will be lost and CANNOT be recovered."))) return;
        const typed = window.prompt(T('Gõ XOA (viết hoa) để xác nhận xoá tài khoản:', 'Type XOA (capital letters) to confirm account deletion:'));
        if (typed !== 'XOA') return alert(T('Đã huỷ: chưa gõ đúng XOA.', 'Cancelled: you did not type XOA correctly.'));
        try { await deleteAccount(); }
        catch (e) {
            // Cloud Function chưa deploy / lỗi mạng tới Functions (gói Spark): xoá phía máy khách để người dùng KHÔNG bị kẹt.
            // Xoá được các dữ liệu con do chính họ sở hữu + tài khoản đăng nhập (Auth). Hồ sơ users/{uid} do Rules chỉ cho Function xoá → còn lại để quản trị dọn.
            const c = String((e && e.code) || '') + ' ' + String((e && e.message) || '');
            if (!/unavailable|internal|not-found|deadline|functions|kết nối|NOT_FOUND|failed-precondition/i.test(c)) { playSfx('ERROR'); return alert(T('Xoá tài khoản thất bại: ', 'Account deletion failed: ') + shortErr((e && e.message) || String(e))); }
            try {
                const cu = auth.currentUser; if (!cu) throw new Error('Chưa đăng nhập');
                const uid = cu.uid, fs = firestore;
                // Firebase đòi đăng nhập gần đây mới cho xoá Auth: kiểm TRƯỚC, kẻo mất dữ liệu mà tài khoản vẫn còn.
                if (Date.now() - Date.parse((cu.metadata || {}).lastSignInTime) > 4 * 60000) throw Object.assign(new Error('recent-login'), { code: 'auth/requires-recent-login' });
                for (const col of ['srs', 'notifications', 'following', 'friends', 'private', 'devices', 'friendRequests', 'guildInvites']) { try { for (let i = 0; i < 100; i++) { const sn = await fs.collection('users').doc(uid).collection(col).limit(100).get(); if (!sn.size) break; const b = fs.batch(); sn.docs.forEach(dc => b.delete(dc.ref)); await b.commit(); if (sn.size < 100) break; } /* Rules: thông báo chỉ list tối đa 100 */ } catch (e2) { /* rules không cho xoá mục này: bỏ qua */ } }
                try { await fs.collection('users').doc(uid).update({ deletionRequestedAt: Date.now() }); } catch (e2) { /* không bắt buộc */ }
                try { await fs.collection('publicPrefs').doc(uid).delete(); } catch (e2) { /* bỏ qua */ }
                await cu.delete();
                alert(T('Đã xoá tài khoản đăng nhập. Hồ sơ công khai vẫn còn trên máy chủ, hãy liên hệ quản trị để xoá nốt. Mã tài khoản: ' + uid, 'Sign-in account deleted. Your public profile is still on the server; contact the admin to remove it. Account ID: ' + uid));
            } catch (e3) {
                playSfx('ERROR');
                if (e3 && e3.code === 'auth/requires-recent-login') return alert(T('Để xoá tài khoản cần đăng nhập lại vừa xong (bảo mật). Hãy ĐĂNG XUẤT, đăng nhập lại rồi bấm Xoá tài khoản ngay.', 'For security you must have signed in recently. Sign out, sign in again, then delete right away.'));
                return alert(T('Xoá tài khoản thất bại: ', 'Account deletion failed: ') + shortErr((e3 && e3.message) || String(e3)) + '\n' + T('(Máy chủ xoá tài khoản chưa sẵn sàng: cần deploy Cloud Function deleteAccount.)', '(Server-side deletion unavailable: deploy the deleteAccount Cloud Function.)'));
            }
        }
        try { await auth.signOut(); } catch (e) { /* tài khoản Auth đã bị xoá, bỏ qua */ }
        alert(T('Đã xoá tài khoản.', 'Account deleted.'));
    };
    const handleLogout = async () => { if (await askConfirm(T("Bạn muốn đăng xuất khỏi tài khoản?", "Sign out of your account?"))) { playSfx('FAIL'); await auth.signOut(); } };
    const fileProtoBlocked = () => { if (window.location.protocol === 'file:') { alert(T('Đăng nhập mạng xã hội không chạy khi mở file trực tiếp (file://). Hãy chạy qua localhost hoặc https.', 'Social sign-in does not work from a local file (file://). Run the app over localhost or https.')); return true; } return false; };
    // Đăng nhập xã hội (Google / X / Yahoo). Tài khoản lần đầu tự có hồ sơ mặc định (xem useRealtimeSync).
    // Popup bị chặn -> tự chuyển sang redirect. Email đã gắn với cách đăng nhập khác -> báo rõ cách xử lý thay vì lỗi chung chung.
    const handleSocialLogin = async (key) => {
        playSfx('CLICK');
        const meta = SOCIAL[key]; if (!meta || busyProv) return;
        if (authMode === 'register' && !agreeTerms) return alert(T('Vui lòng tick đồng ý Điều Khoản Dịch Vụ & Chính Sách Bảo Mật trước khi tạo tài khoản.', 'Please tick the box to accept the Terms of Service & Privacy Policy before creating an account.'));
        if (fileProtoBlocked()) return;
        // APK bọc WebView / trình duyệt trong Facebook, Zalo…: Google chặn đăng nhập ở đó -> báo rõ cách làm.
        if (/; wv\)|FBAN|FBAV|Instagram|Zalo/i.test(navigator.userAgent)) return alert(T('Trình duyệt nhúng này không cho đăng nhập bằng mạng xã hội. Hãy cài bản APK mới hoặc mở trang bằng Chrome.', 'This embedded browser does not allow social sign-in. Install the new APK or open the page in Chrome.'));
        if (flightRef.current.isBusy()) return; // đang có thao tác đăng nhập khác
        await flightRef.current.run(async () => {
            setBusyProv(key); tstart('auth:social:' + key);
            try {
                const provider = makeProvider(key);
                try { await withTimeout(auth.signInWithPopup(provider), AUTH_TIMEOUT.popup); tend('auth:social:' + key, 'popup OK'); }
                catch (e) {
                    if (e && e.code === 'auth/popup-blocked') { tlog('auth:social', 'popup bị chặn -> chuyển sang redirect'); await withTimeout(auth.signInWithRedirect(provider), AUTH_TIMEOUT.password); return; }
                    throw e;
                }
            } catch (e) {
                tend('auth:social:' + key, 'lỗi ' + ((e && e.code) || ''));
                const code = (e && e.code) || '';
                if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') { /* người dùng tự đóng */ }
                else alert(translateAuthError(e, meta.name));
            } finally { setBusyProv(''); }
        });
    };
    const handleGoogleLogin = () => handleSocialLogin('google');
    const newProfile = (name) => ({
        name, spirit: 500, fame: 100, seasonScore: 0, streakCount: 0, lastPlayedDate: '',
        library: [], inventory: [], friends: [], requests: [], guild: null, gameId: generateGameId(), lastActive: Date.now(),
        photo: `https://api.dicebear.com/7.x/adventurer-neutral/svg?seed=${name}`, rank: 'refining', bio: T('Kẻ vô danh, chưa lưu lại di ngôn.', 'New learner, no bio yet.')
    });
    const uniqueName = (base) => { let n = base, i = 0; while (allUsers.find(x => x.name === n) && i < 50) { i++; n = base.slice(0, 16) + Math.floor(1000 + Math.random() * 9000); } return n; };
    // Lúc đăng ký allUsers còn trống nên phải hỏi máy chủ. Giới hạn 800ms: useRealtimeSync chỉ nhường 1,5s trước khi tự tạo hồ sơ.
    const freeName = async (base, uid) => {
        let n = uniqueName(base);
        try { await withTimeout((async () => { for (let i = 0; i < 3 && await nameTaken(n, uid); i++) n = base.slice(0, 16) + Math.floor(1000 + Math.random() * 9000); })(), 800, 'name/timeout'); } catch (e) { /* mạng chậm: giữ cách cũ, không chặn đăng ký */ }
        return n;
    };
    const runEmailAuth = async () => {
        playSfx('CLICK');
        // Đăng ký bằng EMAIL THẬT: gửi thư xác minh; quên mật khẩu thì tự khôi phục được qua email.
        if (authMode === 'register' && regMethod === 'email') {
            const email = username.trim();
            if (!looksLikeEmail(email)) return alert(T('Hãy nhập một địa chỉ email hợp lệ (ví dụ ten@gmail.com).', 'Enter a valid email address (e.g. name@gmail.com).'));
            if (!password) return alert(T('Xin hãy nhập đủ thông tin!', 'Please fill in all fields.'));
            if (password.length < 6) return alert(T('Mật khẩu cần ít nhất 6 ký tự.', 'Password must be at least 6 characters.'));
            if (!agreeTerms) return alert(T('Vui lòng tick đồng ý Điều Khoản Dịch Vụ & Chính Sách Bảo Mật để tạo tài khoản.', 'Please tick the box to accept the Terms of Service & Privacy Policy.'));
            try {
                const res = await withTimeout(auth.createUserWithEmailAndPassword(email, password), AUTH_TIMEOUT.password);
                let base = slugifyName(email.split('@')[0]).slice(0, 20); if (base.length < 3 || isReservedName(base) || isPublicTextBlocked(base)) base = 'learner';
                await firestore.collection('users').doc(res.user.uid).set(newProfile(await freeName(base, res.user.uid)));
                try { await res.user.sendEmailVerification(); } catch (e2) { /* gửi thư lỗi không chặn đăng ký */ }
               
                alert(T('Tạo tài khoản thành công! Đã gửi thư xác minh tới ' + email + ' (kiểm tra cả mục Spam). Bạn được tặng 500💎 & 100⭐ quà tân thủ.', 'Account created! A verification email was sent to ' + email + ' (check Spam too). You received 500💎 & 100⭐ as a welcome gift.'));
            } catch (e) { alert(translateAuthError(e)); }
            return;
        }
        // Tài khoản đã gắn email thật (đã xác minh): đăng nhập bằng chính email đó + mật khẩu.
        if (authMode === 'login' && looksLikeEmail(username)) {
            if (!password) return alert(T("Xin hãy nhập đủ thông tin!", "Please fill in all fields."));
            try { await withTimeout(auth.signInWithEmailAndPassword(username.trim(), password), AUTH_TIMEOUT.password); tend('auth:password', 'OK'); } catch (e) { tend('auth:password', 'lỗi ' + ((e && e.code) || '')); alert(translateAuthError(e)); }
            return;
        }
        const cleanName = slugifyName(username);
        if (!cleanName || !password) return alert(T("Xin hãy nhập đủ thông tin!", "Please fill in all fields."));
        if (cleanName.length < 3) return alert(T("Danh xưng cần ít nhất 3 ký tự chữ/số (không dấu, không khoảng trắng)!", "Username needs at least 3 letters/digits (no accents, no spaces)."));
        if (authMode === 'register' && (isReservedName(cleanName) || isPublicTextBlocked(cleanName))) return alert(T("Danh xưng này không được phép sử dụng (từ ngữ không phù hợp hoặc trùng tên dành riêng của quản trị). Vui lòng chọn tên khác!", "This username is not allowed (inappropriate or reserved). Please choose another."));
        const fakeEmail = `${cleanName}@thienkieu.com`;
        if (authMode === 'register') {
            if (!agreeTerms) return alert(T("Vui lòng tick đồng ý Điều Khoản Dịch Vụ & Chính Sách Bảo Mật để tạo tài khoản.", "Please tick the box to accept the Terms of Service & Privacy Policy."));
            if (allUsers.find(x => x.name === cleanName)) return alert(T("Danh xưng này đã tồn tại!", "This username already exists!"));
            try {
                const res = await withTimeout(auth.createUserWithEmailAndPassword(fakeEmail, password), AUTH_TIMEOUT.password);
                // Người khác có thể đã ĐỔI sang tên này (email giả vẫn còn trống): gỡ tài khoản vừa tạo và báo trùng.
                let taken = false; try { taken = await withTimeout(nameTaken(cleanName, res.user.uid), 800, 'name/timeout'); } catch (e) { /* không kiểm được: như cũ */ }
                if (taken) { let removed = false; try { await res.user.delete(); removed = true; } catch (e) {} if (removed) return alert(T("Danh xưng này đã tồn tại!", "This username already exists!")); }
                await firestore.collection('users').doc(res.user.uid).set(newProfile(cleanName));
                try { localStorage.setItem('tkbc_named_' + res.user.uid, '1'); } catch (e) {} // đã tự chọn tên lúc đăng ký -> không hiện màn đặt tên
                alert(T("Tạo tài khoản thành công! Bạn được tặng 500💎 & 100⭐ làm quà tân thủ. Hãy đăng nhập lại để vào ứng dụng.", "Account created! You received 500💎 & 100⭐ as a welcome gift. Please sign in again to enter the app.")); setAuthMode('login'); setPassword('');
            } catch(e) {
                // TỰ KHÔI PHỤC: nếu tên báo "đã tồn tại" nhưng thật ra là do lần tạo trước bị gãy giữa chừng (có tài khoản Auth
                // nhưng chưa kịp lưu hồ sơ Firestore), thử đăng nhập bằng đúng mật khẩu vừa nhập - đúng thì phục hồi hồ sơ,
                // sai thì mới báo lỗi thật (người khác đã dùng tên này).
                if (e.code === 'auth/email-already-in-use') {
                    try {
                        const res2 = await withTimeout(auth.signInWithEmailAndPassword(fakeEmail, password), AUTH_TIMEOUT.password);
                        const existingDoc = await firestore.collection('users').doc(res2.user.uid).get();
                        if (!existingDoc.exists) {
                            await firestore.collection('users').doc(res2.user.uid).set(newProfile(cleanName));
                            alert(T("Đã tìm thấy và khôi phục lại hồ sơ dở dang trước đó! Hãy đăng nhập lại.", "Found and restored your unfinished profile. Please sign in again.")); setAuthMode('login'); setPassword('');
                        } else {
                            alert(T("Danh xưng này là của chính bạn rồi, chỉ cần đăng nhập là vào được!", "This username is already yours - just sign in!")); setAuthMode('login'); setPassword('');
                        }
                        await auth.signOut();
                        return;
                    } catch (e2) { /* sai mật khẩu -> đúng là người khác đã dùng tên này, rơi xuống báo lỗi bên dưới */ }
                }
                alert(translateAuthError(e));
            }
        } else {
            try { await withTimeout(auth.signInWithEmailAndPassword(fakeEmail, password), AUTH_TIMEOUT.password); tend('auth:password', 'OK'); } catch(e) { tend('auth:password', 'lỗi ' + ((e && e.code) || '')); alert(translateAuthError(e)); }
        }
    };
    // Điểm vào cho nút/Enter: khóa chống bấm đúp, luôn nhả khóa (finally trong singleFlight) dù lỗi hay hết thời gian chờ.
    const handleEmailAuth = () => { tstart('auth:password'); return flightRef.current.run(() => runEmailAuth()); };
    // ĐỔI MẬT MÃ - SỬA LỖI: bản cũ chỉ có ô Mật Mã Mới nên hay dính lỗi "auth/requires-recent-login"
    // (Firebase yêu cầu xác thực lại gần đây trước khi đổi mật mã nhạy cảm). Nay bắt buộc nhập Mật Mã
    // CŨ để tự XÁC THỰC LẠI (reauthenticate) ngay tại chỗ trước khi đổi, tránh lỗi trên hoàn toàn -
    // trừ tài khoản chỉ đăng nhập bằng Google (không có mật mã cũ) thì bỏ qua bước này.
    const confirmChangePassword = async () => {
        playSfx('CLICK');
        const newPass = pwdModal.val;
        const oldPass = pwdModal.oldVal;
        if (newPass.length < 6) return alert(T("Mật khẩu quá ngắn! (Cần ít nhất 6 ký tự)", "Password too short! (At least 6 characters)"));
        const fbUser = auth.currentUser;
        if (!fbUser) return alert(T("Không tìm thấy tài khoản (chưa đăng nhập)!", "Account not found (not signed in)!"));
        const hasPasswordProvider = (fbUser.providerData || []).some(p => p.providerId === 'password');
        try {
            if (hasPasswordProvider) {
                if (!oldPass) return alert(T("Xin nhập Mật khẩu CŨ để xác thực trước khi đổi!", "Enter your CURRENT password to verify before changing it."));
                const cred = firebase.auth.EmailAuthProvider.credential(fbUser.email, oldPass);
                try { await fbUser.reauthenticateWithCredential(cred); }
                catch (e2) { return alert(e2.code === 'auth/wrong-password' || e2.code === 'auth/invalid-credential' ? T("Mật khẩu CŨ không đúng!", "Current password is incorrect.") : T("Xác thực thất bại: ", "Verification failed: ") + shortErr(e2.message)); }
            }
            await fbUser.updatePassword(newPass);
            playSfx('SUCCESS'); alert(T("Đổi mật khẩu thành công!", "Password changed successfully!")); setPwdModal({ show: false, val: '', oldVal: '' });
        } catch(e) {
            if (e.code === 'auth/requires-recent-login') { alert(T("Phiên đăng nhập đã quá cũ. Hãy đăng xuất, đăng nhập lại rồi đổi mật khẩu.", "Your session is too old. Sign out, sign in again, then change your password.")); setPwdModal({ show: false, val: '', oldVal: '' }); } 
            else { alert(T("Lỗi đổi mật khẩu: ", "Could not change password: ") + shortErr(e.message)); }
        }
    };
    // Quên Mật Khẩu ngay trong Hồ Sơ (đã đăng nhập, có sẵn Email Khôi Phục đã lưu).
    const forgotPasswordFromProfile = async () => {
        playSfx('CLICK');
        const rEmail = realEmailOf(auth.currentUser);
        if (!rEmail) return alert(T("Bạn chưa gắn Email khôi phục đã xác minh! Hãy thêm Email khôi phục ở bên dưới trước.", "No verified recovery email yet! Add one below first."));
        try {
            await auth.sendPasswordResetEmail(rEmail);
            alert(T(`Đã gửi liên kết đổi mật khẩu tới ${rEmail}! Hãy kiểm tra hộp thư.`, `Password-reset link sent to ${rEmail}! Check your inbox.`));
            setPwdModal({ show: false, val: '', oldVal: '' });
        } catch (e) { alert(T("Gửi email thất bại: ", "Could not send email: ") + shortErr(e.message)); }
    };
    // 🔗 LIÊN KẾT TÀI KHOẢN GOOGLE: tài khoản tạo bằng Đạo Hiệu/Mật Mã dùng email giả nội bộ
    // (...@thienkieu.com) nên KHÔNG THỂ lấy lại mật mã qua email nếu quên. Liên kết thêm Google
    // vào chính tài khoản hiện tại (linkWithPopup, không tạo tài khoản mới) để có đường lui: sau
    // này chỉ cần bấm "Đăng nhập Google" là vào lại đúng nhân vật cũ, không sợ mất tài khoản.
    const handleLinkProvider = async (key) => {
        playSfx('CLICK');
        const meta = SOCIAL[key]; if (!meta) return;
        if (fileProtoBlocked()) return;
        const fbUser = auth.currentUser;
        if (!fbUser) return alert(T("Không tìm thấy tài khoản (chưa đăng nhập)!", "Account not found (not signed in)!"));
        try {
            await fbUser.linkWithPopup(makeProvider(key));
            playSfx('SUCCESS');
            alert(T('Liên kết ' + meta.name + ' thành công! Từ nay bạn có thể đăng nhập bằng ' + meta.name + ', không sợ mất tài khoản nếu quên mật khẩu.', meta.name + ' linked! You can now sign in with ' + meta.name + ' and will not lose your account if you forget the password.'));
        } catch (e) {
            const c = (e && e.code) || '';
            if (c === 'auth/credential-already-in-use') alert(T('Tài khoản ' + meta.name + ' này đã được liên kết với một tài khoản khác rồi! Hãy dùng tài khoản ' + meta.name + ' khác, hoặc đăng nhập thẳng bằng ' + meta.name + ' để vào tài khoản đó.', 'This ' + meta.name + ' account is already linked to another profile. Use a different ' + meta.name + ' account, or sign in with it directly.'));
            else if (c === 'auth/provider-already-linked') alert(T('Tài khoản này đã liên kết ' + meta.name + ' rồi!', 'This account already has ' + meta.name + ' linked.'));
            else if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') { /* người dùng tự đóng popup */ }
            else alert(T('Liên kết thất bại: ', 'Linking failed: ') + translateAuthError(e, meta.name));
        }
    };
    const handleLinkGoogleAccount = () => handleLinkProvider('google');
    // ✉️ LIÊN KẾT EMAIL KHÔI PHỤC: đăng ký bằng Đạo Hiệu dùng email GIẢ nội bộ (...@thienkieu.com) nên Firebase không gửi được
    // thư thật. Gửi thư XÁC MINH (verifyBeforeUpdateEmail) tới email thật; chỉ sau khi người dùng bấm liên kết, email đăng nhập
    // mới đổi sang email đó. Email KHÔNG được lưu vào Firestore (hồ sơ công khai với người đã đăng nhập).
    const handleLinkRecoveryEmail = async () => {
        playSfx('CLICK');
        const clean = recoveryEmailInput.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return alert(T("Email không hợp lệ!", "Invalid email address!"));
        const fbUser = auth.currentUser;
        if (!fbUser) return alert(T("Không tìm thấy tài khoản (chưa đăng nhập)!", "Account not found (not signed in)!"));
        try {
            // Gửi thư XÁC MINH tới email mới; email chỉ được gắn vào tài khoản SAU khi ngài bấm liên kết trong thư (tránh gõ nhầm/mạo nhận email người khác).
            await fbUser.verifyBeforeUpdateEmail(clean);
            playSfx('SUCCESS');
            alert(T(`Đã gửi thư xác minh tới ${clean}! Hãy mở thư (kể cả mục Spam) và bấm liên kết. Sau khi xác minh, đăng nhập bằng EMAIL NÀY + mật khẩu hiện tại (gõ email vào ô tên đăng nhập).`, `Verification email sent to ${clean}! Open it (check Spam too) and click the link. After that, sign in with THIS EMAIL + your current password (type the email in the username box).`));
            setRecoveryEmailInput('');
        } catch (e) {
            if (e.code === 'auth/email-already-in-use') alert(T("Email này đã được dùng cho một tài khoản khác!", "This email is already used by another account!"));
            else if (e.code === 'auth/requires-recent-login') alert(T("Phiên đăng nhập đã quá cũ. Hãy đăng xuất, đăng nhập lại rồi thử lại.", "Your session is too old. Sign out, sign in again and retry."));
            else alert(T("Lỗi lưu Email: ", "Could not save email: ") + shortErr(e.message));
        }
    };
    // Quên Mật Khẩu (màn Đăng Nhập, chưa đăng nhập): gõ EMAIL KHÔI PHỤC đã xác minh vào ô Đạo Hiệu -> Firebase gửi liên kết đặt lại.
    // Thông báo trung tính (không cho biết email có tồn tại hay không).
    const handleForgotPassword = async () => {
        playSfx('CLICK');
        const raw = username.trim();
        if (!looksLikeEmail(raw)) return alert(T("Hãy gõ EMAIL KHÔI PHỤC (đã xác minh) vào ô tên đăng nhập phía trên rồi bấm Quên mật khẩu. Nếu chưa từng gắn email: dùng đăng nhập Google/X/Yahoo nếu đã liên kết, hoặc liên hệ quản trị viên.", "Type your verified RECOVERY EMAIL in the username box above, then tap Forgot password. If you never linked an email, use Google/X/Yahoo sign-in if linked, or contact the admin."));
        try {
            await auth.sendPasswordResetEmail(raw);
            alert(T("Nếu email này thuộc một tài khoản, liên kết khôi phục mật khẩu đã được gửi. Hãy kiểm tra hộp thư (kể cả mục Spam).", "If this email belongs to an account, a password-reset link has been sent. Check your inbox (and Spam)."));
        } catch (e) {
            alert(T("Gửi email khôi phục thất bại: ", "Could not send recovery email: ") + shortErr(e.message));
        }
    };

    return { agreeTerms, authBusy, authMode, busyProv, socialPreparing, confirmChangePassword, forgotPasswordFromProfile, handleDeleteAccount, handleEmailAuth, handleForgotPassword, handleGoogleLogin, handleLinkGoogleAccount, handleLinkProvider, handleLinkRecoveryEmail, handleLogout, handleSocialLogin, password, pwdModal, recoveryEmailInput, regMethod, setAgreeTerms, setAuthMode, setPassword, setPwdModal, setRecoveryEmailInput, setRegMethod, setShowPwd, setUsername, showPwd, username };
}
