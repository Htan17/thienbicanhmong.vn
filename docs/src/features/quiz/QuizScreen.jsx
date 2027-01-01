import { QuizAudio } from '../../components/QuizAudio.jsx';
import { EssayPanel, ShortAnswerPanel } from '../../components/quiz-v2/QuizV2Panels.jsx';
import { SECTION_BY_ID, isTrueFalseType } from '../../quiz-v2/questionTypes.js';
import { V2_SCORING_CFG } from './scoringConfig.js';
import { gradeShortAnswer } from '../../quiz-v2/shortAnswer.js';
import { maxScoreOf } from '../../quiz-v2/quizScoringConfig.js';
import { gradeNumericAnswer } from './answerRules.js';

import { StudyNotebookModal, StudyToolbar } from '../study/StudyUI.jsx';

const { useState: useStudyState } = React;

// Cấu trúc + ví dụ ngữ pháp ngay trên câu hỏi; ẩn/hiện để tự nhớ. Nhớ lựa chọn mở khi sang câu khác.
let gramOpen = null; // null = chưa đọc lựa chọn đã lưu
const GRAM_KEY = 'tkbc_gram_open';
const readGramOpen = () => { try { return localStorage.getItem(GRAM_KEY) === '1'; } catch (e) { return false; } };
export function GrammarHint({ gram, answered }) {
    const [open, setOpen] = React.useState(() => (gramOpen === null ? (gramOpen = readGramOpen()) : gramOpen)), [vd, setVd] = React.useState(false);
    if (!gram || !gram.s) return null;
    // Đáp án chính là từ tiếng Anh đang học: hiện cấu trúc trước sẽ lộ đáp án.
    if (gram.after && !answered) return <p className="border border-yellow-900 bg-yellow-950/20 mb-3 px-3 py-2 text-[11px] font-black uppercase text-yellow-600">📐 Cấu trúc ngữ pháp · hiện sau khi trả lời</p>;
    const toggle = () => { gramOpen = !open; setOpen(!open); try { localStorage.setItem(GRAM_KEY, open ? '0' : '1'); } catch (e) {} };
    return (<div className="border border-yellow-700 bg-yellow-950/30 mb-3">
        <button onClick={toggle} aria-expanded={open} className="w-full text-left px-3 py-3 text-[11px] font-black uppercase text-yellow-300">📐 Cấu trúc ngữ pháp · {open ? 'Ẩn ▲' : 'Hiện ▼'}</button>
        {open && <div className="px-3 pb-3 space-y-2 text-[13px] text-zinc-100 whitespace-pre-wrap break-words"><p>{gram.s}</p>
            {gram.vd && <button onClick={() => setVd(!vd)} aria-expanded={vd} className="border border-cyan-700 text-cyan-300 px-3 py-2 text-[11px] font-black">{vd ? '🙈 Ẩn ví dụ' : '👁 Xem ví dụ'}</button>}
            {vd && <p className="text-cyan-100">{gram.vd}</p>}</div>}
    </div>);
}
// Bài nghe: đoạn văn chỉ hiện sau khi nghe hết file (hoặc người học tự bấm khi đã nghe xong).
const heard = new Set();
export function ListenScript({ question }) {
    const script = question.transcript || String(question.exp || '').split('\n\nTranscript:\n')[1] || '';
    const [open, setOpen] = React.useState(heard.has(script));
    React.useEffect(() => { if (!script) return; const f = () => { heard.add(script); setOpen(true); }; window.addEventListener('tkbc-listened', f); return () => window.removeEventListener('tkbc-listened', f); }, [script]);
    if (!script) return null;
    return (<div className="border border-pink-700 bg-pink-950/20 mb-3">
        <button onClick={() => { if (!open) heard.add(script); setOpen(!open); }} aria-expanded={open} className="w-full text-left px-3 py-3 text-[11px] font-black uppercase text-pink-300">{open ? '🙈 Ẩn đoạn văn nghe ▲' : '📄 Tôi nghe xong rồi · Hiện đoạn văn ▼'}</button>
        {open && <div className="px-3 pb-3 max-h-[30vh] overflow-y-auto text-[13px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words">{script}</div>}
    </div>);
}
// Đọc hiểu / điền từ: đoạn văn nằm trong khung riêng, chỗ trống đang hỏi được tô vàng, câu hỏi ở dưới.
export function PassageQuestion({ text }) {
    const t = String(text || ''), cut = /^Passage \d/.test(t) ? t.lastIndexOf('\n\n') : -1;
    const body = cut > 0 ? t.slice(cut + 2) : t, blank = cut > 0 && (body.match(/^Chỗ trống \((\d+)\)/) || [])[1];
    return (<>
        {cut > 0 && <div className="border border-cyan-800 bg-zinc-900/80 p-3 mb-3 max-h-[38vh] overflow-y-auto custom-scrollbar text-[13px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words">{t.slice(0, cut).split(blank ? new RegExp('(\\(' + blank + '\\)\\s*_+)') : /(?!)/).map((x, i) => i % 2 ? <mark key={i} className="bg-yellow-400 text-black font-black px-1">{x}</mark> : x)}</div>}
        <h3 className="math-text text-[15px] text-white font-bold mb-4 leading-loose min-h-[80px] drop-shadow-[0_0_2px_#000] whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{body}</h3>
    </>);
}

