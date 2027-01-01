import { tickDailyStreak } from '../../lib/economyDataService.js';
import { vnDate, presenceTickApplies, STREAK_STUDY_SOURCES } from '../../lib/economyPlans.js';
import { safeGetItem, safeSetItem } from '../../lib/storage.js';

const { useEffect, useRef } = React;
export const PRESENCE_GOAL_SEC = 300; // online >= 5 phút/ngày => lên chuỗi

// Máy chủ từ chối ghi chuỗi: báo đúng một lần mỗi ngày trên mỗi máy.
function warnDenied(uid) {
    const key = 'tkbc_streak_denied_' + uid; const today = vnDate(Date.now());
    if (safeGetItem(key) === today) return;
    safeSetItem(key, today);
    alert('⚠️ Chưa ghi được chuỗi ngày hôm nay: máy chủ từ chối.\nHãy kiểm tra ngày giờ trên máy. Nếu vẫn lỗi, báo quản trị viên deploy lại firestore.rules.');
}

/** Đếm thời gian THỰC SỰ mở app (tab đang hiển thị) theo ngày VN, lưu localStorage để F5 không mất; đủ 5 phút => tăng chuỗi 1 lần/ngày. Có hoạt động học thì tính ngay. */
export function useDailyPresence({ core }) {
    const user = core.user; const uid = user && user.uid; const last = user && user.lastPlayedDate;
    const count = user && user.streakCount; const pending = !!(user && user.streakRestorePending);
    const busy = useRef(false);
    useEffect(() => {
        if (!uid) return undefined;
        const key = () => 'tkbc_presence_' + uid + '_' + vnDate(Date.now());
        const secs = () => Number(safeGetItem(key())) || 0;
        const studiedKey = () => 'tkbc_studied_' + uid + '_' + vnDate(Date.now()); // nhớ trên máy: mất mạng thì lần sau ghi tiếp
        const tryTick = async () => {
            // Kiểm tại chỗ trước: chuỗi đang đứt / đang chờ học thì đừng mở giao dịch Firestore mỗi 5 giây.
            if (busy.current || (secs() < PRESENCE_GOAL_SEC && !safeGetItem(studiedKey())) || !presenceTickApplies({ lastPlayedDate: last, streakCount: count, streakRestorePending: pending }, Date.now())) return;
            busy.current = true;
            try { await tickDailyStreak(uid); }
            catch (e) {
                if (e && e.code === 'denied') warnDenied(uid); // Rules cũ hoặc đồng hồ máy sai: trước đây im lặng nên chỉ thấy "chuỗi không tăng"
                /* lỗi mạng: thử lại ở nhịp sau */
            } finally { busy.current = false; }
        };
        const iv = setInterval(() => {
            if (document.hidden) return;
            safeSetItem(key(), String(secs() + 5)); tryTick();
        }, 5000);
        // Học thật (flashcard, video, lật thẻ, fox, quiz) => ghi ngày NGAY.
        const onStudy = (e) => { if (e.detail && STREAK_STUDY_SOURCES.includes(e.detail.src)) { safeSetItem(studiedKey(), '1'); tryTick(); } };
        window.addEventListener('tkbc:pass-xp', onStudy);
        tryTick();
        return () => { clearInterval(iv); window.removeEventListener('tkbc:pass-xp', onStudy); };
    }, [uid, last, count, pending]);
}
