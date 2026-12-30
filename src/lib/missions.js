// 🎯 NHIỆM VỤ NGÀY & TUẦN của Thẻ Vô Cực. Tiến độ đếm tại máy (localStorage theo uid), thưởng = XP Thẻ (đi qua studyXp, nên vẫn nằm trong
// hạn mức rules ≤120 XP/lần ghi). Ngày/tuần tính theo giờ Việt Nam; tuần bắt đầu thứ Hai.
// Chỉ số: correct (câu quiz đúng) | runs (lượt quiz hoàn thành) | bestCombo (chuỗi đúng dài nhất) | srs (lượt ôn flashcard/AI Sư Phụ) | days (số ngày có học, chỉ tuần)
import { studyXp } from './passXp.js';

export const DAILY = Object.freeze([
    { id: 'd_correct', metric: 'correct', goal: 20, xp: 30, icon: '✅', vi: 'Trả lời đúng 20 câu', en: 'Answer 20 questions correctly' },
    { id: 'd_combo', metric: 'bestCombo', goal: 5, xp: 25, icon: '🔥', vi: 'Đạt combo ×5 trong 1 lượt', en: 'Reach a ×5 combo in a run' },
    { id: 'd_srs', metric: 'srs', goal: 10, xp: 25, icon: '🧠', vi: 'Ôn 10 lượt flashcard / AI Sư Phụ', en: 'Do 10 flashcard / AI Master reviews' },
]);
export const WEEKLY = Object.freeze([
    { id: 'w_correct', metric: 'correct', goal: 150, xp: 120, icon: '🎯', vi: 'Trả lời đúng 150 câu trong tuần', en: 'Answer 150 questions correctly this week' },
    { id: 'w_runs', metric: 'runs', goal: 7, xp: 100, icon: '📝', vi: 'Hoàn thành 7 lượt quiz', en: 'Finish 7 quiz runs' },
    { id: 'w_combo', metric: 'bestCombo', goal: 10, xp: 100, icon: '⚡', vi: 'Đạt combo ×10 trong 1 lượt', en: 'Reach a ×10 combo in a run' },
    { id: 'w_days', metric: 'days', goal: 5, xp: 150, icon: '📅', vi: 'Học đủ 5 ngày trong tuần', en: 'Study on 5 days this week' },
]);
const MAXIMA = new Set(['bestCombo']);

export const dayKeyVN = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(now));
/** Ngày thứ Hai (giờ VN) của tuần chứa `now`, dạng YYYY-MM-DD. */
export const weekKeyVN = (now = Date.now()) => { const d = new Date(dayKeyVN(now) + 'T00:00:00Z'), dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow); return d.toISOString().slice(0, 10); };

const KEY = (u) => 'tkbc_missions_' + u;
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
let UID = '';
export const bindMissions = (uid) => { UID = uid || ''; };

const fresh = (k) => ({ k, m: {}, claimed: {}, days: [] });
export function load(uid, now = Date.now()) {
    let st = {}; try { st = JSON.parse(ls.get(KEY(uid)) || '{}') || {}; } catch (e) { st = {}; }
    const dk = dayKeyVN(now), wk = weekKeyVN(now);
    return { d: st.d && st.d.k === dk ? st.d : fresh(dk), w: st.w && st.w.k === wk ? st.w : fresh(wk) };
}
const save = (uid, st) => ls.set(KEY(uid), JSON.stringify(st));
const emit = () => { try { window.dispatchEvent(new CustomEvent('tkbc:missions')); } catch (e) {} };

/** Cộng tiến độ cho chỉ số `metric` (bestCombo: lấy giá trị lớn nhất). Trả về danh sách nhiệm vụ VỪA hoàn thành (để báo âm thanh). */
export function bump(metric, n = 1, uid = UID, now = Date.now()) {
    n = Math.floor(Number(n) || 0); if (!uid || n <= 0) return [];
    const st = load(uid, now), before = list(uid, now).filter(m => m.done).map(m => m.id);
    for (const sc of [st.d, st.w]) sc.m[metric] = MAXIMA.has(metric) ? Math.max(sc.m[metric] || 0, n) : (sc.m[metric] || 0) + n;
    const dk = dayKeyVN(now); if (!st.w.days.includes(dk)) st.w.days.push(dk); st.w.m.days = st.w.days.length;
    save(uid, st); const fin = list(uid, now).filter(m => m.done && !before.includes(m.id)); emit(); return fin;
}

/** Danh sách nhiệm vụ kèm tiến độ: [{ scope:'d'|'w', id, goal, xp, value, done, claimed, ...định nghĩa }]. */
export function list(uid = UID, now = Date.now()) {
    if (!uid) return [];
    const st = load(uid, now), mk = (defs, sc, scope) => defs.map(d => { const v = Math.min(d.goal, sc.m[d.metric] || 0); return { ...d, scope, value: v, done: v >= d.goal, claimed: !!sc.claimed[d.id] }; });
    return [...mk(DAILY, st.d, 'd'), ...mk(WEEKLY, st.w, 'w')];
}
export const claimable = (uid = UID, now = Date.now()) => list(uid, now).filter(m => m.done && !m.claimed).length;

/** Nhận thưởng XP của 1 nhiệm vụ đã xong. Trả số XP thực nhận (0 nếu chưa xong / đã nhận). */
export function claim(id, uid = UID, now = Date.now()) {
    const m = list(uid, now).find(x => x.id === id); if (!uid || !m || !m.done || m.claimed) return 0;
    const st = load(uid, now), sc = m.scope === 'd' ? st.d : st.w; sc.claimed[id] = true; save(uid, st);
    const got = studyXp('quest', m.xp); emit(); return got || 0;   // got=0 khi hết hạn mức nguồn 'quest' trong ngày (rất hiếm): vẫn đánh dấu đã nhận
}

// ôn flashcard/AI Sư Phụ phát sự kiện tkbc:pass-xp {src:'srs'} => mỗi lần = 1 lượt ôn
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('tkbc:pass-xp', (e) => { const d = e && e.detail; if (d && d.src === 'srs') { try { bump('srs', 1); } catch (x) {} } });
