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

// Giải mã để tìm khoảng lặng giữa các từ VÀ để phát đúng từng đoạn. Dùng OfflineAudioContext (nhẹ RAM, không chiếm "suất"
// AudioContext của iOS) và BỎ QUA tệp quá dài trên điện thoại (giải mã 1 tệp dài có thể làm sập tab).
// Trả { data, rate } hoặc null (khi đó phát nguyên tệp / giọng máy). 22,05 kHz: đủ rõ cho giọng đọc, nhẹ hơn 44,1 kHz một nửa.
export const DECODE_MAX_BYTES = { phone: 12 * 1048576, pc: 60 * 1048576 };
export async function decodeForSplit(url, size) {
    if (size && size > (isPhone() ? DECODE_MAX_BYTES.phone : DECODE_MAX_BYTES.pc)) return null;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
    const raw = await (await fetch(url)).arrayBuffer();
    let ctx; try { ctx = new OAC(1, 1, 22050); } catch (e) { try { ctx = new OAC(1, 1, 44100); } catch (e2) { return null; } }
    const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(raw, res, rej); if (p && p.then) p.then(res, rej); });
    return { data: buf.getChannelData(0), rate: buf.sampleRate };
}

// ---- PHÁT ĐÚNG 1 ĐOẠN bằng Web Audio ----
// Vì sao không dùng <audio>.currentTime + timeupdate như trước: (1) seek MP3 (nhất là VBR) lệch hàng trăm ms, (2) sự kiện timeupdate chỉ
// chạy ~4 lần/giây nên dừng trễ tới 250 ms => nghe lọt âm đầu của từ kế bên ("长" nghe ra "像"), (3) bấm liên tiếp thì 2 lần seek chồng nhau.
// Phát từ mảng mẫu đã giải mã thì chính xác từng mẫu, dừng đúng lúc, và bấm từ khác sẽ cắt ngay từ cũ. Có làm mờ 12 ms đầu/cuối để không "tạch".
let clipSrc = null;
export function stopClip() { const s = clipSrc; clipSrc = null; if (s) { try { s.onended = null; s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} } }
export const clipPlaying = () => !!clipSrc;
export function playClip(dec, from, to, onEnd) {
    try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !dec || !dec.data) return false;
        const ctx = window.__sfxCtx || (window.__sfxCtx = new AC()); if (ctx.state === 'suspended') ctx.resume();
        stopClip();
        const i0 = Math.max(0, Math.floor(from * dec.rate)), i1 = Math.min(dec.data.length, Math.ceil(to * dec.rate)); if (i1 - i0 < 64) return false;
        const buf = ctx.createBuffer(1, i1 - i0, dec.rate); buf.getChannelData(0).set(dec.data.subarray(i0, i1));
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.connect(g); g.connect(ctx.destination);
        const t0 = ctx.currentTime + 0.01, d = buf.duration, f = Math.min(0.012, d / 4);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + f); g.gain.setValueAtTime(1, Math.max(t0 + f, t0 + d - f)); g.gain.linearRampToValueAtTime(0, t0 + d);
        src.onended = () => { if (clipSrc === src) { clipSrc = null; try { g.disconnect(); } catch (e) {} if (onEnd) onEnd(); } };
        src.start(t0); clipSrc = src; return true;
    } catch (e) { return false; }
}

// Giọng đọc của máy khi KHÔNG có tệp audio cho dòng đó (điện thoại chưa gắn audio). lang = tên ngôn ngữ của lộ trình, vd 'Tiếng Trung'.
export const canSpeak = () => ttsOk();
export const speakLine = (text, langName, slow = false) => speak(text, langCodeOf(langName || 'Tiếng Trung'), { rate: slow ? 0.65 : 0.85 });
export { speechText };
