// GHI NHẬT KÝ NGHIÊN CỨU ẨN DANH cho ResearchDashboard (không cần Cloud Functions, ghi thẳng Firestore):
//   researchSnapshots/{yyyy-mm-dd}  : mỗi ngày (giờ VN) cộng dồn thời gian học thật (giây) theo chế độ + số người hoạt động.
//   activityLogs/{id}               : {uidHash, mode, type, ts, day}; type = session | lesson_start | lesson_done.
// KHÔNG lưu uid/email/tên: chỉ mã băm HS-XXXXXXXX. "Thời gian học thật" = tab đang hiện VÀ có thao tác trong 90 giây gần nhất.
// Lỗi ghi (offline, rules chưa cập nhật) chỉ bỏ qua / giữ lại ghi sau, KHÔNG BAO GIỜ chặn luồng học.
import { firestore } from '../config/firebase.js';

export const EVENT_TYPES = Object.freeze(['session', 'lesson_start', 'lesson_done']);
export const MODES = Object.freeze(['study', 'thienkieu']); // study = chế độ Học tập · thienkieu = Bí Tịch / Thiên Kiêu
export const TICK_SEC = 15;            // nhịp đếm
export const IDLE_SEC = 90;            // quá 90 giây không thao tác = không tính giờ học
export const FLUSH_SEC = 300;          // gom đủ 5 phút mới ghi 1 lần (giảm ghi + tránh dồn vào 1 tài liệu)
export const MAX_FLUSH_SEC = 900;      // trần mỗi lần ghi (khớp firestore.rules)

const FNV = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
/** Mã ẩn danh HS-XXXXXXXX (8 hex). 6 ký tự đầu TRÙNG mã HS-xxxxxx mà ResearchDashboard hiển thị cho học viên. */
export const researchHash = (uid) => 'HS-' + FNV('rs:' + String(uid || '')).toString(16).toUpperCase().padStart(8, '0');
/** Ngày theo giờ Việt Nam (UTC+7), YYYY-MM-DD — khớp vnToday() trong firestore.rules. */
export const dayKeyVN = (now = Date.now()) => new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
export const modeNow = () => ((typeof window !== 'undefined' && window.__uiMode === 'study') ? 'study' : 'thienkieu');

/** Dữ liệu 1 sự kiện (đã ép kiểu). Trả null nếu loại sự kiện không hợp lệ. */
export const buildEvent = (uid, type, mode, now = Date.now()) => {
    if (!uid || !EVENT_TYPES.includes(type)) return null;
    return { uidHash: researchHash(uid), mode: MODES.includes(mode) ? mode : 'thienkieu', type, day: dayKeyVN(now) };
};

/**
 * Bộ đếm giờ học thuần (không đụng DOM/Firestore → test được). Gọi tick(now, {visible, lastInput, mode}) mỗi TICK_SEC;
 * take() trả { sec:{study,thienkieu}, total } khi đủ FLUSH_SEC (hoặc force) rồi xoá số đã lấy; giữ lại bằng restore() nếu ghi lỗi.
 */
export const createStudyMeter = () => {
    let pend = { study: 0, thienkieu: 0 };
    const total = () => pend.study + pend.thienkieu;
    return {
        tick(now, { visible, lastInput, mode }) {
            if (!visible || now - lastInput > IDLE_SEC * 1000) return false;
            pend[MODES.includes(mode) ? mode : 'thienkieu'] += TICK_SEC; return true;
        },
        pending: total,
        take(force = false) {
            const t = total(); if (!t || (!force && t < FLUSH_SEC)) return null;
            // chia lô ≤ MAX_FLUSH_SEC (rules); phần dư giữ lại cho lần sau
            const out = { study: 0, thienkieu: 0 }; let room = MAX_FLUSH_SEC;
            MODES.forEach(m => { const n = Math.min(pend[m], room); out[m] = n; pend[m] -= n; room -= n; });
            return { sec: out, total: out.study + out.thienkieu };
        },
        restore(sec) { MODES.forEach(m => { pend[m] += sec[m] || 0; }); },
    };
};

// ---------- IO ----------
const FV = () => firebase.firestore.FieldValue;
let bound = null; // { uid, timer, meter, ... }
const flagKey = (uid, day) => `tkbc.rs.act.${researchHash(uid)}.${day}`;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } };

/** Ghi 1 sự kiện học (không chờ, không ném lỗi). */
export const logActivity = (type, uid) => {
    try {
        const u = uid || (bound && bound.uid); const ev = buildEvent(u, type, modeNow()); if (!ev) return false;
        firestore.collection('activityLogs').add({ ...ev, ts: FV().serverTimestamp() }).catch(() => {});
        return true;
    } catch (e) { return false; }
};

