// CHIA NHỎ BUNDLE THEO MÀN HÌNH: mỗi màn hình/modal nặng là một chunk riêng, chỉ tải khi người dùng mở lần đầu.
// Dùng bộ nạp riêng (không dùng React.lazy) để có: thử lại khi mất mạng, thông báo lỗi rõ ràng, và hiển thị NGAY (không nháy)
// khi chunk đã nạp. Màn hình quan trọng/nhỏ (Login, Dashboard, Header, modal thưởng) vẫn nằm trong bundle chính.
// Props, tên export và cách dùng trong App.jsx giữ nguyên 100% — chỉ đổi nơi import.
const E = (n, p) => React.createElement(n, p);

/** load: () => import('...') · pick: tên export · opts.modal: true = khi đang tải không hiện gì (modal tự hiện khi sẵn sàng). */
export const lazyScreen = (load, pick, opts = {}) => {
    const st = { Comp: null, promise: null, error: null };
    const start = () => {
        if (st.Comp) return Promise.resolve(st.Comp);
        if (!st.promise) {
            st.promise = Promise.resolve().then(load).then((m) => { st.Comp = (m && m[pick]) || null; if (!st.Comp) throw new Error('Thiếu export ' + pick); st.error = null; return st.Comp; })
                .catch((e) => { st.promise = null; st.error = e; throw e; }); // lỗi -> cho phép thử lại
        }
        return st.promise;
    };
    const Lazy = (props) => {
        const { useState, useEffect } = React;
        const [, bump] = useState(0);
        const [failed, setFailed] = useState(false);
        useEffect(() => {
            let alive = true;
            if (!st.Comp) start().then(() => { if (alive) { setFailed(false); bump((x) => x + 1); } }, () => { if (alive) setFailed(true); });
            return () => { alive = false; };
        }, [failed]);
        if (st.Comp) return E(st.Comp, props);
        if (failed) {
            return E('div', { role: 'alert', 'data-testid': 'lazy-error', style: { padding: 24, textAlign: 'center', color: 'var(--tk-bad-ink,#fca5a5)', fontSize: 12, fontWeight: 800 } },
                E('p', null, 'Không tải được màn hình này (kiểm tra kết nối mạng).'),
                E('button', { onClick: () => setFailed(false), style: { marginTop: 12, padding: '8px 16px', border: '1px solid var(--tk-bad-line,#f87171)', color: 'var(--tk-ink,#fff)', fontWeight: 900, textTransform: 'uppercase', fontSize: 11 } }, 'Thử lại'),
                // App vừa cập nhật (tệp cũ không còn) thì thử lại cũng vô ích, mà bản cài trên màn hình chính không có nút tải lại của trình duyệt.
                E('button', { onClick: () => window.location.reload(), style: { marginTop: 12, marginLeft: 8, padding: '8px 16px', border: '1px solid var(--tk-line,#71717a)', color: 'var(--tk-ink,#d4d4d8)', fontWeight: 900, textTransform: 'uppercase', fontSize: 11 } }, 'Tải lại trang'));
        }
        if (opts.modal) return null;
        const bar = (w, h = 14) => E('div', { className: 'animate-pulse', style: { width: w, height: h, background: 'var(--tk-raised,#27272a)', borderRadius: 4 } });
        return E('div', { 'data-testid': 'lazy-loading', role: 'status', 'aria-label': 'Đang tải…', style: { width: '100%', maxWidth: 640, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 } },
            bar('45%', 18), bar('100%', 64), bar('100%', 64), bar('70%', 14), E('span', { style: { color: 'var(--tk-ink-soft,#71717a)', fontSize: 11, fontWeight: 800, textAlign: 'center', marginTop: 4 } }, 'Đang tải…'));
    };
    Lazy.preload = () => { start().catch(() => {}); };
    Lazy.displayName = 'Lazy(' + pick + ')';
    return Lazy;
};

