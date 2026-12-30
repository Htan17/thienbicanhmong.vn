import { readPass } from '../../lib/studyPassDirect.js';
import { levelOf, xpInLevel, MAX_LEVEL, titlesOf, SEASONS, currentSeason } from '../../lib/studyPass.js';
import { firestore } from '../../config/firebase.js';
const okTitle = (t) => SEASONS.some(x => x.title === t);   // bản sao công khai do client tự ghi → chỉ hiện đúng danh hiệu mùa có thật (chống chữ tuỳ ý)

const { useState, useEffect } = React;

// Bậc huy hiệu theo cấp Thẻ: Đồng < 25 · Bạc < 50 · Vàng < 75 · Kim Cương < 100 · Vô Cực = 100.
export const PASS_TIERS = Object.freeze([
    { id: 'bronze', name: 'Đồng', from: 0, c1: '#fdba74', c2: '#9a3412', ink: '#431407' },
    { id: 'silver', name: 'Bạc', from: 25, c1: '#f4f4f5', c2: '#71717a', ink: '#18181b' },
    { id: 'gold', name: 'Vàng', from: 50, c1: '#fde68a', c2: '#b45309', ink: '#451a03' },
    { id: 'diamond', name: 'Kim Cương', from: 75, c1: '#a5f3fc', c2: '#0e7490', ink: '#083344' },
    { id: 'infinity', name: 'Vô Cực', from: 100, c1: '#f0abfc', c2: '#6d28d9', ink: '#2e1065' },
]);
export const tierOf = (lv) => { const n = Math.max(0, Math.floor(Number(lv) || 0)); let t = PASS_TIERS[0]; for (const x of PASS_TIERS) if (n >= x.from) t = x; return t; };
/** % tiến độ tới bậc kế tiếp (100 nếu đã ở bậc cao nhất). */
export const tierProgress = (lv) => { const n = Math.max(0, Math.floor(Number(lv) || 0)), i = PASS_TIERS.findIndex(x => x === tierOf(n)), nx = PASS_TIERS[i + 1]; return nx ? Math.round((n - PASS_TIERS[i].from) / (nx.from - PASS_TIERS[i].from) * 100) : 100; };

const HEX = 'M32 3 55 16.5v31L32 61 9 47.5v-31z';
function Medal({ lv, t }) {
    return (<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" focusable="false" className="flex-shrink-0">
        <defs><linearGradient id={'tkm-' + t.id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.c1} /><stop offset="1" stopColor={t.c2} /></linearGradient></defs>
        <path d={HEX} fill={'url(#tkm-' + t.id + ')'} stroke={t.ink} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M32 9.5 50 20v24L32 54.5 14 44V20z" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.2" />
        {t.id === 'infinity' ? <text x="32" y="39" textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff" stroke={t.ink} strokeWidth="0.8">∞</text>
            : <text x="32" y="38.5" textAnchor="middle" fontSize={lv >= 100 ? 17 : lv >= 10 ? 22 : 26} fontWeight="900" fill={t.ink} fontFamily="system-ui,sans-serif">{lv}</text>}
    </svg>);
}

/** Huy hiệu cấp Thẻ Vô Cực trong hồ sơ (huy chương lục giác theo bậc + thanh tiến độ bậc + danh hiệu mùa). Chủ hồ sơ: đọc trực tiếp studyPass; người khác: dùng bản sao công khai `passLevel` trên users/{uid}. */
export function PassLevelBadge({ uid, isSelf, publicLevel, publicTitle }) {
    const [lv, setLv] = useState(Number.isFinite(publicLevel) ? Math.max(0, Math.min(MAX_LEVEL, publicLevel)) : null);
    const [titles, setTitles] = useState(okTitle(publicTitle) ? [{ id: 'pub', text: publicTitle, icon: '' }] : []);
    const [into, setInto] = useState(null);
    useEffect(() => {
        let dead = false;
        if (isSelf && uid) readPass(uid).then(d => { if (!dead && d) {
            const real = Math.min(MAX_LEVEL, levelOf(d.xp)); setLv(real); setInto(xpInLevel(d.xp)); const t = titlesOf(d); if (t.length) setTitles(t);
            // Bản sao công khai (để NGƯỜI KHÁC thấy huy hiệu): bù lại nếu chưa có / lệch (tài khoản lên cấp trước khi có bản sao hoặc ghi bị lỗi).
            const patch = {}; if (publicLevel !== real) patch.passLevel = real;
            const last = t.length ? t[t.length - 1].text : ''; if (last && okTitle(last) && publicTitle !== last) patch.passTitle = last;
            if (Object.keys(patch).length) { try { firestore.collection('users').doc(uid).update(patch).catch(() => {}); } catch (e) { /* bỏ qua */ } }
        } }).catch(() => {});
        else if (Number.isFinite(publicLevel)) setLv(publicLevel);
        return () => { dead = true; };
    }, [uid, isSelf, publicLevel]);
    if (lv === null || lv === undefined) return null;
    const sn = currentSeason(), t = tierOf(lv), tp = tierProgress(lv), nx = PASS_TIERS[PASS_TIERS.findIndex(x => x === t) + 1];
    return <div className="tk-passbadge flex items-center gap-3 p-3 border shadow-md" style={{ borderColor: t.c2, background: 'linear-gradient(120deg, rgba(0,0,0,.55), ' + t.c2 + '33)' }} title="Cấp Thẻ Vô Cực" data-tier={t.id}>
        <Medal lv={lv} t={t} />
        <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2"><span className="text-[10px] font-black uppercase" style={{ color: t.c1 }}>🎖️ Thẻ Vô Cực · {t.name}</span><span className="text-yellow-300 font-black text-[13px]">Cấp {lv}<span className="text-zinc-500 text-[10px]"> / {MAX_LEVEL}</span></span></div>
            <div className="h-1.5 bg-zinc-800 mt-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tp}><div className="h-full" style={{ width: tp + '%', background: 'linear-gradient(90deg,' + t.c1 + ',' + t.c2 + ')' }} /></div>
            <p className="text-[9px] mt-1" style={{ color: '#7dd3fc' }}>{sn.icon} {sn.name} · {sn.title}</p>
            <p className="text-[9px] text-zinc-400 mt-1">{nx ? 'Còn ' + (nx.from - lv) + ' cấp nữa tới bậc ' + nx.name : 'Bậc cao nhất'}{isSelf && into !== null && lv < MAX_LEVEL ? ' · cấp kế: ' + into + '/100 XP' : ''}</p>
            {titles.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{titles.map(x => <span key={x.id} className="tkbc-pass-title-chip tk-ice-chip" style={{ padding: '3px 10px', fontSize: 11 }}>🏷 {x.icon} {x.text}</span>)}</div>}
        </div>
    </div>;
}
