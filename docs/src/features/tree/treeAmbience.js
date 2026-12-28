// 🎵 Nhạc nền RIÊNG của mục Thần Mộc (toàn app vẫn không có nhạc nền): phát tệp audio/thanmoc/than_moc.mp3 (sinh bằng tools/gen-bgm.py); tệp lỗi thì tự sinh bằng WebAudio.
// Gồm: nền hợp âm dịu (pentatonic La thứ) đổi dần 12 giây/lần, tiếng chuông lấp lánh ngẫu nhiên có vang, và gió nhẹ.
// Chỉ chạy khi mục đang mở + tab đang hiện + người chơi bật nút 🎵. Tôn trọng "tắt tất cả âm" và âm lượng hiệu ứng của app
// (window.__audioPrefs: sfxOn, sfxVol). Dùng chung AudioContext với hiệu ứng (window.__sfxCtx) để iOS/Android đã mở khoá âm thanh.
const KEY = 'tkbc_tree_bgm_v1';
const CHORDS = [[110, 164.81, 220, 329.63], [87.31, 130.81, 220, 349.23], [98, 146.83, 246.94, 392], [110, 164.81, 261.63, 329.63]];   // Am · Fmaj · G · Am(add)
const BELLS = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];                                                                       // La thứ pentatonic
const BASE_VOL = 0.085;

let ctx = null, master = null, nodes = new Set(), timers = new Set(), on = false, chordIdx = 0, unlockFn = null;   // Set: nốt đã hết thì tự gỡ, không phình dần khi để mục mở lâu

export const ambienceEnabled = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };   // mặc định BẬT (người chơi mở mục này là muốn nghe)
export const setAmbienceEnabled = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} };
export const ambienceRunning = () => on;

const prefs = () => (typeof window !== 'undefined' && window.__audioPrefs) || {};
const target = () => { const p = prefs(); return p.sfxOn === false ? 0 : BASE_VOL * Math.min(1.25, (p.sfxVol != null ? p.sfxVol : 0.8) / 0.8); };
const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
const rnd = (a, b) => a + Math.random() * (b - a);

function tone(freq, t0, dur, { type = 'sine', vol = 0.1, attack = 0.02, to = master, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(to); o.start(t0); o.stop(t0 + dur + 0.1);
    nodes.add(o); nodes.add(g); o.onended = () => { nodes.delete(o); nodes.delete(g); try { o.disconnect(); g.disconnect(); } catch (e) {} };
}
function pad() {
    if (!on) return; const t = ctx.currentTime, ch = CHORDS[chordIdx++ % CHORDS.length], d = 13;
    ch.forEach((f, i) => { tone(f, t, d, { type: i < 2 ? 'triangle' : 'sine', vol: i < 2 ? 0.3 : 0.17, attack: 4, to: padBus, detune: -6 }); tone(f, t, d, { type: 'sine', vol: 0.12, attack: 4.5, to: padBus, detune: 7 }); });
    later(pad, 12000);
}
function bell() {
    if (!on) return; const t = ctx.currentTime + 0.05, f = BELLS[Math.floor(Math.random() * BELLS.length)];
    tone(f, t, 3.2, { vol: 0.2, attack: 0.012, to: bellBus }); tone(f * 2.005, t, 1.6, { vol: 0.045, attack: 0.01, to: bellBus });
    if (Math.random() < 0.3) { tone(BELLS[Math.floor(Math.random() * BELLS.length)], t + 0.28, 2.6, { vol: 0.14, attack: 0.012, to: bellBus }); }
    later(bell, rnd(2200, 6200));
}
let padBus = null, bellBus = null, fileBuf = null;
async function playFile() {   // phát tệp lặp liền mạch; trả false nếu không tải / giải mã được
    const m = () => master, mine = m();
    try {
        if (!fileBuf) { const r = await fetch('audio/thanmoc/than_moc.mp3'); if (!r.ok) return false; fileBuf = await ctx.decodeAudioData(await r.arrayBuffer()); }
        if (!on || m() !== mine) return true;   // đã tắt trong lúc đang tải
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = fileBuf; src.loop = true; src.loopStart = 0.1; src.loopEnd = 48.1;
        g.gain.value = 1.6; src.connect(g); g.connect(mine); src.start(); nodes.add(src); nodes.add(g);
        return true;
    } catch (e) { return false; }
}
function build() {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4; lp.connect(master);
    padBus = ctx.createGain(); padBus.gain.value = 1; padBus.connect(lp);
    // vang cho chuông: delay có hồi tiếp, lọc cao tần cho mềm
    bellBus = ctx.createGain(); bellBus.gain.value = 1; const dl = ctx.createDelay(1.2), fb = ctx.createGain(), dlp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.43; fb.gain.value = 0.38; dlp.type = 'lowpass'; dlp.frequency.value = 2600;
    bellBus.connect(master); bellBus.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(master);
    // gió: nhiễu lọc dải, âm lượng nhấp nhô chậm
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.7;
    const wg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); wg.gain.value = 0.05; lfo.frequency.value = 0.09; lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(wg.gain); src.connect(bp); bp.connect(wg); wg.connect(master); src.start(); lfo.start();
    [master, lp, padBus, bellBus, dl, fb, dlp, src, bp, wg, lfo, lg].forEach((n) => nodes.add(n));
}
function tickVol() { if (!on || !master) return; try { master.gain.setTargetAtTime(Math.max(0.0001, target()), ctx.currentTime, 0.4); } catch (e) {} later(tickVol, 2000); }

