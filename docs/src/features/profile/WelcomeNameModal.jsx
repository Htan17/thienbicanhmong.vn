import { isPublicTextBlocked, isReservedName } from '../../lib/contentFilter.js';
import { setInitialName } from '../../lib/directApi.js';
import { shortErr } from '../../lib/format.js';
import { T, useLang } from '../../lib/i18n.js';
import { NAME_MAX, checkName, slugName, suggestNames, validateName } from '../../lib/nameSetup.js';

const { useState, useMemo, useEffect, useRef } = React;

// 🎉 Màn "Chào mừng" sau khi tạo tài khoản: đặt Đạo hiệu MIỄN PHÍ đúng 1 lần (đổi về sau ở Hồ sơ mới mất phí).
export function WelcomeNameModal({ user, allUsers, fbUser, playSfx, onDone }) {
    useLang();
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const base = (fbUser && (fbUser.displayName || (fbUser.email || '').split('@')[0])) || user.name || '';
    const deps = useMemo(() => ({
        reserved: isReservedName, blocked: isPublicTextBlocked,
        taken: (n) => n !== user.name && (allUsers || []).some(x => x && x.name === n),
    }), [allUsers, user.name]);
    const [raw, setRaw] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
    const sugg = useMemo(() => suggestNames(base, (fbUser && fbUser.uid) || user.name, deps), [base, deps]);
    const live = useMemo(() => raw.trim() ? checkName(raw, deps) : null, [raw, deps]);
    const prev = useRef(null);
    useEffect(() => { const ok = !!(live && live.ok); if (ok && prev.current !== live.name) sfx('BLOOM'); prev.current = ok ? live.name : null; }, [live]);
    const finish = async (name) => {
        setBusy(true); setErr('');
        try { await setInitialName(name); sfx('MAGIC'); onDone(); }
        catch (e) { sfx('ERROR'); setErr(T('Không lưu được: ', 'Could not save: ') + shortErr((e && e.message) || String(e))); }
        setBusy(false);
    };
    const confirm = () => { const v = validateName(raw, deps); const c = checkName(raw, deps); if (!c.ok) { sfx('ERROR'); return setErr(c.error); } finish(c.name); };
    const photo = user.photo || '';
    return (
        <div className="fixed inset-0 z-[9990] bg-black/90 overflow-y-auto tkbc-wn-scroll" role="dialog" aria-modal="true" aria-labelledby="wn-title">
          <div className="min-h-full flex items-center justify-center p-3">
            <div className="tkbc-wn-card w-full max-w-sm bg-zinc-950 border-2 border-yellow-600 p-5 text-center shadow-[0_0_40px_rgba(234,179,8,0.25)]">
                <img src="icons/logo-320.webp" width="84" height="84" alt="" className="tkbc-wn-logo mx-auto mb-2 rounded-[20px]" />
                <h2 id="wn-title" className="text-2xl font-black text-yellow-500 font-playfair italic">{T('Chào mừng đến Bí Cảnh!', 'Welcome to the Realm!')}</h2>
                <p className="text-[11px] text-zinc-400 mt-1 mb-4 leading-relaxed">{T('Hãy chọn tên bạn muốn mọi người nhìn thấy. Lần đặt tên này hoàn toàn MIỄN PHÍ.', 'Pick the name others will see. Setting it now is completely FREE.')}</p>
                <div className="flex items-center gap-3 bg-black border border-zinc-800 p-3 mb-3 text-left">
                    {photo && <img src={photo} alt="" className="w-12 h-12 rounded-full border border-yellow-600 object-cover bg-zinc-900" />}
                    <div className="min-w-0"><p className="text-[9px] uppercase font-black tracking-widest text-zinc-500">{T('Tên hiện tại (tự tạo)', 'Current name (auto)')}</p><p className="text-sm font-black text-white break-all">{user.name}</p></div>
                </div>
                <label htmlFor="wn-input" className="block text-left text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">{T('Đạo hiệu mới', 'New name')}</label>
                <input id="wn-input" autoFocus value={raw} maxLength={NAME_MAX + 6} onChange={e => { setRaw(e.target.value); setErr(''); }} onKeyDown={e => { if (e.key === 'Enter' && !busy) confirm(); }} autoCapitalize="off" autoComplete="off" spellCheck={false}
                    placeholder={T('vd: minhanh, linhdao…', 'e.g. minhanh, linhdao…')} className="w-full bg-black border border-zinc-700 p-3 text-sm text-white outline-none focus:border-yellow-500" />
                <p className={'text-[11px] font-bold text-left mt-1 min-h-[18px] ' + (live ? (live.ok ? 'text-emerald-400' : 'text-red-400') : 'text-zinc-500')} role="status">
                    {live ? (live.ok ? '✔ ' + T('Dùng được: ', 'Available: ') + '@' + live.name : '✖ ' + live.error) : T('Chỉ gồm chữ không dấu và số, 3–' + NAME_MAX + ' ký tự (dấu và khoảng trắng sẽ tự được bỏ).', 'Letters and digits only, 3–' + NAME_MAX + ' chars (accents and spaces are removed automatically).')}
                </p>
                {sugg.length > 0 && <div className="flex flex-wrap gap-1 mt-2"><span className="text-[10px] text-zinc-500 w-full text-left">{T('Gợi ý:', 'Suggestions:')}</span>{sugg.map(s => <button key={s} onClick={() => { sfx('TOGGLE'); setRaw(s); setErr(''); }} className="px-3 min-h-[40px] text-[11px] font-black border border-zinc-700 text-yellow-300 hover:border-yellow-500">{s}</button>)}</div>}
                {err && <div role="alert" className="mt-3 p-2 text-[11px] font-bold border border-red-600 bg-red-900/30 text-red-300 break-words">{err}</div>}
                <button onClick={confirm} disabled={busy || !(live && live.ok)} className="w-full mt-4 bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black py-4 font-black text-xs tracking-widest">{busy ? '…' : T('XÁC NHẬN · MIỄN PHÍ', 'CONFIRM · FREE')}</button>
                <button onClick={() => finish('')} disabled={busy} className="w-full mt-2 py-3 min-h-[44px] text-[11px] font-black text-zinc-400 hover:text-white border border-zinc-800">{T('Giữ tên gợi ý và vào ngay', 'Keep the suggested name and enter')}</button>
                {err && <button onClick={() => { sfx('CLOSE'); onDone(); }} className="w-full mt-2 py-2 min-h-[40px] text-[10px] font-black text-zinc-500 hover:text-zinc-300 underline">{T('Để sau, vào app trước', 'Later, enter the app first')}</button>}
                <p className="text-[10px] text-zinc-600 mt-3 leading-relaxed">{T('Về sau đổi tên ở Hồ sơ sẽ tốn 1000 💎 Linh Thạch và 100 ⭐ Danh Vọng.', 'Changing it later in Profile costs 1000 💎 Spirit Stones and 100 ⭐ Fame.')}</p>
            </div>
          </div>
        </div>
    );
}
