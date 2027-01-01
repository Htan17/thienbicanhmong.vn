// Listener "lười": chỉ nối khi có màn đang cần; hết cần thì chờ một lúc rồi mới ngắt (đi qua đi lại giữa các màn không phải nối lại).
export function makeLazyListener(attach, { idleMs = 120000, setT = setTimeout, clearT = clearTimeout, onDetach } = {}) {
    let off = null, timer = null;
    const cancel = () => { if (timer !== null) { clearT(timer); timer = null; } };
    const stop = () => { cancel(); if (off) { off(); off = null; if (onDetach) onDetach(); } };
    return {
        want(on) {
            if (on) { cancel(); if (!off) off = attach(); }
            else if (off && timer === null) timer = setT(() => { timer = null; stop(); }, idleMs);
        },
        stop,
        get active() { return off !== null; },
    };
}

// Màn cần danh sách MỌI người (đọc cả collection users — tốn lượt đọc Firestore nhất).
// Màn mới nào dùng core.allUsers thì PHẢI khai ở đây, nếu không danh sách sẽ trống.
export const USER_LIST_SCREENS = Object.freeze(['LEADERBOARD', 'GUILD', 'COMMUNITY', 'MAIL', 'NOTIFICATIONS', 'VIEW_PROFILE']);
// Màn Quản trị không khai ở đây: ResearchDashboard tự tải khi chưa có danh sách (khai vào sẽ đọc hai lần).
export const needsAllUsers = ({ appState, examPathTab, namePrompt, ranking }) =>
    !!(namePrompt || ranking) || USER_LIST_SCREENS.includes(appState) || (appState === 'EXAM_PATH' && examPathTab === 'BOARD');

export const USERS_LOADING_MSG = 'Đang tải danh sách tu sĩ, đạo hữu thử lại sau giây lát.';
