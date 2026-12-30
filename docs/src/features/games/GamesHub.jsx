import { T, useLang } from '../../lib/i18n.js';
import { StudyPassTab } from './StudyPassTab.jsx';
import { MatchGame } from './MatchGame.jsx';
import { ThanMocTab } from '../tree/ThanMocTab.jsx';
import { GAMES, getGame, GAMES_TAB_KEY, PASS_TAB, TREE_TAB } from './gameRegistry.js';

const { useState } = React;
const loadTab = () => { try { const id = localStorage.getItem(GAMES_TAB_KEY); return (getGame(id) || id === PASS_TAB.id || id === TREE_TAB.id) ? id : GAMES[0].id; } catch (e) { return GAMES[0].id; } };

// Khu GAME: mỗi game là một tab nhỏ (tên game). Chọn tab -> xem giới thiệu -> CHƠI.
export function GamesHub({ user, onBack, onPlay, playSfx }) {
    useLang();
    const [tabId, setTabId] = useState(loadTab); const [inline, setInline] = useState(null);
    const game = getGame(tabId) || GAMES[0];
    const pick = (id) => { setInline(null); setTabId(id); try { localStorage.setItem(GAMES_TAB_KEY, id); } catch (e) {} playSfx && playSfx('TAB'); };
    // Thanh bên (máy tính) cần biết đang ở tab nào và có thể yêu cầu đổi tab khi Khu Game đang mở.
    React.useEffect(() => { window.dispatchEvent(new CustomEvent('tkbc:games-tab', { detail: tabId })); }, [tabId]);
    React.useEffect(() => { const go = (e) => { setInline(null); setTabId(e.detail); }; window.addEventListener('tkbc:games-go', go); return () => window.removeEventListener('tkbc:games-go', go); }, []);
    return (
        // Hàng tiêu đề + hàng tab phải flex-shrink-0: trong cột flex có cuộn, nếu để co thì khi Thẻ Vô Cực cao hàng tab (overflow-x-auto có min-height 0) bị ép xẹp còn vài px và "biến mất".
        // Khung cuộn riêng: .tk-content + body đều overflow:hidden nên nếu không có flex-1/min-h-0/overflow-y-auto thì phần dưới của Thẻ Vô Cực bị cắt và KHÔNG kéo xuống được.
        <div className={'tkbc-games-wrap tkbc-games-scroll mx-auto w-full flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 pb-24 flex flex-col gap-3 animate-in ' + ((tabId === PASS_TAB.id || tabId === TREE_TAB.id) ? 'tkbc-games-wide max-w-6xl' : 'max-w-3xl')}>
            <div className="flex-shrink-0 flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                <h2 className="text-base font-black text-emerald-300 tracking-widest">🎮 {T('KHU GAME', 'GAME ZONE')}</h2>
                <button onClick={onBack} className="border border-zinc-600 text-zinc-300 px-3 py-1.5 text-[11px] font-black">{T('QUAY LẠI', 'BACK')}</button>
            </div>
            <div className="flex-shrink-0 flex gap-1.5 overflow-x-auto custom-scrollbar pb-1" role="tablist" aria-label={T('Danh sách game', 'Game list')}>
                {GAMES.map(g => (
                    <button key={g.id} role="tab" aria-selected={g.id === game.id} onClick={() => pick(g.id)}
                        className={'flex-shrink-0 px-3 py-2 min-h-[40px] text-[11px] font-black border whitespace-nowrap ' + (g.id === game.id ? 'bg-emerald-600 text-black border-emerald-300' : 'border-zinc-700 text-zinc-300 hover:border-emerald-600')}>
                        <span aria-hidden="true">{g.icon}</span> {g.name}
                    </button>
                ))}
                <button role="tab" aria-selected={tabId === PASS_TAB.id} onClick={() => pick(PASS_TAB.id)} className={'flex-shrink-0 px-3 py-2 min-h-[40px] text-[11px] font-black border whitespace-nowrap ' + (tabId === PASS_TAB.id ? 'bg-fuchsia-600 text-white border-fuchsia-300' : 'border-fuchsia-800 text-fuchsia-300')}><span aria-hidden="true">{PASS_TAB.icon}</span> {PASS_TAB.name}</button>
                <button role="tab" aria-selected={tabId === TREE_TAB.id} onClick={() => pick(TREE_TAB.id)} className={'flex-shrink-0 px-3 py-2 min-h-[40px] text-[11px] font-black border whitespace-nowrap ' + (tabId === TREE_TAB.id ? 'bg-lime-500 text-black border-lime-200' : 'border-lime-800 text-lime-300')}><span aria-hidden="true">{TREE_TAB.icon}</span> {T(TREE_TAB.name, TREE_TAB.en)}</button>
            </div>
            {tabId === 'study-pass' ? <StudyPassTab user={user} playSfx={playSfx} /> :
            tabId === TREE_TAB.id ? <ThanMocTab user={user} playSfx={playSfx} /> :
            inline === 'match-flip' ? <MatchGame user={user} playSfx={playSfx} onExit={() => setInline(null)} /> :
            <div className="border border-emerald-700 bg-gradient-to-br from-emerald-950/60 to-cyan-950/50 p-4 space-y-3" role="tabpanel">
                <div className="flex items-center gap-3">
                    <div className="text-4xl" aria-hidden="true">{game.icon}</div>
                    <div className="min-w-0"><p className="text-lg font-black text-white leading-tight">{game.name}</p><p className="text-[11px] text-emerald-300 font-bold">{T(game.tagline.vi, game.tagline.en)}</p></div>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">{T(game.desc.vi, game.desc.en)}</p>
                <ul className="space-y-1">{game.perks.map((p, i) => <li key={i} className="text-[11px] text-zinc-400 leading-snug">{T(p.vi, p.en)}</li>)}</ul>
                {game.needsReview && <p className="text-[10px] text-cyan-300 border border-cyan-900 bg-cyan-950/40 p-2">{T('Mẹo: trong khung game bấm "BẮT ĐẦU ÔN TẬP" để có phiên ôn từ vựng thật — chết sẽ được hỏi để hồi sinh.', 'Tip: tap "START REVIEW" inside the game to open a real vocab review — when you die you can answer to revive.')}</p>}
                <button onClick={() => { playSfx && playSfx('OPEN'); if (game.launch === 'inline') setInline(game.id); else onPlay && onPlay(game); }} className="w-full bg-emerald-500 hover:bg-emerald-400 text-black py-3 text-sm font-black tracking-widest">▶ {T('CHƠI', 'PLAY')} {game.name.toUpperCase()}</button>
            </div>}
            <p className="flex-shrink-0 text-[10px] text-zinc-600 text-center">{T('Game mới sẽ xuất hiện thành tab ở đây.', 'New games will appear here as tabs.')}</p>
        </div>
    );
}
