// ÂM THANH MẶC ĐỊNH: tệp .mp3 nằm ngay trong dự án (thư mục audio/, đường dẫn tương đối nên chạy được cả khi
// host ở thư mục con của GitHub Pages) - không còn phụ thuộc hotlink/CDN ngoài nên không bị chặn Referer/CORS/mạng trường.
// Các tệp do tools/gen-audio.py sinh ra bằng tổng hợp số (xem docs/legal/LICENSE_AND_ASSETS.md); muốn đổi âm thì sửa
// script đó rồi chạy lại, hoặc dùng nút "Đổi File" trong bảng Âm Thanh (xem handleSfxUpload). Nhạc nền đã bỏ.
// HINT = gợi ý, VICTORY = chiến thắng lớn khi xong cả Đạo Lộ/mùa giải, COMBO = trả lời đúng liên tiếp trong Tu Luyện Chi Lộ;
// ERROR/REWARD/LEVELUP/FANFARE/DING/MAGIC/BUY/QUEST_DONE = các âm sự kiện còn lại được gọi nhiều trong app.
// 🔊 ÂM THANH TỰ TẠO (WebAudio): nếu tệp không tải/phát được thì tự SINH âm bằng code - không cần mạng.
import { classifyClick, shouldPlay, loadPrefs, UI_KEYS } from './audioPrefs.js';
// 🔊 ÂM THANH GIAO DIỆN TỰ ĐỘNG cho mọi tương tác (không phải sửa từng màn hình). Cài đặt 3 kênh (nhạc nền/hiệu ứng/âm giao diện)
// + âm lượng nằm ở window.__audioPrefs (useAudio cập nhật). Mỗi loại thao tác một âm riêng (xem classifyClick trong audioPrefs.js):
// nút thường=TAP, nút chính=PRESS, công tắc/mở rộng=TOGGLE, tab=TAB, đóng/quay lại=CLOSE, xoá=WARN, chọn tệp=OPEN;
// gõ phím trong ô nhập=TYPE, kéo thanh trượt=TICK, hộp chọn/ô tích=TOGGLE, thông báo role=alert/status xuất hiện=WARN/NOTIFY.
// Nút có data-sfx="KEY" thì dùng đúng KEY; ô nhập có data-sfx="off" thì không có tiếng gõ.
window.__audioPrefs = window.__audioPrefs || loadPrefs();
const recentSfx = (ms) => (Date.now() - (window.__lastSfxAt || 0)) < ms;
document.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('button, [role=button], [role=tab], label, summary') : null;
    if (!b || recentSfx(150)) return;
    const inp = b.tagName === 'LABEL' ? b.querySelector('input, select') : null, cn = typeof b.className === 'string' ? b.className : '';
    const tg = (v) => { const x = b.getAttribute(v); return x == null ? null : x === 'true'; };
    window.__synthSfx(classifyClick({ sfx: b.getAttribute('data-sfx'), tag: (inp || b).tagName.toLowerCase(), type: (inp || b).type, role: b.getAttribute('role'), text: b.textContent, aria: b.getAttribute('aria-label') || b.title, cls: cn, pressed: tg('aria-pressed'), expanded: tg('aria-expanded') }));
}, false);
let __lastType = 0, __lastTick = 0, __lastNote = 0;
document.addEventListener('keydown', e => {
    const t = e.target; if (!t || !t.tagName || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const ok = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|email|password|tel|url|number|)$/i.test(t.type || '')) || t.isContentEditable;
    if (!ok || t.getAttribute('data-sfx') === 'off' || !(e.key.length === 1 || e.key === 'Backspace')) return;
    const n = Date.now(); if (n - __lastType < 35) return; __lastType = n; window.__synthSfx('TYPE');
}, true);
document.addEventListener('input', e => { const t = e.target; if (!t || t.type !== 'range') return; const n = Date.now(); if (n - __lastTick < 70) return; __lastTick = n; window.__synthSfx('TICK'); }, true);
document.addEventListener('change', e => { const t = e.target; if (!t || recentSfx(150)) return; if (t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'radio') window.__synthSfx('TOGGLE'); }, true);
try { new MutationObserver(ms => { if (recentSfx(400) || Date.now() - __lastNote < 600) return;
    for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue;
        { const cn0 = typeof n.className === 'string' ? n.className : ''; if (/\bfixed\b/.test(cn0) && /\binset-0\b/.test(cn0) && !n.getAttribute('role')) { __lastNote = Date.now(); window.__synthSfx('WHOOSH'); return; } }
        const r = n.getAttribute && n.getAttribute('role'), hit = r === 'alert' || r === 'status' ? n : (n.querySelector ? n.querySelector('[role=alert],[role=status]') : null);
        if (hit && (hit.textContent || '').trim()) { __lastNote = Date.now(); window.__synthSfx(hit.getAttribute('role') === 'alert' ? 'WARN' : 'NOTIFY'); return; } }
}).observe(document.body || document.documentElement, { childList: true, subtree: true }); } catch (e) {}
// 📜 Người dùng tự cuộn tay -> tạm dừng tự cuộn phụ đề 4 giây (hết giật/khựng)
['wheel','touchmove','mousedown'].forEach(ev => document.addEventListener(ev, () => { window.__trUserScroll = Date.now(); }, { passive: true }));
// 🔊 BẢNG ÂM + BỘ ÂM nằm ở cấp module (trước đây được dựng lại MỖI lần bấm/gõ phím: ~65 mảng + 8 đối tượng bộ âm => giật máy yếu).
// [tần số Hz, bắt đầu s, độ dài s, dạng sóng, âm lượng]. soundCatalog.test.mjs đọc bảng này để bảo đảm mọi âm đều có nhãn.
const P = {
    CLICK: [[700,0,.05,'triangle',.12]],
    TAP: [[520,0,.035,'triangle',.07]],
    TYPE: [[900,0,.02,'square',.04]],
    DING: [[1175,0,.08,'sine',.12],[1568,.07,.16,'sine',.1]],
    SWOOSH: [[300,0,.06,'sawtooth',.05],[600,.05,.08,'sawtooth',.05],[900,.1,.08,'sawtooth',.04]],
    COIN: [[1319,0,.05,'square',.07],[1760,.05,.2,'square',.07]],
    LEVELUP: [[523,0,.1],[659,.1,.1],[784,.2,.1],[1047,.3,.1],[1319,.4,.1],[1568,.5,.1],[2093,.6,.5]],
    HINT: [[900,0,.06,'sine',.14],[1200,.07,.09,'sine',.14]],
    CORRECT: [[660,0,.1],[880,.1,.12],[1320,.2,.22]],
    WRONG: [[220,0,.18,'sawtooth',.12],[160,.16,.3,'sawtooth',.12]],
    SUCCESS: [[523,0,.1],[659,.1,.1],[784,.2,.1],[1047,.3,.32]],
    FAIL: [[330,0,.15,'square',.09],[260,.15,.15,'square',.09],[196,.3,.3,'square',.09]],
    GACHA: [[784,0,.08],[988,.08,.08],[1175,.16,.08],[1568,.24,.28]],
    VICTORY: [[523,0,.12],[659,.12,.12],[784,.24,.12],[1047,.36,.14],[1319,.5,.35]],
    COMBO: [[988,0,.07],[1319,.07,.07],[1568,.14,.2]],
    BUY: [[880,0,.06,'square',.08],[1320,.06,.06,'square',.08],[1760,.12,.24,'square',.08]],
    EQUIP: [[600,0,.06,'triangle',.13],[900,.06,.14,'triangle',.13]],
    TAB: [[480,0,.04,'sine',.1],[640,.04,.07,'sine',.1]],
    OPEN: [[400,0,.06,'sine',.1],[600,.05,.08,'sine',.1],[800,.1,.12,'sine',.1]],
    CLOSE: [[800,0,.05,'sine',.1],[500,.05,.09,'sine',.1]],
    BUFF: [[523,0,.08,'sine',.14],[784,.08,.08,'sine',.14],[1047,.16,.08,'sine',.14],[1568,.24,.38,'sine',.12]],
    REWARD: [[659,0,.09],[784,.09,.09],[988,.18,.09],[1319,.27,.09],[1568,.36,.09],[1976,.45,.5]],
    RANKUP: [[392,0,.1],[523,.1,.1],[659,.2,.1],[784,.3,.12],[1047,.42,.45]],
    ERROR: [[200,0,.12,'square',.1],[150,.12,.22,'square',.1]],
    NOTIFY: [[988,0,.07,'sine',.12],[1319,.09,.16,'sine',.12]],
    TOGGLE: [[600,0,.04,'square',.06],[800,.05,.06,'square',.06]],
    STREAK: [[330,0,.08,'sawtooth',.08],[440,.08,.08,'sawtooth',.08],[660,.16,.24,'sawtooth',.08]],
    PRESS: [[440,0,.05,'triangle',.12],[660,.045,.09,'triangle',.12]],
    SELECT: [[740,0,.04,'sine',.1],[988,.04,.08,'sine',.1]],
    SEND: [[600,0,.05,'sine',.1],[900,.05,.05,'sine',.1],[1200,.1,.1,'sine',.1]],
    POP: [[300,0,.05,'sine',.14],[520,.04,.07,'sine',.12]],
    TICK: [[1400,0,.015,'square',.03]],
    WARN: [[300,0,.07,'sawtooth',.08],[230,.07,.12,'sawtooth',.08]],
    DENY: [[180,0,.08,'square',.08],[150,.08,.1,'square',.08]],
    FLIP: [[420,0,.04,'triangle',.08],[620,.035,.05,'triangle',.08]],
    STAGEUP: [[587,0,.08,'triangle',.14],[784,.08,.08,'triangle',.14],[1175,.16,.2,'triangle',.14],[1568,.2,.18,'sine',.07]],
    FANFARE: [[523,0,.12,'square',.08],[523,.14,.08,'square',.08],[523,.24,.08,'square',.08],[659,.34,.14,'square',.08],[784,.5,.14,'square',.08],[1047,.66,.5,'square',.09],[1319,.66,.5,'triangle',.1],[1568,.9,.6,'sine',.1]],
    COPIED: [[900,0,.04,'sine',.1],[1350,.05,.09,'sine',.1]],
    MAGIC: [[1047,0,.06,'sine',.1],[1319,.06,.06,'sine',.1],[1568,.12,.06,'sine',.1],[2093,.18,.2,'sine',.09],[1760,.3,.2,'sine',.07]],
    SPARKLE: [[1568,0,.05,'sine',.08],[2093,.05,.05,'sine',.08],[2637,.1,.12,'sine',.07]],
    POWERUP: [[392,0,.07,'triangle',.14],[523,.07,.07,'triangle',.14],[784,.14,.07,'triangle',.14],[1047,.21,.07,'triangle',.14],[1568,.28,.3,'triangle',.12]],
    WORD: [[880,0,.05,'sine',.1],[1320,.05,.09,'sine',.1],[1760,.11,.14,'sine',.07]],
    BLOOM: [[1047,0,.06,'triangle',.1],[1319,.06,.06,'triangle',.1],[1568,.12,.06,'triangle',.1],[2093,.18,.22,'sine',.08]],
    PAGE: [[260,0,.03,'sawtooth',.04],[520,.025,.05,'sawtooth',.04],[1040,.06,.07,'sawtooth',.025]],
    WHOOSH: [[200,0,.05,'sawtooth',.04],[420,.04,.06,'sawtooth',.05],[880,.09,.08,'sawtooth',.04],[1500,.15,.08,'sawtooth',.02]],
    ANALYZE: [[392,0,.08,'triangle',.1],[494,.1,.08,'triangle',.1],[587,.2,.08,'triangle',.1],[784,.3,.08,'triangle',.1],[988,.4,.16,'triangle',.1]],
    COMPLETE: [[523,0,.12,'sine',.14],[659,.1,.12,'sine',.14],[784,.2,.12,'sine',.14],[1047,.3,.12,'sine',.14],[1319,.4,.12,'sine',.14],[1568,.5,.5,'sine',.12],[2093,.52,.5,'sine',.06]],
    UNDO: [[784,0,.06,'triangle',.12],[587,.06,.06,'triangle',.12],[440,.12,.12,'triangle',.12]],
    DELETE: [[500,0,.05,'sawtooth',.07],[330,.05,.07,'sawtooth',.07],[200,.11,.14,'sawtooth',.07]],
    BELL: [[1568,0,.5,'sine',.1],[2349,0,.35,'sine',.05],[3136,0,.2,'sine',.03]],
    GONG: [[110,0,.9,'sine',.2],[165,0,.7,'sine',.1],[220,0,.5,'triangle',.06]],
    STAR: [[1760,0,.05,'sine',.08],[2349,.06,.05,'sine',.08],[2960,.12,.05,'sine',.07],[3520,.18,.16,'sine',.06]],
    DRUM: [[120,0,.09,'triangle',.22],[70,.02,.14,'sine',.2]],
    ZAP: [[1800,0,.03,'square',.06],[900,.03,.04,'square',.06],[450,.07,.07,'square',.06]],
    SHIMMER: [[1319,0,.12,'sine',.07],[1568,.05,.12,'sine',.07],[1976,.1,.12,'sine',.07],[2637,.15,.25,'sine',.06]],
    LOCK: [[400,0,.04,'square',.08],[300,.05,.07,'square',.08]],
    UNLOCK: [[300,0,.04,'square',.08],[450,.05,.04,'square',.08],[900,.1,.12,'sine',.1]],
    // ---- Bộ âm mới (cùng họ với COMBO / REWARD / SPARKLE): combo theo bậc, XP, nhiệm vụ, huy hiệu ----
    COMBO_HOT: [[1047,0,.06,'triangle',.13],[1319,.06,.06,'triangle',.13],[1568,.12,.06,'triangle',.13],[2093,.18,.24,'sine',.12]],
    COMBO_FIRE: [[784,0,.06,'sawtooth',.07],[1047,.06,.06,'sawtooth',.07],[1319,.12,.06,'sawtooth',.07],[1568,.18,.06,'triangle',.12],[2093,.24,.08,'triangle',.12],[2637,.32,.4,'sine',.11],[1319,.32,.4,'triangle',.06]],
    COMBO_BREAK: [[440,0,.07,'triangle',.1],[330,.07,.09,'triangle',.1],[247,.16,.2,'triangle',.09]],
    XP_GAIN: [[1568,0,.04,'sine',.08],[2093,.04,.04,'sine',.08],[2637,.08,.1,'sine',.06]],
    QUEST_DONE: [[523,0,.08,'triangle',.13],[659,.08,.08,'triangle',.13],[784,.16,.08,'triangle',.13],[1047,.24,.08,'triangle',.13],[1568,.32,.34,'sine',.12],[784,.32,.34,'triangle',.07]],
    MISSION_TICK: [[880,0,.05,'triangle',.1],[1175,.05,.1,'triangle',.1]],
    MEDAL: [[1319,0,.1,'sine',.12],[1760,.1,.1,'sine',.12],[2637,.2,.45,'sine',.1],[1319,.2,.45,'triangle',.06]],
    PERFECT: [[1568,0,.05,'sine',.09],[2093,.05,.05,'sine',.09],[2637,.1,.05,'sine',.09],[3136,.15,.05,'sine',.08],[2093,.2,.3,'triangle',.1],[1568,.2,.3,'triangle',.07]],
    // ---- Bộ âm đợt 28: đếm ngược, bài đăng, thẻ quà, ải ôn, boss, ghép cặp, ghi âm... (mỗi âm đều có nhãn trong soundCatalog.js) ----
    COUNTDOWN: [[880,0,.06,'sine',.12]],
    TIMER_LOW: [[1200,0,.05,'square',.08],[1200,.11,.05,'square',.08]],
    GO: [[784,0,.08,'triangle',.14],[1175,.08,.08,'triangle',.14],[1568,.16,.3,'sine',.13]],
    LIKE: [[988,0,.05,'sine',.1],[1480,.05,.05,'sine',.1],[1976,.1,.14,'sine',.09]],
    MAIL: [[1319,0,.08,'sine',.11],[1047,.1,.08,'sine',.11],[1568,.2,.16,'sine',.1]],
    POST: [[523,0,.05,'triangle',.1],[784,.05,.05,'triangle',.1],[1047,.1,.05,'triangle',.1],[1568,.15,.16,'sine',.1]],
    PASS_CLAIM: [[659,0,.07,'triangle',.13],[880,.07,.07,'triangle',.13],[1319,.14,.07,'triangle',.13],[1760,.21,.07,'sine',.12],[2349,.28,.35,'sine',.11],[1175,.28,.35,'triangle',.07]],
    CHEST: [[196,0,.08,'sawtooth',.08],[262,.08,.08,'sawtooth',.08],[1047,.2,.06,'sine',.1],[1319,.26,.06,'sine',.1],[1568,.32,.06,'sine',.1],[2093,.38,.3,'sine',.1]],
    GATE_OPEN: [[262,0,.1,'triangle',.14],[392,.1,.1,'triangle',.14],[523,.2,.1,'triangle',.14],[784,.3,.2,'sine',.12],[1047,.3,.3,'sine',.08]],
    BOSS: [[98,0,.3,'sawtooth',.12],[73,.15,.45,'sawtooth',.12],[147,.35,.3,'square',.06]],
    MATCH: [[880,0,.06,'sine',.12],[1175,.06,.12,'sine',.12]],
    MISMATCH: [[330,0,.08,'triangle',.1],[262,.08,.12,'triangle',.1]],
    REC_START: [[700,0,.05,'sine',.12],[1050,.06,.08,'sine',.12]],
    REC_STOP: [[1050,0,.05,'sine',.12],[700,.06,.08,'sine',.12]],
    WELCOME: [[523,0,.1,'sine',.12],[659,.1,.1,'sine',.12],[784,.2,.1,'sine',.12],[1047,.3,.3,'triangle',.12]],
    SHIELD: [[300,0,.05,'triangle',.12],[600,.05,.08,'triangle',.12],[1200,.1,.22,'sine',.1]],
    HEAL: [[523,0,.08,'sine',.1],[659,.08,.08,'sine',.1],[784,.16,.08,'sine',.1],[1047,.24,.2,'sine',.09]]
};

