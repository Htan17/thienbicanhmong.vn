import { T, useLang } from '../../lib/i18n.js';
import { NOTIF_GROUPS, ACCENTS, FONT_SCALES, listTimezones, deviceTz } from './prefsModel.js';
import { SOUND_KEYS, SOUND_LABELS } from './soundCatalog.js';
import { UI_KEYS } from '../../lib/audioPrefs.js';
import { SRS } from '../../lib/srs.js';
import { runDiagnostics, reportText } from '../../lib/diagnostics.js';
import { pushSupport, permissionState, PUSH_REASON_VI, deviceOn } from '../notifications/fcmService.js';
import { firestore } from '../../config/firebase.js';
import { buildExport, serialize, exportFileName, downloadText } from './dataExport.js';

const { useState } = React;

// ---------- Biểu tượng (SVG nội tuyến, không phụ thuộc thư viện) ----------
const PATHS = {
    bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    palette: ['M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-2a2 2 0 0 0-1 3.7c.6.5.5 2.3-3 2.3z', 'M7.5 11.5h.01', 'M10.5 7.5h.01', 'M15.5 8h.01'],
    target: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
    sound: ['M11 5 6 9H2v6h4l5 4V5z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M19 5a9 9 0 0 1 0 14'],
    shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'm9 12 2 2 4-4'],
    chevron: ['m9 18 6-6-6-6'],
    download: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
    pulse: ['M3 12h4l3-8 4 16 3-8h4'],
    back: ['m15 18-6-6 6-6'],
};
const Icon = ({ n, size = 22 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[n].map((d, i) => <path key={i} d={d} />)}</svg>;

// ---------- Thành phần dùng chung ----------
const Soon = () => <span className="ml-2 align-middle text-[8px] font-black uppercase tracking-wide border border-amber-700 text-amber-400 px-1.5 py-0.5">{T('Lưu sẵn · chưa áp dụng', 'Saved · not active yet')}</span>;
function Switch({ on, onChange, label, desc, disabled, soon }) {
    return <button role="switch" aria-checked={!!on} disabled={disabled} onClick={() => onChange(!on)} className={'w-full flex items-center gap-3 text-left p-3 min-h-[56px] border border-zinc-800 bg-black/40 disabled:opacity-40 ' + (disabled ? '' : 'hover:border-zinc-600')}>
        <span className="min-w-0 flex-1"><span className="block text-xs font-black text-white">{label}{soon && <Soon />}</span>{desc && <span className="block text-[10px] text-zinc-500 mt-0.5">{desc}</span>}</span>
        <span className={'shrink-0 w-11 h-6 rounded-full border relative transition-colors ' + (on ? 'bg-emerald-600 border-emerald-400' : 'bg-zinc-800 border-zinc-600')}><span className={'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ' + (on ? 'left-6' : 'left-1')} /></span>
    </button>;
}
const Block = ({ title, children, hint }) => <section className="space-y-2"><h3 className="text-[10px] font-black text-yellow-500 uppercase tracking-widest">{title}</h3>{hint && <p className="text-[10px] text-zinc-500 leading-relaxed">{hint}</p>}{children}</section>;
const Seg = ({ value, options, onChange, cols }) => <div className={'grid gap-1 ' + (cols || 'grid-cols-' + options.length)} role="radiogroup">{options.map(([v, lb, ds]) => <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={'p-2 border text-left min-h-[44px] ' + (value === v ? 'border-emerald-500 bg-emerald-900/20' : 'border-zinc-700 bg-black/40 hover:border-zinc-500')}><span className="block text-[11px] font-black text-white">{lb}</span>{ds && <span className="block text-[9px] text-zinc-500 mt-0.5 leading-snug">{ds}</span>}</button>)}</div>;
const field = 'w-full bg-zinc-900 border border-zinc-700 p-2.5 text-xs text-white outline-none focus:border-emerald-500 min-h-[44px]';

// ---------- 1. Thông báo ----------
function NotificationsSection({ p }) {
    const { notif: n, patchNotif, resetNotif } = p;
    const perm = permissionState(); const sup = pushSupport();
    const [pushBusy, setPushBusy] = useState(false); const [pushMsg, setPushMsg] = useState(null);
    const togglePush = async (v) => { setPushBusy(true); setPushMsg(v ? { ok: true, t: T('Đang bật… nếu trình duyệt hỏi, chọn Cho phép.', 'Turning on… choose Allow if asked.') } : null); const r = await p.setPush(v).catch((e) => ({ ok: false, reason: 'error', message: String((e && e.message) || e).slice(0, 140) })); setPushBusy(false); setPushMsg(r.ok ? { ok: true, t: v ? T('Đã bật thông báo đẩy cho thiết bị này.', 'Push enabled on this device.') : T('Đã tắt và thu hồi thiết bị này.', 'Push disabled and this device removed.') } : { ok: false, t: (PUSH_REASON_VI[r.reason] || PUSH_REASON_VI.error) + (r.message ? ' (' + r.message + ')' : '') }); };
    const permTxt = { granted: [T('Trình duyệt đã cho phép', 'Browser permission granted'), 'text-emerald-400'], denied: [T('Trình duyệt đang CHẶN thông báo (mở cài đặt trang web để bật lại)', 'Browser is BLOCKING notifications (re-enable in site settings)'), 'text-red-400'], default: [T('Chưa xin quyền thông báo', 'Permission not requested yet'), 'text-yellow-400'], unsupported: [T('Trình duyệt này không hỗ trợ thông báo đẩy', 'This browser does not support push'), 'text-zinc-400'] }[perm];
    const tzs = listTimezones(); const tz = n.quiet.tz || deviceTz(); const days = [T('CN', 'Su'), 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const off = !n.enabled;
    return <div className="space-y-5">
        <div className="hidden border border-zinc-800 bg-black/40 p-3 space-y-1"><p className="text-[10px] font-black uppercase text-zinc-400">{T('Trạng thái quyền của trình duyệt', 'Browser permission')}</p><p className={'text-xs font-black ' + permTxt[1]}>{permTxt[0]}</p>
            <p className="text-[10px] text-zinc-500 leading-relaxed hidden">{T('Thông báo đẩy cần: quyền của trình duyệt (chỉ xin khi bạn bật công tắc "Thông báo đẩy") và Cloud Functions REV13 đã deploy. Thiết lập lưu theo tài khoản, đồng bộ mọi thiết bị; mỗi thiết bị bật riêng.', 'Push needs browser permission (asked only when you turn the "Push notifications" switch on) and the deployed REV13 Cloud Functions. Settings sync across devices; each device opts in separately.')}</p>
            {false && <p className="text-[10px] text-amber-400">{PUSH_REASON_VI[sup.reason]}</p>}</div>
        <Block title={T('Công tắc chung', 'Master switches')}>
            <Switch on={n.enabled} onChange={v => patchNotif({ enabled: v })} label={T('Bật thông báo', 'Enable notifications')} desc={T('Tắt = không nhận bất kỳ thông báo nào.', 'Off = no notifications at all.')} />
            <Switch on={n.inApp} disabled={off} onChange={v => patchNotif({ inApp: v })} label={T('Thông báo trong ứng dụng', 'In-app notifications')} />
            <Switch on={deviceOn(n.push)} disabled={off || pushBusy} onChange={togglePush} label={T('Thông báo đẩy ra thiết bị', 'Push notifications')} desc={T('Nhận thông báo cả khi đã đóng app (iPhone cần thêm app ra màn hình chính).', 'Get notified even when the app is closed (iPhone: add to Home Screen first).')} />
            {pushMsg && <p role="status" className={'text-[11px] ' + (pushMsg.ok ? 'text-emerald-300' : 'text-orange-300')}>{pushMsg.t}</p>}
        </Block>
        <Block title={T('Cách gửi', 'Delivery')}>
            <Seg value={n.mode} onChange={v => patchNotif({ mode: v })} cols="grid-cols-1" options={[['smart', T('Thông minh (khuyên dùng)', 'Smart (recommended)'), T('Tin nhắn gửi ngay; lượt thích/theo dõi được gom nhóm; bảng xếp hạng chỉ khi đáng chú ý.', 'Messages instantly; likes/follows grouped; ranking only when notable.')], ['instant', T('Ngay lập tức', 'Instant'), T('Mọi thông báo gửi ngay khi có sự kiện.', 'Everything is sent as it happens.')], ['digest', T('Tổng hợp', 'Digest'), T('Gom hoạt động cộng đồng thành bản tóm tắt; tin nhắn vẫn gửi ngay.', 'Community activity batched into a summary; messages still instant.')]]} />
        </Block>
        <Block title={T('Nhóm thông báo', 'Categories')}>
            {NOTIF_GROUPS.map(g => <Switch key={g.id} on={n.groups[g.id]} disabled={off} onChange={v => patchNotif({ groups: { [g.id]: v } })} label={g.icon + ' ' + T(g.vi, g.en)} desc={T(g.dvi, g.den)} />)}
        </Block>
        <Block title={T('Khung giờ nhận', 'Receiving hours')} hint={T('Thông báo ngoài khung giờ (hoặc khi Không làm phiền) sẽ được giữ lại và gửi khi tới giờ. Tin nhắn luôn được lưu trong ứng dụng.', 'Notifications outside the window (or in Do Not Disturb) are held and delivered later. Messages are always kept in the app.')}>
            <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-black text-zinc-400 uppercase">{T('Từ giờ', 'From')}<input type="time" value={n.quiet.start} onChange={e => e.target.value && patchNotif({ quiet: { start: e.target.value } })} className={field + ' mt-1'} /></label>
                <label className="text-[10px] font-black text-zinc-400 uppercase">{T('Đến giờ', 'To')}<input type="time" value={n.quiet.end} onChange={e => e.target.value && patchNotif({ quiet: { end: e.target.value } })} className={field + ' mt-1'} /></label>
            </div>
            <label className="block text-[10px] font-black text-zinc-400 uppercase">{T('Múi giờ', 'Time zone')}<select value={tz} onChange={e => patchNotif({ quiet: { tz: e.target.value } })} className={field + ' mt-1'}>{(tzs.includes(tz) ? tzs : [tz, ...tzs]).map(z => <option key={z} value={z}>{z}</option>)}</select></label>
            <Switch on={n.quiet.dnd} disabled={off} onChange={v => patchNotif({ quiet: { dnd: v } })} label={T('Không làm phiền', 'Do not disturb')} desc={T('Tạm giữ mọi thông báo đẩy cho đến khi tắt.', 'Hold all push notifications until turned off.')} />
            <div><p className="text-[10px] font-black text-zinc-400 uppercase mb-1">{T('Ngày nghỉ thông báo', 'Rest days')}</p><div className="grid grid-cols-7 gap-1">{days.map((d, i) => { const on = n.quiet.restDays.includes(i); return <button key={i} aria-pressed={on} onClick={() => patchNotif({ quiet: { restDays: on ? n.quiet.restDays.filter(x => x !== i) : [...n.quiet.restDays, i] } })} className={'min-h-[44px] text-[11px] font-black border ' + (on ? 'bg-emerald-700 text-white border-emerald-400' : 'bg-zinc-900 text-zinc-400 border-zinc-700')}>{d}</button>; })}</div></div>
        </Block>
        <button onClick={() => { if (window.confirm(T('Đặt lại toàn bộ cài đặt thông báo về mặc định?', 'Reset all notification settings to defaults?'))) resetNotif(); }} className="w-full min-h-[44px] text-[10px] font-black uppercase border border-zinc-700 text-zinc-400 hover:text-white">{T('Đặt lại mặc định', 'Reset to defaults')}</button>
        <p className="text-[10px] text-zinc-500 text-center">{T('Phát triển bởi DTX Studio', 'Developed by DTX Studio')}</p>
    </div>;
}

// ---------- 2. Giao diện ----------
function AppearanceSection({ theme, p }) {
    const [palette, setPalette] = useState(window.__palette === 'classic' ? 'classic' : 'calm');
    const { uiMode, themeMode, setUiModeAction, setThemeAction } = theme; const { personal, patchPersonal } = p; const ui = personal.ui;
    return <div className="space-y-5">
        <Block title={T('Phong cách', 'Style')} hint={T('"Học tập" đổi thuật ngữ tu tiên sang cách gọi phổ thông.', '"Study" replaces cultivation terms with plain wording.')}>
            <Seg value={uiMode} onChange={setUiModeAction} options={[['thienkieu', '🏯 ' + T('Bí Tịch', 'Cultivation'), T('Phong cách tu tiên', 'Xianxia style')], ['study', '📘 ' + T('Học tập', 'Study'), T('Màu cơ bản, thuật ngữ học đường', 'Plain colors and wording')]]} />
        </Block>
        <Block title={T('Sáng / Tối', 'Light / Dark')}>
            <Seg value={themeMode} onChange={setThemeAction} options={[['dark', '🌙 ' + T('Tối', 'Dark')], ['light', '☀️ ' + T('Sáng', 'Light')], ['auto', '🖥️ ' + T('Tự động', 'Auto')]]} />
        </Block>
        <Block title={T('Bảng màu', 'Color palette')} hint={T('"Dịu mắt": tông xanh xám, độ bão hoà thấp, không dùng đen/trắng thuần. Lưu riêng trên thiết bị này.', '"Calm": muted blue-grey tones, low saturation, no pure black or white. Saved on this device only.')}>
            <Seg value={palette} onChange={v => { window.__applyPalette(v); setPalette(v); }} options={[['calm', '🌫️ ' + T('Dịu mắt', 'Calm')], ['classic', '🌑 ' + T('Cổ điển (đen–vàng)', 'Classic (black & gold)')]]} />
        </Block>
        <Block title={T('Màu nhấn', 'Accent color')} hint={T('Đổi màu chủ đạo (vàng kim) của nút, tiêu đề và viền. Một số hình minh hoạ và màu riêng của từng trò chơi giữ nguyên.', 'Changes the main (gold) color of buttons, titles and borders. Some illustrations and game-specific colors stay as they are.')}>
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={T('Màu nhấn', 'Accent color')}>{ACCENTS.map(([id, vi, en, hex]) => <button key={id} role="radio" aria-checked={ui.accent === id} onClick={() => patchPersonal({ ui: { accent: id } })} className={'flex flex-col items-center gap-1.5 py-2 min-h-[64px] border ' + (ui.accent === id ? 'border-white bg-zinc-800' : 'border-zinc-700 bg-black/40 hover:border-zinc-500')}><span className="w-7 h-7 rounded-full border border-white/30" style={{ background: hex }} aria-hidden="true" /><span className="text-[9px] font-black text-zinc-200 leading-tight text-center">{T(vi, en)}</span></button>)}</div>
        </Block>
        <Block title={T('Cỡ chữ', 'Text size')} hint={T('Phóng to hoặc thu nhỏ chữ toàn ứng dụng. Chọn lớn hơn nếu chữ nhỏ khó đọc trên điện thoại.', 'Scales text across the app. Pick larger if small text is hard to read on a phone.')}>
            <Seg value={ui.fontScale} onChange={v => patchPersonal({ ui: { fontScale: v } })} options={FONT_SCALES.map(v => [v, v + '%', v === 100 ? T('Mặc định', 'Default') : v < 100 ? T('Nhỏ', 'Small') : v === 115 ? T('Lớn', 'Large') : T('Rất lớn', 'Extra large')])} />
            <p className="border border-zinc-800 bg-black/40 p-3 text-xs text-zinc-300 leading-relaxed">{T('Xem trước: Ôn thẻ từ vựng mỗi ngày giúp bạn nhớ lâu hơn.', 'Preview: Reviewing flashcards daily helps you remember longer.')}</p>
        </Block>
        <button onClick={() => patchPersonal({ ui: { accent: 'gold', fontScale: 100 } })} disabled={ui.accent === 'gold' && ui.fontScale === 100} className="w-full min-h-[44px] text-[10px] font-black uppercase border border-zinc-700 text-zinc-400 hover:text-white disabled:opacity-40">{T('Đặt lại màu và cỡ chữ', 'Reset color and text size')}</button>
        <p className="text-[10px] text-zinc-500 leading-relaxed">{T('Chế độ sáng/tối và phong cách được lưu theo tài khoản; màu nhấn và cỡ chữ được lưu theo tài khoản và đồng bộ mọi thiết bị.', 'Theme and style are saved to your account; accent color and text size sync across your devices.')}</p>
    </div>;
}

// ---------- 3. Trải nghiệm học tập ----------
function LearningSection({ p }) {
    const { personal, patchPersonal } = p; const l = personal.learning;
    const goals = [10, 15, 20, 30, 45, 60, 90, 120], sess = [5, 10, 15, 20, 30, 45, 60];
    const opt = (list, cur) => (list.includes(cur) ? list : [...list, cur].sort((a, b) => a - b)).map(v => <option key={v} value={v}>{v} {T('phút', 'min')}</option>);
    let today = null; try { if (SRS.ready()) today = SRS.stats(); } catch (e) {}
    const mins = today ? Math.round((today.today.secs || 0) / 60) : null, pctGoal = mins == null ? 0 : Math.min(100, Math.round(mins / l.dailyGoalMin * 100));
    return <div className="space-y-5">
        <div className="border border-emerald-900/70 bg-emerald-950/20 p-3 space-y-2" role="group" aria-label={T('Tiến độ hôm nay', 'Today\'s progress')}>
            <p className="text-[10px] font-black text-emerald-300 uppercase">{T('Hôm nay', 'Today')}</p>
            {today ? <>
                <div className="flex justify-between text-[11px] text-zinc-300"><span>{T('Thời gian ôn thẻ', 'Flashcard study time')}</span><span className="font-black">{mins}/{l.dailyGoalMin} {T('phút', 'min')}</span></div>
                <div className="h-2 bg-zinc-800" role="progressbar" aria-valuenow={pctGoal} aria-valuemin={0} aria-valuemax={100} aria-label={T('Tiến độ mục tiêu ngày', 'Daily goal progress')}><div style={{ width: pctGoal + '%' }} className={'h-full transition-all ' + (pctGoal >= 100 ? 'bg-emerald-400' : 'bg-yellow-500')} /></div>
                <p className="text-[10px] text-zinc-400">{pctGoal >= 100 ? '🎉 ' + T('Bạn đã đạt mục tiêu hôm nay!', 'Daily goal reached!') : T('Còn ' + Math.max(0, l.dailyGoalMin - mins) + ' phút nữa là đạt mục tiêu.', Math.max(0, l.dailyGoalMin - mins) + ' min to go.')} · 🔥 {T('Chuỗi', 'Streak')}: {today.streak} {T('ngày', 'days')} · {today.today.reviews || 0} {T('thẻ đã ôn', 'cards reviewed')}</p></> : <p className="text-[11px] text-zinc-500">{T('Mở AI Sư Phụ một lần để tải kho thẻ, tiến độ sẽ hiện ở đây.', 'Open AI Sư Phụ once to load your cards; progress will show here.')}</p>}
        </div>
        <p className="text-[10px] text-amber-400 leading-relaxed border border-amber-900/60 bg-amber-950/20 p-2">{T('Tiến độ tính từ thời gian ôn thẻ trong AI Sư Phụ. Nhắc học sẽ được gửi khi hệ thống thông báo đẩy REV13 được bật (cần cấu hình FCM).', 'Progress counts flashcard study time in AI Sư Phụ. Reminders are sent once REV13 push notifications are enabled (FCM setup required).')}</p>
        <Block title={T('Mục tiêu', 'Goals')}>
            <label className="block text-[10px] font-black text-zinc-400 uppercase">{T('Mục tiêu học mỗi ngày', 'Daily goal')}<select value={l.dailyGoalMin} onChange={e => patchPersonal({ learning: { dailyGoalMin: Number(e.target.value) } })} className={field + ' mt-1'}>{opt(goals, l.dailyGoalMin)}</select></label>
            <label className="block text-[10px] font-black text-zinc-400 uppercase">{T('Thời lượng mỗi buổi mong muốn', 'Preferred session length')}<select value={l.sessionMin} onChange={e => patchPersonal({ learning: { sessionMin: Number(e.target.value) } })} className={field + ' mt-1'}>{opt(sess, l.sessionMin)}</select></label>
        </Block>
        <Block title={T('Nhắc học', 'Reminders')}>
            <Switch on={l.reminder} onChange={v => patchPersonal({ learning: { reminder: v } })} label={T('Nhắc học mỗi ngày', 'Daily study reminder')} soon />
            <label className="block text-[10px] font-black text-zinc-400 uppercase">{T('Giờ nhắc', 'Reminder time')}<input type="time" value={l.reminderTime} disabled={!l.reminder} onChange={e => e.target.value && patchPersonal({ learning: { reminderTime: e.target.value } })} className={field + ' mt-1 disabled:opacity-40'} /></label>
            <Switch on={l.streakReminder} onChange={v => patchPersonal({ learning: { streakReminder: v } })} label={T('Nhắc giữ chuỗi ngày học', 'Streak reminder')} desc={T('Chỉ nhắc khi hôm nay bạn chưa học.', 'Only if you have not studied today.')} soon />
        </Block>
    </div>;
}

// ---------- 4. Âm thanh & hiệu ứng ----------
function SoundSection({ audio, p }) {
    const { sfxOn, uiOn, sfxVol, toggleSfx, toggleUi, setSfxVol } = audio; const { personal, patchPersonal } = p;
    const vol = (v, set, off) => <input type="range" min="0" max="1" step="0.05" value={v} disabled={off} onChange={e => set(Number(e.target.value))} aria-label={T('Âm lượng', 'Volume')} className="w-full disabled:opacity-40 min-h-[32px]" />;
    return <div className="space-y-5">
        <Block title={T('Âm thanh', 'Sound')}>
            <Switch on={sfxOn} onChange={() => toggleSfx()} label={'🔊 ' + T('Hiệu ứng trò chơi', 'Game effects')} desc={T('Đúng/sai, thưởng, lên cấp, combo…', 'Right/wrong, rewards, level-ups…')} />{vol(sfxVol, setSfxVol, !sfxOn)}
            <Switch on={uiOn && sfxOn} disabled={!sfxOn} onChange={() => toggleUi()} label={'🖱️ ' + T('Âm giao diện', 'Interface sounds')} desc={T('Chạm nút, chuyển trang, mở/đóng bảng.', 'Taps, page changes, panels.')} />
        </Block>
        <Block title={T('Thư viện âm thanh', 'Sound library') + ' (' + SOUND_KEYS.length + ')'} hint={sfxOn ? T('Bấm để nghe thử. Âm giao diện phát tự động khi bạn chạm, gõ, mở/đóng bảng…; âm trò chơi phát khi đúng/sai, nhận thưởng, lên cấp… Bộ âm thanh đang dùng (Cửa Hàng) sẽ đổi giọng các âm này.', 'Tap to preview. Interface sounds play automatically on taps, typing, panels…; game sounds on right/wrong answers, rewards, level-ups… The active sound pack (Shop) changes their timbre.') : T('Đang TẮT hiệu ứng trò chơi nên nghe thử sẽ im lặng. Hãy bật "Hiệu ứng trò chơi" ở trên.', 'Game effects are OFF so previews are silent. Turn on "Game effects" above.')}>
            {[[T('Âm giao diện', 'Interface'), (k) => UI_KEYS.has(k)], [T('Âm trò chơi & phần thưởng', 'Game & rewards'), (k) => !UI_KEYS.has(k)]].map(([gl, test]) => <div key={gl} className="space-y-1.5"><p className="text-[10px] font-black text-zinc-400 uppercase">{gl}</p>
                <div className="grid grid-cols-2 gap-1.5">{SOUND_KEYS.filter(test).map(k => <button key={k} data-sfx="off" onClick={() => { try { window.__synthSfx && window.__synthSfx(k); } catch (e) {} }} aria-label={T('Nghe thử: ', 'Preview: ') + SOUND_LABELS[k]} className="flex items-center gap-2 min-h-[44px] px-2.5 text-left border border-zinc-700 bg-black/40 hover:border-emerald-500"><span className="text-emerald-400 text-xs" aria-hidden="true">▶</span><span className="text-[11px] font-black text-zinc-200 leading-tight">{SOUND_LABELS[k]}</span></button>)}</div></div>)}
        </Block>
        <Block title={T('Hiệu ứng chuyển động', 'Motion')}>
            <Switch on={personal.ui.reduceMotion} onChange={v => patchPersonal({ ui: { reduceMotion: v } })} label={T('Giảm hiệu ứng chuyển động', 'Reduce motion')} desc={T('Tắt hoạt ảnh trượt/nảy; hữu ích cho máy yếu hoặc dễ chóng mặt.', 'Turns off sliding/bouncing animations; helps low-end devices or motion sensitivity.')} />
        </Block>
        <p className="text-[10px] text-zinc-500">{T('Âm thanh lưu trên thiết bị này. Nhạc nền tải lên và bộ âm thanh vẫn ở mục Âm Thanh & Nhạc trên thanh menu.', 'Sound settings are stored on this device. Custom music and sound packs remain in the menu\'s Sound & Music panel.')}</p>
    </div>;
}

// ---------- 5. Quyền riêng tư ----------
function PrivacySection({ p }) {
    const { personal, patchPersonal } = p; const v = personal.privacy;
    return <div className="space-y-5">
        <Block title={T('Hồ sơ & cộng đồng', 'Profile & community')} hint={T('Các lựa chọn này được lưu theo tài khoản và áp dụng với người khác ngay khi họ xem.', 'These choices are saved to your account and apply as soon as others look.')}>
            <Switch on={v.showStats} onChange={x => patchPersonal({ privacy: { showStats: x } })} label={T('Hiện thống kê trên hồ sơ', 'Show stats on my profile')} desc={T('Bài đăng · lượt thích · người theo dõi. Tắt: người khác thấy "đã ẩn".', 'Posts · likes · followers. Off: others see "hidden".')} />
            <Switch on={v.showActivity} onChange={x => patchPersonal({ privacy: { showActivity: x } })} label={T('Hiện tên tôi trong danh sách người thích', 'Show my name in "who liked" lists')} desc={T('Tắt: khi tôi thích bài của ai, họ chỉ thấy "Người dùng ẩn danh".', 'Off: when I like someone\'s post they only see "Anonymous user".')} />
            <Switch on={v.allowFollow} onChange={x => patchPersonal({ privacy: { allowFollow: x } })} label={T('Cho phép người khác theo dõi tôi', 'Allow others to follow me')} desc={T('Tắt: không ai theo dõi mới được. Người đã theo dõi trước đó vẫn giữ.', 'Off: no new followers. Existing followers stay.')} />
        </Block>
        <p className="text-[10px] text-zinc-500 leading-relaxed">{T('Lưu ý: ẩn thống kê là ẩn trên giao diện hồ sơ; bài đăng công khai trong Cộng đồng vẫn hiển thị bình thường vì bạn đã chủ động đăng. Quản trị viên vẫn thấy tên để xử lý báo cáo. Ứng dụng chưa có trạng thái trực tuyến nên không có tuỳ chọn đó.', 'Note: hiding stats hides them in the profile UI; posts you chose to share in Community stay visible. Admins still see names to handle reports. The app has no online-status feature, so there is no option for it.')}</p>
    </div>;
}

// ---------- 6. Dữ liệu của tôi (truy xuất) ----------
function DataSection({ user, p }) {
    const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
    const run = async () => {
        setBusy(true); setMsg(null);
        try {
            const uid = user.uid, safe = async (q) => { try { return (await q.get()).docs.map(d => ({ id: d.id, ...d.data() })); } catch (e) { return []; } }; // mục nào lỗi quyền -> để trống, không chặn cả tệp
            const [posts, notifications] = await Promise.all([
                safe(firestore.collection('community').where('authorUid', '==', uid).limit(100)),
                safe(firestore.collection('users').doc(uid).collection('notifications').orderBy('createdAt', 'desc').limit(100))]);
            let cards = [], decks = []; try { if (SRS.ready()) { cards = SRS.allCards(); decks = SRS.deckList().map(({ id, name, lang, mode, createdAt }) => ({ id, name, lang, mode, createdAt })); } } catch (e) {}
            const now = Date.now(), obj = buildExport({ user, notif: p.notif, personal: p.personal, cards, decks, posts, notifications, now }), text = serialize(obj);
            downloadText(exportFileName(uid, now), text);
            setMsg({ ok: true, t: T('Đã tạo tệp (' + Math.max(1, Math.round(text.length / 1024)) + ' KB): ' + obj.summary.vocabCards + ' thẻ, ' + obj.summary.quizzes + ' Bí Tịch, ' + obj.summary.communityPosts + ' bài đăng, ' + obj.summary.notifications + ' thông báo.', 'File created (' + Math.max(1, Math.round(text.length / 1024)) + ' KB): ' + obj.summary.vocabCards + ' cards, ' + obj.summary.quizzes + ' quizzes, ' + obj.summary.communityPosts + ' posts, ' + obj.summary.notifications + ' notifications.') });
        } catch (e) { setMsg({ ok: false, t: T('Không tạo được tệp: ', 'Could not create the file: ') + String((e && e.message) || '').slice(0, 100) }); }
        setBusy(false);
    };
    return <div className="space-y-5">
        <Block title={T('Tải bản sao dữ liệu của tôi', 'Download a copy of my data')} hint={T('Gói dữ liệu của CHÍNH tài khoản này thành một tệp .json trên máy bạn.', 'Packs the data of THIS account into a .json file on your device.')}>
            <ul className="text-[11px] text-zinc-300 space-y-1 border border-zinc-800 bg-black/40 p-3 list-disc list-inside">
                <li>{T('Hồ sơ và số liệu tài khoản', 'Profile and account data')}</li><li>{T('Kho thẻ từ vựng và các bộ từ (kể cả tiến độ ôn)', 'Vocabulary cards and decks (including review progress)')}</li><li>{T('Tàng Kinh Các: Bí Tịch đã lưu', 'Saved quizzes')}</li><li>{T('Bài đăng Cộng đồng của bạn (tối đa 100)', 'Your community posts (up to 100)')}</li><li>{T('100 thông báo gần nhất', 'Your latest 100 notifications')}</li><li>{T('Thiết lập Cá nhân hóa', 'Personalization settings')}</li></ul>
            <button disabled={busy} onClick={run} className="w-full min-h-[48px] bg-emerald-600 disabled:opacity-50 text-black text-[11px] font-black uppercase">{busy ? T('Đang gom dữ liệu…', 'Collecting data…') : '⬇ ' + T('Tải tệp dữ liệu (.json)', 'Download data file (.json)')}</button>
            {msg && <p role="status" className={'text-[11px] ' + (msg.ok ? 'text-emerald-300' : 'text-orange-300')}>{msg.t}</p>}
        </Block>
        <p className="text-[10px] text-zinc-500 leading-relaxed">{T('Tệp chứa dữ liệu cá nhân, hãy cất giữ cẩn thận. Muốn xoá hẳn tài khoản: Hồ sơ → Xoá tài khoản vĩnh viễn.', 'The file contains personal data, keep it safe. To delete your account entirely: Profile → Delete account permanently.')}</p>
    </div>;
}

// ---------- 7. Kết nối máy chủ (chẩn đoán) ----------
function DiagnosticsSection() {
    const [rows, setRows] = useState([]); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState('');
    const run = async () => { setBusy(true); setRows([]); setCopied(''); try { await runDiagnostics(setRows); } catch (e) { setRows(r => [...r, { id: 'x', label: 'Chẩn đoán', ok: false, summary: 'Không chạy được: ' + String((e && e.message) || '').slice(0, 100), hint: '' }]); } setBusy(false); };
    const copy = async () => { try { await navigator.clipboard.writeText(reportText(rows)); setCopied(T('Đã chép báo cáo.', 'Report copied.')); } catch (e) { setCopied(T('Máy không cho chép tự động.', 'Could not copy automatically.')); } };
    return <div className="space-y-5">
        <Block title={T('Kiểm tra kết nối máy chủ', 'Server connection check')} hint={T('Dùng khi gặp lỗi "internal", "Lỗi kết nối (Rules?)", đồng hồ bảng xếp hạng lỗi, mua/trang bị/nhận thưởng không được. Mỗi bước kiểm tra một lớp: mạng → đăng nhập → Firestore → mốc mùa giải → Cloud Functions.', 'Use when you see "internal", "Connection error (Rules?)", a broken leaderboard timer, or purchases/equipping/rewards failing. Each step checks one layer.')}>
            <button disabled={busy} onClick={run} className="w-full min-h-[48px] bg-emerald-600 disabled:opacity-50 text-black text-[11px] font-black uppercase">{busy ? T('Đang kiểm tra…', 'Checking…') : '▶ ' + T('Chạy kiểm tra', 'Run check')}</button>
            <ul className="space-y-1.5" aria-live="polite">{rows.map(r => <li key={r.id} className={'border p-2.5 ' + (r.info ? 'border-zinc-700 bg-zinc-900/60' : r.ok ? 'border-emerald-900 bg-emerald-950/20' : 'border-red-900 bg-red-950/20')}>
                <p className="text-[11px] font-black text-white"><span aria-hidden="true">{r.info ? 'ℹ️' : r.ok ? '✅' : '❌'}</span> {r.label}</p><p className="text-[11px] text-zinc-300 mt-0.5 break-words">{r.summary}</p>{r.hint && <p className="text-[10px] text-amber-300 mt-1 leading-relaxed break-words">→ {r.hint}</p>}</li>)}</ul>
            {rows.length > 0 && !busy && <button onClick={copy} className="w-full min-h-[44px] text-[10px] font-black uppercase border border-zinc-700 text-zinc-300 hover:text-white">📋 {T('Chép báo cáo để gửi người hỗ trợ', 'Copy report for support')}</button>}
            {copied && <p role="status" className="text-[11px] text-emerald-300">{copied}</p>}
        </Block>
    </div>;
}

// ---------- Màn hình chính ----------
const SECTIONS = [
    { id: 'notif', icon: 'bell', vi: 'Thông báo', en: 'Notifications', dvi: 'Lịch nhận, loại thông báo, không làm phiền.', den: 'Schedule, categories, do not disturb.' },
    { id: 'look', icon: 'palette', vi: 'Giao diện', en: 'Appearance', dvi: 'Màu sắc, chế độ sáng/tối, phong cách.', den: 'Theme, light/dark, style.' },
    { id: 'learn', icon: 'target', vi: 'Trải nghiệm học tập', en: 'Learning', dvi: 'Mục tiêu ngày, thời lượng học, nhắc nhở.', den: 'Daily goal, session length, reminders.' },
    { id: 'sound', icon: 'sound', vi: 'Âm thanh và hiệu ứng', en: 'Sound & effects', dvi: 'Âm thanh, hiệu ứng chuyển động.', den: 'Sound and motion.' },
    { id: 'privacy', icon: 'shield', vi: 'Quyền riêng tư', en: 'Privacy', dvi: 'Hiển thị hồ sơ, hoạt động và trạng thái cá nhân.', den: 'Profile, activity and personal status.' },
    { id: 'diag', icon: 'pulse', vi: 'Kết nối máy chủ', en: 'Server connection', dvi: 'Kiểm tra khi báo lỗi kết nối, mua bán, bảng xếp hạng.', den: 'Check when connection, shop or leaderboard errors appear.' },
    { id: 'data', icon: 'download', vi: 'Dữ liệu của tôi', en: 'My data', dvi: 'Tải bản sao dữ liệu tài khoản về máy.', den: 'Download a copy of your account data.' },
];

export function PersonalizationScreen({ user, audio, theme, personalization, onBack, playSfx }) {
    useLang();
    const [sec, setSec] = useState(null);
    const p = personalization; const cur = SECTIONS.find(s => s.id === sec);
    const sfx = (k) => { try { playSfx && playSfx(k); } catch (e) {} };
    const body = sec === 'notif' ? <NotificationsSection p={p} /> : sec === 'look' ? <AppearanceSection theme={theme} p={p} /> : sec === 'learn' ? <LearningSection p={p} /> : sec === 'sound' ? <SoundSection audio={audio} p={p} /> : sec === 'privacy' ? <PrivacySection p={p} /> : sec === 'data' ? <DataSection user={user} p={p} /> : sec === 'diag' ? <DiagnosticsSection /> : null;
    return <div className="tkd-pers w-full max-w-lg h-[85vh] flex flex-col p-3 animate-fadeIn">
        <div className="flex-1 min-h-0 flex flex-col border border-zinc-700 rounded-2xl bg-black overflow-hidden">
            <div className="p-4 pb-3">
                <div className="flex items-center justify-between gap-2">
                    {cur ? <button onClick={() => { sfx('CLOSE'); setSec(null); }} aria-label={T('Quay lại', 'Back')} className="flex items-center gap-1 text-zinc-300 hover:text-white min-h-[44px] -ml-1 pr-2"><Icon n="back" size={20} /><span className="text-lg font-black uppercase text-white">{T(cur.vi, cur.en)}</span></button>
                        : <h2 className="text-xl font-black uppercase text-white tracking-wide">{T('Cá nhân hóa', 'Personalize')}</h2>}
                    <div className="flex items-center gap-2">{!cur && <span className="text-[10px] font-black text-emerald-400 bg-emerald-950 border border-emerald-800 rounded-full px-2.5 py-1">REV13</span>}
                        <button onClick={() => { sfx('CLOSE'); onBack(); }} className="text-[10px] font-black text-zinc-400 hover:text-white border border-zinc-700 px-3 py-2 min-h-[40px]">✕ {T('Đóng', 'Close')}</button></div>
                </div>
                {!cur && <p className="text-xs text-zinc-300 mt-2">{T('Thiết lập trải nghiệm Thiên Kiêu Bí Cảnh theo phong cách của bạn.', 'Set up Thien Kieu Bi Canh your way.')}</p>}
                {p.syncError && <p role="status" className="mt-2 text-[10px] text-red-300 border border-red-900 bg-red-950/30 p-2">{p.syncError === 'rules' ? T('Chưa lưu được lên tài khoản: cần deploy Firestore Rules REV13 (thiết lập vẫn dùng được trên máy này).', 'Could not save to your account: deploy the REV13 Firestore Rules (settings still work on this device).') : T('Chưa đồng bộ được, sẽ thử lại khi bạn đổi thiết lập.', 'Sync failed; will retry on your next change.')}</p>}
            </div>
            <div className="tkd-pers-body flex-1 overflow-y-auto custom-scrollbar px-4 pb-6">
                {!cur && <ul className="tkd-pers-list divide-y divide-zinc-800">{SECTIONS.map(s => <li key={s.id}><button onClick={() => { sfx('OPEN'); setSec(s.id); }} className="w-full flex items-center gap-4 py-4 text-left min-h-[72px] hover:bg-zinc-900/60">
                    <span className="shrink-0 w-14 h-14 rounded-xl bg-emerald-950 border border-emerald-900 text-emerald-300 flex items-center justify-center"><Icon n={s.icon} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-lg font-black text-white leading-tight">{T(s.vi, s.en)}</span><span className="block text-xs text-zinc-400 mt-0.5">{T(s.dvi, s.den)}</span></span>
                    <span className="text-zinc-300"><Icon n="chevron" size={20} /></span></button></li>)}</ul>}
                {cur && body}
            </div>
        </div>
    </div>;
}
