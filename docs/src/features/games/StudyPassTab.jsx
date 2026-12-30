import { T, useLang } from '../../lib/i18n.js';
import { currentSeason, daysLeft, levelOf, xpInLevel, rewardFor, pendingPlan, overPending, titlesOf, MAX_LEVEL, XP_PER_LEVEL } from '../../lib/studyPass.js';
import { peekPass, readPass, claimPending, claimOver } from '../../lib/studyPassDirect.js';
import { PASS_SOURCES, XP_BOOST, todayBySource, pendingXp } from '../../lib/passXp.js';
import { list as listMissions, claim as claimMission, weekKeyVN } from '../../lib/missions.js';
const { useState, useEffect, useCallback, useRef } = React;

// THẺ VÔ CỰC — giao diện gọn, cùng tông màu với app (nền đen, viền xám, xanh da trời làm màu chính; vàng chỉ để báo "có quà nhận"; xanh lá = đã nhận).
// Bố cục NGANG (màn rộng ≥1000px, không cần cuộn): cột trái = mùa + cấp + XP + nút NHẬN QUÀ + quà lớn + mục gập; cột phải = nhiệm vụ ngày/tuần + quà theo cấp (10 cấp/trang, chip chuyển trang). Điện thoại: xếp dọc.
// XP đến từ MỌI mục học (passXp.js). Hooks luôn đứng TRƯỚC `return` sớm (có test chặn).

const PAGE = 10;   // số cấp mỗi trang quà (10 trang = cấp 1–100, trang cuối kèm ô 100+)

// 🎯 Nhiệm vụ ngày & tuần: tiến độ tự cộng khi làm quiz / ôn flashcard; xong thì bấm NHẬN để cộng XP Thẻ.
function MissionsCard({ uid, playSfx }) {
    const [, bump] = useState(0);
    useEffect(() => { const f = () => bump(x => x + 1); window.addEventListener('tkbc:missions', f); return () => window.removeEventListener('tkbc:missions', f); }, []);
    const all = listMissions(uid); if (!all.length) return null;
    const take = (m) => { const got = claimMission(m.id, uid); playSfx && playSfx('QUEST_DONE'); bump(x => x + 1); return got; };
    const sect = (scope, title, hint) => { const rows = all.filter(m => m.scope === scope); const done = rows.filter(m => m.claimed).length;
        return (<div className={'sp-ms-sec sp-ms-' + scope} data-testid={'missions-' + scope}>
            <div className="sp-ms-h"><b>{title}</b><small>{hint} · {done}/{rows.length}</small></div>
            {rows.map(m => { const pct = Math.round(m.value / m.goal * 100);
                return (<div key={m.id} className={'sp-ms-row' + (m.claimed ? ' got' : m.done ? ' ok' : '')}>
                    <span className="sp-ms-ic" aria-hidden="true">{m.claimed ? '✔' : m.icon}</span>
                    <div className="min-w-0 flex-1"><p>{T(m.vi, m.en)}</p><div className="sp-mini" role="progressbar" aria-valuemin={0} aria-valuemax={m.goal} aria-valuenow={m.value}><i style={{ width: pct + '%' }} /></div></div>
                    {m.claimed ? <em className="sp-ms-v">{T('Đã nhận', 'Claimed')}</em> : m.done ? <button type="button" className="sp-ms-btn" onClick={() => take(m)}>+{m.xp * XP_BOOST} XP</button> : <em className="sp-ms-v">{m.value}/{m.goal}</em>}
                </div>); })}
        </div>); };
    return <div className="sp-ms" role="region" aria-label={T('Nhiệm vụ', 'Missions')}>
        {sect('d', '🎯 ' + T('Nhiệm vụ hôm nay', "Today's missions"), T('reset 00:00', 'resets 00:00'))}
        {sect('w', '📅 ' + T('Nhiệm vụ tuần', 'Weekly missions'), T('từ thứ Hai ' + weekKeyVN().slice(5).split('-').reverse().join('/'), 'Mon ' + weekKeyVN().slice(5)))}
    </div>;
}

