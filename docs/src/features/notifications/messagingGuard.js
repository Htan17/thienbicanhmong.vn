// CÁCH LY FIREBASE MESSAGING (FCM) KHỎI MỌI THAO TÁC NGHIỆP VỤ (trang bị, mua đồ, đăng nhập...).
// Bối cảnh lỗi: Firebase Messaging, khi không được chỉ rõ service worker, tự đăng ký '/firebase-messaging-sw.js' Ở GỐC DOMAIN.
// Trên GitHub Pages dạng subpath (https://user.github.io/ten-repo/) file đó không tồn tại -> "Messaging: We are unable to register the default service worker".
// Dự án đã có sw.js (cache + nhận push) đăng ký theo đường dẫn TƯƠNG ĐỐI ('sw.js'), nên ta dùng CHÍNH registration đó, không tạo service worker thứ hai.
// Module này KHÔNG import gì (không phụ thuộc Firebase config) và KHÔNG BAO GIỜ ném lỗi / hiện alert: chỉ console.warn nhẹ.
const warned = new Set();
export const warnOnce = (key, ...a) => { if (warned.has(key)) return; warned.add(key); try { console.warn('[TKBC][push]', ...a); } catch (e) {} };

export const isMessagingError = (e) => /messaging\/|\bMessaging:|firebase-messaging-sw|default service worker|failed to register a serviceworker/i.test(String((e && (e.code || '')) + ' ' + ((e && e.message) || e || '')));

// Lấy registration của sw.js theo đường dẫn tương đối, có giới hạn thời gian (navigator.serviceWorker.ready có thể chờ VÔ HẠN nếu chưa có SW nào).
export const getAppSwRegistration = async (timeoutMs = 6000) => {
    try {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
        const existing = await navigator.serviceWorker.getRegistration('./');
        if (existing && (existing.active || existing.waiting || existing.installing)) {
            if (existing.active) return existing;
        }
        return await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), timeoutMs))]);
    } catch (e) { warnOnce('swreg', 'Không lấy được service worker:', e && e.message); return null; }
};

// Báo cho SDK Messaging dùng đúng registration trên (để mọi getToken() ngầm của SDK khác không tìm ở gốc domain).
// Chỉ làm khi trình duyệt hỗ trợ và đã có SDK; mọi lỗi chỉ ghi log. Trả true nếu đã gắn thành công.
let primed = false;
export const primeMessagingSw = async () => {
    if (primed) return true;
    try {
        const fb = typeof window !== 'undefined' ? window.firebase : null;
        if (!fb || typeof fb.messaging !== 'function') return false;
        if (typeof fb.messaging.isSupported === 'function' && !fb.messaging.isSupported()) return false;
        const reg = await getAppSwRegistration();
        if (!reg) return false;
        const m = fb.messaging();
        if (m && typeof m.useServiceWorker === 'function') { m.useServiceWorker(reg); primed = true; return true; }
    } catch (e) { warnOnce('prime', 'Bỏ qua cấu hình Messaging:', e && e.message); }
    return false;
};
export const __resetForTest = () => { primed = false; warned.clear(); };
