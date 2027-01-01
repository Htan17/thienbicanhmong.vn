import { firestore } from '../../config/firebase.js';
import { VAPID_KEY } from '../../config/pushConfig.js';
import { getAppSwRegistration, primeMessagingSw, warnOnce } from './messagingGuard.js';

// FCM Web Push (Firebase Messaging COMPAT 10.7.1, cùng phiên bản các SDK còn lại). Dùng CHÍNH service worker sw.js đã đăng ký
// (navigator.serviceWorker.ready) -> không có service worker thứ hai, không đụng hệ thống cache/offline.
// Mỗi thiết bị một bản ghi users/{uid}/devices/{deviceId}: { token, platform, ua, active, createdAt, updatedAt } — chỉ chủ tài khoản đọc/ghi.
import { inReceiveWindow } from '../personalization/prefsModel.js';
// Trạng thái RIÊNG của thiết bị này ('1' bật, '0' đã tắt). Tuỳ chọn push đồng bộ theo tài khoản nên không đủ để biết máy này đã bật chưa.
const DEV = 'tkbc_push_dev';
const getDev = () => { try { return localStorage.getItem(DEV); } catch (e) { return null; } };
const setDev = (v) => { try { localStorage.setItem(DEV, v); } catch (e) {} };
export const deviceOn = (pref) => !!pref && permissionState() === 'granted' && getDev() !== '0';
let sysPrefs = null;
export const setSysPrefs = (n) => { sysPrefs = n; };
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
const show = async (title, body, tag) => {
    try {
        const reg = await getAppSwRegistration(); if (!reg) return;
        await reg.showNotification(String(title || 'Thiên Kiêu Bí Cảnh').slice(0, 120), { body: String(body || '').slice(0, 240), icon: 'icons/icon-192.png', tag, data: { route: 'NOTIFICATIONS' } });
    } catch (e) {}
};
/** Thông báo hệ thống khi app còn chạy nhưng bị thu nhỏ/khuất (không cần máy chủ đẩy). Cùng tag với push nên không bị trùng. */
export async function showSystemNotification(title, body, tag) {
    if (getDev() !== '1' || permissionState() !== 'granted') return;
    const n = sysPrefs, q = n && n.quiet, d = new Date();
    if (n && (!n.enabled || (q && (q.dnd || !inReceiveWindow(q, d.getHours() * 60 + d.getMinutes()))))) return;
    await show(title, body, tag);
}
const LS = 'tkbc_device_id';
export function deviceId() {
    let v = ''; try { v = localStorage.getItem(LS) || ''; } catch (e) {}
    if (!/^[a-z0-9]{16,40}$/.test(v)) { v = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('') + Date.now().toString(36); try { localStorage.setItem(LS, v); } catch (e) {} }
    return v;
}
const shortUa = () => { const u = navigator.userAgent || ''; const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Browser'; return (b + ' · ' + (/Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '?')).slice(0, 60); };
const devRef = (uid) => firestore.collection('users').doc(uid).collection('devices').doc(deviceId());

/** { ok:true } hoặc { ok:false, reason: 'unsupported' | 'no-sdk' | 'no-vapid' } */
export function pushSupport() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return { ok: false, reason: 'unsupported' };
    if (!window.isSecureContext) return { ok: false, reason: 'unsupported' };
    if (!window.firebase || typeof window.firebase.messaging !== 'function') return { ok: false, reason: 'no-sdk' };
    try { if (window.firebase.messaging.isSupported && !window.firebase.messaging.isSupported()) return { ok: false, reason: 'unsupported' }; } catch (e) {}
    if (!VAPID_KEY) return { ok: false, reason: 'no-vapid' };
    return { ok: true };
}
export const permissionState = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

