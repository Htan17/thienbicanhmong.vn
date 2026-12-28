import { MiniLeaderboard, ConfettiBurst } from '../../components/common.jsx';
import { SectionSummary } from '../../components/quiz-v2/QuizV2Panels.jsx';
import { V2_SCORING_CFG } from './scoringConfig.js';
import { isEssayType } from '../../quiz-v2/questionTypes.js';
import { summarizeScores } from '../../quiz-v2/quizScoringConfig.js';
import { gradeFor, TONES } from '../../lib/resultGrade.js';

const { useState, useEffect } = React;
const RESULT_CSS = `@keyframes rsStar{0%{transform:scale(0) rotate(-90deg);opacity:0}60%{transform:scale(1.35) rotate(8deg);opacity:1}100%{transform:scale(1) rotate(0)}}@keyframes rsRank{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.15)}100%{transform:scale(1);opacity:1}}@keyframes rsGlow{0%,100%{box-shadow:0 0 18px var(--rs-glow)}50%{box-shadow:0 0 38px var(--rs-glow)}}.rs-star{display:inline-block;animation:rsStar .55s cubic-bezier(.2,1.4,.4,1) both}.rs-rank{animation:rsRank .6s ease-out .1s both,rsGlow 2.4s ease-in-out .8s infinite}@media (prefers-reduced-motion:reduce){.rs-star,.rs-rank{animation:none!important}}`;
// đếm số tăng dần (tôn trọng giảm chuyển động)
const useCountUp = (to, ms = 900) => { const [v, setV] = useState(0); useEffect(() => { const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; if (reduce || !to) { setV(to); return; } let raf, t0; const step = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / ms); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }, [to]); return v; };

