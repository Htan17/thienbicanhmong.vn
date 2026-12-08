import { T, useLang } from '../../lib/i18n.js';
import { currentSeason, daysLeft, levelOf, xpInLevel, rewardFor, pendingPlan, overPending, decorFor, decorById, DECOR_COUNT, MAX_LEVEL, XP_PER_LEVEL } from '../../lib/studyPass.js';
import { readPass, claimPending, claimOver, equipDecor } from '../../lib/studyPassDirect.js';
import { PASS_SOURCES, todayBySource, pendingXp } from '../../lib/passXp.js';
const { useState, useEffect, useCallback, useRef } = React;

const COLW = 84;   // bề rộng 1 cột cấp (khớp css .fp-col)
const decorStyle = (d, on) => ({ border: '2px solid hsl(' + d.hue + ',85%,62%)', boxShadow: on ? '0 0 14px hsl(' + d.hue + ',90%,60%), inset 0 0 10px hsl(' + d.hue + ',90%,40%)' : 'none', background: 'linear-gradient(135deg,hsl(' + d.hue + ',60%,14%),hsl(' + ((d.hue + 50) % 360) + ',60%,20%))', opacity: on ? 1 : .35 });

// Ô quà: hàng THƯỜNG = Bùa + Túi xu · hàng VÔ CỰC = Khung trang trí + quà lớn cấp 100 (ô trống = cấp đó không có quà ở hàng này)
function Slot({ r, state, onTap }) {
    if (!r) return <div className="fp-card fp-empty" aria-hidden="true" />;
    const d = r.type === 'decor' ? decorFor(r.level / 3) : null;
    return (
        <button type="button" className={'fp-card ' + state + (r.type === 'finale' ? ' finale' : '')} onClick={state === 'ready' ? onTap : undefined} aria-label={'Lv ' + r.level + ': ' + r.label}>
            {r.type === 'charm' && <span className="fp-x">x{r.n}</span>}
            {r.type === 'coins' && <span className="fp-x">+{r.n}</span>}
            <span className="fp-st" aria-hidden="true">{state === 'done' ? '✓' : state === 'locked' ? '🔒' : '🎁'}</span>
            {d ? <span className="fp-decor" style={decorStyle(d, true)} /> : <span className="fp-ico" aria-hidden="true">{r.icon}</span>}
            <span className="fp-name">{r.type === 'finale' ? 'Bộ Vô Cực' : r.label}</span>
        </button>
    );
}

