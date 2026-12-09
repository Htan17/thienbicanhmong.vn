import { T, useLang } from '../../lib/i18n.js';
import { currentSeason, daysLeft, levelOf, xpInLevel, rewardFor, pendingPlan, overPending, titlesOf, MAX_LEVEL, XP_PER_LEVEL } from '../../lib/studyPass.js';
import { readPass, claimPending, claimOver } from '../../lib/studyPassDirect.js';
import { PASS_SOURCES, todayBySource, pendingXp } from '../../lib/passXp.js';
const { useState, useEffect, useCallback } = React;


// THẺ VÔ CỰC mùa học tập: tab trong Khu GAME. XP học -> cấp -> quà (bùa, túi xu, khung trang trí; cấp 100: khung + chủ đề + âm thanh; vượt 100: 10–50 Linh Thạch/Danh Vọng mỗi cấp).
export function StudyPassTab({ user, playSfx }) {
    useLang();
    const uid = user && user.uid; const [doc, setDoc] = useState(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
    const load = useCallback(async () => { const d = await readPass(uid); setDoc(d || { xp: 0, claimed: 0, over: 0, decor: [] }); }, [uid]);
    const [srcOpen, setSrcOpen] = useState(false); const [, bump] = useState(0);
    useEffect(() => { load(); }, [load]);
    // XP mới từ BẤT KỲ mục học nào (passXp.js) → cập nhật ngay; ghi xong lên Firestore → tải lại; quay lại tab trình duyệt → tải lại
    useEffect(() => {
        const a = () => bump(x => x + 1), b = () => { load(); bump(x => x + 1); }, c = () => { if (!document.hidden) load(); };
        window.addEventListener('tkbc:pass-xp', a); window.addEventListener('tkbc:pass-synced', b); document.addEventListener('visibilitychange', c);
        return () => { window.removeEventListener('tkbc:pass-xp', a); window.removeEventListener('tkbc:pass-synced', b); document.removeEventListener('visibilitychange', c); };
    }, [load]);
    // Hook phải đứng TRƯỚC mọi `return` sớm (quy tắc hooks): đặt sau sẽ làm số hook đổi khi dữ liệu tải xong → React ném lỗi → "Có lỗi xảy ra".
    const scrollRef = React.useRef(null);
    useEffect(() => { const el = scrollRef.current; if (el && doc) el.scrollLeft = Math.max(0, (Math.min(levelOf(doc.xp) + 1, MAX_LEVEL) - 3) * 88); }, [!!doc, doc && doc.xp > 0, uid]);
    if (!doc) return <p className="text-xs text-zinc-500 p-4">{T('Đang tải Thẻ…', 'Loading pass…')}</p>;
    const se = currentSeason(); const lv = levelOf(doc.xp); const top = Math.min(lv, MAX_LEVEL); const pend = pendingPlan(doc, se.finale); const overN = overPending(doc);
    const pct = lv >= MAX_LEVEL ? 100 : xpInLevel(doc.xp);
    const run = async (fn, okMsg) => { if (busy) return; setBusy(true); try { const r = await fn(); if (r) { playSfx && playSfx('LEVELUP'); setMsg(okMsg(r)); } await load(); } catch (e) { playSfx && playSfx('ERROR'); setMsg((e && e.message) || 'Lỗi'); } setBusy(false); };
    const doClaim = () => run(() => claimPending(uid), (r) => '🎉 +' + r.levels + ' cấp: ' + [r.hints && '🍀x' + r.hints, r.removes && '🕊x' + r.removes, r.coins && '🎁' + r.coins + ' xu', r.decor.length && '🖼x' + r.decor.length, r.finale && '♾️ Khung+Chủ đề+Âm thanh Vô Cực'].filter(Boolean).join(' · '));
    const doOver = () => run(() => claimOver(uid), (r) => '💎 +' + r.n + (r.kind === 'spirit' ? ' Linh Thạch' : ' Danh Vọng ⭐'));
    const titles = titlesOf(doc);
    const lvls = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
    const stateOf = (l) => (l <= (doc.claimed || 0) ? 'done' : l <= top ? 'ready' : 'lock');
    // MỘT hàng quà: mỗi cấp đúng 1 quà (bùa, túi xu; cấp 100 = khung Vô Cực + chủ đề + âm thanh + danh hiệu mùa). Mỗi mùa chỉ có 1 khung tượng trưng.
    const card = (l) => { const r = rewardFor(l, se.finale); const st = stateOf(l);
        return (<div key={l} className={'tkbc-pc ' + st + ' t-' + r.type + (r.big ? ' big' : '')} title={r.label}>
            <span className="tkbc-pc-ic" aria-hidden="true">{r.icon}</span><span className="tkbc-pc-tx">{r.type === 'finale' ? 'VÔ CỰC' : r.type === 'charm' ? 'x' + r.n : '+' + r.n}</span>
            <span className="tkbc-pc-nm">{r.type === 'finale' ? T('Khung · Nền · Âm · Danh hiệu', 'Frame · Theme · Sound · Title') : r.label.replace(/ [x+]\d+$/, '')}</span>
            <span className="tkbc-pc-st" aria-hidden="true">{st === 'done' ? '✔' : st === 'lock' ? '🔒' : ''}</span></div>); };
    const tilt = (e) => { const el = e.currentTarget; const b = el.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width - .5), y = ((e.clientY - b.top) / b.height - .5); el.style.setProperty('--ry', (x * 22).toFixed(1) + 'deg'); el.style.setProperty('--rx', (-y * 18).toFixed(1) + 'deg'); };
    const untilt = (e) => { e.currentTarget.style.setProperty('--ry', '0deg'); e.currentTarget.style.setProperty('--rx', '0deg'); };
    return (
        <div className="tkbc-pass space-y-3" role="tabpanel">
            <div className="tkbc-pass-banner">
                <div><p className="tkbc-pass-title">♾️ {T('THẺ VÔ CỰC', 'INFINITY PASS')} · {se.icon} {se.name}</p>
                    <p className="text-[10px] text-amber-200/80">⏳ {T('Còn ' + daysLeft(se) + ' ngày (hết ' + se.end.split('-').reverse().slice(0, 2).join('/') + ')', daysLeft(se) + ' days left')} · {T('mọi mục học đều cộng XP · 100 XP = 1 cấp', 'every study section adds XP · 100 XP = 1 level')}</p></div>
                <div className="tkbc-pass-lv" title={T('Cấp hiện tại', 'Current level')}>{lv}</div>
            </div>
            <div className="tkbc-pass-main">
                <div className="tkbc-pass-board">
                    <div className="tkbc-pass-rowlabel"><span>🎁<br />{T('QUÀ', 'PRIZES')}</span></div>
                    <div className="tkbc-pass-scroll custom-scrollbar" ref={scrollRef}>
                        <div className="tkbc-pass-grid">
                            {lvls.map(l => (<div key={l} className={'tkbc-pass-col ' + (l === lv ? 'cur' : '')}>
                                <div className={'tkbc-pc-lv ' + (l % 5 === 0 ? 'big' : '') + (l <= top ? ' on' : '')}>{l === lv ? '▶ ' : ''}{l}</div>
                                {card(l)}
                                <div className="tkbc-pc-tick"><i className={l <= lv ? 'on' : ''} /></div>
                            </div>))}
                            <div className="tkbc-pass-col over"><div className="tkbc-pc-lv big">∞</div><div className="tkbc-pc t-over ready" style={{ gridRow: 'span 2' }}><span className="tkbc-pc-ic">💎</span><span className="tkbc-pc-tx">10–50</span><span className="tkbc-pc-tx">{T('mỗi cấp', 'per lv')}</span></div></div>
                        </div>
                    </div>
                </div>
                <div className="tkbc-pass-show" onPointerMove={tilt} onPointerLeave={untilt}>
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
            <div>
                <button type="button" className="tkbc-pass-btn" style={{ width: '100%', background: 'linear-gradient(180deg,#9aa3b2,#4b5563)', color: '#111827' }} aria-expanded={srcOpen} onClick={() => setSrcOpen(o => !o)}>{srcOpen ? '▾' : '▸'} {T('NGUỒN XP', 'XP SOURCES')}{pendingXp() > 0 ? ' · ⏳ +' + pendingXp() : ''}</button>
                {srcOpen && <div className="fp-src" role="region" aria-label={T('Nguồn XP', 'XP sources')}>
                    <p className="fp-src-h">{T('Học ở bất kỳ mục nào dưới đây đều tự cộng XP vào Thẻ (100 XP = 1 cấp). Hạn mức tính theo ngày.', 'Studying in any section below adds XP automatically (100 XP = 1 level). Daily limits apply.')}</p>
                    {Object.keys(PASS_SOURCES).map(k => { const sc = PASS_SOURCES[k]; const day = todayBySource(); const u = Math.min(sc.daily, day[k] || 0); return (
                        <div key={k} className="fp-srow"><span className="fp-sico" aria-hidden="true">{sc.icon}</span><div className="fp-sbody"><b>{T(sc.vi, sc.en)}</b><small>{T(sc.rule, sc.ruleEn)}</small><div className="fp-sbar"><i style={{ width: Math.round(u / sc.daily * 100) + '%' }} /></div></div><span className="fp-snum">{u}/{sc.daily}</span></div>); })}
                </div>}
            </div>
            <div className="tkbc-pass-titles"><p className="text-[11px] font-black text-yellow-400 mb-1">🏷 {T('DANH HIỆU MÙA', 'SEASON TITLES')} <span className="text-zinc-500 font-normal">{T('· nhận khi mở quà cấp 100, hiện trong Hồ sơ', '· earned at level 100, shown in your Profile')}</span></p>
                <div className="flex flex-wrap gap-2">{titles.length === 0 ? <span className="text-[11px] text-zinc-500">{T('Chưa có — đạt cấp 100 mùa này để nhận “' + se.title + '”.', 'None yet — reach level 100 this season to earn “' + se.title + '”.')}</span> : titles.map(t => <span key={t.id} className="tkbc-pass-title-chip">{t.icon} {t.text}</span>)}</div>
            </div>
        </div>
    );
}
