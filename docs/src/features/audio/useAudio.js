import { AUDIO_URLS } from '../../lib/audio.js';
import { loadPrefs, savePrefs, shouldPlay, UI_KEYS } from '../../lib/audioPrefs.js';

const { useState, useEffect, useRef } = React;

export function useAudio({ core }) {
    const { appState, user } = core;
    // 🔊 3 KÊNH TÁCH RỜI (nhạc nền / hiệu ứng / âm giao diện) + âm lượng, lưu trên máy (xem lib/audioPrefs.js).
    // Trước đây 1 công tắc `isMuted` dùng chung: bấm tạm dừng nhạc là tắt luôn mọi hiệu ứng. `isMuted` giữ lại cho
    // code cũ với nghĩa "tắt TẤT CẢ" (cả nhạc lẫn hiệu ứng).
    const [prefs, setPrefs] = useState(loadPrefs);
    const prefsRef = useRef(prefs); prefsRef.current = prefs;
    const isMuted = !prefs.sfxOn;   // "tắt tất cả âm" = tắt hiệu ứng (nhạc nền đã bỏ)
    const [audioErrors, setAudioErrors] = useState({}); // { CLICK: true, ... } khi 1 file audio load/play lỗi
    // (Đã bỏ NHẠC NỀN theo yêu cầu: app chỉ còn hiệu ứng + âm giao diện.)
    const [showMusicPanel, setShowMusicPanel] = useState(false);   // bảng "Âm Thanh" (tên cũ giữ để không đổi nơi gọi)
    const audioRefs = useRef({});
    // 🔊 SỬA LỖI ÂM THANH (v2): tách hàm tạo audio ra riêng (initOneAudio) để dùng lại được cả lúc
    // mount LẪN lúc bấm "Tải Lại Âm Thanh" thủ công (reloadAllSfx) - trước đây chỉ tạo 1 LẦN DUY
    // NHẤT lúc mount nên nếu lỗi mạng thoáng qua làm hỏng 1 file, người dùng KHÔNG có cách nào tự
    // sửa mà không tải lại (F5) toàn bộ trang. Mỗi file audio giờ có tối đa 1 LẦN TỰ ĐỘNG THỬ LẠI
    // sau 1.5s nếu lỗi lần đầu (thường do mạng chập chờn), chỉ thật sự gắn cờ audioErrors khi cả
    // 2 lần đều thất bại.
    const initOneAudio = (key, srcOverride, _isRetry) => {
        const a = new Audio();
        a.preload = 'auto';
        a.onerror = () => {
            // SFX lỗi file -> playSfx tự dùng âm WebAudio (bản tự sinh), không cần báo lỗi cho người dùng
            if (!_isRetry) setTimeout(() => initOneAudio(key, srcOverride, true), 1500);
        };
        a.oncanplaythrough = () => setAudioErrors(prev => (prev[key] ? { ...prev, [key]: false } : prev));
        a.src = srcOverride || AUDIO_URLS[key];
        audioRefs.current[key] = a;
        return a;
    };
    useEffect(() => {
        try {
            if (typeof window !== 'undefined' && window.Audio) {
                Object.keys(AUDIO_URLS).forEach(key => initOneAudio(key));
                // 🔓 MỞ KHOÁ AUTOPLAY: trước đây gắn listener {once:true} rồi tự gỡ sau lần chạm/bấm
                // phím ĐẦU TIÊN - nghĩa là Audio nào sinh ra SAU thời điểm đó (ví dụ do initOneAudio
                // tự thử lại khi mạng chập chờn) sẽ không bao giờ được mở khoá nữa. Nay KHÔNG gỡ
                // listener - giữ nghe suốt phiên - nhưng __unlockAudioElement tự bỏ qua (no-op) mọi
                // Audio đã mở khoá rồi nên cực nhẹ, không tốn tài nguyên gì thêm.
                const unlock = () => { window.__unlockAudioOnce(audioRefs.current); };
                // iOS Safari chỉ coi touchend/click là "cú chạm của người dùng" (pointerdown thì không) -> thêm cả hai.
                const evs = ['pointerdown', 'touchend', 'click', 'keydown'];
                evs.forEach(e => document.addEventListener(e, unlock, { passive: true }));
                return () => { evs.forEach(e => document.removeEventListener(e, unlock)); };
            }
        } catch(e) {}
    }, []);
    // 🔄 TẢI LẠI TOÀN BỘ ÂM THANH: dùng khi người dùng thấy dấu "!" báo lỗi trên nút ☰ (hoặc bấm
    // thủ công trong bảng Tiên Âm) - tạo lại MỌI đối tượng Audio từ đầu, không cần tải lại trang.
    const reloadAllSfx = () => {
        playSfx('CLICK');
        setAudioErrors({});
        Object.keys(AUDIO_URLS).forEach(key => {
            const cur = audioRefs.current[key];
            const freshAudio = initOneAudio(key, (cur && cur.src && !cur.src.startsWith('blob:')) ? null : (cur && cur.src));
            // 🆕 SỬA LỖI ÂM THANH SAU RESET: Audio này VỪA được tạo mới nên chưa hề được "mở khoá"
            // autoplay - mở khoá ngay trong cử chỉ bấm nút này (xem __unlockAudioElement ở đầu file).
            if (window.__unlockAudioElement) window.__unlockAudioElement(freshAudio);
        });
        alert("Đã tải lại toàn bộ Tiên Âm & hiệu ứng (đã mở khoá lại quyền tự phát)!");
    };
    // 📤 TẢI LÊN FILE ÂM THANH RIÊNG cho 1 hiệu ứng cụ thể (y hệt cơ chế "Tải Lên Tiên Âm" của
    // Danh Sách Phát ở dưới, nhưng áp dụng cho TỪNG hiệu ứng CLICK/CORRECT/WRONG/HINT/VICTORY...):
    // hữu ích khi tệp mặc định không phát được (hỏng/chặn trên máy), người dùng có thể tự
    // dùng file .mp3 sẵn có trên máy thay thế ngay, không cần Internet cho riêng file đó nữa.
    // Lưu ý: dùng URL.createObjectURL nên chỉ tồn tại trong phiên hiện tại (không đồng bộ thiết
    // bị khác), (blob URL mất khi tải lại trang).
    const handleSfxUpload = (key, e) => {
        const file = e.target.files[0]; if (!file) return;
        playSfx('CLICK');
        const url = URL.createObjectURL(file);
        const freshAudio = initOneAudio(key, url);
        if (window.__unlockAudioElement) window.__unlockAudioElement(freshAudio); // 🆕 mở khoá Audio mới ngay trong cử chỉ bấm này
        setAudioErrors(prev => ({ ...prev, [key]: false }));
        alert(`Đã thay thế hiệu ứng "${key}" bằng file riêng của Ngài!`);
        e.target.value = '';
    };
    const playSfx = (key) => {
        window.__lastSfxAt = Date.now();
        if (!shouldPlay(key, prefsRef.current)) return;
        if (window.__sfxPack && window.__sfxPack !== 'default') { window.__synthSfx(key); return; } // bộ âm thanh tự tạo
        const a = audioRefs.current[key];
        if (UI_KEYS.has(key) && (!a || /audio\/sfx\//.test(a.src))) { window.__synthSfx(key); return; } // âm bấm mặc định: phát qua AudioBuffer; tệp người dùng tự đổi vẫn phát như cũ
        if (!a || a.error || a.readyState < 2) { window.__synthSfx(key); return; }
        try { a.currentTime = 0; a.volume = Math.min(1, prefsRef.current.sfxVol * 1.25); const pr = a.play(); if (pr && pr.catch) pr.catch(() => window.__synthSfx(key)); } catch (e) { window.__synthSfx(key); }
    };
    // 🎉 HIỆU ỨNG CHIẾN THẮNG LỚN: dùng khi hoàn thành TOÀN BỘ Đạo Lộ Tu Luyện Chi Lộ hoặc lọt Top
    // Đạo Hữu Bảng cuối ngày - phát LIÊN TIẾP 2 hiệu ứng (VICTORY rồi COMBO) để tạo cảm giác "to"
    // hơn 1 tiếng "đúng/sai" bình thường, kèm hiệu ứng pháo hoa CSS (xem ConfettiBurst) không phụ
    // thuộc file âm thanh/mạng nên luôn hiển thị được dù loa đang lỗi.
    const playVictoryFx = () => { playSfx('VICTORY'); setTimeout(() => playSfx('COMBO'), 350); };
    // 🆕 SỬA LỖI THIẾU ÂM THANH KHI HIỆN POPUP: hộp thoại alert()/confirm() tự vẽ (ở đầu file,
    // ngoài React) không thể gọi trực tiếp playSfx() vì nó không thấy được state/closure của
    // component. Nên "phơi" playSfx ra window để đoạn code vanilla JS đó gọi vào được.
    useEffect(() => { window.__sfxMuted = !prefs.sfxOn; window.__audioPrefs = prefs; savePrefs(prefs); }, [prefs]);
    useEffect(() => { window.__sfxPack = (user && user.sfxPack) || 'default'; }, [user && user.sfxPack]);
    useEffect(() => { window.__playSfx = playSfx; return () => { if (window.__playSfx === playSfx) delete window.__playSfx; }; });
    // Bật/tắt HIỆU ỨNG (tắt hiệu ứng thì tắt luôn âm giao diện) và ÂM GIAO DIỆN.
    const toggleSfx = () => setPrefs(p => ({ ...p, sfxOn: !p.sfxOn }));
    const toggleUi = () => setPrefs(p => ({ ...p, uiOn: !p.uiOn }));
    const setSfxVol = (v) => { const n = Math.max(0, Math.min(1, +v || 0)); setPrefs(p => ({ ...p, sfxVol: n })); window.__audioPrefs = { ...(window.__audioPrefs || prefsRef.current), sfxVol: n }; };
    // Nút "Tắt/Bật tất cả" ở menu: đang bật thì tắt hiệu ứng (kéo theo âm giao diện), tắt rồi thì bật lại.
    const toggleMute = () => setPrefs(q => ({ ...q, sfxOn: !q.sfxOn }));

    return { audioErrors, handleSfxUpload, isMuted, sfxOn: prefs.sfxOn, uiOn: prefs.uiOn, sfxVol: prefs.sfxVol, setSfxVol, toggleSfx, toggleUi, playSfx, playVictoryFx, reloadAllSfx, setAudioErrors, setShowMusicPanel, showMusicPanel, toggleMute };
}
