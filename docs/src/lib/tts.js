// GIỌNG ĐỌC (Web Speech API) rõ hơn: chọn giọng TỐT NHẤT cho ngôn ngữ thay vì lấy giọng đầu tiên khớp 2 chữ cái đầu.
// Phần chấm điểm là hàm thuần để test bằng Node (xem tts.test.mjs); phần speak() chạm trình duyệt.
import { speakOnline, unlockOnline, onlineOk, stopOnline } from './ttsOnline.js';
const NEURAL = /natural|neural|online|premium|enhanced|wavenet|studio/i;
const WEAK = /espeak|compact|festival|robot|novelty|bad news|bubbles|whisper|zarvox|trinoids|cellos|bells|boing/i;

// Điểm của 1 giọng cho ngôn ngữ `lang` (vd 'en-US'): càng cao càng nên dùng.
export const scoreVoice = (v, lang) => {
    if (!v || !v.lang) return -1;
    const vl = String(v.lang).replace('_', '-').toLowerCase(), want = String(lang || 'en-US').toLowerCase();
    if (vl.slice(0, 2) !== want.slice(0, 2)) return -1;
    let s = vl === want ? 100 : 50;
    const name = String(v.name || '');
    if (NEURAL.test(name)) s += 45;            // giọng mạng thần kinh nghe tự nhiên hơn hẳn giọng tổng hợp cũ
    if (/google/i.test(name)) s += 25;
    else if (/microsoft/i.test(name)) s += 20;
    else if (/samantha|karen|daniel|moira|kyoko|ting-ting|yuna|thomas|anna/i.test(name)) s += 15; // giọng chuẩn của macOS/iOS
    if (WEAK.test(name)) s -= 60;
    if (v.default) s += 3;
    return s;
};
export const pickVoice = (voices, lang) => {
    let best = null, bs = -1;
    (voices || []).forEach(v => { const s = scoreVoice(v, lang); if (s > bs) { bs = s; best = v; } });
    return bs >= 0 ? best : null;
};
// Chỉ đọc phần chữ cần đọc: bỏ chú thích trong ngoặc "run (v)", ký hiệu / và khoảng trắng thừa.
export const speechText = (s) => String(s || '').replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）/g, ' ').replace(/[\/|•·]+/g, ', ').replace(/\s+/g, ' ').trim();

export const ttsNative = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
// ttsOk = "máy này đọc được tiếng": giọng tích hợp HOẶC giọng dự phòng qua mạng (điện thoại thiếu giọng vẫn làm được Quiz nghe).
export const ttsOk = () => ttsNative() || onlineOk();
export const RATE_NORMAL = 0.9, RATE_SLOW = 0.65; // học từ mới: chậm hơn 1.0 một chút nghe rõ âm cuối hơn

// ---- ĐIỆN THOẠI: Android/iOS chỉ cho đọc sau 1 chạm của người dùng, danh sách giọng nạp chậm, speak() ngay sau cancel() hay bị nuốt ----
let cachedVoices = [], waited = false, unlocked = false, lastNoVoice = '';
const loadVoices = () => { try { const v = speechSynthesis.getVoices(); if (v && v.length) cachedVoices = v; } catch (e) {} return cachedVoices; };
if (typeof speechSynthesis !== 'undefined') { loadVoices(); try { speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {} }
// Mở khoá giọng đọc ở lần chạm đầu tiên (đọc 1 câu im lặng NGAY trong cử chỉ người dùng) -> sau đó tự đọc từ khi hiện thẻ vẫn kêu trên iPhone/Android.
export function unlockTts() { try { unlockOnline(); } catch (e) {} if (unlocked || !ttsNative()) return; unlocked = true; try { loadVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.rate = 2; speechSynthesis.speak(u); } catch (e) {} }
if (typeof document !== 'undefined') ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => document.addEventListener(ev, unlockTts, { passive: true, once: false, capture: true }));
// Máy chưa cài giọng cho ngôn ngữ này -> báo giao diện hiện hướng dẫn (1 lần/ngôn ngữ)
const noVoice = (lang) => { const k = String(lang || '').slice(0, 2); if (lastNoVoice === k) return; lastNoVoice = k; try { window.dispatchEvent(new CustomEvent('tkbc-tts-novoice', { detail: { lang: lang } })); } catch (e) {} };

// Đọc bằng giọng dự phòng; nếu cũng không được (mất mạng...) mới báo "máy chưa có giọng".
const fallback = (t, lang, rate, why) => { speakOnline(t, lang, { slow: rate < 0.8 }).then(ok => { if (!ok) noVoice(lang); }).catch(() => noVoice(lang)); return true; };

export function speak(text, lang, { rate = RATE_NORMAL, pitch = 1 } = {}) {
    try {
        const t = speechText(text); if (!t) return false;
        if (!ttsNative()) return fallback(t, lang || 'en-US', rate);
        stopOnline();
        const run = (retry) => {
            const voices = loadVoices(), u = new SpeechSynthesisUtterance(t); u.lang = lang || 'en-US'; u.rate = rate; u.pitch = pitch; u.volume = 1;
            const v = pickVoice(voices, u.lang);
            if (!v) { fallback(t, u.lang, rate); return; }   // máy không có giọng cho ngôn ngữ này (hoặc danh sách giọng rỗng) -> giọng dự phòng
            u.voice = v; u.lang = v.lang;
            u.onerror = ev => { const er = ev && ev.error; if (er === 'canceled' || er === 'interrupted') return; if (retry < 1) setTimeout(() => { try { speechSynthesis.cancel(); } catch (e) {} run(retry + 1); }, 180); else fallback(t, u.lang, rate); };
            try { speechSynthesis.resume(); } catch (e) {}   // Android đôi khi kẹt ở trạng thái paused
            speechSynthesis.speak(u);
        };
        const busy = speechSynthesis.speaking || speechSynthesis.pending;
        if (busy) speechSynthesis.cancel();
        if (!loadVoices().length && !waited) {
            waited = true; let done = false; const once = () => { if (done) return; done = true; try { speechSynthesis.removeEventListener && speechSynthesis.removeEventListener('voiceschanged', once); } catch (e) {} run(0); };
            speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', once); setTimeout(once, 700);
        } else if (busy) setTimeout(() => run(0), 90); // Chrome hay nuốt tiếng nếu speak() ngay sau cancel()
        else run(0);                                    // đang rảnh: đọc ĐỒNG BỘ trong cử chỉ người dùng (iOS bắt buộc)
        return true;
    } catch (e) { return false; }
}