const flush = async (force) => {
    const b = bound; if (!b) return;
    const part = b.meter.take(force); if (!part) return;
    const day = dayKeyVN(); const firstToday = lsGet(flagKey(b.uid, day)) !== '1';
    const patch = { day, studySeconds: FV().increment(part.total) };
    if (part.sec.study) patch.secStudy = FV().increment(part.sec.study);
    if (part.sec.thienkieu) patch.secThienkieu = FV().increment(part.sec.thienkieu);
    if (firstToday) patch.activeUsers = FV().increment(1);
    try { await firestore.collection('researchSnapshots').doc(day).set(patch, { merge: true }); if (firstToday) lsSet(flagKey(b.uid, day), '1'); }
    catch (e) { b.meter.restore(part.sec); return; }
    // Tổng giờ học hiện trong hồ sơ (người khác xem được). Ghi riêng, lỗi thì bỏ qua — không ảnh hưởng nhật ký nghiên cứu ẩn danh ở trên.
    try { firestore.collection('users').doc(b.uid).update({ studySecTotal: FV().increment(part.total) }).catch(() => {}); } catch (e) { /* bỏ qua */ }
};

/** Gọi 1 lần khi đã đăng nhập (useAppCore). Gọi lại với uid khác sẽ dừng bản cũ. */
export const bindResearchLog = (uid) => {
    if (!uid || typeof document === 'undefined') return () => {};
    if (bound && bound.uid === uid) return bound.stop;
    if (bound) bound.stop();
    const meter = createStudyMeter(); let lastInput = Date.now();
    const onInput = () => { lastInput = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart']; evs.forEach(e => window.addEventListener(e, onInput, { passive: true }));
    const timer = setInterval(() => { meter.tick(Date.now(), { visible: document.visibilityState === 'visible', lastInput, mode: modeNow() }); if (meter.pending() >= FLUSH_SEC) flush(false); }, TICK_SEC * 1000);
    const onHide = () => { if (document.visibilityState === 'hidden') flush(true); };
    document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', onHide);
    const stop = () => { clearInterval(timer); evs.forEach(e => window.removeEventListener(e, onInput)); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); if (bound && bound.uid === uid) bound = null; };
    bound = { uid, meter, stop };
    // 1 "session" mỗi chế độ mỗi ngày (đủ để tính tỉ lệ chế độ học mà không ghi dày)
    try { const k = `tkbc.rs.ses.${researchHash(uid)}.${dayKeyVN()}.${modeNow()}`; if (lsGet(k) !== '1') { if (logActivity('session', uid)) lsSet(k, '1'); } } catch (e) { /* bỏ qua */ }
    return stop;
};

// ---------- Tổng hợp cho dashboard (thuần, test được) ----------
const tsMs = (t) => (t && t.toMillis ? t.toMillis() : (typeof t === 'number' ? t : 0));
/** rows = các tài liệu researchSnapshots → mảng theo ngày tăng dần. */
export const summarizeDaily = (rows) => (rows || []).filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.day || r.id || ''))
    .map(r => ({ day: r.day || r.id, seconds: Math.max(0, +r.studySeconds || 0), secStudy: Math.max(0, +r.secStudy || 0), secThienkieu: Math.max(0, +r.secThienkieu || 0), users: Math.max(0, +r.activeUsers || 0) }))
    .sort((a, b) => (a.day < b.day ? -1 : 1));
/** logs = các tài liệu activityLogs (trong kỳ). */
export const summarizeLogs = (logs, sinceMs = 0) => {
    const mk = () => ({ events: 0, users: new Set(), start: 0, done: 0 }); const by = { study: mk(), thienkieu: mk() };
    (logs || []).forEach(l => {
        if (!l || !MODES.includes(l.mode) || !EVENT_TYPES.includes(l.type) || (sinceMs && tsMs(l.ts) < sinceMs)) return;
        const m = by[l.mode]; m.events++; if (l.uidHash) m.users.add(l.uidHash);
        if (l.type === 'lesson_start') m.start++; else if (l.type === 'lesson_done') m.done++;
    });
    const out = {}; MODES.forEach(m => { out[m] = { events: by[m].events, users: by[m].users.size, start: by[m].start, done: by[m].done }; });
    const starts = out.study.start + out.thienkieu.start;
    const hasLessons = starts + out.study.done + out.thienkieu.done > 0;
    return { modes: out, totalEvents: out.study.events + out.thienkieu.events, hasLessons, hasData: out.study.events + out.thienkieu.events > 0 };
};
/** Đọc dữ liệu cho admin (rules chỉ cho admin đọc). days ≤ 30. */
export const loadResearchLogs = async (db = firestore, days = 30, now = Date.now()) => {
    const since = now - days * 86400000; const out = { daily: [], logs: [], err: null };
    try { const sn = await db.collection('researchSnapshots').orderBy(firebase.firestore.FieldPath.documentId(), 'desc').limit(days).get(); out.daily = summarizeDaily(sn.docs.map(d => ({ id: d.id, ...d.data() }))); } catch (e) { out.err = e; }
    try { const sn = await db.collection('activityLogs').where('ts', '>=', new Date(since)).orderBy('ts', 'desc').limit(5000).get(); out.logs = sn.docs.map(d => d.data()); } catch (e) { out.err = out.err || e; }
    return out;
};
