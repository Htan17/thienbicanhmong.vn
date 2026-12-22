import { T, useLang } from '../../lib/i18n.js';
import { TreeSvg, TREE_BOX } from './TreeSvg.jsx';
import { STAGES, PALETTES, LIGHT, view, levelOf, activePalette, DAILY_MIN_GP, DAILY_GP_CAP, WATER_GP, WATER_MAX, WATER_DAILY_CAP, SRS_PER_WATER, GP_PER_LEVEL } from './treeModel.js';
import { ambienceEnabled, setAmbienceEnabled, syncAmbience } from './treeAmbience.js';
import { getTree, subscribeTree, plantSeed, water, evolveTree, harvestTree, pickPalette } from './treeStore.js';
const { useState, useEffect, useRef } = React;

// 🌳 THẦN MỘC – Mầm Sinh Trưởng (tab trong Khu GAME). Cây phản ánh quá trình HỌC THẬT: điểm chỉ đến từ XP học tập (xem treeModel.js);
// đăng nhập/mở app không làm cây lớn. Hooks luôn đứng TRƯỚC `return` sớm (có test chặn, như StudyPassTab).

const pct = (r) => Math.round(Math.max(0, Math.min(1, r)) * 100) + '%';
const rangeLabel = (st) => (st.range[1] == null ? T('Sau ngày 30', 'After day 30') : T('Ngày ', 'Day ') + st.range[0] + '–' + st.range[1]);
const SOURCES = [
    { icon: '📝', vi: 'Quiz · Bí Tịch · Đạo Lộ', en: 'Quiz · Library · Path', w: { vi: '1 lượt xong = 1 💧', en: '1 run = 1 💧' } },
    { icon: '🧠', vi: 'Ôn flashcard · AI Sư Phụ', en: 'Flashcards · AI Master', w: { vi: SRS_PER_WATER + ' lượt = 1 💧', en: SRS_PER_WATER + ' reviews = 1 💧' } },
    { icon: '🎬', vi: 'Video lưu từ vựng', en: 'Video with saved words', w: { vi: '1 video = 1 💧', en: '1 video = 1 💧' } },
    { icon: '🃏', vi: 'Lật Thẻ Ghép Nghĩa', en: 'Match game', w: { vi: '1 ván = 1 💧', en: '1 game = 1 💧' } },
    { icon: '🔎', vi: 'Tra từ mới · 🦊 Fox Runner', en: 'New word lookup · 🦊 Fox Runner', w: { vi: 'chỉ có điểm', en: 'points only' } },
];

