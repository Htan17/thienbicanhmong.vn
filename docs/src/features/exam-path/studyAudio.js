// ============================================================
// 🔊 ÂM THANH KHUNG TU LUYỆN TRÊN ĐIỆN THOẠI.  Tách riêng để test/đọc cho dễ.
//
// Vì sao điện thoại không phát như máy tính (đã tìm ra 4 nguyên nhân):
//  1. Trình duyệt di động (nhất là iOS Safari) chỉ cho audio.play() khi nó chạy ĐỒNG BỘ trong cú chạm của người dùng.
//     Code cũ `await` đọc IndexedDB / giải mã cả file TRƯỚC khi play() => hết "cú chạm" => bị chặn, lỗi bị nuốt im lặng.
//     Máy tính thì chỉ cần đã bấm 1 lần bất kỳ trên trang là mọi play() sau đó đều được.
//  2. Sự kiện mở khoá là `pointerdown`; iOS chỉ chấp nhận touchend/click => AudioContext + <audio> không bao giờ được mở khoá.
//  3. Tệp audio lưu trong IndexedDB CỦA TỪNG MÁY. Máy điện thoại chưa gắn audio => nút ▶ bị khoá xám, mà nút "Gắn audio" lại bị ẩn trên điện thoại.
//  4. Blob lấy ra từ IndexedDB trên iOS hay mất `type` => Safari từ chối phát (MEDIA_ERR_SRC_NOT_SUPPORTED).
// ============================================================
import { speak, ttsOk, ttsNative, speechText } from '../../lib/tts.js';
import { langCodeOf } from '../../lib/srsTyping.js';

// WAV im lặng 8 kHz, 0 mẫu: dùng để "mở khoá" thẻ <audio> trong cú chạm đầu tiên.
export const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
export const isPhone = () => { try { return (typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches) || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)); } catch (e) { return false; } };

// Mở khoá thẻ <audio>, giọng đọc và AudioContext trong 1 cú chạm. Gọi lại nhiều lần cũng an toàn (chỉ chạy 1 lần cho mỗi thẻ).
export function unlockMedia(el) {
    try {
        if (el && !el.__tkUnlocked) {
            el.__tkUnlocked = true;
            if (el.paused && !el.currentSrc && !el.src) {
                const keep = el.muted; el.muted = true; el.src = SILENT_WAV;
                const p = el.play(); const done = () => { try { if (el.src === SILENT_WAV) { el.pause(); el.removeAttribute('src'); el.load(); } el.muted = keep; } catch (e) {} };
                if (p && p.then) p.then(done, () => { el.__tkUnlocked = false; done(); }); else done();
            }
        }
        if (ttsNative() && !window.__tkTtsUnlocked) { window.__tkTtsUnlocked = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) { const c = window.__sfxCtx || (window.__sfxCtx = new AC()); if (c.state === 'suspended') c.resume(); }
    } catch (e) { /* mở khoá lỗi không được làm hỏng màn học */ }
}
// Gắn mở khoá vào cú chạm/bấm ĐẦU TIÊN (touchend + click + keydown: iOS chỉ tính các sự kiện này). Trả hàm gỡ.
export function armUnlock(getEl) {
    const go = () => unlockMedia(getEl());
    const evs = ['touchend', 'click', 'keydown']; evs.forEach(e => document.addEventListener(e, go, { passive: true, capture: true }));
    return () => evs.forEach(e => document.removeEventListener(e, go, { capture: true }));
}

// Đoán kiểu âm thanh từ vài byte đầu khi Blob mất `type` (iOS).
export async function fixAudioType(blob, name = '') {
    if (!blob || blob.type) return blob;
    try {
        const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer()), s = (a, n) => String.fromCharCode(...b.slice(a, a + n));
        let t = '';
        if (s(0, 3) === 'ID3' || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)) t = 'audio/mpeg';
        else if (s(4, 4) === 'ftyp') t = 'audio/mp4';
        else if (s(0, 4) === 'RIFF') t = 'audio/wav';
        else if (s(0, 4) === 'OggS') t = 'audio/ogg';
        else if (s(0, 4) === 'fLaC') t = 'audio/flac';
        if (!t) t = ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac' })[(String(name).split('.').pop() || '').toLowerCase()] || 'audio/mpeg';
        return blob.slice(0, blob.size, t);
    } catch (e) { return blob; }
}

// Giải mã để tìm khoảng lặng giữa các từ. Dùng OfflineAudioContext 16 kHz (nhẹ RAM, không chiếm "suất" AudioContext của iOS) và
// BỎ QUA tệp quá dài trên điện thoại (giải mã 1 tệp dài có thể làm sập tab). Trả { data, rate } hoặc null (khi đó phát nguyên tệp).
export const DECODE_MAX_BYTES = { phone: 12 * 1048576, pc: 60 * 1048576 };
export async function decodeForSplit(url, size) {
    if (size && size > (isPhone() ? DECODE_MAX_BYTES.phone : DECODE_MAX_BYTES.pc)) return null;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
    const raw = await (await fetch(url)).arrayBuffer();
    let ctx; try { ctx = new OAC(1, 1, 16000); } catch (e) { ctx = new OAC(1, 1, 44100); }
    const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(raw, res, rej); if (p && p.then) p.then(res, rej); });
    return { data: buf.getChannelData(0), rate: buf.sampleRate };
}

// Giọng đọc của máy khi KHÔNG có tệp audio cho dòng đó (điện thoại chưa gắn audio). lang = tên ngôn ngữ của lộ trình, vd 'Tiếng Trung'.
export const canSpeak = () => ttsOk();
export const speakLine = (text, langName, slow = false) => speak(text, langCodeOf(langName || 'Tiếng Trung'), { rate: slow ? 0.65 : 0.85 });
export { speechText };