// THẺ VÔ CỰC mùa học tập (bố cục lấy cảm hứng Elite Pass): lưới quà theo cấp 2 hàng, thanh tiến độ có cột mốc, nút NHẬN QUÀ / NGUỒN XP.
// XP đến từ MỌI mục học (xem passXp.js): quiz/Bí Tịch, flashcard & Sư Phụ, tra từ, video, Lật Thẻ, Fox Runner, nhiệm vụ ngày.
export function StudyPassTab({ user, playSfx }) {
    useLang();
    const uid = user && user.uid; const [doc, setDoc] = useState(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [srcOpen, setSrcOpen] = useState(false); const [, bump] = useState(0);
    const scRef = useRef(null); const didScroll = useRef(false);
    const load = useCallback(async () => { const d = await readPass(uid); setDoc(prev => d || prev || { xp: 0, claimed: 0, over: 0, decor: [] }); }, [uid]);
    useEffect(() => { load(); }, [load]);
    // XP mới từ bất kỳ mục học nào: cập nhật ngay (số chờ ghi) rồi tải lại khi đã ghi xong; mở lại tab/ quay lại app cũng tải lại
    useEffect(() => {
        const a = () => bump(x => x + 1), b = () => { load(); bump(x => x + 1); }, c = () => { if (!document.hidden) load(); };
        window.addEventListener('tkbc:pass-xp', a); window.addEventListener('tkbc:pass-synced', b); document.addEventListener('visibilitychange', c);
        return () => { window.removeEventListener('tkbc:pass-xp', a); window.removeEventListener('tkbc:pass-synced', b); document.removeEventListener('visibilitychange', c); };
    }, [load]);
    const lvNow = doc ? Math.min(MAX_LEVEL, levelOf(doc.xp)) : 0;
    useEffect(() => { if (!doc || didScroll.current || !scRef.current) return; didScroll.current = true; scRef.current.scrollLeft = Math.max(0, (lvNow - 1) * COLW - 40); }, [doc, lvNow]);
    if (!doc) return <p className="text-xs text-zinc-500 p-4">{T('Đang tải Thẻ…', 'Loading pass…')}</p>;

    const se = currentSeason(); const lv = levelOf(doc.xp); const top = Math.min(lv, MAX_LEVEL); const pend = pendingPlan(doc, se.finale); const overN = overPending(doc);
    const waiting = pendingXp(); const frac = lv >= MAX_LEVEL ? 1 : xpInLevel(doc.xp) / XP_PER_LEVEL;
    const run = async (fn, okMsg) => { if (busy) return; setBusy(true); try { const r = await fn(); if (r) { playSfx && playSfx('LEVELUP'); setMsg(okMsg(r)); } await load(); } catch (e) { playSfx && playSfx('ERROR'); setMsg((e && e.message) || 'Lỗi'); } setBusy(false); };
    const doClaim = () => run(() => claimPending(uid), (r) => '🎉 +' + r.levels + ' cấp: ' + [r.hints && '🍀x' + r.hints, r.removes && '🕊x' + r.removes, r.coins && '🎁' + r.coins + ' xu', r.decor.length && '🖼x' + r.decor.length, r.finale && '♾️ Khung+Chủ đề+Âm thanh Vô Cực'].filter(Boolean).join(' · '));
    const doOver = () => run(() => claimOver(uid), (r) => '💎 +' + r.n + (r.kind === 'spirit' ? ' Linh Thạch' : ' Danh Vọng ⭐'));
    const eq = decorById(doc.equip); const owned = Array.isArray(doc.decor) ? doc.decor : [];
    const stateOf = (l) => l <= (doc.claimed || 0) ? 'done' : l <= top ? 'ready' : 'locked';
    const cols = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
    const mx = lv <= 0 ? 8 + (COLW / 2 - 8) * frac : Math.min(MAX_LEVEL * COLW, (Math.min(lv, MAX_LEVEL) - .5 + (lv >= MAX_LEVEL ? 0 : frac)) * COLW);
    const day = todayBySource();
    const jump = (l) => { if (scRef.current) scRef.current.scrollTo({ left: Math.max(0, (l - 1) * COLW - 40), behavior: 'smooth' }); };

    return (
        <div className="fp" role="tabpanel" style={eq ? { '--fp-edge': 'hsl(' + eq.hue + ',85%,62%)' } : undefined}>
            <div className="fp-head">
                <div className="fp-title"><span aria-hidden="true">♾️</span> {T('THẺ VÔ CỰC', 'INFINITY PASS')}<small>{se.icon} {se.name}</small></div>
                <div className="fp-days" title={T('Thời gian còn lại của mùa', 'Season time left')}>⏱ {daysLeft(se)} {T('ngày', 'd')}</div>
            </div>
            <div className="fp-body">
                <div className="fp-main">
                    <div className="fp-panel">
                        <div className="fp-lanes" aria-hidden="true">
                            <div className="fp-now">{T('Hiện tại', 'Now')}: <b>{lv}</b></div>
                            <div className="fp-lane"><i className="fp-emb">🛡️</i><b>{T('THƯỜNG', 'FREE')}</b><small>{T('Bùa · Xu', 'Charms · Coins')}</small></div>
                            <div className="fp-lane elite"><i className="fp-emb">♾️</i><b>{T('VÔ CỰC', 'INFINITY')}</b><small>{T('Khung · Bộ Vô Cực', 'Frames · Set')}</small></div>
                            <div className="fp-lane-sp" />
                        </div>
                        <div className="fp-scroll" ref={scRef}>
                            <div className="fp-cols" style={{ width: (MAX_LEVEL + 1) * COLW }}>
                                {cols.map(l => { const r = rewardFor(l, se.finale); const a = r && (r.type === 'charm' || r.type === 'coins') ? r : null; const b = r && (r.type === 'decor' || r.type === 'finale') ? r : null; const st = stateOf(l);
                                    return (
                                        <div key={l} className={'fp-col' + (l === lv ? ' cur' : '') + (l === lv + 1 ? ' nxt' : '') + (l % 5 === 0 ? ' five' : '')}>
                                            <div className="fp-lv"><span>{l % 5 === 0 || l === lv ? '🏆' : ''}</span>{l}</div>
                                            <Slot r={a} state={st} onTap={doClaim} />
                                            <Slot r={b} state={st} onTap={doClaim} />
                                            <button type="button" className={'fp-tick' + (l <= lv ? ' on' : '')} onClick={() => jump(l)} aria-label={'Lv ' + l}><i /></button>
                                        </div>); })}
                                <div className="fp-col over">
                                    <div className="fp-lv"><span>💎</span>{T('Hơn', '100+')}</div>
                                    <div className="fp-card fp-empty" aria-hidden="true" />
                                    <button type="button" className={'fp-card ' + (overN > 0 ? 'ready' : lv >= MAX_LEVEL ? 'done' : 'locked')} onClick={overN > 0 ? doOver : undefined}>
                                        <span className="fp-st" aria-hidden="true">{overN > 0 ? '🎁' : lv >= MAX_LEVEL ? '' : '🔒'}</span><span className="fp-ico">💎</span><span className="fp-name">{T('10–50 Linh Thạch / Danh Vọng mỗi cấp', '10–50 Spirit/Fame per level')}{overN > 0 ? ' ×' + overN : ''}</span>
                                    </button>
                                    <div className="fp-tick"><i /></div>
                                </div>
                                <div className="fp-track" aria-hidden="true"><i className="fp-fill" style={{ width: mx }} /><i className="fp-dia" style={{ left: mx }} /></div>
                            </div>
                        </div>
                    </div>
                    <div className="fp-xpline">
                        <div className="fp-xpbar"><i style={{ width: (lv >= MAX_LEVEL ? 100 : Math.round(frac * 100)) + '%' }} /></div>
                        <span>{lv >= MAX_LEVEL ? T('Tối đa — mỗi cấp thêm: 10–50 Linh Thạch/Danh Vọng', 'Maxed — each extra level: 10–50 Spirit/Fame') : xpInLevel(doc.xp) + ' / ' + XP_PER_LEVEL + ' XP'}{waiting > 0 ? ' · ⏳ +' + waiting : ''}</span>
                    </div>
                    <div className="fp-actions">
                        <button type="button" className="fp-btn ghost" aria-expanded={srcOpen} onClick={() => { setSrcOpen(o => !o); playSfx && playSfx('TAB'); }}>{srcOpen ? '▾' : '▸'} {T('NGUỒN XP', 'XP SOURCES')}</button>
                        <button type="button" className="fp-btn gold" disabled={busy || !pend.levels.length} onClick={doClaim}>{pend.levels.length ? T('NHẬN QUÀ (' + pend.levels.length + ')', 'CLAIM (' + pend.levels.length + ')') : T('Chưa có quà mới', 'Nothing new')}</button>
                    </div>
                    {msg && <p className="fp-msg" aria-live="polite">{msg}</p>}
                    {srcOpen && <div className="fp-src" role="region" aria-label={T('Nguồn XP', 'XP sources')}>
                        <p className="fp-src-h">{T('Học ở bất kỳ mục nào bên dưới đều tự cộng XP vào Thẻ (100 XP = 1 cấp). Hạn mức tính theo ngày.', 'Studying in any section below adds XP automatically (100 XP = 1 level). Daily limits apply.')}</p>
                        {Object.keys(PASS_SOURCES).map(k => { const s = PASS_SOURCES[k]; const u = Math.min(s.daily, day[k] || 0); return (
                            <div key={k} className="fp-srow"><span className="fp-sico" aria-hidden="true">{s.icon}</span><div className="fp-sbody"><b>{T(s.vi, s.en)}</b><small>{T(s.rule, s.ruleEn)}</small><div className="fp-sbar"><i style={{ width: Math.round(u / s.daily * 100) + '%' }} /></div></div><span className="fp-snum">{u}/{s.daily}</span></div>); })}
                    </div>}
                </div>
                <aside className="fp-hero" aria-label={T('Quà lớn cấp 100', 'Level 100 prize')}>
                    <div className="fp-hero-emb">♾️</div>
                    {se.finale ? <>
                        <p className="fp-hero-t">{T('QUÀ LỚN CẤP 100', 'LEVEL 100 PRIZE')}</p>
                        <div className="fp-hero-g"><div><div className="frame-vocuc" />{T('Khung ảnh', 'Frame')}</div><div><div className="theme-vocuc" />{T('Chủ đề nền', 'Theme')}</div><div><div className="fp-bell">🔔</div>{T('Âm thanh', 'Sound')}</div></div>
                        <p className="fp-hero-n">{T('Sau khi nhận: Cửa Hàng → trang bị bộ “Vô Cực”. Hết mùa 31/12.', 'After claiming: Shop → equip the “Infinity” set. Season ends Dec 31.')}</p>
                    </> : <>
                        <p className="fp-hero-t">🌸 {T('Quà lớn Mùa Xuân', 'Spring prize')}</p>
                        <p className="fp-hero-n">{T('Sắp công bố. Bộ Vô Cực đã nhận vẫn giữ nguyên; khung trang trí cũng được giữ.', 'Coming soon. Earned Infinity items and decor frames are kept.')}</p>
                    </>}
                </aside>
            </div>
            <div className="fp-decor">
                <p className="fp-decor-h">🖼 {T('KHUNG TRANG TRÍ', 'DECOR FRAMES')} ({owned.length}/{DECOR_COUNT}) <span>{T('· chạm để dùng làm viền Thẻ', '· tap to use as pass border')}</span></p>
                <div className="fp-decor-g">{Array.from({ length: DECOR_COUNT }, (_, i) => decorFor(i + 1)).map(d => { const on = owned.includes(d.id); return (
                    <button key={d.id} title={d.name} disabled={!on || busy} onClick={() => run(() => equipDecor(uid, doc.equip === d.id ? '' : d.id).then(() => ({})), () => '🖼 ' + d.name)} aria-label={d.name} className="fp-dc" style={decorStyle(d, on)}>{doc.equip === d.id ? '✔' : ''}</button>); })}</div>
            </div>
        </div>
    );
}