export function ThanMocTab({ user, playSfx }) {
    useLang();
    const uid = user && user.uid;
    const [tree, setTree] = useState(getTree);
    const [, tick] = useState(0);
    const [msg, setMsg] = useState(null);
    const [fx, setFx] = useState('');
    const [open, setOpen] = useState(false);
    const fxT = useRef(0);
    const sceneRef = useRef(null);
    const [bgm, setBgm] = useState(ambienceEnabled);   // 🎵 nhạc nền riêng của mục này (mặc định bật, nhớ lựa chọn)
    useEffect(() => {   // phát khi mục đang mở + bật + tab đang hiện; dọn sạch khi rời mục
        const sync = () => syncAmbience(bgm && !document.hidden);
        sync(); document.addEventListener('visibilitychange', sync);
        return () => { document.removeEventListener('visibilitychange', sync); syncAmbience(false); };
    }, [bgm]);
    // Tạm dừng mọi hiệu ứng khi cảnh cuộn ra khỏi màn hình hoặc tab bị ẩn (đỡ tốn pin/CPU); gắn class trực tiếp, không render lại.
    const hasTree = !!tree;
    useEffect(() => {
        const el = sceneRef.current; if (!el) return undefined;
        let vis = true; const apply = () => el.classList.toggle('tm-paused', !vis || document.hidden);
        const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { vis = es[es.length - 1].isIntersecting; apply(); }, { threshold: 0.01 }) : null;
        if (io) io.observe(el); document.addEventListener('visibilitychange', apply); apply();
        return () => { if (io) io.disconnect(); document.removeEventListener('visibilitychange', apply); };
    }, [hasTree]);
    useEffect(() => { setTree(getTree()); return subscribeTree((s) => setTree(s)); }, [uid]);
    useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t); }, []);   // qua nửa đêm giờ VN → vẽ lại phần "hôm nay"
    useEffect(() => () => clearTimeout(fxT.current), []);
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const flash = (k) => { setFx(k); clearTimeout(fxT.current); fxT.current = setTimeout(() => setFx(''), 1300); };

    const bgmBtn = <button type="button" className={'tm-chip tm-bgm' + (bgm ? ' on' : '')} aria-pressed={bgm} title={T('Nhạc nền Thần Mộc', 'Divine Tree ambience')} onClick={() => { const n = !bgm; setAmbienceEnabled(n); setBgm(n); }}>{bgm ? '🎵' : '🔇'} {T('Nhạc nền', 'Music')}: {bgm ? T('Bật', 'On') : T('Tắt', 'Off')}</button>;
    const motes = <div className="tm-motes" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--x': ((i * 37) % 100) + '%', '--d': (-(i * 1.7) % 13).toFixed(1) + 's', '--t': (9 + (i % 5) * 2) + 's', '--s': (3 + (i % 4)) + 'px' }} />)}</div>;
    if (!tree) {
        return (
            <div className="tm" role="tabpanel">
                <div className="tm-chips tm-chips-top">{bgmBtn}</div>
                <div className="tm-intro">
                    <div className="tm-scene tm-scene-intro"><div className="tm-scene-bg" aria-hidden="true" />{motes}<TreeSvg stage={1} light={2} ground="scene" label={T('Hạt giống Thần Mộc', 'Divine Tree seed')} /></div>
                    <div className="tm-intro-body">
                        <p className="tm-title">🌳 THẦN MỘC <span>{T('Mầm Sinh Trưởng', 'Seed of Growth')}</span></p>
                        <p className="tm-lead">{T('Một hạt giống linh khí đang chờ bạn. Hãy học mỗi ngày — cây sẽ lớn lên cùng hành trình tu luyện của bạn, từ hạt nhỏ thành Thần Mộc.', 'A seed of spirit energy awaits. Study each day and the tree grows with your journey, from a tiny seed into the Divine Tree.')}</p>
                        <ul className="tm-bullets">
                            <li>📚 {T('Hoàn thành nhiệm vụ học tập để tích lũy điểm sinh trưởng.', 'Finish study tasks to earn growth points.')}</li>
                            <li>🗓️ {T('Cây lớn qua 5 giai đoạn, cần cả số ngày học lẫn điểm.', 'The tree grows through 5 stages, needing both study days and points.')}</li>
                            <li>🚫 {T('Chỉ đăng nhập mỗi ngày thì cây KHÔNG tự lớn.', 'Merely logging in will NOT grow the tree.')}</li>
                        </ul>
                        <button type="button" className="tm-btn tm-btn-go" onClick={() => { plantSeed(); sfx('MAGIC'); flash('evolve'); setMsg({ ok: true, text: T('🌰 Bạn đã nhận hạt giống Thần Mộc! Hãy học để nuôi lớn nó.', '🌰 You received the Divine Tree seed! Study to nurture it.') }); }}>🌰 {T('NHẬN HẠT GIỐNG', 'RECEIVE THE SEED')}</button>
                    </div>
                </div>
            </div>
        );
    }

    const v = view(tree), st = v.stage, ev = v.evo, hv = v.harvest, L = v.light.level, pal = v.palette, s = v.s;
    const unlocked = levelOf(s.pts);
    const say = (ok, text) => setMsg({ ok, text });
    const doWater = () => { const r = water(); if (r.gain) { sfx('MAGIC'); flash('water'); say(true, '💧 +' + r.gain + ' ' + T('điểm sinh trưởng', 'growth points')); } else { sfx('ERROR'); say(false, T('Bình nước đang trống. Hoàn thành bài học để nhận nước.', 'Your can is empty. Finish a lesson to earn water.')); } };
    const doEvolve = () => { const r = evolveTree(); if (r.ok) { sfx('STAGEUP'); setTimeout(() => sfx('LEVELUP'), 220); flash('evolve'); const ns = STAGES[r.stage - 1]; say(true, '💎 ' + T('Tiến hóa thành ', 'Evolved into ') + T(ns.vi, ns.en) + '!'); } else { sfx('ERROR'); say(false, T('Chưa đủ điều kiện tiến hóa.', 'Evolution requirements not met yet.')); } };
    const doHarvest = () => {
        const r = harvestTree();
        if (r.ok) { sfx('PASS_CLAIM'); flash('harvest'); const g = r.got; say(true, '🎁 ' + [g.xp > 0 && '+' + g.xp + ' XP ' + T('Thẻ Vô Cực', 'Infinity Pass'), g.coins > 0 && '+' + g.coins + ' ' + T('xu', 'coins'), g.hints > 0 && '🍀 ×1', g.removes > 0 && '🕊 ×1'].filter(Boolean).join(' · ')); }
        else { sfx('ERROR'); say(false, hv.reason === 'stage' ? T('Cây chưa ra quả: hãy tiến hóa lên Chồi Non trước.', 'No fruit yet: evolve to Sprout first.') : hv.reason === 'taken' ? T('Hôm nay bạn đã thu hoạch rồi, ngày mai quay lại nhé.', 'Already harvested today. Come back tomorrow.') : T('Học đủ ' + DAILY_MIN_GP + ' điểm hôm nay để quả chín.', 'Earn ' + DAILY_MIN_GP + ' study points today to ripen the fruit.')); }
    };
    const rw = hv.reward;

    return (
        <div className="tm" role="tabpanel">
            <div className="tm-head">
                <div className="min-w-0">
                    <p className="tm-title">🌳 THẦN MỘC <span>{T('Mầm Sinh Trưởng', 'Seed of Growth')}</span></p>
                    <p className="tm-sub">{st.icon} {T(st.vi, st.en)} · {T('Cấp', 'Lv')} {v.level} · {s.n} {T('ngày sinh trưởng', 'growth days')} · {s.pts} {T('điểm', 'pts')}</p>
                </div>
                <div className="tm-chips">
                    {bgmBtn}
                    <span className={'tm-chip' + (L > 0 ? ' sun' : '')} title={T('Ánh sáng: chuỗi ngày học liên tiếp', 'Sunlight: consecutive study days')}>☀️ {T(v.light.def.vi, v.light.def.en)} ×{v.light.mult}</span>
                    <span className="tm-chip wat" title={T('Bình nước', 'Water can')}>💧 {s.water}/{WATER_MAX}</span>
                </div>
            </div>

            <div className="tm-grid">
                <div className="tm-left">
                    <div ref={sceneRef} className={'tm-scene tm-fx-' + fx} data-testid="tm-scene">
                        <div className="tm-scene-bg" aria-hidden="true" />{motes}
                        <TreeSvg stage={s.stage} palette={pal} light={L} ground="scene" label={T(st.vi, st.en) + ' · ' + T('Cấp', 'Lv') + ' ' + v.level} />
                        <div className="tm-flash" aria-hidden="true" />
                    </div>
                    <div className="tm-actions" role="group" aria-label={T('Hành động với cây', 'Tree actions')}>
                        <button type="button" className="tm-btn tm-btn-water" disabled={s.water < 1} onClick={doWater}>💧 {T('TƯỚI NƯỚC', 'WATER')}<small>{s.water < 1 ? T('hết nước', 'empty') : '+' + WATER_GP + ' ' + T('điểm', 'pts')}</small></button>
                        <button type="button" className={'tm-btn tm-btn-evo' + (ev.ready ? ' ready' : '')} disabled={!ev.ready} onClick={doEvolve}>💎 {T('TIẾN HÓA', 'EVOLVE')}<small>{!ev.next ? T('đã tối đa', 'maxed') : ev.ready ? T('lên ', 'to ') + T(ev.next.vi, ev.next.en) : T('chưa đủ', 'not yet')}</small></button>
                        <button type="button" className={'tm-btn tm-btn-har' + (hv.available ? ' ready' : '')} disabled={!hv.available} onClick={doHarvest}>🎁 {T('THU HOẠCH', 'HARVEST')}<small>{hv.available ? '+' + rw.xp + ' XP' : hv.reason === 'taken' ? T('đã nhận hôm nay', 'taken today') : hv.reason === 'stage' ? T('chưa ra quả', 'no fruit') : T('học để chín', 'study to ripen')}</small></button>
                    </div>
                    <p className="tm-msg" role="status" aria-live="polite" data-ok={msg && msg.ok ? '1' : '0'}>{msg ? msg.text : ' '}</p>
                </div>

                <div className="tm-side">
                    <div className="tm-card tm-today" data-testid="tm-today">
                        <div className="tm-row"><b>📅 {T('Hôm nay', 'Today')}</b><small>{v.today.gp}/{v.today.min} {T('điểm học', 'study pts')}</small></div>
                        <div className="tm-bar" role="progressbar" aria-valuemin={0} aria-valuemax={v.today.min} aria-valuenow={Math.min(v.today.gp, v.today.min)}><i style={{ width: pct(v.today.gp / v.today.min) }} /></div>
                        <p>{v.today.done ? '✅ ' + T('Hôm nay đã tính 1 ngày sinh trưởng.', 'Today counts as a growth day.') : T('Học thêm ' + (v.today.min - v.today.gp) + ' điểm để tính ngày sinh trưởng hôm nay.', 'Earn ' + (v.today.min - v.today.gp) + ' more points for today to count as a growth day.')}</p>
                        {v.today.capped && <p className="tm-warn">{T('Đã đạt trần ' + DAILY_GP_CAP + ' điểm hôm nay, mai học tiếp nhé.', 'Daily cap of ' + DAILY_GP_CAP + ' points reached — continue tomorrow.')}</p>}
                        <p className="tm-note">{T('Cây chỉ lớn khi bạn học thật. Đăng nhập hay mở app không tạo điểm nào.', 'The tree only grows when you really study. Logging in or opening the app earns nothing.')}</p>
                    </div>

                    <div className="tm-card" data-testid="tm-water">
                        <div className="tm-row"><b>💧 {T('Tưới nước', 'Watering')}</b><small>{s.water}/{WATER_MAX}</small></div>
                        <div className="tm-drops" aria-hidden="true">{Array.from({ length: WATER_MAX }, (_, i) => <i key={i} className={i < s.water ? 'on' : ''} />)}</div>
                        <p>{T('Hoàn thành bài học để nhận nước; mỗi giọt = +' + WATER_GP + ' điểm sinh trưởng.', 'Finish lessons to earn water; each drop = +' + WATER_GP + ' growth points.')} <span className="tm-dim">{T('Hôm nay nhận ' + (WATER_DAILY_CAP - v.waterLeftToday) + '/' + WATER_DAILY_CAP, 'Earned today ' + (WATER_DAILY_CAP - v.waterLeftToday) + '/' + WATER_DAILY_CAP)}</span></p>
                    </div>

                    <div className="tm-card" data-testid="tm-light">
                        <div className="tm-row"><b>☀️ {T('Ánh sáng', 'Sunlight')}</b><small>{v.light.streak} {T('ngày liên tiếp', 'day streak')}</small></div>
                        <div className="tm-pips" aria-hidden="true">{LIGHT.slice(1).map((x) => <i key={x.level} className={L >= x.level ? 'on' : ''}>×{x.mult}</i>)}</div>
                        <p>{v.light.next ? T('Học liên tiếp ' + v.light.next.min + ' ngày để đạt ' + v.light.next.vi + ' (×' + v.light.next.mult + ' điểm).', 'Study ' + v.light.next.min + ' days in a row to reach ' + v.light.next.en + ' (×' + v.light.next.mult + ' points).') : T('Ánh sáng đã đạt mức cao nhất!', 'Sunlight is at its highest!')} <span className="tm-dim">{T('Bỏ lỡ 1 ngày học thì ánh sáng tắt.', 'Missing a study day dims the light.')}</span></p>
                    </div>

                    <div className="tm-card" data-testid="tm-evo">
                        <div className="tm-row"><b>💎 {T('Tiến hóa', 'Evolution')}</b><small>{ev.next ? T('→ ', '→ ') + T(ev.next.vi, ev.next.en) : T('Tối đa', 'Max')}</small></div>
                        {ev.next ? (<>
                            <div className="tm-req"><span>{T('Ngày sinh trưởng', 'Growth days')}</span><em>{Math.min(ev.days.have, ev.days.need)}/{ev.days.need}</em></div>
                            <div className="tm-bar"><i style={{ width: pct(ev.days.ratio) }} /></div>
                            <div className="tm-req"><span>{T('Điểm sinh trưởng', 'Growth points')}</span><em>{Math.min(ev.pts.have, ev.pts.need)}/{ev.pts.need}</em></div>
                            <div className="tm-bar"><i style={{ width: pct(ev.pts.ratio) }} /></div>
                            <p className={ev.ready ? 'tm-ok' : ''}>{ev.ready ? '✨ ' + T('Đủ điều kiện! Bấm TIẾN HÓA.', 'Requirements met! Press EVOLVE.') : T('Cần đủ CẢ hai điều kiện: số ngày học và điểm.', 'Both requirements must be met: study days and points.')}</p>
                        </>) : <p className="tm-ok">🌟 {T('Thần Mộc đã đạt hình thái cuối cùng.', 'The Divine Tree has reached its final form.')}</p>}
                    </div>

                    <div className="tm-card" data-testid="tm-leaf">
                        <div className="tm-row"><b>🍃 {T('Lá ánh kim', 'Golden leaves')}</b><small>{T('Cấp', 'Lv')} {v.level}</small></div>
                        <div className="tm-pals" role="group" aria-label={T('Chọn màu lá', 'Pick leaf colour')}>
                            {PALETTES.map((p) => { const ok = p.level <= unlocked, on = ok && p.id === pal.id; const bg = 'linear-gradient(135deg,' + p.colors.join(',') + ')';
                                return (<button key={p.id} type="button" disabled={!ok} className={'tm-pal' + (on ? ' on' : '') + (ok ? '' : ' lock')} aria-pressed={on} title={T(p.vi, p.en) + (ok ? '' : ' · ' + T('mở ở cấp ', 'unlocks at Lv ') + p.level)}
                                    onClick={() => { pickPalette(p.id); sfx('CLICK'); }}><i style={{ background: bg }} aria-hidden="true" /><span>{ok ? T(p.vi, p.en) : '🔒 ' + T('Cấp ', 'Lv ') + p.level}</span></button>); })}
                        </div>
                        <p className="tm-dim">{T('Mỗi ' + GP_PER_LEVEL + ' điểm sinh trưởng = 1 cấp, mở thêm một màu lá.', 'Every ' + GP_PER_LEVEL + ' growth points = 1 level and unlocks a leaf colour.')}</p>
                    </div>

                    <div className="tm-card" data-testid="tm-harvest">
                        <div className="tm-row"><b>🎁 {T('Thu hoạch', 'Harvest')}</b><small>{s.harvests} {T('lần', 'times')}</small></div>
                        {rw ? <p className="tm-rw"><span>⭐ +{rw.xp} XP {T('Thẻ Vô Cực', 'Pass')}</span><span>💰 +{rw.coins} {T('xu', 'coins')}</span>{rw.charm && <span>{rw.charm === 'hints' ? '🍀 ' + T('Bùa May Mắn', 'Lucky Charm') : '🕊 ' + T('Bùa Tha Lỗi', 'Mercy Charm')}</span>}</p> : <p>{T('Cây chưa ra quả. Tiến hóa lên Chồi Non để bắt đầu thu hoạch.', 'No fruit yet. Evolve to Sprout to start harvesting.')}</p>}
                        <p className="tm-dim">{T('Mỗi ngày 1 lần, sau khi ngày đó đã học đủ ' + DAILY_MIN_GP + ' điểm.', 'Once a day, after earning ' + DAILY_MIN_GP + ' study points that day.')}</p>
                    </div>
                </div>
            </div>

            <div className="tm-card tm-src">
                <button type="button" className="tm-src-h" aria-expanded={open} onClick={() => { setOpen((o) => !o); sfx('TAB'); }}><b>📚 {T('Điểm sinh trưởng đến từ đâu?', 'Where do growth points come from?')}</b><span aria-hidden="true">{open ? '▲' : '▼'}</span></button>
                {open && (<div className="tm-src-b">
                    <p>{T('Điểm sinh trưởng = XP học tập bạn nhận được (nhân hệ số ☀️ Ánh sáng), tối đa ' + DAILY_GP_CAP + ' điểm/ngày. Nhận thưởng nhiệm vụ và thu hoạch không tính để khỏi cộng trùng.', 'Growth points = the study XP you earn (× ☀️ sunlight), up to ' + DAILY_GP_CAP + ' per day. Claiming missions and harvesting do not count, to avoid double counting.')}</p>
                    <ul>{SOURCES.map((x, i) => <li key={i}><span aria-hidden="true">{x.icon}</span><b>{T(x.vi, x.en)}</b><em>{T(x.w.vi, x.w.en)}</em></li>)}</ul>
                </div>)}
            </div>

            <div className="tm-tlwrap" data-testid="tm-timeline">
                <div className="tm-tlhead"><p className="tm-tltitle">🌱 {T('Lịch Trình Phát Triển Cây Thần Kỳ', 'Growth Timeline of the Magic Tree')}</p><p className="tm-sub">{T('Từ một mầm nhỏ… vươn mình thành cây thần, lan tỏa ánh sáng và sức mạnh vô tận!', 'From a tiny sprout… it rises into a divine tree, spreading boundless light and power!')}</p></div>
                <ol className="tm-tl">
                    {STAGES.map((x) => { const state = x.id < s.stage ? 'done' : x.id === s.stage ? 'cur' : 'lock';
                        return (<li key={x.id} className={'tm-st ' + state} aria-current={state === 'cur' ? 'step' : undefined}>
                            <div className="tm-st-art"><TreeSvg stage={x.id} palette={pal} light={x.id === s.stage ? L : 0} box={TREE_BOX[x.id]} animate={false} label={T(x.vi, x.en)} /></div>
                            <p className="tm-st-name">{x.id}. {T(x.vi, x.en)}</p>
                            <p className="tm-st-days">({rangeLabel(x)})</p>
                            <p className="tm-st-form">{T(x.form.vi, x.form.en)}</p>
                            <p className="tm-st-note">{T(x.note.vi, x.note.en)}</p>
                            <p className="tm-st-req">{x.id === 1 ? T('Khởi đầu', 'Start') : '≥ ' + x.days + ' ' + T('ngày', 'days') + ' · ≥ ' + x.pts + ' ' + T('điểm', 'pts')}</p>
                            <span className="tm-st-tag">{state === 'done' ? '✓ ' + T('Đã đạt', 'Reached') : state === 'cur' ? '● ' + T('Hiện tại', 'Current') : '🔒 ' + T('Chưa mở', 'Locked')}</span>
                        </li>); })}
                </ol>
                <p className="tm-foot">🌟 {T('Hành trình trưởng thành – Khởi nguồn từ niềm tin của bạn!', 'The journey of growth — it begins with your belief!')}</p>
            </div>
        </div>
    );
}
