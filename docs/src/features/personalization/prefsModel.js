// CÁ NHÂN HÓA (REV13): mô hình dữ liệu thiết lập. THUẦN HÀM -> test trong prefsModel.test.mjs.
// Lưu Firestore (đồng bộ mọi thiết bị của cùng tài khoản):
//   users/{uid}/preferences/notifications : thiết lập thông báo (Cloud Functions REV13 sẽ đọc để lọc/trì hoãn)
//   users/{uid}/preferences/personal      : học tập, giao diện bổ sung, riêng tư
// Âm thanh và chế độ sáng/tối/Học tập đã có cơ chế riêng (audioPrefs, useAppearance) -> KHÔNG nhân đôi dữ liệu.
export const NOTIF_GROUPS = Object.freeze([
    { id: 'messages', icon: '✉️', vi: 'Tin nhắn', en: 'Messages', dvi: 'Tin mới, có người trả lời', den: 'New messages and replies' },
    { id: 'community', icon: '🌐', vi: 'Hoạt động cộng đồng', en: 'Community', dvi: 'Lượt thích, bình luận, người theo dõi', den: 'Likes, comments, followers' },
    { id: 'ranking', icon: '🏆', vi: 'Bảng xếp hạng', en: 'Leaderboard', dvi: 'Đổi hạng, bị vượt hạng, thành tích', den: 'Rank changes and achievements' },
    { id: 'learning', icon: '🎯', vi: 'Mục tiêu học tập', en: 'Learning goals', dvi: 'Nhắc học, giữ chuỗi ngày', den: 'Study and streak reminders' },
    { id: 'content', icon: '📜', vi: 'Bí Tịch & học liệu', en: 'Content', dvi: 'Nội dung, học liệu, thử thách mới', den: 'New content and challenges' },
    { id: 'rewards', icon: '🎁', vi: 'Phần thưởng & hệ thống', en: 'Rewards & system', dvi: 'Nhận thưởng, danh hiệu, cập nhật', den: 'Rewards, titles, system news' },
]);
export const NOTIF_MODES = Object.freeze(['instant', 'smart', 'digest']);
export const DEFAULT_NOTIF = Object.freeze({
    enabled: true, inApp: true, push: false, mode: 'smart',
    groups: Object.freeze({ messages: true, community: true, ranking: true, learning: true, content: true, rewards: true }),
    quiet: Object.freeze({ start: '07:00', end: '22:00', tz: '', dnd: false, restDays: Object.freeze([]) }),
});
export const ACCENTS = Object.freeze([['gold', 'Kim sắc', 'Gold', '#eab308'], ['jade', 'Ngọc bích', 'Jade', '#10b981'], ['sky', 'Thanh thiên', 'Sky', '#0ea5e9'], ['violet', 'Tử điện', 'Violet', '#8b5cf6'], ['rose', 'Chu sa', 'Rose', '#f43f5e']]);
export const FONT_SCALES = Object.freeze([90, 100, 115, 130]);
export const DEFAULT_PERSONAL = Object.freeze({
    learning: Object.freeze({ dailyGoalMin: 20, sessionMin: 15, reminder: false, reminderTime: '19:00', streakReminder: true }),
    ui: Object.freeze({ reduceMotion: false, accent: 'gold', fontScale: 100 }),
    privacy: Object.freeze({ showActivity: true, showStats: true, allowFollow: true }),
});
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const bool = (v, d) => typeof v === 'boolean' ? v : d;
const hhmm = (v, d) => typeof v === 'string' && HHMM.test(v) ? v : d;
const int = (v, d, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
export const isValidTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && tz.length > 0; } catch (e) { return false; } };
export const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'; } catch (e) { return 'Asia/Ho_Chi_Minh'; } };
export const listTimezones = () => { try { if (Intl.supportedValuesOf) return Intl.supportedValuesOf('timeZone'); } catch (e) {} return ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Tokyo', 'Asia/Shanghai', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'UTC']; };

export function normalizeNotif(o) {
    o = o && typeof o === 'object' ? o : {}; const D = DEFAULT_NOTIF, g = o.groups && typeof o.groups === 'object' ? o.groups : {}, q = o.quiet && typeof o.quiet === 'object' ? o.quiet : {};
    const groups = {}; for (const { id } of NOTIF_GROUPS) groups[id] = bool(g[id], D.groups[id]);
    const rest = Array.isArray(q.restDays) ? [...new Set(q.restDays.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [];
    return { enabled: bool(o.enabled, D.enabled), inApp: bool(o.inApp, D.inApp), push: bool(o.push, D.push), mode: NOTIF_MODES.includes(o.mode) ? o.mode : D.mode, groups,
        quiet: { start: hhmm(q.start, D.quiet.start), end: hhmm(q.end, D.quiet.end), tz: isValidTz(q.tz) ? q.tz : '', dnd: bool(q.dnd, false), restDays: rest } };
}
export function normalizePersonal(o) {
    o = o && typeof o === 'object' ? o : {}; const D = DEFAULT_PERSONAL, l = o.learning || {}, u = o.ui || {}, p = o.privacy || {};
    return { learning: { dailyGoalMin: int(l.dailyGoalMin, D.learning.dailyGoalMin, 5, 240), sessionMin: int(l.sessionMin, D.learning.sessionMin, 5, 120), reminder: bool(l.reminder, false), reminderTime: hhmm(l.reminderTime, D.learning.reminderTime), streakReminder: bool(l.streakReminder, true) },
        ui: { reduceMotion: bool(u.reduceMotion, false), accent: ACCENTS.some(a => a[0] === u.accent) ? u.accent : 'gold', fontScale: FONT_SCALES.includes(u.fontScale) ? u.fontScale : 100 }, privacy: { showActivity: bool(p.showActivity, true), showStats: bool(p.showStats, true), allowFollow: bool(p.allowFollow, true) } };
}
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
// Giờ hiện tại có nằm trong khung NHẬN thông báo không? start==end -> cả ngày. Khung qua nửa đêm (22:00 -> 06:00) được hỗ trợ.
export const inReceiveWindow = (q, minuteOfDay) => { const a = mins(q.start), b = mins(q.end); if (a === b) return true; return a < b ? (minuteOfDay >= a && minuteOfDay < b) : (minuteOfDay >= a || minuteOfDay < b); };
