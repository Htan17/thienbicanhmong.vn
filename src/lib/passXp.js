// Cầu nối XP học tập -> THẺ VÔ CỰC. Mọi mục học (quiz/Bí Tịch, flashcard, Sư Phụ, tra từ, video, Lật Thẻ, Fox Runner, nhiệm vụ ngày…)
// gọi studyXp('nguồn', số XP). Module này KHÔNG import Firebase: ghi thật do `sink(uid, n)` được gắn lúc đăng nhập (useAppCore).
// - Gộp (debounce ~2,5 giây) rồi ghi từng lượt ≤120 XP (đúng giới hạn firestore.rules), tuần tự → không mất XP khi nhiều nguồn cùng lúc.
// - Hàng đợi lưu localStorage theo uid: tắt app/mất mạng giữa chừng thì lần sau gửi nốt.
// - Hạn mức mỗi ngày cho từng nguồn (tính theo giờ Việt Nam) để không cày vô hạn một chỗ.
// ⚡ Hệ số tăng tốc lên cấp: đổi MỘT số này là mọi nguồn XP và hạn mức ngày tăng/giảm theo (vẫn 100 XP = 1 cấp).
export const XP_BOOST = 3;
const B = XP_BOOST;
export const PASS_SOURCES = Object.freeze({
  quiz:   { icon: '📝', vi: 'Làm Quiz / Bí Tịch / Đạo Lộ', en: 'Quiz / Library / Path', rule: `+${2 * B} XP mỗi câu đúng (tối đa ${100 * B}/lượt) + thưởng COMBO đúng liên tiếp (tối đa ${60 * B}/lượt)`, ruleEn: `+${2 * B} XP per correct answer (max ${100 * B}/run) + COMBO bonus for streaks (max ${60 * B}/run)`, daily: 800 * B },
  srs:    { icon: '🧠', vi: 'Ôn Flashcard & AI Sư Phụ', en: 'Flashcards & AI Master', rule: `+${B}…${3 * B} XP mỗi lượt ôn`, ruleEn: `+${B}…${3 * B} XP per review`, daily: 160 * B },
  lookup: { icon: '🔎', vi: 'Tra từ mới', en: 'Word lookup', rule: `+${B} XP mỗi từ mới`, ruleEn: `+${B} XP per new word`, daily: 20 * B },
  video:  { icon: '🎬', vi: 'Học từ video', en: 'Video lessons', rule: `+${10 * B} XP mỗi video lưu từ vựng`, ruleEn: `+${10 * B} XP per video with saved words`, daily: 40 * B },
  match:  { icon: '🃏', vi: 'Lật Thẻ Ghép Nghĩa', en: 'Match game', rule: `+${B} XP mỗi cặp ghép xong ván (tối đa ${12 * B})`, ruleEn: `+${B} XP per pair on finishing (max ${12 * B})`, daily: 80 * B },
  fox:    { icon: '🦊', vi: 'Fox Runner · Hồi Sinh Tri Thức', en: 'Fox Runner revive', rule: `+${5 * B} XP mỗi câu trả lời đúng`, ruleEn: `+${5 * B} XP per correct answer`, daily: 30 * B },
  tree:   { icon: '🌳', vi: 'Thần Mộc · Thu hoạch', en: 'Divine Tree harvest', rule: `+${5 * B}…${20 * B} XP mỗi ngày khi thu hoạch quả Thần Mộc`, ruleEn: `+${5 * B}…${20 * B} XP per day when harvesting the Divine Tree`, daily: 20 * B },
  quest:  { icon: '🎯', vi: 'Nhiệm vụ ngày (nhận thưởng)', en: 'Daily quest', rule: 'XP khi nhận thưởng nhiệm vụ ngày/tuần', ruleEn: 'XP on claiming daily/weekly missions', daily: 500 * B },
});
const CHUNK = 120;                                                   // firestore.rules: xp tăng ≤120 mỗi lần ghi
const dk = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const qKey = (u) => 'tkbc_passq_' + u, dKey = (u) => 'tkbc_passday_' + u;
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
let UID = '', SINK = null, pending = 0, timer = 0, flushing = false, retryAt = 0, toastAcc = 0, toastT = 0;

