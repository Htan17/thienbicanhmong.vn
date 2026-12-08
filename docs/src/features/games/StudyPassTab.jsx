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
    const eq = decorById(doc.equip); const owned = Array.isArray(doc.decor) ? doc.decor : [];
    const lvls = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
    const stateOf = (l) => (l <= (doc.claimed || 0) ? 'done' : l <= top ? 'ready' : 'lock');
    // Hàng trên = quà tiêu hao (bùa, xu); hàng dưới = quà sưu tầm (khung trang trí, bộ Vô Cực). Mỗi cấp có đúng 1 quà, ô còn lại để trống như bảng Pass.
    const card = (l, row) => { const r = rewardFor(l, se.finale); const mine = row === 0 ? (r.type === 'charm' || r.type === 'coins') : (r.type === 'decor' || r.type === 'finale'); const st = stateOf(l);
        if (!mine) return <div key={row + '-' + l} className="tkbc-pc empty" />;
        const dc = r.type === 'decor' ? decorById(r.id) : null;
        return (<div key={row + '-' + l} className={'tkbc-pc ' + st + ' t-' + r.type} title={r.label} style={dc ? { '--h': dc.hue } : undefined}>
            <span className="tkbc-pc-ic" aria-hidden="true">{r.icon}</span><span className="tkbc-pc-tx">{r.type === 'finale' ? 'VÔ CỰC' : r.type === 'charm' ? 'x' + r.n : r.type === 'coins' ? '+' + r.n : 'KHUNG'}</span>
            <span className="tkbc-pc-st" aria-hidden="true">{st === 'done' ? '✔' : st === 'lock' ? '🔒' : ''}</span></div>); };
    const tilt = (e) => { const el = e.currentTarget; const b = el.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width - .5), y = ((e.clientY - b.top) / b.height - .5); el.style.setProperty('--ry', (x * 22).toFixed(1) + 'deg'); el.style.setProperty('--rx', (-y * 18).toFixed(1) + 'deg'); };
    const untilt = (e) => { e.currentTarget.style.setProperty('--ry', '0deg'); e.currentTarget.style.setProperty('--rx', '0deg'); };
    const scrollRef = React.useRef(null);
    useEffect(() => { const el = scrollRef.current; if (el) el.scrollLeft = Math.max(0, (Math.min(lv + 1, MAX_LEVEL) - 3) * 76); }, [doc.xp > 0, uid]);
    return (
        <div className="tkbc-pass space-y-3" role="tabpanel">
            <div className="tkbc-pass-banner">
                <div><p className="tkbc-pass-title">♾️ {T('THẺ VÔ CỰC', 'INFINITY PASS')} · {se.icon} {se.name}</p>
                    <p className="text-[10px] text-amber-200/80">⏳ {T('Còn ' + daysLeft(se) + ' ngày (hết ' + se.end.split('-').reverse().slice(0, 2).join('/') + ')', daysLeft(se) + ' days left')} · {T('+2 XP mỗi câu đúng · 100 XP = 1 cấp', '+2 XP per correct · 100 XP = 1 level')}</p></div>
                <div className="tkbc-pass-lv" title={T('Cấp hiện tại', 'Current level')}>{lv}</div>
            </div>
            <div className="tkbc-pass-main">
                <div className="tkbc-pass-board">
                    <div className="tkbc-pass-rowlabel"><span>🎁<br />{T('CƠ BẢN', 'BASIC')}</span><span>💎<br />{T('SƯU TẦM', 'COLLECT')}</span></div>
                    <div className="tkbc-pass-scroll custom-scrollbar" ref={scrollRef}>
                        <div className="tkbc-pass-grid">
                            {lvls.map(l => (<div key={l} className={'tkbc-pass-col ' + (l === lv ? 'cur' : '')}>
                                <div className={'tkbc-pc-lv ' + (l % 5 === 0 ? 'big' : '') + (l <= top ? ' on' : '')}>{l === lv ? '▶ ' : ''}{l}</div>
                                {card(l, 0)}{card(l, 1)}
                                <div className="tkbc-pc-tick"><i className={l <= lv ? 'on' : ''} /></div>
                            </div>))}
                            <div className="tkbc-pass-col over"><div className="tkbc-pc-lv big">∞</div><div className="tkbc-pc t-over ready" style={{ gridRow: 'span 2' }}><span className="tkbc-pc-ic">💎</span><span className="tkbc-pc-tx">10–50</span><span className="tkbc-pc-tx">{T('mỗi cấp', 'per lv')}</span></div></div>
                        </div>
                    </div>
                </div>
                <div className="tkbc-pass-show" onPointerMove={tilt} onPointerLeave={untilt} style={eq ? { '--bc': 'hsl(' + eq.hue + ',85%,62%)' } : undefined}>
                    <div className="tkbc-pass-3d">
                        <p className="tkbc-pass-showtitle">{se.finale ? T('QUÀ LỚN CẤP 100', 'GRAND PRIZE · LV 100') : T('MÙA XUÂN 🌸 · SẮP CÔNG BỐ', 'SPRING · COMING SOON')}</p>
                        {se.finale ? <><div className="tkbc-pass-avatar frame-vocuc"><span>🦊</span></div>
                            <div className="tkbc-pass-three"><span><i className="theme-vocuc" />{T('Chủ đề', 'Theme')}</span><span><i>🔔</i>{T('Âm thanh', 'Sound')}</span><span><i className="frame-vocuc" />{T('Khung', 'Frame')}</span></div></> : <div className="text-5xl text-center py-6">🌸</div>}
                    </div>
                </div>
            </div>
            <div className="tkbc-pass-track"><i style={{ width: pct + '%' }} /><b>{lv >= MAX_LEVEL ? 'MAX' : xpInLevel(doc.xp) + '/' + XP_PER_LEVEL + ' XP'}</b></div>
            <div className="flex gap-2 flex-wrap">
                <button disabled={busy || !pend.levels.length} onClick={doClaim} className="tkbc-pass-btn flex-1">{pend.levels.length ? T('NHẬN QUÀ (' + pend.levels.length + ' cấp)', 'CLAIM (' + pend.levels.length + ' lv)') : T('CHƯA CÓ QUÀ MỚI', 'NOTHING NEW')}</button>
                {overN > 0 && <button disabled={busy} onClick={doOver} className="tkbc-pass-btn tkbc-pass-over flex-1">💎 {T('THƯỞNG VƯỢT CẤP', 'BONUS')} ({overN})</button>}
            </div>
            {msg && <p className="text-[11px] text-yellow-300" aria-live="polite">{msg}</p>}
            <div><p className="text-[11px] font-black text-yellow-400 mb-1">🖼 {T('KHUNG TRANG TRÍ', 'DECOR FRAMES')} ({owned.length}/{DECOR_COUNT}) <span className="text-zinc-500 font-normal">{T('· chạm để dùng làm viền khung', '· tap to use as border')}</span></p>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">{Array.from({ length: DECOR_COUNT }, (_, i) => decorFor(i + 1)).map(d => { const on = owned.includes(d.id); return (
                    <button key={d.id} title={d.name} disabled={!on || busy} onClick={() => run(() => equipDecor(uid, doc.equip === d.id ? '' : d.id).then(() => ({})), () => '🖼 ' + d.name)} aria-label={d.name} className="aspect-square rounded-md text-[9px]" style={decorStyle(d, on)}>{doc.equip === d.id ? '✔' : ''}</button>); })}</div></div>
        </div>
    );
}