export function QuizScreen({ audio, exampath, nav, quiz, core, theme }) {
    const { playSfx } = audio;
    // Dụng cụ học tập: CHỈ khi đang ở chế độ Học tập VÀ đã trang bị ít nhất 1 dụng cụ thì thanh công cụ mới hiện (không trang bị = giao diện y như cũ).
    const studyUid = theme && theme.uiMode === 'study' && core && core.user ? core.user.uid : null;
    const [studyBook, setStudyBook] = useStudyState(false);
    const { setExamPathActiveNodeId } = exampath;
    const { changeAppState } = nav;
    const { claiming, activeQuiz, aiExplainLoading, aiExplainText, continueAfterAnswer, correctAnswers, curIdx, eliminatedOptions, essayFeedback, handleAiExplainQuestion, handleAnswerSelect, handleGiveUpQuestion, handleRequestAiHint, handleRequestEssayFeedback, handleSubmitEssay, handleSubmitMultiAnswer, handleSubmitNumericAnswer, handleSubmitShortAnswer, hintLoading, hintText, numericAnswer, quizTimerRef, selectedOption, selectedOptions, setActiveQuiz, setLightboxImg, setMultiRowAnswer, setNumericAnswer, showExplanation } = quiz;
    // ⌨️ PHÍM TẮT CHO LAPTOP: 1-4 hoặc A-D chọn đáp án (câu 1 đáp án), Enter/Space sang câu kế tiếp sau khi xem đáp án. Không chặn khi đang gõ trong ô nhập,
    // khi giữ Ctrl/Alt/Cmd, hoặc khi 1 nút đang được focus (Enter/Space khi đó đã là bấm nút, tránh bấm đúp). Điện thoại không bị ảnh hưởng.
    React.useEffect(() => {
        const onKey = (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return;
            const t = e.target, tag = t && t.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
            const q = activeQuiz && activeQuiz[curIdx]; if (!q) return;
            const onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON';
            if (showExplanation) { if ((e.key === 'Enter' || e.key === ' ') && !claiming && !onBtn) { e.preventDefault(); continueAfterAnswer(); } return; }
            if (q.type && q.type !== 'single') return;
            const k = String(e.key).toUpperCase(), idx = '1234'.indexOf(k) >= 0 && k.length === 1 ? '1234'.indexOf(k) : 'ABCD'.indexOf(k) >= 0 && k.length === 1 ? 'ABCD'.indexOf(k) : -1;
            if (idx < 0 || !q.o || idx >= q.o.length || eliminatedOptions.includes(idx)) return;
            e.preventDefault(); handleAnswerSelect(idx);
        };
        window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
    });

    return (
                    <div className="tkbc-qz-frame w-full max-w-md h-[85vh] flex flex-col p-6 relative animate-fadeIn rounded-xl overflow-hidden" style={{ backgroundImage: 'url(https://i.pinimg.com/originals/ea/4b/c9/ea4bc925bb08de1f744e8f9cb3a5f4f8.gif)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
                        <div className="absolute inset-0 bg-black/85 z-0"></div><div className="tkbc-qz-aurora" aria-hidden="true"></div><span className="tkbc-qz-corner tl"></span><span className="tkbc-qz-corner tr"></span><span className="tkbc-qz-corner bl"></span><span className="tkbc-qz-corner br"></span>
                        {studyUid && studyBook && <StudyNotebookModal uid={studyUid} playSfx={playSfx} onClose={() => setStudyBook(false)} />}
                        <div className="relative z-10 flex flex-col h-full min-h-0">
                            <div className="flex justify-between items-center mb-4 border-b border-indigo-500/30 pb-3 gap-2 flex-shrink-0">
                                <span className="text-[11px] font-black text-indigo-300 uppercase truncate flex-1">Ải {curIdx + 1} / {activeQuiz.length}</span>
                                <span key={correctAnswers} className="tkbc-qz-score text-[11px] font-black text-green-400 uppercase whitespace-nowrap">✔ {correctAnswers}</span>
                                <button onClick={async ()=>{ if(await askConfirm("Bỏ ải?")){ clearTimeout(quizTimerRef.current); playSfx('FAIL'); setActiveQuiz([]); setExamPathActiveNodeId(null); changeAppState('DASHBOARD'); } }} className="text-red-400 text-lg hover:scale-110 ml-2 p-1">🚪</button>
                            </div>
                            <div className="tkbc-qz-prog" role="progressbar" aria-valuemin="0" aria-valuemax={activeQuiz.length} aria-valuenow={curIdx + (showExplanation ? 1 : 0)}><i style={{ width: ((curIdx + (showExplanation ? 1 : 0)) / Math.max(1, activeQuiz.length) * 100) + '%' }}></i></div>
                            <QuizAudio />
                            <div key={curIdx} className="slide-in-right w-full flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">
                                {activeQuiz[curIdx].sectionId && SECTION_BY_ID[activeQuiz[curIdx].sectionId] && <p className="text-[10px] font-black text-yellow-400 uppercase tracking-widest mb-2" data-testid="quiz-section-title">{SECTION_BY_ID[activeQuiz[curIdx].sectionId].title}</p>}
                                {studyUid && <StudyToolbar uid={studyUid} q={activeQuiz[curIdx]} src="" playSfx={playSfx} onOpenNotebook={() => setStudyBook(true)} />}
                                <GrammarHint gram={activeQuiz[curIdx].gram} answered={showExplanation} />
<ListenScript question={activeQuiz[curIdx]} />
<PassageQuestion text={activeQuiz[curIdx].q} />

                                {/* 🆕 ẢNH MINH HOẠ CÂU HỎI (sơ đồ, đồ thị...) kèm nút xem ảnh rõ (phóng to) */}
                                {activeQuiz[curIdx].img && (
                                    <div className="mb-6 space-y-4">
                                        {/* Câu nhiều ảnh: hiện đủ. Nếu ảnh chính đã được thay khi sửa câu (khác images[0]) thì chỉ hiện ảnh mới. */}
                                        {(activeQuiz[curIdx].images?.[0] === activeQuiz[curIdx].img ? activeQuiz[curIdx].images : [activeQuiz[curIdx].img]).map((src, i) => (
                                            <div key={i}>
                                                <img src={src} onClick={() => setLightboxImg(src)} className="w-full max-h-56 object-contain bg-black/50 border border-indigo-500/30 cursor-zoom-in" alt={`Hình minh hoạ câu hỏi ${i + 1}`} />
                                                <button onClick={() => setLightboxImg(src)} className="mt-2 w-full text-[10px] font-black uppercase tracking-widest text-indigo-300 border border-indigo-500/40 py-2 bg-black/40 hover:bg-indigo-900/40">🔍 Xem Ảnh Rõ</button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* CÂU 1 ĐÁP ÁN: bấm sai -> đáp án đó biến mất + hiện bảng gợi ý, được thử lại */}
                                {(!activeQuiz[curIdx].type || activeQuiz[curIdx].type === 'single') && (
                                    <div className="tkd-opts space-y-4">
                                        {activeQuiz[curIdx].o.map((optText, optIndex) => {
                                            // 🆕 Đáp án đã bị loại do chọn sai -> ẨN HẲN khỏi danh sách trong lúc đang làm bài (chỉ hiện lại khi đã xem đáp án cuối)
                                            if (!showExplanation && eliminatedOptions.includes(optIndex)) return null;
                                            let btnClasses = "tkbc-qz-opt bg-black/60 border border-indigo-500/40 text-indigo-100 hover:border-indigo-400 hover:bg-indigo-900/40 shadow-[0_0_10px_rgba(79,70,229,0.1)]";
                                            if (showExplanation) {
                                                if (optIndex === activeQuiz[curIdx].c) { btnClasses = "tkbc-qz-opt tkbc-qz-ok bg-green-900/60 border border-green-400 text-green-300 font-black"; } 
                                                else if (optIndex === selectedOption || eliminatedOptions.includes(optIndex)) { btnClasses = "tkbc-qz-opt tkbc-qz-bad bg-red-900/60 border border-red-500 text-red-300 font-bold"; } 
                                                else { btnClasses = "bg-black/50 border border-zinc-800 text-zinc-500 opacity-40"; }
                                            }
                                            return (<button key={optIndex} disabled={showExplanation} onClick={() => handleAnswerSelect(optIndex)} style={{ animationDelay: (optIndex * 60) + 'ms' }} className={`math-text w-full text-left p-4 text-sm break-words [overflow-wrap:anywhere] ${btnClasses}`}><span className="text-[11px] font-black mr-3 opacity-70 uppercase text-indigo-300">{String.fromCharCode(65 + optIndex)}.</span>{optText}</button>);
                                        })}

                                        {/* 🆕 BẢNG GỢI Ý: hiện ra ngay khi đoán sai ít nhất 1 lần, thay cho đáp án vừa biến mất */}
                                        {!showExplanation && eliminatedOptions.length > 0 && (
                                            <div className="bg-orange-950/40 border border-orange-500/50 p-3 space-y-2 animate-fadeIn">
                                                <p className="text-[10px] text-orange-300 font-black uppercase tracking-widest">❌ Đã loại {eliminatedOptions.length} đáp án sai — thử lại các lựa chọn còn lại nhé!</p>
                                                {hintText && <p className="math-text text-[12px] text-orange-100 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] border-t border-orange-500/30 pt-2">{hintText}</p>}
                                                <div className="flex gap-2">
                                                    <button onClick={handleRequestAiHint} disabled={hintLoading} className="flex-1 bg-orange-900/50 border border-orange-500 text-orange-300 py-2 text-[10px] font-black uppercase disabled:opacity-50 disabled:cursor-wait">{hintLoading ? '💡 Đang nghĩ...' : (hintText ? '💡 Gợi Ý Khác' : '💡 Xin Gợi Ý AI')}</button>
                                                    <button onClick={handleGiveUpQuestion} className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-2 text-[10px] font-black uppercase">🏳️ Xem Đáp Án</button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* 🆕 CÂU ĐÚNG/SAI NHIỀU Ý: bấm Đ hoặc S cho từng ý, xong bấm Xem Kết Quả mới chấm điểm */}
                                {isTrueFalseType(activeQuiz[curIdx].type) && (
                                    <div className="space-y-3">
                                        {activeQuiz[curIdx].o.map((optText, optIndex) => {
                                            const correctSet = Array.isArray(activeQuiz[curIdx].c) ? activeQuiz[curIdx].c : [];
                                            const rowAns = selectedOptions[optIndex]; // true | false | undefined
                                            const correctVal = correctSet.includes(optIndex);
                                            let rowBox = "bg-black/60 border border-indigo-500/40";
                                            if (showExplanation) { rowBox = (rowAns === correctVal) ? "bg-green-900/30 border border-green-500" : "bg-red-900/30 border border-red-500"; }
                                            return (
                                                <div key={optIndex} className={`p-3 ${rowBox}`}>
                                                    <p className="math-text text-indigo-100 text-sm mb-2 leading-relaxed break-words [overflow-wrap:anywhere]"><span className="text-[11px] font-black mr-2 opacity-70 uppercase text-indigo-300">{String.fromCharCode(65 + optIndex)}.</span>{optText}</p>
                                                    <div className="flex gap-2">
                                                        <button disabled={showExplanation} onClick={() => setMultiRowAnswer(optIndex, true)} className={`flex-1 py-2 text-[11px] font-black uppercase border transition-colors ${rowAns === true ? 'bg-green-600 border-green-400 text-black' : 'border-zinc-700 text-zinc-400 hover:border-green-500'}`}>Đ (Đúng)</button>
                                                        <button disabled={showExplanation} onClick={() => setMultiRowAnswer(optIndex, false)} className={`flex-1 py-2 text-[11px] font-black uppercase border transition-colors ${rowAns === false ? 'bg-red-600 border-red-400 text-white' : 'border-zinc-700 text-zinc-400 hover:border-red-500'}`}>S (Sai)</button>
                                                    </div>
                                                    {showExplanation && <p className="text-[9px] text-zinc-400 mt-1.5 uppercase font-black tracking-widest">Đáp án đúng: <span className={correctVal ? 'text-green-400' : 'text-red-400'}>{correctVal ? 'ĐÚNG' : 'SAI'}</span></p>}
                                                </div>
                                            );
                                        })}
                                        {!showExplanation && <button onClick={handleSubmitMultiAnswer} className="w-full bg-yellow-500 text-black py-3 font-black text-[11px] uppercase tracking-widest mt-1">Xem Kết Quả</button>}
                                    </div>
                                )}

                                {/* 🆕 CÂU ĐIỀN SỐ (tính toán): gõ số rồi bấm Xác Nhận mới chấm điểm */}
                                {activeQuiz[curIdx].type === 'numeric' && (() => {
                                    const wasCorrect = gradeNumericAnswer(activeQuiz[curIdx].c, numericAnswer);
                                    return (
                                        <div className="space-y-3">
                                            <input
                                                type="text" inputMode="decimal" disabled={showExplanation}
                                                value={numericAnswer} onChange={e => setNumericAnswer(e.target.value)}
                                                onKeyDown={e => { if (e.key === 'Enter') handleSubmitNumericAnswer(); }}
                                                placeholder="Nhập đáp án số..."
                                                className={`math-text w-full text-center p-4 text-lg font-black bg-black/60 border outline-none tracking-wide ${showExplanation ? (wasCorrect ? 'border-green-400 text-green-300' : 'border-red-500 text-red-300') : 'border-indigo-500/40 text-white focus:border-indigo-400'}`}
                                            />
                                            {!showExplanation && <button onClick={handleSubmitNumericAnswer} className="w-full bg-yellow-500 text-black py-3 font-black text-[11px] uppercase tracking-widest">Xác Nhận Đáp Án</button>}
                                            {showExplanation && !wasCorrect && <p className="math-text text-center text-[12px] text-green-400 font-black">Đáp án đúng: {activeQuiz[curIdx].c}</p>}
                                        </div>
                                    );
                                })()}

                                {/* 🆕 QUIZ ENGINE V2: TRẢ LỜI NGẮN + TỰ LUẬN */}
                                {activeQuiz[curIdx].type === 'short' && <ShortAnswerPanel q={activeQuiz[curIdx]} value={numericAnswer} onChange={setNumericAnswer} onSubmit={handleSubmitShortAnswer} showExplanation={showExplanation} wasCorrect={showExplanation && gradeShortAnswer(activeQuiz[curIdx], numericAnswer).correct} />}
                                {activeQuiz[curIdx].type === 'essay' && <EssayPanel q={activeQuiz[curIdx]} value={numericAnswer} onChange={setNumericAnswer} onSubmit={handleSubmitEssay} showExplanation={showExplanation} maxScore={maxScoreOf(activeQuiz[curIdx], V2_SCORING_CFG)} feedback={essayFeedback} onRequestFeedback={handleRequestEssayFeedback} />}

                                {/* 🆕 DỪNG SAU MỖI CÂU: xem giải thích AI (tuỳ chọn) rồi tự bấm để sang câu tiếp theo / xem kết quả */}
                                {showExplanation && (
                                    <div className="mt-5 pt-4 border-t border-indigo-500/20 space-y-3">
                                        {aiExplainText && <div className="math-text bg-black/70 border border-purple-500/40 p-3 text-[12px] text-purple-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-40 overflow-y-auto custom-scrollbar">{aiExplainText}</div>}
                                        <div className="flex gap-2">
                                            <button onClick={handleAiExplainQuestion} disabled={aiExplainLoading} className="flex-1 bg-purple-900/50 border border-purple-500 text-purple-300 py-3 text-[10px] font-black uppercase disabled:opacity-50 disabled:cursor-wait">{aiExplainLoading ? '🔮 Đang phân tích...' : (aiExplainText ? '🔮 Phân Tích Lại' : '🔮 AI Phân Tích')}</button>
                                            <button onClick={continueAfterAnswer} disabled={claiming} className="disabled:opacity-50 flex-1 bg-yellow-500 hover:bg-white text-black py-3 text-[10px] font-black uppercase transition-colors">{claiming ? '⏳ Đang lĩnh thưởng...' : curIdx === activeQuiz.length - 1 ? 'Xem Kết Quả 🏆' : 'Câu Tiếp Theo ➡'}</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
    );
}