async function registerDevice(uid) {
    // Dùng CHÍNH sw.js đã đăng ký theo đường dẫn tương đối (hoạt động cả trên GitHub Pages subpath); có giới hạn thời gian, không chờ vô hạn.
    const reg = await getAppSwRegistration(); if (!reg) return { ok: false, reason: 'no-sw' };
    await primeMessagingSw();
    const token = await window.firebase.messaging().getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return { ok: false, reason: 'no-token' };
    const ref = devRef(uid), snap = await ref.get(), now = Date.now();
    await ref.set({ token, platform: 'web', ua: shortUa(), active: true, createdAt: snap.exists && snap.data().createdAt ? snap.data().createdAt : now, updatedAt: now });
    return { ok: true };
}
/** GỌI TỪ THAO TÁC BẤM CỦA NGƯỜI DÙNG (không tự xin quyền khi đăng nhập). */
export async function enablePush(uid) {
    const s = pushSupport(); if (!s.ok) return s;
    try {
        let perm = Notification.permission; if (perm === 'default') perm = await withTimeout(Notification.requestPermission(), 15000);
        if (perm === null) return { ok: false, reason: 'no-prompt' };
        if (perm !== 'granted') return { ok: false, reason: perm === 'denied' ? 'denied' : 'dismissed' };
        const r = await withTimeout(registerDevice(uid), 25000);
        if (!r) return { ok: false, reason: 'timeout' };
        if (r.ok) { setDev('1'); show('Đã bật thông báo ✓', 'Thông báo sẽ hiện ở đây.', 'tkbc_on'); }
        return r;
    } catch (e) { warnOnce('enable', 'Không bật được thông báo đẩy:', e && e.message); return { ok: false, reason: 'error', message: String((e && e.message) || e).slice(0, 140) }; }
}
/** Thu hồi: xoá token FCM của trình duyệt + bản ghi thiết bị trên tài khoản. */
export async function disablePush(uid) {
    setDev('0');
    try { if (window.firebase && typeof window.firebase.messaging === 'function') await window.firebase.messaging().deleteToken(); } catch (e) {}
    try { await devRef(uid).delete(); } catch (e) {}
    return { ok: true };
}
/** Đăng nhập lại / mở app: làm mới token nếu người dùng đã bật và đã cấp quyền (KHÔNG hiện hộp xin quyền). */
export async function refreshPush(uid) {
    if (!pushSupport().ok || Notification.permission !== 'granted' || getDev() === '0') return { ok: false, reason: 'skipped' };
    try { const r = await registerDevice(uid); if (r.ok) setDev('1'); return r; } catch (e) { warnOnce('refresh', 'Làm mới thông báo đẩy thất bại (bỏ qua):', e && e.message); return { ok: false, reason: 'error' }; }
}
export const PUSH_REASON_VI = {
    unsupported: 'Trình duyệt/thiết bị này không hỗ trợ thông báo đẩy (iPhone cần cài ứng dụng ra màn hình chính).',
    'no-sdk': 'Chưa tải được thư viện Firebase Messaging (kiểm tra mạng rồi tải lại trang).',
    'no-vapid': 'Chưa cấu hình VAPID key của dự án.',
    denied: 'Bạn đã chặn thông báo. Hãy bật lại trong cài đặt trang web của trình duyệt.',
    dismissed: 'Bạn chưa cho phép thông báo.',
    'no-token': 'Không lấy được mã thiết bị từ FCM.',
    'no-sw': 'Chưa có service worker của ứng dụng (tải lại trang, hoặc dùng https). Thông báo đẩy tạm thời không khả dụng, các chức năng khác vẫn hoạt động bình thường.',
    'no-prompt': 'Trình duyệt chưa hiện hộp xin quyền. Bấm biểu tượng chuông/ổ khoá ở thanh trên cùng, cho phép Thông báo rồi bật lại. (Edge: Cài đặt › Quyền trang web › Thông báo › tắt “yêu cầu thông báo im lặng”.)',
    timeout: 'Dịch vụ thông báo không phản hồi. Kiểm tra mạng, tắt VPN/chặn quảng cáo rồi thử lại.',
    error: 'Không đăng ký được thiết bị.',
};
