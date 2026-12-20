// 🔁 ẢI ÔN BÀI (tab "Ôn & Boss" của Đại Lộ): mỗi bài đã học có 1 ải quiz ôn, mở ngay khi người học đi tới bài kế tiếp.
// Logic thuần ở reviewGates.js (có test). Ở đây chỉ dựng giao diện + mở quiz thường (handleEnterQuiz => KHÔNG đổi tiến độ Đạo Lộ).
import { buildReviewGates, nextReviewGate, reviewQuestions, loadScores, recordScore, scoreKey, REVIEW_PASS } from './reviewGates.js';
const { useState, useMemo, useEffect } = React;

const KIND = {
    fresh: { cls: 'rv-fresh', icon: '🔥', tag: 'MỚI MỞ' },
    retry: { cls: 'rv-retry', icon: '🔁', tag: 'ÔN LẠI' },
    passed: { cls: 'rv-passed', icon: '⭐', tag: 'ĐÃ ĐẠT' },
    locked: { cls: 'rv-locked', icon: '🔒', tag: 'CHƯA MỞ' },
};

export function ReviewGates({ uid, examPath, playSfx, startQuiz }) {
    const key = scoreKey(uid, examPath), [tick, setTick] = useState(0);
    const nodes = (examPath && examPath.nodes) || [];
    const gates = useMemo(() => buildReviewGates(nodes, loadScores(key)), [nodes, key, tick]);
    const nFresh = gates.filter(g => g.kind === 'fresh').length;
    useEffect(() => { if (nFresh > 0 && playSfx) { const t = setTimeout(() => playSfx('GATE_OPEN'), 250); return () => clearTimeout(t); } }, []);   // mở tab mà có ải ôn mới -> "ting" báo ải vừa mở
    if (!gates.length) return null;
    const open = gates.filter(g => g.status === 'open'), next = nextReviewGate(gates), passed = gates.filter(g => g.kind === 'passed').length;
    const go = (g) => {
        if (g.status !== 'open') { playSfx && playSfx('WRONG'); return; }
        const qs = reviewQuestions(nodes, g.nodeId); if (!qs.length) { playSfx && playSfx('WRONG'); return; }
        playSfx && playSfx('GO');
        window.__tkOnQuizDone = ({ correct, total }) => { recordScore(key, g.nodeId, correct, total); };   // lưu điểm ôn trên máy này; ra khỏi quiz quay lại sẽ thấy điểm mới
        startQuiz(qs); setTick(x => x + 1);
    };
    return (
        <section className="rv-wrap" aria-label="Ải ôn bài" data-testid="review-gates">
            <div className="rv-head">
                <div className="min-w-0">
                    <p className="rv-title">🔁 Ải ôn bài</p>
                    <p className="rv-sub">Học tới bài nào, ải quiz ôn của bài đó mở ra ngay. Đạt từ {REVIEW_PASS}% là ⭐.</p>
                </div>
                <div className="rv-count" title="Số ải đã mở / tổng"><b>{open.length}</b><small>/{gates.length}</small></div>
            </div>
            <div className="rv-bar" role="progressbar" aria-valuemin={0} aria-valuemax={gates.length} aria-valuenow={passed}><i style={{ width: (passed / gates.length * 100) + '%' }} /></div>
            <button type="button" disabled={!next} onClick={() => next && go(next)} className={'rv-go' + (next ? ' on' : '')}>
                {next ? (next.kind === 'fresh' ? '🔥 ÔN NGAY: ' : '🔁 ÔN LẠI: ') + next.title : open.length ? '🏆 Đã đạt hết các ải đã mở — học tiếp bài sau để mở thêm' : '🔒 Chưa có ải ôn: học xong 1 bài rồi sang bài kế tiếp'}
            </button>
            <div className="rv-grid">
                {gates.map(g => { const k = KIND[g.kind];
                    return (<button key={g.id} type="button" onClick={() => go(g)} aria-disabled={g.status !== 'open'} aria-label={'Ôn ' + g.title + (g.status !== 'open' ? ' (chưa mở)' : '')} className={'rv-tile ' + k.cls}>
                        <span className="rv-tag">{k.icon} {k.tag}</span>
                        <span className="rv-name">{g.title}</span>
                        <span className="rv-meta">{g.status !== 'open' ? g.hint : g.best != null ? 'Cao nhất ' + g.best + '% · ' + g.tries + ' lần' : '⚔ ' + g.count + ' câu ôn'}</span>
                        {g.status === 'open' && <span className="rv-mini"><i style={{ width: (g.best || 0) + '%' }} /></span>}
                    </button>); })}
            </div>
        </section>
    );
}