export const ExamPathScreen = lazyScreen(() => import('../features/exam-path/ExamPathScreen.jsx'), 'ExamPathScreen');
export const ExamPathNodeModal = lazyScreen(() => import('../features/exam-path/ExamPathNodeModal.jsx'), 'ExamPathNodeModal', { modal: true });
export const ExamPathStudyFrame = lazyScreen(() => import('../features/exam-path/ExamPathStudyFrame.jsx'), 'ExamPathStudyFrame');
export const ResearchDashboard = lazyScreen(() => import('../components/ResearchDashboard.jsx'), 'ResearchDashboard');
export const ModerationPanel = lazyScreen(() => import('../components/ModerationPanel.jsx'), 'ModerationPanel');
export const AdminHub = lazyScreen(() => import('../components/AdminHub.jsx'), 'AdminHub');
export const DocxImportPreview = lazyScreen(() => import('../components/docx-import/DocxImportPreview.jsx'), 'DocxImportPreview');
export const ReportModal = lazyScreen(() => import('../components/ReportModal.jsx'), 'ReportModal', { modal: true });
export const SuPhuHub = lazyScreen(() => import('../components/SuPhuHub.jsx'), 'SuPhuHub');
export const GamesHub = lazyScreen(() => import('../features/games/GamesHub.jsx'), 'GamesHub');
export const CommunityScreen = lazyScreen(() => import('../features/community/CommunityScreen.jsx'), 'CommunityScreen');
export const PersonalizationScreen = lazyScreen(() => import('../features/personalization/PersonalizationScreen.jsx'), 'PersonalizationScreen');
export const NotificationCenter = lazyScreen(() => import('../features/notification-center/NotificationCenter.jsx'), 'NotificationCenter');
export const QuizEditScreen = lazyScreen(() => import('../features/library/QuizEditScreen.jsx'), 'QuizEditScreen');
export const VideoLearnScreen = lazyScreen(() => import('../features/video/VideoLearnScreen.jsx'), 'VideoLearnScreen');
export const VideoQuizModal = lazyScreen(() => import('../features/video/VideoQuizModal.jsx'), 'VideoQuizModal', { modal: true });
export const WordLookupModal = lazyScreen(() => import('../features/video/WordLookupModal.jsx'), 'WordLookupModal', { modal: true });
export const WriteCharModal = lazyScreen(() => import('../features/video/WriteCharModal.jsx'), 'WriteCharModal', { modal: true });
export const ProfileScreen = lazyScreen(() => import('../features/profile/ProfileScreen.jsx'), 'ProfileScreen');
export const ViewProfileScreen = lazyScreen(() => import('../features/profile/ViewProfileScreen.jsx'), 'ViewProfileScreen');
export const ShopScreen = lazyScreen(() => import('../features/shop/ShopScreen.jsx'), 'ShopScreen');
export const GuildScreen = lazyScreen(() => import('../features/guild/GuildScreen.jsx'), 'GuildScreen');
export const GuildInfoModal = lazyScreen(() => import('../features/guild/GuildInfoModal.jsx'), 'GuildInfoModal', { modal: true });
export const LeaderboardScreen = lazyScreen(() => import('../features/leaderboard/LeaderboardScreen.jsx'), 'LeaderboardScreen');
export const GuideScreen = lazyScreen(() => import('../features/guide/GuideScreen.jsx'), 'GuideScreen');
export const MailScreen = lazyScreen(() => import('../features/social/MailScreen.jsx'), 'MailScreen');
export const QuizScreen = lazyScreen(() => import('../features/quiz/QuizScreen.jsx'), 'QuizScreen');
export const QuizResultScreen = lazyScreen(() => import('../features/quiz/QuizResultScreen.jsx'), 'QuizResultScreen');

// Nạp ngầm các màn hay dùng khi trình duyệt rảnh (sau khi app đã hiện) để bấm vào là có ngay; không chặn lần tải đầu.
const HOT = [GamesHub, CommunityScreen, ExamPathScreen, ExamPathNodeModal, QuizScreen, QuizResultScreen, SuPhuHub, LeaderboardScreen, ProfileScreen, ShopScreen, GuildScreen, MailScreen];
// Các màn còn lại người học thường mở (Hồ sơ người khác, Thông báo, Cá nhân hóa, Học qua video, Sửa Bí Tịch, Khung học, các cửa sổ phụ) nạp sau nhóm trên:
// trước đây bấm vào là phải chờ tải + hiện chữ "Đang tải…" nên cảm giác tab nào cũng chậm. Màn quản trị/nghiên cứu/nhập docx hiếm dùng nên không nạp sẵn.
const WARM = [ViewProfileScreen, NotificationCenter, PersonalizationScreen, VideoLearnScreen, ExamPathStudyFrame, QuizEditScreen, GuildInfoModal, VideoQuizModal, WordLookupModal, WriteCharModal, ReportModal];
export const prefetchHotScreens = () => {
    try {
        const nav = typeof navigator !== 'undefined' ? navigator : {}; const c = nav.connection || {};
        if (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')) return; // tiết kiệm dữ liệu / mạng yếu: chỉ nạp khi cần
        const ric = typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(f, 1500);
        HOT.forEach((S, i) => setTimeout(() => ric(() => S.preload()), 1500 + i * 250));
        WARM.forEach((S, i) => setTimeout(() => ric(() => S.preload()), 1500 + (HOT.length + i) * 250));   // màn hay dùng nhất (Game, Cộng đồng, Đại Lộ) nạp trước và sớm hơn
    } catch (e) { /* không ảnh hưởng ứng dụng */ }
};
