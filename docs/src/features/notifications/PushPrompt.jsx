import { T } from '../../lib/i18n.js';
import { pushSupport, permissionState, PUSH_REASON_VI, deviceOn } from './fcmService.js';

const { useState } = React;
const KEY = 'tkbc_push_ask';

// Đã cài (exe/APK mở kèm ?source=..., hoặc PWA) mà chưa bật thông báo -> nhắc một lần. Đọc ngay khi nạp, trước khi URL bị dọn.
const installed = (() => {
    try {
        if (/[?&]source=(exe|apk)\b/.test(location.search)) localStorage.setItem('tkbc_installed', '1');
        return localStorage.getItem('tkbc_installed') === '1' || matchMedia('(display-mode: standalone)').matches;
    } catch (e) { return false; }
})();

export function PushPrompt({ setPush, pushOn }) {
    const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } });
    const [msg, setMsg] = useState('');
    const [busy, setBusy] = useState(false);
    if (!installed || hidden || deviceOn(pushOn) || !pushSupport().ok || permissionState() === 'denied') return null;
    const close = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} setHidden(true); };
    const on = async () => {
        setBusy(true); setMsg(T('Đang bật… nếu trình duyệt hỏi, chọn Cho phép.', 'Turning on… choose Allow if asked.'));
        const r = await setPush(true).catch(() => ({ ok: false })); setBusy(false);
        if (r.ok) close(); else setMsg(PUSH_REASON_VI[r.reason] || PUSH_REASON_VI.error);
    };
    return (
        <div role="dialog" aria-label={T('Bật thông báo', 'Enable notifications')} className="fixed left-3 right-3 bottom-20 z-50 mx-auto max-w-sm border border-yellow-600 bg-zinc-950 p-4">
            <p className="text-sm font-black text-white">{T('Bật thông báo ra ngoài app?', 'Get notifications outside the app?')}</p>
            <p className="text-xs text-zinc-400 mt-1">{T('Nhận tin khi có người theo dõi hoặc thích bài, kể cả lúc đã đóng app.', 'Hear about new followers and likes even when the app is closed.')}</p>
            {msg && <p role="status" className="text-xs text-orange-300 mt-2">{msg}</p>}
            <div className="flex gap-2 mt-3">
                <button onClick={on} disabled={busy} className="flex-1 bg-yellow-500 text-black text-xs font-black py-2 min-h-[44px] disabled:opacity-50">{T('Bật thông báo', 'Turn on')}</button>
                <button onClick={close} className="px-4 border border-zinc-700 text-zinc-300 text-xs font-black min-h-[44px]">{T('Để sau', 'Later')}</button>
            </div>
        </div>
    );
}