function StudyPassInner({ user, playSfx }) {
    useLang();
    const uid = user && user.uid;
    const [doc, setDoc] = useState(() => peekPass(uid)); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
    const [open, setOpen] = useState(''); const [, bump] = useState(0);
    const [page, setPage] = useState(-1);   // trang quà đang xem (-1 = chưa chọn, tự nhảy tới trang có quà đầu tiên chưa nhận)
    const load = useCallback(async () => { const d = await readPass(uid); setDoc(prev => d || prev || { xp: 0, claimed: 0, over: 0, decor: [] }); }, [uid]);
    useEffect(() => { load(); }, [load]);
    // XP mới từ bất kỳ mục học nào → cập nhật ngay (số chờ ghi), ghi xong → tải lại; quay lại tab trình duyệt → tải lại
    useEffect(() => {
        const a = () => bump(x => x + 1), b = () => { load(); bump(x => x + 1); }, c = () => { if (!document.hidden) load(); };
        window.addEventListener('tkbc:pass-xp', a); window.addEventListener('tkbc:pass-synced', b); document.addEventListener('visibilitychange', c);
        return () => { window.removeEventListener('tkbc:pass-xp', a); window.removeEventListener('tkbc:pass-synced', b); document.removeEventListener('visibilitychange', c); };
    }, [load]);
    // Lần đầu có dữ liệu: mở đúng trang chứa quà đầu tiên chưa nhận
    useEffect(() => {
        if (!doc || page >= 0) return;
        setPage(Math.min(PAGE - 1, Math.floor((Math.min((doc.claimed || 0) + 1, MAX_LEVEL) - 1) / PAGE)));
    }, [doc, page]);
    if (!doc) return <p className="text-xs text-zinc-400 p-4">{T('Đang tải Thẻ…', 'Loading pass…')}</p>;

    const se = currentSeason(); const lv = levelOf(doc.xp); const top = Math.min(lv, MAX_LEVEL); const claimed = doc.claimed || 0;
    const pend = pendingPlan(doc, se.finale); const overN = overPending(doc); const waiting = pendingXp();
    const into = lv >= MAX_LEVEL ? XP_PER_LEVEL : xpInLevel(doc.xp); const pct = Math.round(into / XP_PER_LEVEL * 100);
    const titles = titlesOf(doc); const day = todayBySource();
    const stateOf = (l) => (l <= claimed ? 'done' : l <= top ? 'ready' : 'lock');
    const run = async (fn, okMsg) => { if (busy) return; setBusy(true); try { const r = await fn(); if (r && r.levels !== 0) { playSfx && playSfx('PASS_CLAIM'); setMsg(okMsg(r)); } await load(); } catch (e) { playSfx && playSfx('ERROR'); setMsg((e && e.message) || 'Lỗi'); } setBusy(false); };
    const doClaim = () => run(() => claimPending(uid), (r) => '🎉 +' + r.levels + ' ' + T('cấp', 'levels') + ': ' + [r.hints && '🍀x' + r.hints, r.removes && '🕊x' + r.removes, r.coins && '🎁' + r.coins + ' xu', r.finale && '♾️ ' + T('Khung + Chủ đề + Âm thanh + Danh hiệu', 'Frame + Theme + Sound + Title')].filter(Boolean).join(' · '));
    const doOver = () => run(() => claimOver(uid), (r) => '💎 +' + r.n + (r.kind === 'spirit' ? ' Linh Thạch' : ' Danh Vọng ⭐'));
    const toggle = (k) => { setOpen(o => o === k ? '' : k); playSfx && playSfx('TAB'); };
    const levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
    const pg = Math.max(0, Math.min(PAGE - 1, page < 0 ? 0 : page)); const shown = levels.slice(pg * PAGE, pg * PAGE + PAGE);
    const pageState = (k) => { const a = k * PAGE + 1, b = a + PAGE - 1; return claimed >= b ? 'done' : (claimed < top && top >= a) ? 'ready' : top < a ? 'lock' : ''; };
    const goPage = (k) => { setPage(k); playSfx && playSfx('TAB'); };

    return (
        <div className="sp sp-wide" role="tabpanel">
          <div className="sp-col sp-left">
            <div className="sp-head sp-hero">
                <div className="min-w-0">
                    <p className="sp-title">♾️ {T('Thẻ Vô Cực', 'Infinity Pass')}</p>
                    <p className="sp-sub">{se.icon} {se.name} · ⏳ {T('còn ' + daysLeft(se) + ' ngày', daysLeft(se) + ' days left')}</p>
                </div>
                <div className="sp-lv" style={{ '--pct': pct + '%' }} title={T('Cấp hiện tại', 'Current level')}><b>{lv}</b><small>{T('cấp', 'lv')}</small></div>
            </div>

            <div className="sp-xp">
                <div className="sp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={XP_PER_LEVEL} aria-valuenow={into}><i style={{ width: pct + '%' }} /></div>
                <p>{lv >= MAX_LEVEL ? T('Đã đạt cấp tối đa — mỗi cấp thêm: 10–50 Linh Thạch/Danh Vọng', 'Max level — each extra level: 10–50 Spirit/Fame') : into + ' / ' + XP_PER_LEVEL + ' XP' + T(' · học để lên cấp tiếp', ' · study to level up')}{waiting > 0 ? ' · ⏳ +' + waiting : ''}</p>
            </div>

            <button type="button" className={'sp-claim' + (pend.levels.length ? ' on' : '')} disabled={busy || !pend.levels.length} onClick={doClaim}>
                {pend.levels.length ? '🎁 ' + T('NHẬN QUÀ (' + pend.levels.length + ' cấp)', 'CLAIM (' + pend.levels.length + ' levels)') : T('Chưa có quà mới — học thêm để lên cấp', 'No new prizes — study to level up')}
            </button>
            {msg && <p className="sp-msg" role="status">{msg}</p>}


            <div className="sp-grand">
                {se.finale ? <>
                    <div className="sp-grand-h"><b>♾️ {T('Quà lớn cấp 100', 'Level 100 prize')}</b><span>{T('Hết mùa 31/12', 'Season ends Dec 31')}</span></div>
                    <div className="sp-grand-g">
                        <div><i className="frame-vocuc" /><span>{T('Khung ảnh', 'Frame')}</span></div>
                        <div><i className="theme-vocuc" /><span>{T('Chủ đề nền', 'Theme')}</span></div>
                        <div><i className="sp-bell">🔔</i><span>{T('Âm thanh', 'Sound')}</span></div>
                        <div><i className="sp-bell">🏷</i><span>{se.title}</span></div>
                    </div>
                    <p className="sp-grand-n">{T('Nhận xong: Cửa Hàng → trang bị bộ “Vô Cực”. Danh hiệu hiện trong Hồ sơ.', 'After claiming: Shop → equip the “Infinity” set. The title shows in your Profile.')}</p>
                </> : <>
                    <div className="sp-grand-h"><b>🌸 {T('Quà lớn Mùa Xuân', 'Spring prize')}</b></div>
                    <p className="sp-grand-n">{T('Sắp công bố. Đồ Vô Cực và danh hiệu đã nhận vẫn được giữ.', 'Coming soon. Earned Infinity items and titles are kept.')}</p>
                </>}
            </div>

            <div className="sp-acc">
                <button type="button" aria-expanded={open === 'src'} onClick={() => toggle('src')}><span>{open === 'src' ? '▾' : '▸'} {T('Cách kiếm XP', 'How to earn XP')}</span><small>{T('hôm nay', 'today')}</small></button>
                {open === 'src' && <div className="sp-acc-b" role="region">
                    <p>{T('Học ở bất kỳ mục nào dưới đây đều tự cộng XP (100 XP = 1 cấp). Hạn mức tính theo ngày.', 'Studying in any section below adds XP automatically (100 XP = 1 level). Daily limits apply.')}</p>
                    {Object.keys(PASS_SOURCES).map(k => { const sc = PASS_SOURCES[k]; const u = Math.min(sc.daily, day[k] || 0); return (
                        <div key={k} className="sp-row"><span aria-hidden="true">{sc.icon}</span><div><b>{T(sc.vi, sc.en)}</b><small>{T(sc.rule, sc.ruleEn)}</small><div className="sp-mini"><i style={{ width: Math.round(u / sc.daily * 100) + '%' }} /></div></div><em>{u}/{sc.daily}</em></div>); })}
                </div>}
                <button type="button" aria-expanded={open === 'ttl'} onClick={() => toggle('ttl')}><span>{open === 'ttl' ? '▾' : '▸'} {T('Danh hiệu mùa', 'Season titles')}</span><small>{titles.length}</small></button>
                {open === 'ttl' && <div className="sp-acc-b" role="region">
                    <p>{T('Nhận khi mở quà cấp 100, hiện trong Hồ sơ.', 'Earned at level 100 and shown in your Profile.')}</p>
                    <div className="flex flex-wrap gap-2">{titles.length === 0 ? <span className="sp-muted">{T('Chưa có — đạt cấp 100 mùa này để nhận “' + se.title + '”.', 'None yet — reach level 100 this season to earn “' + se.title + '”.')}</span> : titles.map(t => <span key={t.id} className="sp-chip">{t.icon} {t.text}</span>)}</div>
                </div>}
            </div>
          </div>
          <div className="sp-col sp-right">
            <MissionsCard uid={uid} playSfx={playSfx} />
            <div className="sp-pages" role="tablist" aria-label={T('Trang quà', 'Prize pages')}>
                {Array.from({ length: PAGE }, (_, k) => (
                    <button key={k} type="button" role="tab" aria-selected={k === pg} className={'sp-pg ' + pageState(k) + (k === pg ? ' on' : '')} onClick={() => goPage(k)}>{k * PAGE + 1}–{k * PAGE + PAGE}{k === PAGE - 1 ? '+' : ''}</button>
                ))}
            </div>
            <div className="sp-strip" aria-label={T('Quà theo cấp', 'Prizes by level')}>
                {shown.map(l => { const r = rewardFor(l, se.finale); const st = stateOf(l);
                    return (<button key={l} type="button" className={'sp-card ' + st + ' t-' + r.type + (r.type === 'charm' ? ' c-' + r.item : '') + (r.type === 'finale' ? ' finale' : '') + (r.big ? ' big' : '')} onClick={st === 'ready' ? doClaim : undefined} title={r.label} aria-label={'Lv ' + l + ': ' + r.label}>
                        <span className="sp-n">{l}</span>
                        <span className="sp-ic" aria-hidden="true">{r.icon}</span>
                        <span className="sp-t">{r.type === 'finale' ? 'VÔ CỰC' : r.type === 'charm' ? 'x' + r.n : '+' + r.n}</span>
                        <span className="sp-s" aria-hidden="true">{st === 'done' ? '✔' : st === 'lock' ? '🔒' : '🎁'}</span>
                    </button>); })}
                {pg === PAGE - 1 && <button type="button" className={'sp-card over ' + (overN > 0 ? 'ready' : lv >= MAX_LEVEL ? 'done' : 'lock')} onClick={overN > 0 ? doOver : undefined} title={T('Mỗi cấp sau 100: 10–50 Linh Thạch/Danh Vọng', 'Each level after 100: 10–50 Spirit/Fame')}>
                    <span className="sp-n">100+</span><span className="sp-ic" aria-hidden="true">💎</span><span className="sp-t">{overN > 0 ? '×' + overN : '10–50'}</span><span className="sp-s" aria-hidden="true">{overN > 0 ? '🎁' : lv >= MAX_LEVEL ? '' : '🔒'}</span>
                </button>}
            </div>
          </div>
        </div>
    );
}