// Bộ âm thanh (mua ở Cửa Hàng): đổi dạng sóng, cao độ và độ ngân của mọi hiệu ứng
const PACKS = { default: { t: null, m: 1, d: 1 }, chime: { t: 'sine', m: 1.5, d: 1.7 }, retro: { t: 'square', m: 1, d: .75 }, crystal: { t: 'triangle', m: 2, d: 1.35 }, thunder: { t: 'sawtooth', m: .5, d: 1.45 },
    // Bộ mới: ngoài dạng sóng còn có cách xử lý nốt riêng — penta: ép về thang ngũ cung; glide: nốt trượt (hệ số tần số cuối); atk: độ gắt đầu nốt
    bamboo: { t: 'triangle', m: 1.25, d: .8, penta: true, vol: 1.15 }, scifi: { t: 'sawtooth', m: 1.3, d: 1.1, glide: .45, vol: .7 }, taiko: { t: 'sine', m: .35, d: 1.3, glide: .55, vol: 1.5 }, vocucam: { t: 'triangle', m: 1.6, d: 1.6, penta: true, glide: .8, vol: 1 } };
const PENTA = [0, 2, 4, 7, 9]; // C D E G A
const penta = (f) => { const n = 12 * Math.log2(f / 261.63); const oct = Math.floor(n / 12), r = n - oct * 12; let best = PENTA[0], bd = 99; PENTA.concat(12).forEach(x => { const dd = Math.abs(x - r); if (dd < bd) { bd = dd; best = x; } }); return 261.63 * Math.pow(2, oct + best / 12); };
// 🎚️ CÂN ĐỘ TO (đợt 36): đo bằng OfflineAudioContext (tools/measure-sfx.mjs) thấy độ to các âm chênh tới ~40 dB (TYPE/TICK gần như không nghe thấy, hiệu ứng lớn thì gấp 60 lần).
// Hệ số nhân theo từng khoá đưa âm giao diện lên mức nghe rõ-nhưng-dịu và các hiệu ứng sự kiện về cùng một bậc (nhỏ < vừa < lớn). Đo trên bộ âm mặc định; bộ âm mua riêng giữ nguyên tương quan.
export const SFX_TRIM = Object.freeze({"CLICK":1.8,"TAP":2.69,"TYPE":2.75,"DING":2.14,"SWOOSH":2.38,"COIN":1.71,"LEVELUP":0.88,"HINT":2.16,"CORRECT":0.78,"WRONG":1.33,"SUCCESS":0.82,"FAIL":1.08,"GACHA":0.92,"VICTORY":0.97,"COMBO":0.92,"BUY":1.69,"EQUIP":2.2,"TAB":1.64,"OPEN":0.8,"CLOSE":1.3,"BUFF":1.14,"REWARD":0.88,"RANKUP":0.9,"ERROR":1.07,"NOTIFY":0.8,"TOGGLE":1.76,"STREAK":2.26,"PRESS":1.23,"SELECT":1.51,"SEND":0.9,"POP":1.32,"TICK":3.6,"WARN":1.42,"DENY":0.81,"FLIP":2.57,"STAGEUP":1.18,"FANFARE":1.13,"COPIED":1.32,"MAGIC":1.27,"SPARKLE":1.67,"POWERUP":1.12,"WORD":0.88,"BLOOM":1.69,"PAGE":3.6,"WHOOSH":2.57,"ANALYZE":1.85,"COMPLETE":1.09,"UNDO":0.8,"DELETE":1.16,"BELL":1.62,"GONG":0.62,"STAR":1.37,"DRUM":0.8,"ZAP":1.28,"SHIMMER":1.76,"LOCK":1.17,"UNLOCK":0.81,"COMBO_HOT":1.17,"COMBO_FIRE":1.21,"COMBO_BREAK":1.7,"XP_GAIN":2.19,"QUEST_DONE":1.08,"MISSION_TICK":2.12,"MEDAL":0.94,"PERFECT":1.53,"COUNTDOWN":2.5,"TIMER_LOW":1.82,"GO":1.04,"LIKE":0.85,"MAIL":0.8,"POST":1.67,"PASS_CLAIM":1.18,"CHEST":1.47,"GATE_OPEN":1.16,"BOSS":1.2,"MATCH":2.24,"MISMATCH":1.49,"REC_START":1.1,"REC_STOP":1.1,"WELCOME":1.46,"SHIELD":1.52,"HEAL":1.4});
// Giới hạn chống "nổ âm": spam bấm/gõ => bỏ bớt âm giao diện cùng loại trong 30ms và không để quá 72 dao động cùng lúc (tránh rè, lag điện thoại).
const __lastKeyAt = {}; let __voices = 0; const MAX_VOICES = 72, SAME_KEY_MS = 30;
const __isUi = (k) => UI_KEYS.has(k);
// ⚡ Âm bấm: giải mã tệp sẵn thành AudioBuffer (trễ thấp hơn thẻ <audio>, bấm dồn vẫn chồng được).
const BUFFERED = ['click', 'tap', 'type', 'toggle', 'open', 'close', 'select', 'pop', 'flip'];
const __bufs = {}; let __loading = false;
const loadUiBuffers = (ctx) => {
    if (__loading || typeof fetch !== 'function') return; __loading = true;
    BUFFERED.forEach((n) => { fetch('audio/sfx/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { __bufs[n.toUpperCase()] = b; }).catch(() => {}); });
};
// 🎛️ ĐỘNG CƠ ÂM THANH v2 (thay cho 1 dao động trần/nốt nghe như tiếng bíp):
//  • mỗi nốt gồm nhiều LỚP: hoà âm bậc 2-3 tắt nhanh hơn (tiếng chuông/đàn), hai lớp lệch cao độ nhẹ (±6 cent: dày, ấm như chorus);
//  • sóng vuông/răng cưa đi qua bộ lọc thông thấp (hết chói tai); bao hình: vào nhanh rồi tắt hàm mũ;
//  • HỒI ÂM (ConvolverNode, tạo 1 lần) cho hiệu ứng sự kiện, âm giao diện gần như khô; bộ nén ở cuối để nhiều nốt chồng nhau không vỡ tiếng.
// Âm cực ngắn dồn dập (gõ phím, chạm, kéo thanh trượt) giữ 1 dao động cho nhẹ máy.
const LIGHT_KEYS = new Set(['TYPE', 'TICK', 'TAP']);
const LAYERS = {   // [dạng sóng, tỉ lệ tần số, lệch cent, biên độ, thời lượng tương đối]
    sine: [['sine', 1, 0, 1, 1], ['sine', 2, 4, .24, .55], ['sine', 3.01, -4, .09, .35]],
    triangle: [['triangle', 1, -6, .62, 1], ['triangle', 1, 6, .62, 1], ['sine', 2, 0, .16, .5]],
    square: [['square', 1, -7, .5, 1], ['square', 1, 7, .5, 1]],
    sawtooth: [['sawtooth', 1, -8, .5, 1], ['sawtooth', 1, 8, .5, 1]]
};
const buildChain = (ctx) => {
    const master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    try { comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; } catch (e) {}
    master.connect(comp); comp.connect(ctx.destination);
    let rev = null;
    try {
        const len = Math.floor(ctx.sampleRate * 1.15), buf = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .32; d[i] = lp * Math.pow(1 - i / len, 2.6); } }
        rev = ctx.createConvolver(); rev.buffer = buf; const rg = ctx.createGain(); rg.gain.value = .55; rev.connect(rg); rg.connect(master);
    } catch (e) { rev = null; }
    return { master, rev };
};
window.__synthSfx = function(key) {
    window.__lastSfxAt = Date.now();
    if (!shouldPlay(key, window.__audioPrefs)) return; // tắt hiệu ứng / tắt âm giao diện
    { const nowT = Date.now(); if (nowT - (__lastKeyAt[key] || 0) < SAME_KEY_MS && __isUi(key)) return; __lastKeyAt[key] = nowT; if (__voices > MAX_VOICES && __isUi(key)) return; }
    if (window.__sfxDebug) window.__sfxDebug.push(key);
    try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = window.__sfxCtx || (window.__sfxCtx = new AC());
        if (ctx.state !== 'running') { try { const rp = ctx.resume(); if (rp && rp.catch) rp.catch(() => {}); } catch (e) {} }
        const pk = PACKS[window.__sfxPack] || PACKS.default;
        const chain = ctx.__chain || (ctx.__chain = buildChain(ctx));
        chain.master.gain.value = Math.min(1.25, ((window.__audioPrefs && window.__audioPrefs.sfxVol) != null ? window.__audioPrefs.sfxVol : 0.8) * 1.25); // âm lượng hiệu ứng (mặc định 0.8 -> 1.0 như trước)
        loadUiBuffers(ctx);
        if (pk === PACKS.default && __bufs[key]) { const s = ctx.createBufferSource(); s.buffer = __bufs[key]; s.connect(chain.master); __voices++; s.onended = () => { __voices = Math.max(0, __voices - 1); }; s.start(); return; }
        const notes = P[key] || P.CLICK, light = LIGHT_KEYS.has(key);
        const span = notes.reduce((m, n) => Math.max(m, n[1] + n[2] * pk.d), 0);
        const wet = light ? 0 : __isUi(key) ? .07 : span > .7 ? .36 : .24;   // hiệu ứng sự kiện có hồi âm, âm giao diện gần như khô
        const bus = ctx.createGain(); bus.gain.value = window.__sfxTrimOff ? 1 : (SFX_TRIM[key] || 1); bus.connect(chain.master);
        if (chain.rev && wet > 0) { const sd = ctx.createGain(); sd.gain.value = wet; bus.connect(sd); sd.connect(chain.rev); }
        notes.forEach(([f, t, d0, type, v]) => {
            const d = d0 * pk.d, st = ctx.currentTime + t, wave = pk.t || type || 'sine';
            const f0 = Math.max(30, Math.min(8000, pk.penta ? penta(f * pk.m) : f * pk.m));
            const amp = Math.min(.5, (v || .18) * (pk.vol || 1)), env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, st); env.gain.exponentialRampToValueAtTime(amp, st + Math.min(.012, d * .25)); env.gain.exponentialRampToValueAtTime(0.0001, st + d);
            if (wave === 'square' || wave === 'sawtooth') { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(7000, Math.max(1400, f0 * 4)); lp.Q.value = .5; env.connect(lp); lp.connect(bus); }
            else env.connect(bus);
            const layers = light ? [[wave, 1, 0, 1, 1]] : (LAYERS[wave] || LAYERS.sine), tot = layers.reduce((a, l) => a + l[3], 0);
            layers.forEach(([lt, ratio, cents, la, rel]) => {
                const o = ctx.createOscillator(), lg = ctx.createGain(), lf = Math.min(12000, f0 * ratio);
                o.type = lt; o.frequency.value = lf; if (cents) o.detune.value = cents;
                if (pk.glide) { try { o.frequency.setValueAtTime(lf, st); o.frequency.exponentialRampToValueAtTime(Math.max(25, lf * pk.glide), st + d); } catch (e) {} }
                lg.gain.setValueAtTime(la / tot, st); if (rel < 1) lg.gain.exponentialRampToValueAtTime(0.0001, st + d * rel);
                o.connect(lg); lg.connect(env); __voices++; o.onended = () => { __voices = Math.max(0, __voices - 1); }; o.start(st); o.stop(st + d + .03);
            });
        });
    } catch (e) { window.__sfxLastError = e; }
};

