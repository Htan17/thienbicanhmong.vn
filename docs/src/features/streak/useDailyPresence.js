import { tickDailyStreak } from '../../lib/economyDataService.js';
import { vnDate } from '../../lib/economyPlans.js';
import { safeGetItem, safeSetItem } from '../../lib/storage.js';

const { useEffect, useRef } = React;
export const PRESENCE_GOAL_SEC = 300; // online >= 5 phút/ngày => lên chuỗi

/** Đếm thời gian THỰC SỰ mở app (tab đang hiển thị) theo ngày VN, lưu localStorage để F5 không mất; đủ 5 phút => tăng chuỗi 1 lần/ngày. */
export function useDailyPresence({ core }) {
    const user = core.user; const uid = user && user.uid; const last = user && user.lastPlayedDate;
    const busy = useRef(false);
    useEffect(() => {
        if (!uid) return undefined;
        const key = () => 'tkbc_presence_' + uid + '_' + vnDate(Date.now());
        const secs = () => Number(safeGetItem(key())) || 0;
        const tryTick = async () => {
            if (busy.current || secs() < PRESENCE_GOAL_SEC || last === vnDate(Date.now())) return;
            busy.current = true;
            try { await tickDailyStreak(uid); } catch (e) { /* mạng lỗi: thử lại ở nhịp sau */ } finally { busy.current = false; }
        };
        const iv = setInterval(() => {
            if (document.hidden) return;
            safeSetItem(key(), String(secs() + 5)); tryTick();
        }, 5000);
        tryTick();
        return () => clearInterval(iv);
    }, [uid, last]);
}
