import { T, useLang } from '../../lib/i18n.js';
import { currentSeason, daysLeft, levelOf, xpInLevel, rewardFor, pendingPlan, overPending, decorFor, decorById, DECOR_COUNT, MAX_LEVEL, XP_PER_LEVEL } from '../../lib/studyPass.js';
import { readPass, claimPending, claimOver, equipDecor } from '../../lib/studyPassDirect.js';
const { useState, useEffect, useCallback } = React;

const decorStyle = (d, on) => ({ border: '2px solid hsl(' + d.hue + ',85%,62%)', boxShadow: on ? '0 0 14px hsl(' + d.hue + ',90%,60%), inset 0 0 10px hsl(' + d.hue + ',90%,40%)' : 'none', background: 'linear-gradient(135deg,hsl(' + d.hue + ',60%,14%),hsl(' + ((d.hue + 50) % 360) + ',60%,20%))', opacity: on ? 1 : .35 });

// THẺ VÔ CỰC mùa học tập: tab trong Khu GAME. XP học -> cấp -> quà (bùa, túi xu, khung trang trí; cấp 100: khung + chủ đề + âm thanh; vượt 100: 10–50 Linh Thạch/Danh Vọng mỗi cấp).
export function StudyPassTab({ user, playSfx }) {
    useLang();
    const uid = user && user.uid; const [doc, setDoc] = useState(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
    const load = useCallback(async () => { const d = await readPass(uid); setDoc(d || { xp: 0, claimed: 0, over: 0, decor: [] }); }, [uid]);
    useEffect(() => { load(); }, [load]);
    if (!doc) return <p className="text-xs text-zinc-500 p-4">{T('Đang tải Thẻ…', 'Loading pass…')}</p>;
    const se = currentSeason(); const lv = levelOf(doc.xp); const top = Math.min(lv, MAX_LEVEL); const pend = pendingPlan(doc, se.finale); const overN = overPending(doc);
    const pct = lv >= MAX_LEVEL ? 100 : xpInLevel(doc.xp);
    const run = async (fn, okMsg) => { if (busy) return; setBusy(true); try { const r = await fn(); if (r) { playSfx && playSfx('LEVELUP'); setMsg(okMsg(r)); } await load(); } catch (e) { playSfx && playSfx('ERROR'); setMsg((e && e.message) || 'Lỗi'); } setBusy(false); };
    const doClaim = () => run(() => claimPending(uid), (r) => '🎉 +' + r.levels + ' cấp: ' + [r.hints && '🍀x' + r.hints, r.removes && '🕊x' + r.removes, r.coins && '🎁' + r.coins + ' xu', r.decor.length && '🖼x' + r.decor.length, r.finale && '♾️ Khung+Chủ đề+Âm thanh Vô Cực'].filter(Boolean).join(' · '));
    const doOver = () => run(() => claimOver(uid), (r) => '💎 +' + r.n + (r.kind === 'spirit' ? ' Linh Thạch' : ' Danh Vọng ⭐'));
    const start = Math.max(1, Math.min(lv - 1, MAX_LEVEL - 9)); const rows = []; for (let l = start; l < start + 10 && l <= MAX_LEVEL; l++) rows.push(l);
    const eq = decorById(doc.equip); const owned = Array.isArray(doc.decor) ? doc.decor : [];
    return (
        <div className="tkbc-pass space-y-3" role="tabpanel">
            <div className="tkbc-pass-hero" style={eq ? { borderColor: 'hsl(' + eq.hue + ',85%,62%)', boxShadow: '0 0 22px hsl(' + eq.hue + ',90%,55%)' } : undefined}>
                <div className="flex items-center justify-between gap-2"><div><p className="tkbc-pass-title">♾️ {T('THẺ VÔ CỰC', 'INFINITY PASS')}</p><p className="text-[10px] text-fuchsia-200/80">{se.icon} {se.name} · {T('còn ' + daysLeft(se) + ' ngày (hết ' + se.end.split('-').reverse().slice(0, 2).join('/') + ')', daysLeft(se) + ' days left')} · {T('100 XP = 1 cấp', '100 XP = 1 level')}</p></div><div className="tkbc-pass-lv">{lv}</div></div>
                <div className="tkbc-pass-bar"><i style={{ width: pct + '%' }} /></div>
                <p className="text-[10px] text-zinc-300 mt-1">{lv >= MAX_LEVEL ? T('Đã tối đa — mỗi cấp mới: 10–50 Linh Thạch hoặc Danh Vọng', 'Maxed — each extra level: 10–50 Spirit or Fame') : xpInLevel(doc.xp) + ' / ' + XP_PER_LEVEL + ' XP'} · {T('Làm bài đúng 1 câu = +2 XP', 'Each correct answer = +2 XP')}</p>
                <div className="flex gap-2 mt-2 flex-wrap">
                    <button disabled={busy || !pend.levels.length} onClick={doClaim} className="tkbc-pass-btn">{pend.levels.length ? T('NHẬN QUÀ (' + pend.levels.length + ' cấp)', 'CLAIM (' + pend.levels.length + ' lv)') : T('Chưa có quà mới', 'Nothing new')}</button>
                    {overN > 0 && <button disabled={busy} onClick={doOver} className="tkbc-pass-btn tkbc-pass-over">💎 {T('NHẬN THƯỞNG VƯỢT CẤP', 'CLAIM BONUS')} ({overN})</button>}
                </div>
                {msg && <p className="text-[11px] text-yellow-300 mt-2" aria-live="polite">{msg}</p>}
            </div>
            <div className="space-y-1.5">
                {rows.map(l => { const r = rewardFor(l, se.finale); const done = l <= (doc.claimed || 0); const ready = !done && l <= top; return (
                    <div key={l} className={'tkbc-pass-row ' + (done ? 'done' : ready ? 'ready' : '') + (r.type === 'finale' ? ' finale' : '')}>
                        <span className="tkbc-pass-n">{l}</span><span className="text-lg" aria-hidden="true">{r.icon}</span><span className="flex-1 text-[11px] font-bold leading-tight">{r.label}</span><span className="text-[10px]">{done ? '✔' : ready ? '🎁' : '🔒'}</span>
                    </div>); })}
                {start + 10 <= MAX_LEVEL && <p className="text-[10px] text-zinc-500 text-center">… {T('còn nhiều cấp phía sau, cấp 100 là quà lớn', 'more levels ahead — level 100 is the grand prize')}</p>}
            </div>
            {se.finale ? <div className="tkbc-pass-final"><p className="text-[11px] font-black text-fuchsia-200 mb-2">♾️ {T('QUÀ CẤP 100 · MÙA ĐÔNG (hết 31/12)', 'LEVEL 100 PRIZE · WINTER (ends Dec 31)')}</p>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px]"><div><div className="frame-vocuc w-10 h-10 mx-auto rounded-full mb-1" />{T('Khung ảnh đại diện', 'Avatar frame')}</div><div><div className="theme-vocuc w-10 h-10 mx-auto rounded mb-1 border" />{T('Chủ đề nền', 'Theme')}</div><div><div className="text-3xl leading-10">🔔</div>{T('Âm thanh', 'Sound pack')}</div></div>
                <p className="text-[10px] text-zinc-400 mt-2">{T('Sau khi nhận: Cửa Hàng → trang bị khung / chủ đề / bộ âm thanh “Vô Cực”.', 'After claiming: Shop → equip the “Infinity” frame / theme / sound.')}</p></div> : <div className="tkbc-pass-final"><p className="text-[11px] font-black text-pink-200">🌸 {T('Quà lớn cấp 100 Mùa Xuân: sắp công bố', 'Spring level-100 prize: coming soon')}</p><p className="text-[10px] text-zinc-400 mt-1">{T('Bộ Vô Cực Mùa Đông đã nhận vẫn giữ nguyên; khung trang trí cũng được giữ.', 'Winter Infinity items you earned stay; decor frames are kept.')}</p></div>}
            <div><p className="text-[11px] font-black text-yellow-400 mb-1">🖼 {T('KHUNG TRANG TRÍ', 'DECOR FRAMES')} ({owned.length}/{DECOR_COUNT}) <span className="text-zinc-500 font-normal">{T('· chạm để dùng làm viền Thẻ', '· tap to use as pass border')}</span></p>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">{Array.from({ length: DECOR_COUNT }, (_, i) => decorFor(i + 1)).map(d => { const on = owned.includes(d.id); return (
                    <button key={d.id} title={d.name} disabled={!on || busy} onClick={() => run(() => equipDecor(uid, doc.equip === d.id ? '' : d.id).then(() => ({})), () => '🖼 ' + d.name)} aria-label={d.name} className="aspect-square rounded-md text-[9px]" style={decorStyle(d, on)}>{doc.equip === d.id ? '✔' : ''}</button>); })}</div></div>
        </div>
    );
}
