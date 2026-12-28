import { SRS } from '../../lib/srs.js';
import { studyXp } from '../../lib/passXp.js';
import { T } from '../../lib/i18n.js';
import { firestore } from '../../config/firebase.js';
import { pullMatchBest, pushMatchBest, readWallet, writeWallet, SHOP } from '../../lib/matchSaves.js';
import { buildBoard, isMatch, scoreFor, MATCH_COLORS, MATCH_LEVELS } from './matchLogic.js';

const { useState, useEffect, useRef } = React;
const bestKey = (uid, lv) => 'tkbc_match_best_' + (uid || '') + '_' + lv;
const readBest = (uid, lv) => { try { return Number(localStorage.getItem(bestKey(uid, lv))) || 0; } catch (e) { return 0; } };

const Tile = React.memo(function Tile({ t, i, up, matched, wrong, col, onFlip, label, hint }) {
    return (<button onClick={() => onFlip(i)} aria-label={up ? t.text : label} disabled={matched}
        className={'relative tkbc-match-tile p-1.5 text-center font-black break-words border-2 active:scale-95 tkbc-flip' + (up ? ' tkbc-flip-up' : '') + (wrong ? ' tkbc-shake' : '') + (matched ? ' tkbc-pop' : '') + (hint ? ' tkbc-hint' : '')}
        style={up ? { background: col + (matched ? '55' : '33'), borderColor: col, color: 'var(--tk-ink,#fff)', transform: 'rotateY(0deg)' } : { background: 'linear-gradient(135deg,#1e1b4b,#0f172a)', borderColor: '#6366f1', color: '#818cf8' }}>
        {up ? <span className="block leading-tight">{t.text}{t.pinyin && <span className="block text-[10px] text-yellow-300 font-normal">{t.pinyin}</span>}<span className="block text-[9px] opacity-70 font-normal mt-0.5">{t.side === 'word' ? T('từ', 'word') : T('nghĩa', 'meaning')}</span></span> : <span className="text-2xl" aria-hidden="true">✦</span>}
    </button>);
});
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