/** Bắt đầu phát. Nếu trình duyệt chưa cho phát (chưa có cú chạm), tự chờ cú chạm đầu tiên rồi phát. */
export function startAmbience() {
    if (on || typeof window === 'undefined') return false;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try {
        ctx = window.__sfxCtx || (window.__sfxCtx = new AC());
        const go = () => {
            if (on) return; on = true; chordIdx = 0; master = ctx.createGain(); master.gain.value = 0.0001; master.connect(ctx.destination);
            master.gain.setTargetAtTime(Math.max(0.0001, target()), ctx.currentTime, 1.6);   // vào nhẹ ~3 giây
            const mine = master; later(tickVol, 1000);
            playFile().then((ok) => { if (!ok && on && master === mine) { build(); pad(); later(bell, 1800); } });
        };
        const rp = ctx.state !== 'running' ? ctx.resume() : null;
        if (rp && rp.then) rp.then(() => { if (ctx.state === 'running') go(); else waitTouch(go); }, () => waitTouch(go)); else go();
        return true;
    } catch (e) { return false; }
}
function waitTouch(go) {
    if (unlockFn) return;
    unlockFn = () => { cleanupTouch(); try { ctx.resume().then(() => { if (wantOn) go(); }); } catch (e) {} };
    ['pointerdown', 'touchend', 'keydown'].forEach((e) => document.addEventListener(e, unlockFn, { passive: true }));
}
let wantOn = false;
function cleanupTouch() { if (!unlockFn) return; ['pointerdown', 'touchend', 'keydown'].forEach((e) => document.removeEventListener(e, unlockFn)); unlockFn = null; }

/** Dừng (mờ dần ~1 giây rồi ngắt hẳn mọi nút âm thanh). */
export function stopAmbience() {
    wantOn = false; cleanupTouch(); if (!on) return; on = false;
    timers.forEach(clearTimeout); timers = new Set();
    const m = master, c = ctx, ns = nodes; nodes = new Set(); master = null;
    try { m.gain.setTargetAtTime(0.0001, c.currentTime, 0.25); } catch (e) {}
    setTimeout(() => { ns.forEach((n) => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }); }, 1400);
}
/** Gọi từ giao diện: bật/tắt theo (đang mở mục) && (người chơi bật) && (tab đang hiện). */
export function syncAmbience(shouldRun) {
    wantOn = !!shouldRun;
    if (shouldRun && !(typeof document !== 'undefined' && document.hidden)) startAmbience(); else stopAmbience();
}
