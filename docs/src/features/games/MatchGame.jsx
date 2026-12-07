import { SRS } from '../../lib/srs.js';
import { T } from '../../lib/i18n.js';
import { firestore } from '../../config/firebase.js';
import { pullMatchBest, pushMatchBest } from '../../lib/matchSaves.js';
import { buildBoard, isMatch, scoreFor, MATCH_COLORS, MATCH_LEVELS } from './matchLogic.js';

const { useState, useEffect, useRef } = React;
const bestKey = (uid, lv) => 'tkbc_match_best_' + (uid || '') + '_' + lv;
const readBest = (uid, lv) => { try { return Number(localStorage.getItem(bestKey(uid, lv))) || 0; } catch (e) { return 0; } };

// Lật thẻ ghép nghĩa: lật 2 ô, ghép đúng từ ↔ nghĩa thì giữ lại và hiện màu của cặp. Dữ liệu là flashcard THẬT của tài khoản.
export function MatchGame({ user, onExit, playSfx }) {
    const [lv, setLv] = useState(() => { try { return localStorage.getItem('tkbc_match_lv') || 'mid'; } catch (e) { return 'mid'; } });
    const level = MATCH_LEVELS.find(l => l.id === lv) || MATCH_LEVELS[1];
    const [board, setBoard] = useState(() => buildBoard(SRS.cards(), Math.random, level.pairs));
    const [combo, setCombo] = useState(0); const [maxCombo, setMaxCombo] = useState(0); const [wrong, setWrong] = useState([]);
    const [open, setOpen] = useState([]); const [done, setDone] = useState([]); const [moves, setMoves] = useState(0); const [sec, setSec] = useState(0);
    const [note, setNote] = useState(''); const [best, setBest] = useState(() => readBest(user && user.uid, lv)); const lock = useRef(false);
    const finished = !!board && done.length === board.pairs;
    useEffect(() => { const u = user && user.uid; if (!u) return; pullMatchBest(firestore, u, localStorage).then(r => { if (r && r[lv] > best) setBest(r[lv]); }); }, [user && user.uid]);
    useEffect(() => { if (!board || finished) return; const t = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(t); }, [board, finished]);
    const score = finished ? scoreFor(board.pairs, moves, sec, maxCombo) : 0;
    useEffect(() => { if (finished && score > best) { playSfx && setTimeout(() => playSfx('LEVELUP'), 600); setBest(score); try { localStorage.setItem(bestKey(user && user.uid, lv), String(score)); } catch (e) {} try { pushMatchBest(firestore, firebase.firestore.FieldValue, user && user.uid, localStorage); } catch (e) {} } }, [finished]);
    const again = (id) => { playSfx && playSfx(typeof id === 'string' ? 'TAB' : 'SWOOSH'); const L = MATCH_LEVELS.find(l => l.id === id) || level; if (typeof id === 'string') { setLv(id); try { localStorage.setItem('tkbc_match_lv', id); } catch (e) {} setBest(readBest(user && user.uid, id)); }
        setBoard(buildBoard(SRS.cards(), Math.random, L.pairs)); setCombo(0); setMaxCombo(0); setWrong([]); setOpen([]); setDone([]); setMoves(0); setSec(0); setNote(''); lock.current = false; };
    const flip = (i) => {
        if (!board || lock.current || open.includes(i) || done.includes(board.tiles[i].pair)) return;
        playSfx && playSfx('FLIP'); const next = [...open, i]; setOpen(next);
        if (next.length < 2) return;
        setMoves(m => m + 1); const a = board.tiles[next[0]], b = board.tiles[next[1]];
        if (isMatch(a, b)) { const c = board.cards[a.pair]; setNote('✓ ' + c.original + (c.pinyin ? ' (' + c.pinyin + ')' : '') + ' = ' + c.translated); setDone(d => [...d, a.pair]); setOpen([]); setCombo(c => { const n = c + 1; setMaxCombo(m => Math.max(m, n)); return n; }); playSfx && playSfx(done.length + 1 === board.pairs ? 'FANFARE' : (combo >= 1 ? 'COMBO' : 'CORRECT')); }
        else { lock.current = true; setNote(''); setCombo(0); setWrong(next); playSfx && playSfx('WRONG'); setTimeout(() => { setOpen([]); setWrong([]); lock.current = false; }, 850); }
    };
    if (!board) return (
        <div className="border border-amber-700 bg-amber-950/30 p-4 text-center space-y-3">
            <p className="text-sm font-black text-amber-300">{T('Chưa đủ flashcard để chơi', 'Not enough flashcards yet')}</p>
            <p className="text-xs text-zinc-400">{T('Cần ít nhất 3 thẻ từ vựng (có từ và nghĩa) trong kho thẻ của AI Sư Phụ. Hãy thêm bộ từ rồi quay lại.', 'You need at least 3 vocab cards (word + meaning) in your AI Su Phu deck.')}</p>
            <button onClick={onExit} className="border border-zinc-600 text-zinc-200 px-4 py-2 text-xs font-black">{T('QUAY LẠI', 'BACK')}</button>
        </div>);
    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-black"><span className="text-cyan-300">⏱ {sec}s</span><span className="text-amber-300">{T('Lượt', 'Moves')}: {moves}</span><span className="text-emerald-300">{done.length}/{board.pairs}</span>{combo > 1 && <span className="text-pink-300 animate-pulse">🔥 x{combo}</span>}<span className="text-zinc-400">{T('Kỷ lục', 'Best')}: {best}</span></div>
            <div className="flex gap-1.5" role="group" aria-label={T('Độ khó', 'Difficulty')}>{MATCH_LEVELS.map(l => <button key={l.id} onClick={() => again(l.id)} aria-pressed={l.id === lv} className={'flex-1 py-1.5 text-[10px] font-black border ' + (l.id === lv ? 'bg-cyan-600 text-black border-cyan-300' : 'border-zinc-700 text-zinc-400')}>{T(l.vi, l.en)} · {l.pairs}</button>)}</div>
            <div className="tkbc-match-grid" style={{ '--cols': board.pairs >= 8 ? 4 : 4, '--cols-p': board.pairs >= 8 ? 4 : 3, '--cols-l': Math.ceil(board.tiles.length / 2) }} role="grid">
                {board.tiles.map((t, i) => {
                    const matched = done.includes(t.pair), up = matched || open.includes(i), col = MATCH_COLORS[t.pair % MATCH_COLORS.length];
                    return (<button key={t.key} onClick={() => flip(i)} aria-label={up ? t.text : T('Thẻ úp', 'Face-down card')} disabled={matched}
                        className={'relative tkbc-match-tile p-1.5 text-center font-black break-words border-2 active:scale-95 tkbc-flip' + (up ? ' tkbc-flip-up' : '') + (wrong.includes(i) ? ' tkbc-shake' : '') + (matched ? ' tkbc-pop' : '')}
                        style={up ? { background: col + (matched ? '55' : '33'), borderColor: col, color: '#fff', transform: 'rotateY(0deg)' } : { background: 'linear-gradient(135deg,#1e1b4b,#0f172a)', borderColor: '#6366f1', color: '#818cf8' }}>
                        {up ? <span className="block leading-tight">{t.text}{t.pinyin && <span className="block text-[10px] text-yellow-300 font-normal">{t.pinyin}</span>}<span className="block text-[9px] opacity-70 font-normal mt-0.5">{t.side === 'word' ? T('từ', 'word') : T('nghĩa', 'meaning')}</span></span> : <span className="text-2xl" aria-hidden="true">✦</span>}
                    </button>);
                })}
            </div>
            <p className="text-[11px] text-emerald-300 font-bold min-h-[16px] text-center" role="status">{note}</p>
            {finished && <div className="border border-emerald-500 bg-emerald-950/40 p-3 text-center space-y-2">
                <p className="text-lg font-black text-emerald-300">🎉 {T('Hoàn thành!', 'Done!')} {score} {T('điểm', 'pts')}{score >= best && score > 0 ? ' · ' + T('KỶ LỤC MỚI', 'NEW BEST') : ''}</p>
                <div className="flex gap-2"><button onClick={() => again()} className="flex-1 bg-emerald-500 text-black py-2 text-xs font-black">{T('CHƠI VÁN MỚI', 'NEW ROUND')}</button><button onClick={() => { playSfx && playSfx('CLOSE'); onExit(); }} className="flex-1 border border-zinc-600 text-zinc-200 py-2 text-xs font-black">{T('THOÁT', 'EXIT')}</button></div></div>}
            {!finished && <div className="flex gap-2"><button onClick={() => again()} className="flex-1 border border-zinc-700 text-zinc-300 py-2 text-[11px] font-black">{T('XÁO LẠI', 'RESHUFFLE')}</button><button onClick={onExit} className="flex-1 border border-zinc-700 text-zinc-300 py-2 text-[11px] font-black">{T('THOÁT', 'EXIT')}</button></div>}
        </div>);
}