// ĐIỆN THOẠI: mở khoá âm thanh ở lần chạm đầu + mỗi lần chạm/quay lại app (iOS đặt AudioContext về 'interrupted'/'suspended' khi khoá màn hình hay chuyển app).
// iOS còn tắt WebAudio khi gạt công tắc IM LẶNG -> phát 1 thẻ <audio> câm lặp để chuyển phiên âm thanh sang chế độ "phát" (và audioSession.type = 'playback' nếu máy hỗ trợ).
const __wakeAudio = () => { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { const c = window.__sfxCtx || (window.__sfxCtx = new AC()); if (c.state !== 'running') { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } } } catch (e) {}
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    try { if (!window.__silentEl && /iP(hone|ad|od)/.test(navigator.userAgent || '') ) { const el = document.createElement('audio'); el.setAttribute('playsinline', ''); el.loop = true; el.volume = 0.001; el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='; window.__silentEl = el; const pp = el.play(); if (pp && pp.catch) pp.catch(() => { window.__silentEl = null; }); } } catch (e) {} };
['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, __wakeAudio, { passive: true }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { try { const c = window.__sfxCtx; if (c && c.state !== 'running') c.resume().catch(() => {}); } catch (e) {} } });
window.addEventListener('pageshow', () => { try { const c = window.__sfxCtx; if (c && c.state !== 'running') c.resume().catch(() => {}); } catch (e) {} });
// Đổi đường dẫn tương đối thành tuyệt đối theo trang hiện tại (khớp với giá trị audio.src mà trình duyệt trả về,
// để so sánh track mặc định trong danh sách phát không bị coi là "khác" rồi tải lại).
const __abs = (p) => { try { return new URL(p, document.baseURI).href; } catch (e) { return p; } };
export const AUDIO_URLS = {
CORRECT: __abs('audio/sfx/correct.mp3'),
WRONG: __abs('audio/sfx/wrong.mp3'),
SUCCESS: __abs('audio/sfx/success.mp3'),
FAIL: __abs('audio/sfx/fail.mp3'),
CLICK: __abs('audio/sfx/click.mp3'),
GACHA: __abs('audio/sfx/gacha.mp3'),
HINT: __abs('audio/sfx/hint.mp3'),
VICTORY: __abs('audio/sfx/victory.mp3'),
COMBO: __abs('audio/sfx/combo.mp3'),
// Hiệu ứng sự kiện được app gọi nhiều (trước đây chỉ có bản WebAudio):
ERROR: __abs('audio/sfx/error.mp3'),
REWARD: __abs('audio/sfx/reward.mp3'),
LEVELUP: __abs('audio/sfx/levelup.mp3'),
FANFARE: __abs('audio/sfx/fanfare.mp3'),
DING: __abs('audio/sfx/ding.mp3'),
MAGIC: __abs('audio/sfx/magic.mp3'),
BUY: __abs('audio/sfx/buy.mp3'),
QUEST_DONE: __abs('audio/sfx/quest_done.mp3'),
// Đợt 31: bản thu tự sinh (FM + hồi âm, stereo) cho các âm sự kiện quan trọng:
COIN: __abs('audio/sfx/coin.mp3'),
RANKUP: __abs('audio/sfx/rankup.mp3'),
MEDAL: __abs('audio/sfx/medal.mp3'),
PERFECT: __abs('audio/sfx/perfect.mp3'),
PASS_CLAIM: __abs('audio/sfx/pass_claim.mp3'),
GATE_OPEN: __abs('audio/sfx/gate_open.mp3'),
STREAK: __abs('audio/sfx/streak.mp3'),
STAGEUP: __abs('audio/sfx/stageup.mp3'),
TAP: __abs('audio/sfx/tap.mp3'),
TYPE: __abs('audio/sfx/type.mp3'),
TOGGLE: __abs('audio/sfx/toggle.mp3'),
OPEN: __abs('audio/sfx/open.mp3'),
CLOSE: __abs('audio/sfx/close.mp3'),
SELECT: __abs('audio/sfx/select.mp3'),
POP: __abs('audio/sfx/pop.mp3'),
FLIP: __abs('audio/sfx/flip.mp3')
};
// 🔊 SỬA LỖI "ÂM THANH VẪN BỊ LỖI": nguyên nhân phổ biến nhất trong WebView/App Edit Code KHÔNG
// phải file hỏng mà là "Chính sách Tự Phát" (Autoplay Policy) của trình duyệt - Audio bị TỪ CHỐI
// phát cho tới khi có ít nhất 1 cái CHẠM/BẤM thật của người dùng trên trang. Trước đây lần phát
// đầu tiên (thường xảy ra trước khi người dùng kịp bấm gì) luôn thất bại và bị gắn cờ audioErrors
// vĩnh viễn dù file hoàn toàn không hỏng. Nay: bắt sự kiện CHẠM/BẤM đầu tiên trên toàn trang để
// "mở khoá" toàn bộ Audio (play() rồi pause() ngay lập tức, âm thầm, không ai nghe thấy) trước khi
// code thật sự cần phát tiếng - hàm gắn ra window để component React gọi vào lúc mount.
// 🆕 SỬA TẬN GỐC LỖI "ÂM THANH VẪN CÂM DÙ ĐÃ TẢI LẠI": bản trước chỉ gỡ được lỗi cho 2 nơi CHỦ
// ĐỘNG tạo Audio mới (nút Tải Lại & nút Đổi File). Nhưng initOneAudio còn tự động THỬ LẠI 1 lần
// sau 1.5s nếu file lỗi ngay lúc mount (a.onerror ở dưới) - lần thử lại đó cũng tạo 1 Audio HOÀN
// TOÀN MỚI, không nằm trong 2 nơi trên, nên vẫn bị câm dù không còn báo lỗi gì (vì thử lại thành
// công, chỉ là chưa được "mở khoá" quyền tự phát). Đây là lý do 1 số hiệu ứng - đặc biệt VICTORY/
// COMBO ở đoạn kết Đạo Lộ vì chúng thường là hiệu ứng ĐẦU TIÊN được phát rất muộn trong phiên -
// vẫn im lặng dù đã "Tải Lại Âm Thanh". Nay đổi __unlockAudioElement thành TỰ BỎ QUA (no-op, cực
// nhẹ) các Audio ĐÃ mở khoá rồi (cờ a.__unlocked riêng cho từng Audio, không còn cờ toàn cục), nên
// có thể gọi lại thoải mái mỗi lần người dùng chạm/bấm phím MÀ KHÔNG GỠ LISTENER NỮA (xem useEffect
// mount bên dưới) - nhờ vậy bất kỳ Audio mới nào sinh ra bất cứ lúc nào trong phiên (kể cả do thử
// lại mạng) cũng chắc chắn được mở khoá ở lần chạm/bấm phím kế tiếp bất kỳ, không cần đợi người
// dùng tự bấm "Tải Lại Âm Thanh" mới sửa được.
window.__unlockAudioElement = (a) => {
    if (!a || a.__unlocked) return;
    try {
        const p = a.play();
        if (p && p.catch) { p.then(() => { a.pause(); a.currentTime = 0; }).catch(() => {}); }
        else { a.pause(); a.currentTime = 0; }
    } catch (e) {}
    a.__unlocked = true;
};
window.__unlockAudioOnce = (audioMap) => { Object.values(audioMap || {}).forEach(a => window.__unlockAudioElement(a)); };
