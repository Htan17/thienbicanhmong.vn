// Trên điện thoại/Safari, Firebase Auth nạp sẵn khung đăng nhập mạng xã hội (gapi + /__/auth/iframe) và CHỜ xong mới báo trạng thái
// đăng nhập -> mạng yếu thì màn đăng nhập hiện trễ vài giây, đăng nhập bằng mật khẩu và Firestore cũng phải đợi theo.
// Ở đây: không cho nó chặn lúc mở app, nạp ngầm ngay sau đó. `pending` còn true nghĩa là khung chưa sẵn sàng: khoá tạm nút
// Google/X/Yahoo, vì bấm lúc đó trình duyệt dễ chặn cửa sổ đăng nhập.
// Dùng thuộc tính NỘI BỘ của Firebase compat 10.7.1 (app.html ghim đúng bản này). SDK khác đi -> trả null, chạy như cũ.
// Gọi NGAY sau firebase.auth() (cờ được SDK đọc ở nhịp bất đồng bộ kế tiếp).
export const POPUP_HELPER_MAX_MS = 15000; // bằng thời hạn của chính SDK trên di động: quá mức này thì mở khoá nút

export const deferPopupHelper = (auth, { maxMs = POPUP_HELPER_MAX_MS } = {}) => {
    const inner = auth && auth._delegate;
    const resolver = inner && inner._popupRedirectResolver;
    // Máy tính (không phải Safari): SDK vốn không chờ khung này nên để nguyên.
    if (!resolver || typeof resolver._initialize !== 'function' || !resolver._shouldInitProactively) return null;
    try { Object.defineProperty(resolver, '_shouldInitProactively', { configurable: true, get: () => false }); }
    catch (e) { return null; }
    const state = { pending: true, promise: null };
    state.promise = new Promise((resolve) => {
        let started = false, unsub = null;
        const done = () => { clearTimeout(timer); state.pending = false; resolve(); };
        const timer = setTimeout(done, maxMs);
        const start = () => {
            if (started) return;
            started = true;
            if (unsub) unsub();
            // Lỗi (mất mạng...) thì thôi: lúc bấm nút SDK sẽ tự thử nạp lại.
            Promise.resolve().then(() => resolver._initialize(inner)).then(done, done);
        };
        unsub = auth.onAuthStateChanged(start);
        if (started && unsub) unsub();
    });
    return state;
};
