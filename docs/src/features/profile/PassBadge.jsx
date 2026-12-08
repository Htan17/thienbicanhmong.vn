import { T, useLang } from '../../lib/i18n.js';
import { currentSeason, levelOf, xpInLevel, titlesOf, XP_PER_LEVEL, MAX_LEVEL } from '../../lib/studyPass.js';
import { readPass } from '../../lib/studyPassDirect.js';
import { pendingXp } from '../../lib/passXp.js';
const { useState, useEffect } = React;

/** Huy hiệu cấp Thẻ Vô Cực trong HỒ SƠ của chính mình (studyPass chỉ chủ tài khoản đọc được). Tự cập nhật khi có XP mới. */
export function PassBadge({ uid }) {
    useLang();
    const [doc, setDoc] = useState(undefined);
    useEffect(() => {
        let alive = true; const load = () => readPass(uid).then(d => { if (alive) setDoc(d || { xp: 0 }); }).catch(() => { if (alive) setDoc(null); });
        if (uid) load();
        const f = () => load(); window.addEventListener('tkbc:pass-synced', f);
        return () => { alive = false; window.removeEventListener('tkbc:pass-synced', f); };
    }, [uid]);
    const se = currentSeason();
    const lv = doc ? levelOf(doc.xp) : 0; const pct = doc ? (lv >= MAX_LEVEL ? 100 : xpInLevel(doc.xp)) : 0; const w = pendingXp();
    return <div className="mt-3 border border-fuchsia-500/50 bg-gradient-to-r from-purple-950/70 to-cyan-950/60 p-3 flex items-center gap-3" aria-label={T('Cấp Thẻ Vô Cực', 'Infinity Pass level')}>
        <div className="shrink-0 w-12 h-12 rounded-full border-2 border-fuchsia-300 grid place-items-center text-xl font-black text-white bg-black/50">{doc === undefined ? '…' : doc ? lv : '—'}</div>
        <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black text-fuchsia-200 tracking-widest">♾️ {T('THẺ VÔ CỰC', 'INFINITY PASS')} · {se.icon} {se.name}</p>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-1.5"><i className="block h-full" style={{ width: pct + '%', background: 'linear-gradient(90deg,#c084fc,#22d3ee,#fde047)' }} /></div>
            <p className="text-[10px] text-zinc-300 mt-1">{doc ? (lv >= MAX_LEVEL ? T('Cấp tối đa', 'Max level') : xpInLevel(doc.xp) + ' / ' + XP_PER_LEVEL + ' XP') : T('Chưa đọc được Thẻ', 'Pass unavailable')}{w > 0 ? ' · ⏳ +' + w : ''}</p>
            {doc && titlesOf(doc).length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{titlesOf(doc).map(t => <span key={t.id} className="tkbc-pass-title-chip" style={{ padding: '3px 10px', fontSize: 11 }}>🏷 {t.icon} {t.text}</span>)}</div>}
        </div>
    </div>;
}
