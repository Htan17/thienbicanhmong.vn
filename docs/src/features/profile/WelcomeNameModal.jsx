import { isPublicTextBlocked, isReservedName } from '../../lib/contentFilter.js';
import { checkNameAvailable, setInitialName, isNetworkError } from '../../lib/firebaseDataService.js'; // Firestore trực tiếp (không cần Cloud Functions)
import { shortErr } from '../../lib/format.js';
import { T, useLang } from '../../lib/i18n.js';
import { NAME_MAX, checkName, suggestNames } from '../../lib/nameSetup.js';

const { useState, useMemo, useEffect, useRef } = React;

// Lỗi của dịch vụ -> câu người dùng hiểu được + hành động tiếp theo.
const friendlyError = (e) => {
    const c = String((e && e.code) || '');
    if (c === 'name-taken') return T('Tên này vừa có người khác dùng. Hãy chọn tên khác.', 'That name was just taken. Please pick another.');
    if (c === 'offline' || isNetworkError(e)) return T('Chưa có kết nối mạng. Hãy kiểm tra mạng rồi bấm lại, hoặc chọn "Để sau".', 'No connection. Check your network and try again, or choose "Later".');
    if (c === 'denied') return T('Máy chủ từ chối thao tác. Hãy tải lại trang rồi thử lại.', 'The server refused this. Reload the page and try again.');
    if (c === 'invalid') return T('Tên chỉ gồm chữ không dấu và số, 3–' + NAME_MAX + ' ký tự.', 'Letters and digits only, 3–' + NAME_MAX + ' characters.');
    return T('Không lưu được: ', 'Could not save: ') + shortErr((e && e.message) || String(e));
};
const isTouch = () => { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } };
const markNamed = (uid) => { try { localStorage.setItem('tkbc_named_' + uid, '1'); } catch (e) {} };

