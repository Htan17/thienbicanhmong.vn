// ĐẨY THÔNG BÁO (FCM) — logic THUẦN: khi nào gửi ngay, khi nào hoãn, hoãn tới lúc nào, gom nhóm thế nào. Test: test/push.test.js.
// Dữ liệu cài đặt lấy từ users/{uid}/preferences/notifications (client ghi, đã chuẩn hoá phía client; ở đây vẫn KHÔNG tin tưởng).
const MIN = 60e3, HOUR = 3600e3;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFER_MAX_MS = 24 * HOUR;          // chờ quá 24 giờ thì bỏ (thông báo trong app vẫn còn)
const SMART_BATCH_MS = 10 * MIN;         // chế độ Thông minh: gom hoạt động cộng đồng 10 phút
const DIGEST_BATCH_MS = 3 * HOUR;        // chế độ Tổng hợp: gom 3 giờ
const BATCH_GROUPS = new Set(['community']);   // nhóm được gom; tin nhắn/mục tiêu/thưởng... gửi ngay
const REST = 'dow';

const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const validTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && !!tz; } catch (e) { return false; } };
// { minute: phút trong ngày theo múi giờ, dow: 0=CN..6=T7 }
function localParts(tz, ms) {
  const z = validTz(tz) ? tz : 'Asia/Ho_Chi_Minh';
  const f = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(new Date(ms));
  const g = (t) => (f.find(x => x.type === t) || {}).value;
  return { minute: (Number(g('hour')) % 24) * 60 + Number(g('minute')), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')) };
}
function norm(prefs) {
  const p = prefs && typeof prefs === 'object' ? prefs : {}, q = p.quiet && typeof p.quiet === 'object' ? p.quiet : {}, g = p.groups && typeof p.groups === 'object' ? p.groups : {};
  return { enabled: p.enabled !== false, push: p.push === true, mode: ['instant', 'smart', 'digest'].includes(p.mode) ? p.mode : 'smart', groups: g,
    quiet: { start: HHMM.test(q.start) ? q.start : '07:00', end: HHMM.test(q.end) ? q.end : '22:00', tz: validTz(q.tz) ? q.tz : 'Asia/Ho_Chi_Minh', dnd: q.dnd === true,
      restDays: Array.isArray(q.restDays) ? q.restDays.filter(n => Number.isInteger(n) && n >= 0 && n <= 6) : [] } };
}
// Thời điểm `ms` có được phát không (khung giờ, ngày nghỉ, không làm phiền)? start==end = cả ngày.
function allowedAt(q, ms) {
  if (q.dnd) return false;
  const { minute, dow } = localParts(q.tz, ms); if (q.restDays.includes(dow)) return false;
  const a = toMin(q.start), b = toMin(q.end); if (a === b) return true;
  return a < b ? (minute >= a && minute < b) : (minute >= a || minute < b);
}
// Mốc sớm nhất >= ms được phát (quét mỗi 5 phút, tối đa 48 giờ). null = không có (vd. luôn Không làm phiền).
function nextAllowed(q, ms) {
  for (let t = ms, i = 0; i <= 576; i++, t += 5 * MIN) if (allowedAt(q, t)) return t;
  return null;
}
// -> { action: 'drop' | 'now' | 'later', deliverAt?, reason? }
function schedulePush(prefs, group, now) {
  const p = norm(prefs);
  if (!p.enabled || !p.push) return { action: 'drop', reason: 'off' };
  if (p.groups[group] === false) return { action: 'drop', reason: 'group-off' };
  let at = now;
  if (BATCH_GROUPS.has(group) && p.mode !== 'instant') at = now + (p.mode === 'digest' ? DIGEST_BATCH_MS : SMART_BATCH_MS);
  const ok = nextAllowed(p.quiet, at); if (ok == null || ok - now > DEFER_MAX_MS) return { action: 'drop', reason: 'no-window' };
  return ok <= now ? { action: 'now' } : { action: 'later', deliverAt: ok };
}
// Khi bộ lập lịch quét hàng đợi (đã qua thời gian gom nhóm): -> { action: 'drop' } | { action: 'send' } | { action: 'later', deliverAt }
function flushDecision(prefs, group, now) {
  const p = norm(prefs);
  if (!p.enabled || !p.push || p.groups[group] === false) return { action: 'drop' };
  if (allowedAt(p.quiet, now)) return { action: 'send' };
  const t = nextAllowed(p.quiet, now); return t == null ? { action: 'drop' } : { action: 'later', deliverAt: t };
}
// Gom các mục cùng người nhận + nhóm thành tin đẩy. items: [{ type, title, body, route, notifId }] -> [{ title, body, route, tag }]
function mergeItems(items) {
  if (!items.length) return [];
  if (items.length === 1) { const i = items[0]; return [{ title: i.title, body: i.body, route: i.route || 'NOTIFICATIONS', tag: 'n_' + i.notifId }]; }
  const c = {}; items.forEach(i => { c[i.type] = (c[i.type] || 0) + 1; });
  const parts = []; if (c.like) parts.push(`${c.like} lượt thích`); if (c.follow) parts.push(`${c.follow} người theo dõi mới`);
  const other = items.length - (c.like || 0) - (c.follow || 0); if (other > 0) parts.push(`${other} hoạt động khác`);
  return [{ title: '🔔 Có hoạt động mới trong Cộng đồng', body: 'Bạn có ' + parts.join(', ') + '.', route: 'NOTIFICATIONS', tag: 'digest_' + items[0].group }];
}
const INVALID_TOKEN = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);
const isDeadToken = (code) => INVALID_TOKEN.has(code);
module.exports = { localParts, norm, allowedAt, nextAllowed, schedulePush, flushDecision, mergeItems, isDeadToken, DEFER_MAX_MS, SMART_BATCH_MS, DIGEST_BATCH_MS };