// Lật thẻ ghép nghĩa: lật 2 ô, ghép đúng từ ↔ nghĩa thì giữ lại và hiện màu của cặp. Dữ liệu là flashcard THẬT của tài khoản.
export function MatchGame({ user, onExit, playSfx }) {
    const [lv, setLv] = useState(() => { try { return localStorage.getItem('tkbc_match_lv') || 'mid'; } catch (e) { return 'mid'; } });
    const level = MATCH_LEVELS.find(l => l.id === lv) || MATCH_LEVELS[1];
    const [board, setBoard] = useState(() => buildBoard(SRS.cards(), Math.random, level.pairs));
    const [combo, setCombo] = useState(0); const [maxCombo, setMaxCombo] = useState(0); const [wrong, setWrong] = useState([]);
    const [open, setOpen] = useState([]); const [done, setDone] = useState([]); const [moves, setMoves] = useState(0); const [sec, setSec] = useState(0);
    const [note, setNote] = useState(''); const [best, setBest] = useState(() => readBest(user && user.uid, lv)); const lock = useRef(false);
    const finished = !!board && done.length === board.pairs;
    const uid = user && user.uid; const [wallet, setWallet] = useState(() => readWallet(uid, localStorage)); const [hintPair, setHintPair] = useState(-1); const [shopOpen, setShopOpen] = useState(false); const [earned, setEarned] = useState(0);
    useEffect(() => { if (!uid) return; pullMatchBest(firestore, uid, localStorage).then(r => { if (r && r[lv] > best) setBest(r[lv]); if (r && r.wallet) setWallet(r.wallet); }); }, [uid]);
    const saveWallet = (w) => { const o = writeWallet(uid, localStorage, w); setWallet(o); try { pushMatchBest(firestore, firebase.firestore.FieldValue, uid, localStorage); } catch (e) {} return o; };
    useEffect(() => { if (!board || finished) return; const t = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(t); }, [board, finished]);
    const score = finished ? scoreFor(board.pairs, moves, sec, maxCombo) : 0;
    useEffect(() => { if (finished) { studyXp('match', Math.min(12, board.pairs)); const g = Math.max(5, Math.floor(score / 8) + maxCombo * 2); setEarned(g); saveWallet({ ...readWallet(uid, localStorage), coins: readWallet(uid, localStorage).coins + g }); } }, [finished]);
    useEffect(() => { if (finished && score > best) { playSfx && setTimeout(() => playSfx('LEVELUP'), 600); setBest(score); try { localStorage.setItem(bestKey(user && user.uid, lv), String(score)); } catch (e) {} try { pushMatchBest(firestore, firebase.firestore.FieldValue, user && user.uid, localStorage); } catch (e) {} } }, [finished]);
    const again = (id) => { playSfx && playSfx(typeof id === 'string' ? 'TAB' : 'SWOOSH'); const L = MATCH_LEVELS.find(l => l.id === id) || level; if (typeof id === 'string') { setLv(id); try { localStorage.setItem('tkbc_match_lv', id); } catch (e) {} setBest(readBest(user && user.uid, id)); }
        setBoard(buildBoard(SRS.cards(), Math.random, L.pairs)); setCombo(0); setMaxCombo(0); setWrong([]); setOpen([]); setDone([]); setMoves(0); setSec(0); setNote(''); setHintPair(-1); setEarned(0); lock.current = false; };
    const flip = (i) => {
        if (!board || lock.current || open.includes(i) || done.includes(board.tiles[i].pair)) return;
        playSfx && playSfx('FLIP'); const next = [...open, i]; setOpen(next);
        if (next.length < 2) return;
        setMoves(m => m + 1); const a = board.tiles[next[0]], b = board.tiles[next[1]];
        if (isMatch(a, b)) { playSfx && playSfx('MATCH'); const c = board.cards[a.pair]; setNote('✓ ' + c.original + (c.pinyin ? ' (' + c.pinyin + ')' : '') + ' = ' + c.translated); setDone(d => [...d, a.pair]); setOpen([]); buzz(25); setCombo(c => { const n = c + 1; setMaxCombo(m => Math.max(m, n)); return n; }); playSfx && playSfx(done.length + 1 === board.pairs ? 'FANFARE' : (combo >= 1 ? 'COMBO' : 'CORRECT')); }
        else { lock.current = true; setNote(''); setCombo(0); setWrong(next); playSfx && playSfx('MISMATCH'); buzz(60); tmo.current = setTimeout(() => { setOpen([]); setWrong([]); lock.current = false; }, 850); }
    };
    const buy = (it) => { const w = readWallet(uid, localStorage); if (w.coins < it.price) { playSfx && playSfx('ERROR'); setNote(T('Không đủ xu game. Chơi xong ván để nhận thêm!', 'Not enough game coins. Finish a round to earn more!')); return; } playSfx && playSfx('BUY'); saveWallet({ ...w, coins: w.coins - it.price, [it.id]: w[it.id] + 1 }); };
    const freePair = () => { const pairs = []; board.tiles.forEach((t, i) => { if (!done.includes(t.pair)) { (pairs[t.pair] = pairs[t.pair] || []).push(i); } }); const ids = Object.keys(pairs).filter(k => pairs[k] && pairs[k].length >= 2); return ids.length ? Number(ids[Math.floor(Math.random() * ids.length)]) : -1; };
    const useHint = () => { const w = readWallet(uid, localStorage); if (finished || lock.current || w.hints < 1) return; const p = freePair(); if (p < 0) return; saveWallet({ ...w, hints: w.hints - 1 }); playSfx && playSfx('MAGIC'); setHintPair(p); clearTimeout(hintT.current); hintT.current = setTimeout(() => setHintPair(-1), 2000); };
    const useClear = () => { const w = readWallet(uid, localStorage); if (finished || lock.current || w.removes < 1) return; const p = freePair(); if (p < 0) return; saveWallet({ ...w, removes: w.removes - 1 }); const c = board.cards[p]; setNote('🧹 ' + c.original + ' = ' + c.translated); setDone(d => [...d, p]); setOpen([]); playSfx && playSfx(done.length + 1 === board.pairs ? 'FANFARE' : 'CORRECT'); buzz(25); };
    const nextLv = lv === 'easy' ? 'mid' : lv === 'mid' ? 'hard' : 'hard'; const doneRef = useRef(null);
    useEffect(() => { if (finished && doneRef.current && doneRef.current.scrollIntoView) { try { doneRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' }); } catch (e) {} } }, [finished]);
    const flipRef = useRef(flip); flipRef.current = flip; const onFlip = React.useCallback((i) => flipRef.current(i), []);
    const tmo = useRef(0); const hintT = useRef(0); useEffect(() => () => { clearTimeout(tmo.current); clearTimeout(hintT.current); }, []);
    if (!board) return (
        <div className="border border-amber-700 bg-amber-950/30 p-4 text-center space-y-3">
            <p className="text-sm font-black text-amber-300">{T('Chưa đủ flashcard để chơi', 'Not enough flashcards yet')}</p>
            <p className="text-xs text-zinc-400">{T('Cần ít nhất 3 thẻ từ vựng (có từ và nghĩa) trong kho thẻ của AI Sư Phụ. Hãy thêm bộ từ rồi quay lại.', 'You need at least 3 vocab cards (word + meaning) in your AI Su Phu deck.')}</p>
            <button onClick={onExit} className="border border-zinc-600 text-zinc-200 px-4 py-2 text-xs font-black">{T('QUAY LẠI', 'BACK')}</button>
        </div>);
    return (
        <div className="space-y-3">
            <div className="tkbc-match-bar">
                <button onClick={() => { playSfx && playSfx('CLOSE'); onExit(); }} className="tkbc-match-exit" aria-label={T('Thoát game', 'Exit game')}>✕ {T('THOÁT', 'EXIT')}</button>
                <span className="tkbc-match-coin" aria-label={T('Xu game', 'Game coins')}>🪙 {wallet.coins}</span>
                <button onClick={useHint} disabled={wallet.hints < 1 || finished} className="tkbc-match-charm" aria-label={T('Dùng bùa gợi ý', 'Use hint charm')}>💡 ×{wallet.hints}</button>
                <button onClick={useClear} disabled={wallet.removes < 1 || finished} className="tkbc-match-charm" aria-label={T('Dùng bùa xóa bỏ', 'Use clear charm')}>🧹 ×{wallet.removes}</button>
                <button onClick={() => { playSfx && playSfx(shopOpen ? 'CLOSE' : 'OPEN'); setShopOpen(o => !o); }} aria-expanded={shopOpen} className="tkbc-match-charm tkbc-match-shopbtn">🛒 {T('Shop', 'Shop')}</button>
            </div>
            {shopOpen && <div className="tkbc-match-shop" role="region" aria-label="Shop">{SHOP.map(it => <div key={it.id} className="tkbc-match-item"><span className="text-2xl" aria-hidden="true">{it.icon}</span><div className="min-w-0 flex-1"><p className="text-xs font-black text-white">{T(it.vi, it.en)} <span className="text-zinc-400 font-normal">· {T('đang có', 'owned')} {wallet[it.id]}</span></p><p className="text-[10px] text-zinc-400 leading-snug">{T(it.dvi, it.den)}</p></div><button onClick={() => buy(it)} disabled={wallet.coins < it.price} className="tkbc-match-buy">🪙 {it.price}</button></div>)}<p className="text-[10px] text-zinc-500">{T('Xu game kiếm được khi hoàn thành ván. Lưu theo tài khoản.', 'Earn game coins by finishing rounds. Saved to your account.')}</p></div>}
            <div className="flex items-center justify-between text-[11px] font-black"><span className="text-cyan-300">⏱ {sec}s</span><span className="text-amber-300">{T('Lượt', 'Moves')}: {moves}</span><span className="text-emerald-300">{done.length}/{board.pairs}</span>{combo > 1 && <span className="text-pink-300 animate-pulse">🔥 x{combo}</span>}<span className="text-zinc-400">{T('Kỷ lục', 'Best')}: {best}</span></div>
            <div className="flex gap-1.5" role="group" aria-label={T('Độ khó', 'Difficulty')}>{MATCH_LEVELS.map(l => <button key={l.id} onClick={() => again(l.id)} aria-pressed={l.id === lv} className={'flex-1 py-1.5 text-[10px] font-black border ' + (l.id === lv ? 'bg-cyan-600 text-black border-cyan-300' : 'border-zinc-700 text-zinc-400')}>{T(l.vi, l.en)} · {l.pairs}</button>)}</div>
            <div className="tkbc-match-grid" style={{ '--cols': board.pairs >= 8 ? 4 : 4, '--cols-p': board.pairs >= 8 ? 4 : 3, '--cols-l': Math.ceil(board.tiles.length / 2) }} role="grid">
                {board.tiles.map((t, i) => { const matched = done.includes(t.pair); return <Tile key={t.key} t={t} i={i} matched={matched} up={matched || open.includes(i)} wrong={wrong.includes(i)} col={MATCH_COLORS[t.pair % MATCH_COLORS.length]} onFlip={onFlip} label={T('Thẻ úp', 'Face-down card')} hint={hintPair === t.pair && !matched} />; })}
            </div>
            <p className="text-[11px] text-emerald-300 font-bold min-h-[16px] text-center" role="status">{note}</p>
            {finished && <div ref={doneRef} className="border border-emerald-500 bg-emerald-950/40 p-3 text-center space-y-2">
                <p className="text-lg font-black text-emerald-300">🎉 {T('Hoàn thành!', 'Done!')} {score} {T('điểm', 'pts')}{score >= best && score > 0 ? ' · ' + T('KỶ LỤC MỚI', 'NEW BEST') : ''}</p>
                {earned > 0 && <p className="text-xs font-black text-amber-300">+{earned} 🪙 {T('xu game', 'game coins')}</p>}
                <div className="tkbc-match-done-actions">
                    <button onClick={() => again(nextLv)} className="tkbc-match-next">▶ {nextLv === lv ? T('VÁN TIẾP THEO', 'NEXT ROUND') : T('QUA ẢI: ', 'LEVEL UP: ') + (MATCH_LEVELS.find(l => l.id === nextLv) || {}).pairs + ' ' + T('cặp', 'pairs')}</button>
                    <button onClick={() => again()} className="tkbc-match-again">↻ {T('CHƠI LẠI', 'REPLAY')}</button>
                    <button onClick={() => { playSfx && playSfx('CLOSE'); onExit(); }} className="tkbc-match-again">✕ {T('THOÁT', 'EXIT')}</button>
                </div></div>}
            {finished && <div style={{ height: 84 }} aria-hidden="true" />}
            {!finished && <div className="flex gap-2"><button onClick={() => again()} className="flex-1 border border-zinc-700 text-zinc-300 py-2 text-[11px] font-black">{T('XÁO LẠI', 'RESHUFFLE')}</button><button onClick={onExit} className="flex-1 border border-zinc-700 text-zinc-300 py-2 text-[11px] font-black">{T('THOÁT', 'EXIT')}</button></div>}
        </div>);
}