// Lỗi bất ngờ trong tab Thẻ chỉ làm hỏng riêng tab này (không sập cả app) và hiện chi tiết để báo lỗi chính xác.
class PassBoundary extends React.Component {
    constructor(p) { super(p); this.state = { err: null }; }
    static getDerivedStateFromError(err) { return { err }; }
    componentDidCatch(err) { try { console.warn('[TKBC] Thẻ Vô Cực lỗi:', err); } catch (e) {} }
    render() {
        if (!this.state.err) return this.props.children;
        const m = String((this.state.err && (this.state.err.message || this.state.err)) || '').slice(0, 220);
        return React.createElement('div', { className: 'sp', role: 'alert' },
            React.createElement('p', { className: 'sp-title' }, '⚠️ Không hiển thị được Thẻ Vô Cực'),
            React.createElement('p', { className: 'sp-sub', style: { marginTop: 6 } }, 'Dữ liệu của bạn vẫn an toàn. Bấm “Thử lại”; nếu vẫn lỗi hãy gửi dòng chi tiết bên dưới cho quản trị viên.'),
            React.createElement('code', { className: 'sp-code' }, m || 'không rõ'),
            React.createElement('button', { type: 'button', className: 'sp-claim on', style: { marginTop: 10 }, onClick: () => this.setState({ err: null }) }, 'Thử lại'));
    }
}
export function StudyPassTab(props) { return <PassBoundary><StudyPassInner {...props} /></PassBoundary>; }