// 🎉 Màn "Chào mừng" sau khi tạo tài khoản: đặt Đạo hiệu MIỄN PHÍ đúng 1 lần (đổi về sau ở Hồ sơ mới mất phí).
// Thiết kế: MỘT việc duy nhất trên màn — ô tên đã điền sẵn tên hiện tại; sửa hay không đều chỉ cần bấm 1 nút chính.
// Kiểm tra tên ngay khi gõ (định dạng tức thì, trùng tên qua máy chủ sau 0,4 giây). Nút chính dính đáy khung nên không bị bàn phím che.
export function WelcomeNameModal({ user, allUsers, fbUser, playSfx, onDone }) {
    useLang();
    const uid = (fbUser && fbUser.uid) || user.uid;
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const base = (fbUser && (fbUser.displayName || (fbUser.email || '').split('@')[0])) || user.name || '';
    const deps = useMemo(() => ({
        reserved: isReservedName, blocked: isPublicTextBlocked,
        taken: (n) => n !== user.name && (allUsers || []).some(x => x && x.name === n),
    }), [allUsers, user.name]);
    const [raw, setRaw] = useState(user.name || ''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
    const [srv, setSrv] = useState({ name: '', state: 'idle' }); // kết quả kiểm tra trùng tên trên máy chủ: idle | checking | free | taken | unknown
    const live = useMemo(() => raw.trim() ? checkName(raw, deps) : null, [raw, deps]);
    const name = live && live.ok ? live.name : '';
    const unchanged = !!name && name === user.name;
    const prev = useRef(null);
    useEffect(() => { if (name && prev.current !== name) sfx('BLOOM'); prev.current = name || null; }, [name]);
    useEffect(() => {
        if (!name) { setSrv({ name: '', state: 'idle' }); return undefined; }
        setSrv({ name, state: 'checking' }); let dead = false;
        const t = setTimeout(() => {
            checkNameAvailable(uid, name).then(r => { if (!dead) setSrv({ name, state: r.available ? 'free' : 'taken' }); })
                .catch(() => { if (!dead) setSrv({ name, state: 'unknown' }); }); // mạng yếu: không chặn, máy chủ sẽ kiểm tra lại lúc lưu
        }, 400);
        return () => { dead = true; clearTimeout(t); };
    }, [name, uid]);
    const srvNow = srv.name === name ? srv.state : 'checking';
    // Gợi ý: ban đầu dựa trên tên hiển thị/email; khi tên đang gõ bị trùng thì gợi ý biến thể của CHÍNH tên đó (dễ chọn hơn).
    const takenTyped = srvNow === 'taken' || !!(live && !live.ok && live.hint === 'taken');
    const sugBase = takenTyped ? (name || (live && live.name) || base) : base;
    const sugg = useMemo(() => suggestNames(sugBase, uid || user.name, deps), [sugBase, deps]);
    const blocked = !name || srvNow === 'taken';

    const finish = async (chosen) => {
        setBusy(true); setErr('');
        try { await setInitialName(uid, chosen); markNamed(uid); sfx('MAGIC'); onDone(); }
        catch (e) {
            if (e && e.code === 'already-set') { markNamed(uid); onDone(); return; } // đã đặt ở thiết bị khác
            sfx('ERROR'); setErr(friendlyError(e)); if (e && e.code === 'name-taken') setSrv({ name, state: 'taken' });
        }
        setBusy(false);
    };
    const confirm = () => { if (busy) return; const c = checkName(raw, deps); if (!c.ok) { sfx('ERROR'); return setErr(c.error); } finish(unchanged ? '' : c.name); };
    const later = () => { sfx('CLOSE'); onDone(); };

    const photo = user.photo || '';
    const status = (() => {
        if (!raw.trim()) return { tone: 'idle', text: T('Nhập tên bạn muốn mọi người thấy.', 'Type the name others will see.') };
        if (live && !live.ok) return { tone: 'bad', text: '✖ ' + live.error };
        if (srvNow === 'checking') return { tone: 'idle', text: T('Đang kiểm tra tên…', 'Checking availability…') };
        if (srvNow === 'taken') return { tone: 'bad', text: '✖ ' + T('Tên này đã có người dùng. Thử một gợi ý bên dưới.', 'That name is taken. Try a suggestion below.') };
        if (srvNow === 'unknown') return { tone: 'warn', text: T('Chưa kiểm tra được trùng tên (mạng yếu). Vẫn bấm lưu được, máy chủ sẽ kiểm tra lại.', 'Could not check for duplicates (weak network). You can still save; the server will re-check.') };
        return { tone: 'ok', text: '✔ ' + (unchanged ? T('Bạn đang dùng tên này.', 'This is your current name.') : T('Còn trống: ', 'Available: ') + '@' + name) };
    })();
    const tone = { idle: 'text-zinc-400', bad: 'text-red-400', warn: 'text-amber-400', ok: 'text-emerald-400' }[status.tone];
    const fixedNote = live && live.ok && raw.trim() !== name ? T('Đã tự bỏ dấu/khoảng trắng: ', 'Accents/spaces removed: ') + '@' + name : '';
    // Chỉ gợi ý khi cần (tên bị trùng/không hợp lệ/để trống) hoặc người dùng muốn đổi: luôn hiện nhưng gọn, ẩn tên đang nhập.
    const chips = sugg.filter(s => s !== name);

    return (
        <div className="fixed inset-0 z-[9990] bg-black/90 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="wn-title" aria-describedby="wn-status">
            <div className="w-full sm:max-w-sm max-h-[100dvh] sm:max-h-[92dvh] flex flex-col bg-zinc-950 border-t-2 sm:border-2 border-yellow-600 shadow-[0_0_40px_rgba(234,179,8,0.25)]">
                <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-3">
                    <div className="flex items-center gap-3 mb-4">
                        <img src="icons/logo-320.webp" width="52" height="52" alt="" className="rounded-[14px] shrink-0" />
                        <div className="min-w-0">
                            <h2 id="wn-title" className="text-xl font-black text-yellow-500 font-playfair italic leading-tight">{T('Chào mừng đến Bí Cảnh!', 'Welcome to the Realm!')}</h2>
                            <p className="text-[11px] text-zinc-400 leading-snug">{T('Chọn tên hiển thị của bạn. Lần này MIỄN PHÍ.', 'Choose your display name. This one is FREE.')}</p>
                        </div>
                    </div>

                    <label htmlFor="wn-input" className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">{T('Đạo hiệu của bạn', 'Your name')}</label>
                    <div className="flex items-stretch bg-black border border-zinc-700 focus-within:border-yellow-500">
                        <span className="px-3 flex items-center text-zinc-500 font-black select-none" aria-hidden="true">@</span>
                        <input id="wn-input" autoFocus={!isTouch()} value={raw} maxLength={NAME_MAX + 6} inputMode="text" enterKeyHint="done"
                            onFocus={(e) => e.target.select()} onChange={e => { setRaw(e.target.value); setErr(''); }}
                            onKeyDown={e => { if (e.key === 'Enter' && !blocked && !busy) confirm(); }}
                            autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
                            placeholder={T('vd: minhanh, linhdao…', 'e.g. minhanh, linhdao…')}
                            className="flex-1 min-w-0 bg-transparent py-3 pr-3 text-base text-white outline-none" />
                        {raw && <button type="button" onClick={() => { sfx('CLICK'); setRaw(''); setErr(''); document.getElementById('wn-input') && document.getElementById('wn-input').focus(); }} aria-label={T('Xóa tên', 'Clear name')} className="px-3 min-w-[44px] text-zinc-500 hover:text-white">✕</button>}
                    </div>
                    <p id="wn-status" className={'text-[12px] font-bold mt-1.5 min-h-[34px] leading-snug ' + tone} role="status" aria-live="polite">
                        {status.text}
                        {fixedNote && <span className="block text-[11px] font-normal text-zinc-500">{fixedNote}</span>}
                    </p>
                    {!(live && live.ok) && <p className="text-[11px] text-zinc-500 -mt-1 mb-1">{T('Quy tắc: chữ không dấu và số, 3–' + NAME_MAX + ' ký tự.', 'Rules: letters and digits, 3–' + NAME_MAX + ' characters.')}</p>}

                    {chips.length > 0 && <div className="mt-2">
                        <p className="text-[10px] uppercase font-black tracking-widest text-zinc-500 mb-1">{T('Gợi ý nhanh', 'Quick picks')}</p>
                        <div className="flex flex-wrap gap-2">{chips.map(s => <button key={s} type="button" onClick={() => { sfx('TOGGLE'); setRaw(s); setErr(''); }} className="px-3 min-h-[44px] text-[12px] font-black border border-zinc-700 text-yellow-300 hover:border-yellow-500 active:bg-zinc-900">@{s}</button>)}</div>
                    </div>}

                    {name && !blocked && <div className="flex items-center gap-3 bg-black border border-zinc-800 p-3 mt-4" aria-hidden="true">
                        {photo && <img src={photo} alt="" className="w-10 h-10 rounded-full border border-yellow-600 object-cover bg-zinc-900 shrink-0" />}
                        <div className="min-w-0"><p className="text-[9px] uppercase font-black tracking-widest text-zinc-500">{T('Mọi người sẽ thấy', 'Others will see')}</p><p className="text-sm font-black text-white break-all">@{name}</p></div>
                    </div>}

                    {err && <div role="alert" className="mt-3 p-2.5 text-[12px] font-bold border border-red-600 bg-red-900/30 text-red-300 break-words">{err}</div>}
                    <p className="text-[10px] text-zinc-500 mt-3 leading-relaxed">{T('Về sau đổi tên ở Hồ sơ sẽ tốn 1000 💎 Linh Thạch và 100 ⭐ Danh Vọng.', 'Changing it later in Profile costs 1000 💎 Spirit Stones and 100 ⭐ Fame.')}</p>
                </div>

                <div className="p-4 pt-3 border-t border-zinc-800 bg-zinc-950" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                    <button onClick={confirm} disabled={busy || blocked} className="w-full min-h-[52px] bg-yellow-600 hover:bg-yellow-500 active:bg-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-black text-xs tracking-widest">
                        {busy ? T('ĐANG LƯU…', 'SAVING…') : unchanged ? T('DÙNG TÊN NÀY VÀ VÀO NGAY', 'KEEP THIS NAME AND ENTER') : name ? T('LƯU TÊN @' + name + ' · MIỄN PHÍ', 'SAVE @' + name + ' · FREE') : T('NHẬP TÊN ĐỂ TIẾP TỤC', 'ENTER A NAME TO CONTINUE')}
                    </button>
                    <button onClick={later} disabled={busy} className="w-full mt-1 min-h-[44px] text-[11px] font-black text-zinc-400 hover:text-white underline underline-offset-2">{T('Để sau (hỏi lại lần đăng nhập tới)', 'Later (ask again next sign-in)')}</button>
                </div>
            </div>
        </div>
    );
}
