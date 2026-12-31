// Thanh điều hướng bên trái cho laptop / máy tính / tablet nằm ngang (≥1024px).
// Màn hình hẹp hơn thì CSS ẩn hẳn (xem css/styles.css, mục "BỐ CỤC MÁY TÍNH") và giữ nguyên giao diện điện thoại.
import { T, useLang } from '../lib/i18n.js';
import { GAMES_TAB_KEY, TREE_TAB, GAMES } from '../features/games/gameRegistry.js';

const { useState, useEffect } = React;

const loadGamesTab = () => { try { return localStorage.getItem(GAMES_TAB_KEY) || ''; } catch (e) { return ''; } };

export function SideNav({ core, nav, profile }) {
    useLang();
    const { appState, user } = core;
    const { changeAppState } = nav;
    const { setNewName, setProfileBg, setProfileBio, setProfileImage } = profile;
    const [gamesTab, setGamesTab] = useState(loadGamesTab);
    useEffect(() => {
        const onTab = (e) => setGamesTab(e.detail);
        window.addEventListener('tkbc:games-tab', onTab);
        return () => window.removeEventListener('tkbc:games-tab', onTab);
    }, []);

    const go = (state) => { if (appState !== state) changeAppState(state); };
    const goGames = (tabId) => {
        try { localStorage.setItem(GAMES_TAB_KEY, tabId); } catch (e) {}
        setGamesTab(tabId);
        // Đang ở Khu Game thì GamesHub đã mount sẵn → báo cho nó đổi tab.
        if (appState === 'GAMES') window.dispatchEvent(new CustomEvent('tkbc:games-go', { detail: tabId }));
        else changeAppState('GAMES');
    };
    const goProfile = () => {
        if (appState === 'PROFILE') return;
        setProfileImage(user.photo); setProfileBg(user.bgImage || ''); setProfileBio(user.bio || ''); setNewName('');
        changeAppState('PROFILE');
    };

    const onTree = appState === 'GAMES' && gamesTab === TREE_TAB.id;
    const training = user.examPath?.active && !user.examPath?.completedAt;
    const items = [
        ['home', '🏠', T('Tàng Kinh Các', 'Library'), appState === 'DASHBOARD' || appState === 'QUIZ_EDIT', () => go('DASHBOARD')],
        ['guide', '📖', T('Hướng Dẫn', 'Guide'), appState === 'GUIDE', () => go('GUIDE')],
        ['suphu', '🤖', T('Sư Phụ AI', 'AI Master'), appState === 'SUPHU', () => go('SUPHU')],
        ['games', '🎮', T('Khu Game', 'Games'), appState === 'GAMES' && !onTree, () => goGames(gamesTab && gamesTab !== TREE_TAB.id ? gamesTab : GAMES[0].id)],
        ['tree', '🌳', T('Thần Mộc', 'Divine Tree'), onTree, () => goGames(TREE_TAB.id)],
        ['path', '🗺️', T('Tu Luyện Chi Lộ', 'Training Path'), appState === 'EXAM_PATH', () => go('EXAM_PATH'), training ? T('ĐANG LUYỆN', 'ACTIVE') : ''],
        ['video', '📹', T('Học Qua Video', 'Video Lessons'), appState === 'VIDEO_LEARN', () => go('VIDEO_LEARN')],
        ['community', '🌐', T('Cộng Đồng', 'Community'), appState === 'COMMUNITY', () => go('COMMUNITY')],
        ['board', '🏆', T('Phong Thần Bảng', 'Leaderboard'), appState === 'LEADERBOARD', () => go('LEADERBOARD')],
        ['guild', '🏯', T('Tông Môn', 'Guild'), appState === 'GUILD', () => go('GUILD')],
        ['shop', '🛍️', T('Cửa Hàng', 'Shop'), appState === 'SHOP', () => go('SHOP')],
        ['prefs', '🎛️', T('Cá nhân hóa', 'Personalize'), appState === 'PERSONALIZE', () => go('PERSONALIZE')],
        ['profile', '👤', T('Hồ Sơ', 'Profile'), appState === 'PROFILE', goProfile],
    ];

    return (
        <nav className="tk-side bg-zinc-950 border-r border-yellow-700/40" aria-label={T('Điều hướng chính', 'Main navigation')}>
            <button onClick={() => go('DASHBOARD')} className="tk-side-brand text-yellow-500 font-black uppercase italic">Thiên Kiêu Bí Cảnh</button>
            <div className="tk-side-list custom-scrollbar">
                {items.map(([id, icon, label, on, run, badge]) => (
                    <button key={id} data-nav={id} onClick={run} aria-current={on ? 'page' : undefined}
                        className={'tk-side-item font-black ' + (on ? 'tk-side-on bg-zinc-800 text-yellow-400 border-yellow-500' : 'text-zinc-300 border-transparent hover:bg-zinc-900')}>
                        <span className="tk-side-icon" aria-hidden="true">{icon}</span>
                        <span className="tk-side-label">{label}</span>
                        {badge && <span className="tk-side-badge bg-red-600 text-white">{badge}</span>}
                    </button>
                ))}
            </div>
        </nav>
    );
}
