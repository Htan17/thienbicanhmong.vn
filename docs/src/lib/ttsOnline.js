// GIỌNG ĐỌC DỰ PHÒNG QUA MẠNG — dùng khi điện thoại KHÔNG có giọng Web Speech cho ngôn ngữ cần đọc (rất hay gặp với tiếng Trung/Nhật/Hàn
// trên Android chưa cài giọng, iPhone trong app, trình duyệt nhúng). Thứ tự: (1) giọng tích hợp của máy (tts.js) → (2) file âm thanh đọc qua mạng
// → (3) Gemini TTS bằng API Key của người dùng (nếu có). Âm thanh phát bằng thẻ <audio> dùng chung, được "mở khoá" ở lần chạm đầu tiên
// (iOS/Android chỉ cho phát tiếng sau cử chỉ người dùng), nên phát lại từ useEffect khi hiện thẻ vẫn kêu.
// Phần thuần (ttsLangOf, onlineUrl, pcmToWav) có test bằng Node.

export const ttsLangOf = (lang) => { const l = String(lang || 'en-US').replace('_', '-'), p = l.split('-')[0].toLowerCase();
    if (p === 'zh') return /tw|hk|hant/i.test(l) ? 'zh-TW' : 'zh-CN';
    return p || 'en'; };

export const onlineUrl = (text, lang, slow) => 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(ttsLangOf(lang)) + '&q=' + encodeURIComponent(String(text || '').slice(0, 190)) + (slow ? '&ttsspeed=0.3' : '');

// PCM 16-bit mono (Gemini TTS trả 24 kHz) -> WAV có tiêu đề để thẻ <audio> phát được. Trả Uint8Array.
export const pcmToWav = (pcm, rate = 24000) => {
    const n = pcm.length, buf = new ArrayBuffer(44 + n), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n, true);
    new Uint8Array(buf, 44).set(pcm); return new Uint8Array(buf);
};

const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
export const onlineOk = () => typeof Audio !== 'undefined';
let el = null, unlocked = false, cur = 0;
const urlCache = new Map(); // 'lang|text' -> blob URL (Gemini) để không gọi lại
const getEl = () => { if (el) return el; try { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); } catch (e) { el = null; } return el; };
export function unlockOnline() { // gọi trong cử chỉ người dùng
    if (unlocked || !onlineOk()) return; const a = getEl(); if (!a) return; unlocked = true;
    try { a.muted = true; a.src = SILENT_WAV; const p = a.play(); const done = () => { try { a.pause(); a.muted = false; } catch (e) {} }; if (p && p.then) p.then(done, () => { unlocked = false; done(); }); else done(); } catch (e) { unlocked = false; }
}
const b64ToBytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

async function geminiTts(text, lang) {
    const ck = ttsLangOf(lang) + '|' + text; if (urlCache.has(ck)) return urlCache.get(ck);
    let k = ''; try { k = localStorage.getItem('geminiApiKey') || ''; } catch (e) {}
    const { GeminiPool } = await import('./gemini.js'); const key = GeminiPool.list(k).find(x => !GeminiPool.isBad(x)); if (!key) return '';
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }) });
    if (!r.ok) return ''; const j = await r.json(); const d = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].inlineData;
    if (!d || !d.data) return ''; const url = URL.createObjectURL(new Blob([pcmToWav(b64ToBytes(d.data))], { type: 'audio/wav' }));
    if (urlCache.size > 60) { const f = urlCache.keys().next().value; try { URL.revokeObjectURL(urlCache.get(f)); } catch (e) {} urlCache.delete(f); } urlCache.set(ck, url); return url;
}

const playUrl = (a, url) => new Promise((res) => { let done = false; const fin = (ok) => { if (done) return; done = true; a.onerror = null; a.onended = null; res(ok); };
    a.onerror = () => fin(false); a.onended = () => fin(true); a.muted = false; a.src = url;
    try { const p = a.play(); if (p && p.then) p.then(() => setTimeout(() => fin(true), 50), () => fin(false)); else setTimeout(() => fin(true), 50); } catch (e) { fin(false); } });

// Phát `text` bằng giọng dự phòng. Trả Promise<boolean> (true = đã bắt đầu phát). Gọi lại cái mới sẽ ngắt cái đang đọc.
export async function speakOnline(text, lang, { slow = false } = {}) {
    if (!onlineOk() || !text) return false; const a = getEl(); if (!a) return false; const my = ++cur;
    try { a.pause(); } catch (e) {}
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    if (await playUrl(a, onlineUrl(text, lang, slow))) return true;     // (2) file đọc qua mạng
    if (my !== cur) return false;
    try { const u = await geminiTts(text, lang); if (u && my === cur) return await playUrl(a, u); } catch (e) {} // (3) Gemini TTS bằng key của người dùng
    return false;
}
export function stopOnline() { cur++; try { el && el.pause(); } catch (e) {} }
