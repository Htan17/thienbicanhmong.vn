import { readPass } from '../../lib/studyPassDirect.js';
import { levelOf, MAX_LEVEL, titlesOf, SEASONS } from '../../lib/studyPass.js';
const okTitle = (t) => SEASONS.some(x => x.title === t);   // bản sao công khai do client tự ghi → chỉ hiện đúng danh hiệu mùa có thật (chống chữ tuỳ ý)

const { useState, useEffect } = React;

/** Huy hiệu cấp Thẻ Vô Cực (kiểu cấp Elite Pass) trong hồ sơ. Chủ hồ sơ: đọc trực tiếp studyPass; người khác: dùng bản sao công khai `passLevel` trên users/{uid}. */
export function PassLevelBadge({ uid, isSelf, publicLevel, publicTitle }) {
    const [lv, setLv] = useState(Number.isFinite(publicLevel) ? Math.max(0, Math.min(MAX_LEVEL, publicLevel)) : null);
    const [titles, setTitles] = useState(okTitle(publicTitle) ? [{ id: 'pub', text: publicTitle, icon: '' }] : []);
    useEffect(() => {
        let dead = false;
        if (isSelf && uid) readPass(uid).then(d => { if (!dead && d) { setLv(Math.min(MAX_LEVEL, levelOf(d.xp))); const t = titlesOf(d); if (t.length) setTitles(t); } }).catch(() => {});
        else if (Number.isFinite(publicLevel)) setLv(publicLevel);
        return () => { dead = true; };
    }, [uid, isSelf, publicLevel]);
    if (lv === null || lv === undefined) return null;
    return <div className="bg-gradient-to-r from-purple-950/60 to-yellow-900/30 p-3 border border-yellow-700/60 shadow-md" title="Cấp Thẻ Vô Cực">
        <div className="flex items-center justify-between">
            <span className="text-[10px] text-yellow-300 font-black uppercase">🎖️ Thẻ Vô Cực</span>
            <span className="text-yellow-300 font-black text-[14px]">Cấp {lv}<span className="text-zinc-500 text-[10px]"> / {MAX_LEVEL}</span></span>
        </div>
        {titles.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{titles.map(t => <span key={t.id} className="tkbc-pass-title-chip" style={{ padding: '3px 10px', fontSize: 11 }}>🏷 {t.icon} {t.text}</span>)}</div>}
    </div>;
}