const readDay = (u) => { try { const d = JSON.parse(ls.get(dKey(u)) || '{}'); return d && d.d === dk() ? d : { d: dk(), s: {} }; } catch (e) { return { d: dk(), s: {} }; } };
export const pendingXp = () => pending;                                 // XP đã tính nhưng chưa ghi lên Firestore (đang gộp/chờ mạng)
export const todayBySource = () => (UID ? readDay(UID).s : {});
export const dailyLeft = (src) => { const c = PASS_SOURCES[src]; if (!c) return 0; return Math.max(0, c.daily - ((todayBySource()[src]) || 0)); };

function toast(n) {   // thông báo nhỏ, tự tắt; tôn trọng giảm chuyển động
  if (typeof document === 'undefined' || n <= 0) return;
  toastAcc += n; clearTimeout(toastT);
  toastT = setTimeout(() => {
    const n2 = toastAcc; toastAcc = 0; let el = document.getElementById('tkbc-pass-toast');
    if (!el) { el = document.createElement('div'); el.id = 'tkbc-pass-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = '♾️ +' + n2 + ' XP Thẻ Vô Cực'; el.className = 'show';
    clearTimeout(el._t); el._t = setTimeout(() => { el.className = ''; }, 1900);
  }, 700);
}
async function flush() {
  if (flushing || !UID || !SINK || pending <= 0) return; if (Date.now() < retryAt) { schedule(retryAt - Date.now() + 50); return; }
  flushing = true; const u = UID;
  try {
    while (pending > 0 && u === UID) {
      const n = Math.min(CHUNK, pending); const got = await SINK(u, n);
      if (got === false) { retryAt = Date.now() + 30000; break; }                    // lỗi mạng/rules: giữ lại, thử sau 30 giây
      pending -= n; ls.set(qKey(u), String(Math.max(0, pending)));
      try { window.dispatchEvent(new CustomEvent('tkbc:pass-synced', { detail: { n } })); } catch (e) {}
    }
  } catch (e) { retryAt = Date.now() + 30000; }
  flushing = false; if (pending > 0) schedule(Math.max(2500, retryAt - Date.now()));
}
function schedule(ms = 2500) { clearTimeout(timer); timer = setTimeout(flush, ms); }

// Gắn người dùng + hàm ghi. sink(uid, n) trả false nếu KHÔNG ghi được (mùa đã hết/lỗi).
export function bindPassXp(uid, sink) {
  if (!uid || !sink) return; if (UID === uid) { SINK = sink; return; }
  UID = uid; SINK = sink; pending = Math.max(0, parseInt(ls.get(qKey(uid)) || '0', 10) || 0); retryAt = 0; if (pending > 0) schedule(4000);
}
export function studyXp(src, n) {
  const c = PASS_SOURCES[src]; n = Math.floor(Number(n) || 0) * XP_BOOST; if (!c || n <= 0 || !UID) return 0; // n truyền vào là XP gốc
  const day = readDay(UID); const used = day.s[src] || 0; const take = Math.max(0, Math.min(n, c.daily - used)); if (take <= 0) return 0;
  day.s[src] = used + take; ls.set(dKey(UID), JSON.stringify(day));
  pending += take; ls.set(qKey(UID), String(pending)); schedule(); toast(take);
  try { window.dispatchEvent(new CustomEvent('tkbc:pass-xp', { detail: { src, n: take, base: Math.ceil(take / XP_BOOST) } })); } catch (e) {}
  return take;
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && window.addEventListener) {
  const now = () => { if (pending > 0) { retryAt = 0; flush(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) now(); });
  window.addEventListener('pagehide', now);
}
