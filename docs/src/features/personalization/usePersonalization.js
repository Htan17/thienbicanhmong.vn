import { dataService } from '../../lib/firebaseDataService.js'; // ghi/đọc cài đặt qua lớp trung gian Firestore (có hàng đợi offline, không ghi đè bản server mới hơn)
import { enablePush, disablePush, refreshPush, setSysPrefs } from '../notifications/fcmService.js';
import { DEFAULT_NOTIF, DEFAULT_PERSONAL, deviceTz, normalizeNotif, normalizePersonal } from './prefsModel.js';

const { useState, useEffect, useRef, useCallback } = React;
const CACHE = 'tkbc_personal_v1';
const CACHE_OWNER = 'tkbc_personal_owner'; // bản nhớ đệm thuộc tài khoản nào
const readCache = () => { try { const o = JSON.parse(localStorage.getItem(CACHE) || '{}'); return { notif: normalizeNotif(o.notif), personal: normalizePersonal(o.personal) }; } catch (e) { return { notif: normalizeNotif(null), personal: normalizePersonal(null) }; } };

/** Thiết lập cá nhân hoá đồng bộ theo tài khoản (Firestore onSnapshot) + bản nhớ đệm trên máy để mở app là có ngay. */
export function usePersonalization({ core }) {
    const { user } = core; const uid = user && user.uid;
    const [state, setState] = useState(readCache);
    const [syncError, setSyncError] = useState('');
    const stateRef = useRef(state); stateRef.current = state;
    const timers = useRef({});

    useEffect(() => { try { localStorage.setItem(CACHE, JSON.stringify(state)); } catch (e) {} }, [state]);
    // Tài khoản KHÁC đăng nhập trên cùng máy: không mang thiết lập (kể cả quyền riêng tư) của người trước sang.
    // Khai báo trước phần lắng nghe máy chủ bên dưới để bản của chính họ (nếu có) ghi đè sau.
    useEffect(() => {
        if (!uid) return;
        try {
            const owner = localStorage.getItem(CACHE_OWNER);
            if (owner && owner !== uid) { Object.values(timers.current).forEach(clearTimeout); const blank = { notif: normalizeNotif(null), personal: normalizePersonal(null) }; stateRef.current = blank; setState(blank); }
            localStorage.setItem(CACHE_OWNER, uid);
        } catch (e) {}
    }, [uid]);
    // Màu nhấn + cỡ chữ: thuộc tính/class trên <html> (CSS ở cuối css/styles.css)
    const { accent, fontScale } = state.personal.ui;
    useEffect(() => { try { const h = document.documentElement; if (accent && accent !== 'gold') h.setAttribute('data-tk-accent', accent); else h.removeAttribute('data-tk-accent'); if (fontScale && fontScale !== 100) { h.classList.add('tk-fs'); h.style.setProperty('--tk-fs', String(fontScale / 100)); } else { h.classList.remove('tk-fs'); h.style.removeProperty('--tk-fs'); } } catch (e) {} }, [accent, fontScale]);
    // Hiệu ứng chuyển động: class trên <html> (CSS .tk-reduce-motion trong styles.css)
    useEffect(() => { try { document.documentElement.classList.toggle('tk-reduce-motion', !!state.personal.ui.reduceMotion); } catch (e) {} }, [state.personal.ui.reduceMotion]);

    // Đồng bộ từ máy chủ (thay đổi từ thiết bị khác tới đây). Bỏ qua bản "echo" của chính mình (hasPendingWrites).
    useEffect(() => {
        if (!uid) return undefined; setSyncError('');
        const sub = (id, key, norm) => dataService.onPreference(uid, id,
            (data) => { setState((s) => ({ ...s, [key]: norm(data) })); },
            (e) => setSyncError(e && e.code === 'denied' ? 'rules' : 'error'));
        const u1 = sub('notifications', 'notif', normalizeNotif), u2 = sub('personal', 'personal', normalizePersonal);
        return () => { u1(); u2(); };
    }, [uid]);

    const save = useCallback((id, key, norm) => {
        if (!uid) return; clearTimeout(timers.current[id]);
        timers.current[id] = setTimeout(async () => {
            let data = norm(stateRef.current[key]);
            if (id === 'notifications' && !data.quiet.tz) data = { ...data, quiet: { ...data.quiet, tz: deviceTz() } }; // máy chủ cần múi giờ rõ ràng
            try { await dataService.savePreference(uid, id, data); setSyncError(''); } catch (e) { setSyncError(e && e.code === 'denied' ? 'rules' : 'error'); }
        }, 500);
    }, [uid]);
    useEffect(() => () => { Object.values(timers.current).forEach(clearTimeout); }, []);

    /** patch: object gộp nông theo từng nhánh, ví dụ patchNotif({ quiet: { dnd: true } }) */
    const merge = (cur, patch) => { const out = { ...cur }; for (const k of Object.keys(patch)) out[k] = patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) ? { ...(cur[k] || {}), ...patch[k] } : patch[k]; return out; };
    const patchNotif = (patch) => { setState((s) => { const next = { ...s, notif: normalizeNotif(merge(s.notif, patch)) }; stateRef.current = next; return next; }); save('notifications', 'notif', normalizeNotif); };
    const patchPersonal = (patch) => { setState((s) => { const next = { ...s, personal: normalizePersonal(merge(s.personal, patch)) }; stateRef.current = next; return next; }); save('personal', 'personal', normalizePersonal); if (patch.privacy) savePublic(); };
    // Quyền riêng tư CÓ HIỆU LỰC với người khác: bản công khai tối thiểu publicPrefs/{uid} (3 cờ bool). Vắng bản ghi = mặc định bật hết.
    const savePublic = () => {
        if (!uid) return; clearTimeout(timers.current.pub);
        timers.current.pub = setTimeout(async () => { const v = stateRef.current.personal.privacy; try { await dataService.savePublicPrefs(uid, v); } catch (e) { setSyncError(e && e.code === 'denied' ? 'rules' : 'error'); } }, 500);
    };
    const resetNotif = () => { setState((s) => { const next = { ...s, notif: normalizeNotif(DEFAULT_NOTIF) }; stateRef.current = next; return next; }); save('notifications', 'notif', normalizeNotif); };

    // Bật/tắt THÔNG BÁO ĐẨY cho thiết bị này (gọi từ thao tác bấm). Bật: xin quyền -> lấy token FCM -> lưu users/{uid}/devices. Tắt: thu hồi token.
    useEffect(() => { setSysPrefs(state.notif); }, [state.notif]);
    const setPush = async (on) => {
        if (!uid) return { ok: false, reason: 'error' };
        if (!on) { await disablePush(uid); patchNotif({ push: false }); return { ok: true }; }
        const r = await enablePush(uid); if (r.ok) patchNotif({ push: true }); return r;
    };
    // Mở app / đăng nhập lại: người dùng đã bật push + đã cấp quyền -> làm mới token (không xin quyền)
    const refreshed = useRef('');
    useEffect(() => { if (uid && state.notif.push && refreshed.current !== uid) { refreshed.current = uid; refreshPush(uid).catch(() => {}); } }, [uid, state.notif.push]);
    return { setPush, notif: state.notif, personal: state.personal, patchNotif, patchPersonal, resetNotif, syncError, defaults: { notif: DEFAULT_NOTIF, personal: DEFAULT_PERSONAL } };
}