export function QuizResultScreen({ core, leaderboard, exampath, nav, quiz }) {
    const { user } = core;
    const { topSeasonList } = leaderboard;
    const { examPathActiveNodeId, examPathLastRunCounted, setExamPathActiveNodeId } = exampath;
    const { changeAppState } = nav;
    const { activeQuiz, correctAnswers, fameGained, stonesGained, v2ScoresRef } = quiz;
    const totalQ = activeQuiz.filter(q => !isEssayType(q.type)).length || activeQuiz.length;
    const grade = gradeFor(correctAnswers, totalQ), [tone, glow] = TONES[grade.tone];
    const shownCorrect = useCountUp(correctAnswers);
    // 🔊 chuỗi âm: mỗi sao "ting" tăng dần, rồi âm tổng kết theo hạng
    useEffect(() => { const pf = (k) => { try { window.__playSfx && window.__playSfx(k); } catch (e) {} }; const ts = [];
        for (let i = 0; i < grade.stars; i++) ts.push(setTimeout(() => pf(i === 0 ? 'STAR' : i === 1 ? 'BELL' : 'SHIMMER'), 350 + i * 320));
        ts.push(setTimeout(() => pf(grade.sfx), 350 + Math.max(1, grade.stars) * 320 + 120));
        if (totalQ >= 3 && correctAnswers === totalQ) ts.push(setTimeout(() => pf('PERFECT'), 350 + Math.max(1, grade.stars) * 320 + 700));   // đúng 100%: thêm tiếng "tuyệt đối"
        return () => ts.forEach(clearTimeout); }, []);
    return (
                    <div className="w-full max-w-sm h-[90vh] overflow-y-auto custom-scrollbar bg-zinc-900 border-2 border-yellow-500 p-8 text-center shadow-[0_0_30px_rgba(234,179,8,0.3)] animate-fadeIn my-5 pb-10">
                        <style>{RESULT_CSS}</style>
                        {grade.stars === 3 && <ConfettiBurst />}
                        <h2 className="text-2xl font-black text-yellow-500 font-playfair italic mb-4 drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]">Kết Thúc Lịch Luyện</h2>
                        <div className="rs-rank mx-auto w-24 h-24 rounded-full flex items-center justify-center border-4 mb-3" style={{ borderColor: tone, '--rs-glow': glow, background: 'var(--tk-shade,rgba(0,0,0,.55))' }} aria-label={'Hạng ' + grade.rank}>
                            <span className="tk-ink text-5xl font-black font-playfair" style={{ color: tone }}>{grade.rank}</span>
                        </div>
                        <div className="text-3xl mb-1" aria-label={grade.stars + ' trên 3 sao'}>{[0, 1, 2].map(i => <span key={i} className={i < grade.stars ? 'rs-star' : ''} style={{ animationDelay: (0.35 + i * 0.32) + 's', color: i < grade.stars ? '#facc15' : '#3f3f46', filter: i < grade.stars ? 'drop-shadow(0 0 6px #eab308)' : 'none' }}>★</span>)}</div>
                        <p className="tk-ink text-lg font-black mb-1" style={{ color: tone }}>{grade.title}</p>
                        <p className="text-[11px] text-zinc-400 italic px-2 mb-5">{grade.msg}</p>
                        <div className="text-2xl font-bold mb-2 mt-2">
                            <span className="text-zinc-500 text-[11px] block mb-2 uppercase font-black tracking-widest">Thành Tích</span>
                            <span className="tk-ink" style={{ color: correctAnswers > 0 ? '#22c55e' : '#ef4444' }}>{shownCorrect}</span>
                            <span className="text-zinc-600"> / {totalQ}</span>
                            <span className="block text-[11px] font-black text-zinc-500 mt-1">Chính xác {grade.pct}%</span>
                            <div className="h-2 bg-zinc-800 mt-2 mx-6 overflow-hidden" role="progressbar" aria-valuenow={grade.pct} aria-valuemin="0" aria-valuemax="100"><div className="h-full transition-all duration-1000" style={{ width: grade.pct + '%', background: tone }} /></div>
                        </div>
                        {activeQuiz.some(q => q.sectionId || q.type === 'truefalse' || q.type === 'short' || q.type === 'essay') && <SectionSummary summary={summarizeScores(v2ScoresRef.current.filter(Boolean), V2_SCORING_CFG)} />}
                        <div className="bg-black border border-zinc-800 p-5 mb-8 relative mt-8 shadow-inner">
                            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-zinc-900 border border-zinc-800 px-3 py-1 text-[10px] text-yellow-500 font-black uppercase tracking-widest">THU HOẠCH</div>
                            <div className="flex justify-around items-center pt-3">
                                <div className="flex flex-col items-center"><span className="text-xl mb-2">💎</span><span className={`text-lg font-black ${stonesGained >= 0 ? 'text-white drop-shadow-[0_0_2px_#fff]' : 'text-red-500'}`}>{stonesGained > 0 ? `+${stonesGained}` : stonesGained}</span></div>
                                <div className="h-10 w-px bg-zinc-800"></div>
                                <div className="flex flex-col items-center"><span className="text-xl mb-2">⭐</span><span className={`text-lg font-black ${fameGained >= 0 ? 'text-yellow-500 drop-shadow-[0_0_2px_#eab308]' : 'text-red-500'}`}>{fameGained > 0 ? `+${fameGained}` : fameGained}</span></div>
                                <div className="h-10 w-px bg-zinc-800"></div>
                                <div className="flex flex-col items-center"><span className="text-xl mb-2">🏆</span><span className={`text-lg font-black text-green-400 drop-shadow-[0_0_2px_#4ade80]`}>+{correctAnswers}</span></div>
                            </div>
                        </div>
                        <MiniLeaderboard list={topSeasonList} currentUser={user} />
                        {/* 🆕 SỬA HIỂU LẦM "HỌC RỒI MÀ BXH KHÔNG LÊN": báo NGAY tại đây lý do vì sao lượt luyện Đạo Lộ
                            vừa rồi không được cộng vào Đạo Hữu Bảng, thay vì để người dùng tự đoán là lỗi. */}
                        {examPathLastRunCounted === false && (
                            <p className="text-[9px] text-orange-400 italic mb-3 px-2 leading-relaxed">⏰ Lượt luyện này diễn ra ngoài khung giờ tính điểm Đạo Hữu Bảng (4h00-23h00) nên KHÔNG được cộng vào bảng xếp hạng hôm nay. Linh Thạch/Danh Vọng ở trên vẫn được giữ nguyên.</p>
                        )}
                        {examPathActiveNodeId ? (
                            <div className="flex gap-2 mt-6">
                                <button onClick={()=>{ setExamPathActiveNodeId(null); changeAppState('DASHBOARD'); }} className="flex-1 bg-zinc-800 text-zinc-400 py-4 font-black uppercase hover:text-white transition-colors text-[10px] tracking-widest">Tàng Kinh Các</button>
                                <button onClick={()=>{ setExamPathActiveNodeId(null); changeAppState('EXAM_PATH'); }} className="flex-1 bg-emerald-700 text-white py-4 font-black uppercase hover:bg-emerald-600 transition-colors text-[10px] tracking-widest">🗺️ Trở Về Đạo Đồ</button>
                            </div>
                        ) : (
                            <button onClick={()=>changeAppState('DASHBOARD')} className="w-full mt-6 bg-zinc-800 text-zinc-400 py-4 font-black uppercase hover:text-white transition-colors text-xs tracking-widest">Trở Về Tàng Kinh Các</button>
                        )}
                    </div>
    );
}
