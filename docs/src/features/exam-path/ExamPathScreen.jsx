import { T } from '../../lib/i18n.js';
import { exKey, loadEx, ExercisePanel } from './ExercisePanel.jsx';
import { ReviewGates } from './ReviewGates.jsx';
import { buildReviewGates, freshCount, loadScores, scoreKey } from './reviewGates.js';
import { EXAM_DIFFICULTY, EXAM_PATH_TITLES, EXAM_SUBJECT_SUGGESTIONS, getExamDifficulty } from '../../config/gameData.js';
import { MasteryCard } from '../../components/adaptive/MasteryCard.jsx';
import { RadarChart, UserName } from '../../components/common.jsx';
import { loadProfiles as alepLoadProfiles } from '../../adaptive/adaptiveLocalStore.js';
import { EXAM_PATH_SAVE_MAX } from './examPathHelpers.js';

export function ExamPathScreen({ core, audio, theme, gemini, exampath, nav, quiz }) {
    const { user } = core;
    const { playSfx } = audio;
    const { uiMode } = theme;
    const { anyGeminiKey } = gemini;
    const [road, setRoad] = React.useState('lesson');
    const [lv, setLv] = React.useState(() => { try { return localStorage.getItem('tkbc_path_view') || 'grid'; } catch (e) { return 'grid'; } }); // lưới gọn (mặc định) hay sơ đồ cây
    const setView = v => { setLv(v); try { localStorage.setItem('tkbc_path_view', v); } catch (e) {} };
    const extraBox = <ExercisePanel uid={user.uid} storeKey="tkbc_ex_extra" apiKey={anyGeminiKey} onStart={(set, sounds) => { window.__tkQuizAudio = sounds; quiz.handleEnterQuiz(set.questions); }} />;
    const { examPathTbBook, stopBookRead, examPathTbAudio, examPathTbReading, addTbAudio, removeTbAudio, examPathAudioMsg, setExamPathAudioMsg, attachAudioFiles, examPathTbText, examPathTbTitle, examPathTbFileName, examPathTbMakeDeck, examPathTbProgress, setExamPathTbText, setExamPathTbTitle, setExamPathTbMakeDeck, handleTextbookFile, syncPathDecks, deleteSavedExamPathAction, examPathBoardList, examPathGenerating, examPathRadarAdvice, examPathRadarLoading, examPathTab, examPathTimeLeftStr, examPathTopicMastery, examPathWindowOpen, examPathWizDays, examPathWizDifficulty, examPathWizLibId, examPathWizMode, examPathWizSubjectInput, examPathWizSubjects, getExamPathAiAdvice, loadSavedExamPathAction, newExamPathAction, resetExamPathAction, saveExamPathAction, setExamPathActiveTitle, setExamPathFinaleInfo, setExamPathTab, setExamPathViewNode, setExamPathWizDays, setExamPathWizDifficulty, setExamPathWizLibId, setExamPathWizMode, setExamPathWizSubjectInput, setExamPathWizSubjects, startExamPathAction } = exampath;
    const { changeAppState } = nav;
    const rvFresh = (user && user.examPath && user.examPath.nodes) ? freshCount(buildReviewGates(user.examPath.nodes, loadScores(scoreKey(user.uid, user.examPath)))) : 0;   // số ải ôn bài mới mở (hiện trên tab Ôn & Boss)
    const examPathSavesUI = (user?.examPathSaves || []).length > 0 ? (
        <div className="mt-4 bg-black/40 border border-emerald-900/50 p-3">
            <p className="text-[10px] text-emerald-400 font-black uppercase mb-2">🗂️ Kho Đạo Lộ ({(user?.examPathSaves || []).length}/{EXAM_PATH_SAVE_MAX})</p>
            {(user?.examPathSaves || []).map(sv => (
                <div key={sv.id} className="flex items-center justify-between gap-2 border border-zinc-800 bg-zinc-900/60 p-2 mb-2">
                    <div className="min-w-0"><p className="text-[11px] text-white font-black truncate">{sv.title}</p><p className="text-[9px] text-zinc-500">{sv.done || 0}/{sv.total || 0} Ải · {new Date(sv.savedAt).toLocaleDateString('vi-VN')}</p></div>
                    <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => loadSavedExamPathAction(sv)} className="bg-emerald-600 text-black text-[9px] font-black px-2 py-1.5 uppercase">Tiếp tục</button>
                        <button onClick={() => deleteSavedExamPathAction(sv)} className="border border-red-900 text-red-500 text-[9px] font-black px-2 py-1.5">✕</button>
                    </div>
                </div>
            ))}
        </div>
    ) : null;
    return (
                    <div className="w-full max-w-lg h-[85vh] flex flex-col p-3 animate-fadeIn">
                        <div className="flex justify-between items-center border-b border-emerald-700/50 pb-2 mb-3">
                            <h2 className="text-xl font-black text-emerald-400 uppercase italic">Tu Luyện Chi Lộ</h2>
                            <button onClick={()=>changeAppState('DASHBOARD')} className="text-zinc-500 hover:text-white text-xl px-2">✕</button>
                        </div>
                        <div className="flex justify-around text-[9px] font-black uppercase border-b border-zinc-800 mb-3">
                            <button onClick={()=>{ playSfx('CLICK'); setExamPathTab('TREE'); }} className={`pb-3 px-1.5 whitespace-nowrap ${examPathTab==='TREE'?'border-b-2 border-emerald-500 text-emerald-400':'text-zinc-600'}`}>ĐẠO ĐỒ</button>
                            <button onClick={()=>{ playSfx('CLICK'); setExamPathTab('RADAR'); }} className={`pb-3 px-1.5 whitespace-nowrap ${examPathTab==='RADAR'?'border-b-2 border-emerald-500 text-emerald-400':'text-zinc-600'}`}>BÁT QUÁI ĐỒ</button>
                            <button onClick={()=>{ playSfx('CLICK'); setExamPathTab('BOARD'); }} className={`pb-3 px-1.5 whitespace-nowrap ${examPathTab==='BOARD'?'border-b-2 border-emerald-500 text-emerald-400':'text-zinc-600'}`}>ĐẠO HỮU BẢNG</button>
                            <button onClick={()=>{ playSfx('CLICK'); setExamPathTab('REWARDS'); }} className={`pb-3 px-1.5 whitespace-nowrap ${examPathTab==='REWARDS'?'border-b-2 border-emerald-500 text-emerald-400':'text-zinc-600'}`}>PHONG THƯỞNG</button>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pb-6">
                            {/* ===== TAB: ĐẠO ĐỒ (nghi thức khai mở HOẶC sơ đồ cây nếu đã có Đạo Lộ) ===== */}
                            {examPathTab === 'TREE' && (
                                !user.examPath?.active ? (
                                    <div className="space-y-4 animate-fadeIn">
                                        <p className="text-[10px] text-zinc-400 text-center italic px-2">Khai mở 1 lộ trình luyện thi có sơ đồ cây, mỗi ngày 1 Ải, xen kẽ ôn tập & Ải Boss, AI hỗ trợ phân tích thực lực sau mỗi chặng.</p>
                                        <div>
                                            <p className="text-[9px] text-zinc-500 font-black uppercase mb-2">1. Nguồn Đề</p>
                                            <div className="grid grid-cols-3 gap-2">
                                                <button onClick={()=>{ playSfx('CLICK'); setExamPathWizMode('library'); }} className={`p-3 border text-[10px] font-black uppercase ${examPathWizMode==='library'?'border-emerald-500 bg-emerald-900/30 text-emerald-300':'border-zinc-700 text-zinc-500'}`}>📖 Từ Bí Tịch Có Sẵn</button>
                                                <button onClick={()=>{ playSfx('CLICK'); setExamPathWizMode('textbook'); }} className={`p-3 border text-[10px] font-black uppercase ${examPathWizMode==='textbook'?'border-emerald-500 bg-emerald-900/30 text-emerald-300':'border-zinc-700 text-zinc-500'}`}>📘 Từ Giáo Trình</button>
                                                <button onClick={()=>{ playSfx('CLICK'); setExamPathWizMode('subjects'); }} className={`p-3 border text-[10px] font-black uppercase ${examPathWizMode==='subjects'?'border-emerald-500 bg-emerald-900/30 text-emerald-300':'border-zinc-700 text-zinc-500'}`}>📚 Theo Môn Học</button>
                                            </div>
                                        </div>
                                        {examPathWizMode === 'textbook' ? (
                                            <div className="space-y-2">
                                                <p className="text-[9px] text-zinc-500 font-black uppercase">Tải giáo trình lên (VD: HSK 3 bản 3.0)</p>
                                                <label className={`w-full border py-3 text-[10px] font-black uppercase text-center block ${examPathGenerating ? 'bg-indigo-900/20 border-indigo-800 text-indigo-600 cursor-wait' : 'bg-indigo-900/50 border-indigo-500 text-indigo-300 cursor-pointer'}`}>{examPathTbFileName ? '📘 ' + examPathTbFileName + ' (bấm để đổi tệp)' : '📁 TẢI GIÁO TRÌNH (.PDF, .DOCX, .TXT)'}<input type="file" accept=".pdf,application/pdf,.txt,.md,.docx" className="hidden" onChange={handleTextbookFile} disabled={examPathGenerating || !!examPathTbReading} /></label>
                                                {examPathTbReading && <p className="text-[10px] text-cyan-300 animate-pulse" role="status">⏳ {examPathTbReading}</p>}
                                                <label className={`w-full border py-2.5 text-[10px] font-black uppercase text-center block ${examPathGenerating ? 'border-pink-900 text-pink-700 cursor-wait' : 'border-pink-700 text-pink-300 cursor-pointer'}`}>🎧 {examPathTbAudio.length ? 'THÊM AUDIO (' + examPathTbAudio.length + ' tệp đã chọn)' : 'CHỌN AUDIO BÀI NGHE (MP3/M4A/WAV hoặc 1 tệp .ZIP — TÙY CHỌN)'}<input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.zip,application/zip" multiple className="hidden" onChange={addTbAudio} disabled={examPathGenerating} /></label>
                                                {examPathTbAudio.length > 0 && <div className="bg-black/40 border border-zinc-800 p-2 max-h-28 overflow-y-auto custom-scrollbar space-y-1">{examPathTbAudio.map((f, i) => <div key={f.name + f.size} className="flex justify-between gap-2 text-[10px] text-zinc-300"><span className="truncate">🎵 {f.name} <span className="text-zinc-500">({(f.size / 1048576).toFixed(1)} MB)</span></span><button type="button" disabled={examPathGenerating} onClick={() => removeTbAudio(i)} className="text-red-400 font-black flex-shrink-0" aria-label={'Bỏ ' + f.name}>✕</button></div>)}<p className="text-[9px] text-zinc-500">Audio được tự gắn vào đúng bài/ngày khi tạo xong Đạo Lộ (tên kiểu “01-1.mp3”, “Bài 3”, “Day 5”, hoặc thư mục “Bài 3/2.mp3” trong ZIP; không nhận ra thì AI nghe để chọn). Lưu trên máy này.</p></div>}
                                                {extraBox}
                                                <textarea value={examPathTbText} onChange={e=>setExamPathTbText(e.target.value)} disabled={examPathGenerating} rows={4} placeholder="...hoặc dán nội dung giáo trình vào đây (mục lục có 第1课 / Bài 1 / Lesson 1 sẽ được AI dùng để chia ngày chính xác hơn)" className="w-full bg-black border border-zinc-700 p-2 text-[11px] text-white outline-none focus:border-emerald-500 resize-y" />
                                                {examPathTbBook ? <p className="text-[10px] text-emerald-300 leading-relaxed">📚 Sách scan ({(examPathTbBook.size / 1048576).toFixed(0)} MB) - không giới hạn dung lượng. Khi bấm Khai Mở, app chụp từng trang rồi AI đọc từ vựng/câu/ngữ pháp theo từng bài (sách dày có thể mất 5-15 phút). Có thể dừng giữa chừng, bấm lại cùng tệp sẽ <b>tiếp tục</b>, không đọc lại từ đầu. Ảnh trang lưu trên máy này để xem ở Khung Tu Luyện.</p> : <p className="text-[9px] text-zinc-500">{examPathTbText ? examPathTbText.length.toLocaleString('vi-VN') + ' ký tự đã nạp' : 'Chưa nạp nội dung.'}</p>}
                                                <input className="w-full bg-black border border-zinc-700 p-2 text-xs text-white outline-none focus:border-emerald-500" placeholder="Tên giáo trình (VD: HSK 3 - bản 3.0)" value={examPathTbTitle} onChange={e=>setExamPathTbTitle(e.target.value)} maxLength={60} disabled={examPathGenerating} />
                                                <label className="flex items-center gap-2 text-[10px] text-zinc-300 cursor-pointer"><input type="checkbox" checked={examPathTbMakeDeck} onChange={e=>setExamPathTbMakeDeck(e.target.checked)} className="accent-emerald-500" />📇 Tự tạo bộ Flashcard theo từng bài (ôn trong AI Sư Phụ)</label>
                                                <p className="text-[9px] text-zinc-500 italic">AI chia giáo trình theo số ngày bên dưới, mỗi ngày có bài học (tóm tắt, từ vựng, ngữ pháp) + câu hỏi; ngày ôn tập/Boss tự xen kẽ. Ải hoàn thành sẽ nhập vào Bát Quái Đồ như thường.</p>
                                                {!anyGeminiKey && <p className="text-[9px] text-orange-400 italic">⚠️ Chưa có API Key (Gemini): vẫn chia ngày được nhưng ít câu hỏi hơn. Nhập Key ở mục Học Qua Video để AI soạn bài đầy đủ.</p>}
                                            </div>
                                        ) : examPathWizMode === 'library' ? (
                                            <div>
                                                <p className="text-[9px] text-zinc-500 font-black uppercase mb-2">Chọn Bí Tịch trong Tàng Kinh Các</p>
                                                {user.library?.length > 0 ? (
                                                    <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                                                        {user.library.map(s => (
                                                            <div key={s.id} onClick={()=>{ playSfx('CLICK'); setExamPathWizLibId(s.id); }} className={`p-2 border text-[10px] font-bold cursor-pointer flex justify-between ${String(examPathWizLibId)===String(s.id)?'border-emerald-500 bg-emerald-900/20 text-emerald-300':'border-zinc-800 text-zinc-400'}`}>
                                                                <span className="truncate mr-2">{s.title}</span><span className="text-zinc-600 flex-shrink-0">{s.data.length} câu</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : <p className="text-[10px] text-zinc-600 italic text-center py-3">Chưa có Bí Tịch nào - hãy tạo 1 bộ trong Tàng Kinh Các trước!</p>}
                                            </div>
                                        ) : (
                                            <div>
                                                <p className="text-[9px] text-zinc-500 font-black uppercase mb-2">Chọn/Nhập Môn Học</p>
                                                <div className="flex flex-wrap gap-1.5 mb-2">
                                                    {EXAM_SUBJECT_SUGGESTIONS.map(sub => (
                                                        <button key={sub} onClick={()=>{ playSfx('CLICK'); setExamPathWizSubjects(p => p.includes(sub) ? p.filter(x=>x!==sub) : [...p, sub]); }} className={`px-2.5 py-1.5 border text-[9px] font-bold ${examPathWizSubjects.includes(sub)?'border-emerald-500 bg-emerald-900/30 text-emerald-300':'border-zinc-700 text-zinc-500'}`}>{sub}</button>
                                                    ))}
                                                </div>
                                                <div className="flex gap-2">
                                                    <input className="flex-1 bg-black border border-zinc-700 p-2 text-xs text-white outline-none focus:border-emerald-500" placeholder="Môn khác..." value={examPathWizSubjectInput} onChange={e=>setExamPathWizSubjectInput(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter' && examPathWizSubjectInput.trim()){ setExamPathWizSubjects(p=>[...p, examPathWizSubjectInput.trim()]); setExamPathWizSubjectInput(''); } }} />
                                                    <button onClick={()=>{ if(examPathWizSubjectInput.trim()){ setExamPathWizSubjects(p=>[...p, examPathWizSubjectInput.trim()]); setExamPathWizSubjectInput(''); } }} className="bg-zinc-800 text-zinc-300 px-4 text-[10px] font-black">+</button>
                                                </div>
                                                {examPathWizSubjects.length > 0 && <p className="text-[9px] text-emerald-400 mt-2">Đã chọn: {examPathWizSubjects.join(', ')}</p>}
                                                {!anyGeminiKey && <p className="text-[9px] text-orange-400 mt-2 italic">⚠️ Cần API Key (Gemini) ở mục Học Qua Video để AI soạn câu hỏi mới.</p>}
                                            </div>
                                        )}
                                        <div>
                                            <p className="text-[9px] text-zinc-500 font-black uppercase mb-2">2. Số Ngày Học: <span className="text-emerald-400">{examPathWizDays} ngày</span></p>
                                            <input type="range" min="3" max={examPathWizMode === 'textbook' ? (examPathTbBook ? 180 : 45) : 30} value={examPathWizDays} onChange={e=>setExamPathWizDays(Number(e.target.value))} className="w-full accent-emerald-500" />
                                        </div>
                                        <div>
                                            <p className="text-[9px] text-zinc-500 font-black uppercase mb-2">3. Độ Khó</p>
                                            <div className="grid grid-cols-4 gap-1.5">
                                                {EXAM_DIFFICULTY.map(d => (
                                                    <div key={d.id} onClick={()=>{ playSfx('CLICK'); setExamPathWizDifficulty(d.id); }} className={`tk-ink difficulty-chip ${examPathWizDifficulty===d.id?'active':''}`} style={{ borderColor: d.color, color: examPathWizDifficulty===d.id?d.color:'#71717a' }}>
                                                        <div className="text-lg">{d.icon}</div><div className="text-[8px] font-black uppercase mt-1">{d.name}</div>
                                                    </div>
                                                ))}
                                            </div>
                                            <p className="text-[9px] text-zinc-500 italic mt-2 text-center">{getExamDifficulty(examPathWizDifficulty).desc}</p>
                                        </div>
                                        <button onClick={startExamPathAction} disabled={examPathGenerating} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-wait text-black py-4 font-black text-xs uppercase shadow-[0_0_15px_rgba(16,185,129,0.4)]">{examPathGenerating ? (examPathTbBook ? '📚 ĐANG ĐỌC SÁCH...' : examPathTbProgress ? '🔮 AI ĐANG SOẠN NGÀY ' + Math.min(examPathTbProgress.done + 1, examPathTbProgress.total) + '/' + examPathTbProgress.total + '...' : '🔮 AI ĐANG KHAI MỞ ĐẠO LỘ...') : '⚡ KHAI MỞ ĐẠO LỘ'}</button>
                                        {examPathGenerating && examPathTbBook && <button onClick={stopBookRead} className="w-full mt-2 border border-red-700 text-red-400 py-2 text-[10px] font-black uppercase">⏹ DỪNG (tiến độ đã đọc được giữ lại)</button>}
                                        {examPathSavesUI}
                                    </div>
                                ) : (
                                    <div className="animate-fadeIn">
                                        <div className="flex justify-between items-center mb-4 bg-black/40 border border-emerald-900/50 p-3">
                                            <div className="overflow-hidden"><p className="text-[11px] font-black text-white truncate max-w-[180px]">{user.examPath.title}</p><p className="text-[9px] text-zinc-500 font-bold mt-1">{getExamDifficulty(user.examPath.difficulty).icon} {getExamDifficulty(user.examPath.difficulty).name} · {user.examPath.nodes.length} Ải</p></div>
                                            <div className="flex gap-1 flex-shrink-0">
                                                <button onClick={saveExamPathAction} className="text-[9px] text-emerald-400 font-black uppercase border border-emerald-700 px-2 py-1.5">💾 Lưu</button>
                                                <button onClick={newExamPathAction} className="text-[9px] text-cyan-300 font-black uppercase border border-cyan-800 px-2 py-1.5">+ Mới</button>
                                                <button onClick={resetExamPathAction} className="text-[9px] text-red-500 font-black uppercase border border-red-900 px-2 py-1.5">Xoá</button>
                                            </div>
                                        </div>
                                        {user.examPath.nodes.some(n => n.type === 'lesson' && n.lesson) && (
                                            <div className="mb-4">
                                                <label className="block w-full border border-pink-700 bg-pink-900/20 text-pink-300 py-2.5 text-[10px] font-black uppercase text-center cursor-pointer">🎧 Gắn audio giáo trình (chọn nhiều tệp, AI tự nghe & xếp đúng ngày)<input type="file" accept="audio/*,.mp3,.m4a,.wav" multiple className="hidden" onChange={e => { const fl = e.target.files; attachAudioFiles(fl); e.target.value = ''; }} /></label>
                                                {examPathAudioMsg && <div className="mt-2 bg-black/40 border border-zinc-800 p-2"><p className="text-[10px] text-zinc-300 whitespace-pre-line">{examPathAudioMsg}</p><button onClick={() => setExamPathAudioMsg('')} className="text-[9px] text-zinc-500 font-black mt-1">ĐÓNG</button></div>}
                                            </div>
                                        )}
                                        {examPathSavesUI && <details className="mb-4"><summary className="text-[10px] text-emerald-400 font-black uppercase cursor-pointer">🗂️ Kho Đạo Lộ đã lưu ({(user.examPathSaves || []).length})</summary>{examPathSavesUI}</details>}
                                        {user.examPath.completedAt && <div className="bg-yellow-900/20 border border-yellow-600 p-3 text-center mb-4"><p className="text-yellow-400 text-[11px] font-black">🎉 ĐÃ HOÀN THÀNH TOÀN BỘ ĐẠO LỘ! 🎉</p></div>}
                                        {user.examPath.source === 'textbook' && road === 'lesson' && <button onClick={syncPathDecks} className="w-full mb-2 min-h-[44px] border border-sky-700 text-sky-300 text-[11px] font-black">📇 Chia từ vựng theo bài sang AI Sư Phụ</button>}
                                        <div className="flex gap-1 mb-2 tk-tabrow">{[['lesson', '📖 Giáo trình'], ['ex', '✍️ Bài tập'], ['review', '👹 Ôn & Boss']].map(([k, n]) => <button key={k} onClick={() => setRoad(k)} aria-pressed={road === k} className={'flex-1 py-3 text-[11px] font-black uppercase border ' + (road === k ? 'bg-yellow-500 text-black border-yellow-400' : 'border-zinc-700 text-zinc-400')}>{n}{k === 'review' && rvFresh > 0 && <span className="rv-badge" aria-label={rvFresh + ' ải ôn mới'}>{rvFresh}</span>}</button>)}</div>
                                        {road === 'review' && <ReviewGates uid={user.uid} examPath={user.examPath} playSfx={playSfx} startQuiz={(qs) => quiz.handleEnterQuiz(qs)} />}
                                        {road === 'ex' && <div className="mb-2">{extraBox}</div>}
                                        {road === 'ex' && <div className="space-y-2 pb-8">{user.examPath.nodes.filter(n => n.type === 'lesson' && n.lesson).map(n => { const c = loadEx(exKey(user.examPath.contentKey, n.title)).length; return <button key={n.id} disabled={n.status === 'locked'} onClick={() => { window.__tkStudyView = 'ex'; exampath.setExamPathStudyNode(n); }} className="w-full text-left border border-zinc-700 bg-zinc-900 p-3 disabled:opacity-40"><span className="block text-xs font-black text-white">{n.status === 'locked' ? '🔒 ' : '✍️ '}Ngày {n.day}: {n.title}</span><span className="text-[10px] text-zinc-400">{c ? c + ' ải bài tập' : 'Chưa cắt bài tập'}</span></button>; })}</div>}
                                        {road !== 'ex' && (() => { const ns = user.examPath.nodes.filter(n => (n.type === 'lesson') === (road === 'lesson')), cur = ns.find(n => n.status === 'unlocked'), dn = ns.filter(n => n.status === 'done').length;
                                            return <div className="mb-2 space-y-2">
                                                <div className="grid grid-cols-2 gap-1">{[['grid', '▦ Lưới gọn'], ['tree', '🌳 Sơ đồ cây']].map(([k, n]) => <button key={k} onClick={() => { playSfx('CLICK'); setView(k); }} aria-pressed={lv === k} className={'py-2 min-h-[40px] text-[10px] font-black border ' + (lv === k ? 'bg-emerald-600 text-black border-emerald-500' : 'border-zinc-700 text-zinc-400')}>{n}</button>)}</div>
                                                {lv === 'grid' && <>
                                                    <div className="h-1.5 bg-zinc-800"><div className="h-full bg-emerald-500" style={{ width: (ns.length ? dn / ns.length * 100 : 0) + '%' }} /></div>
                                                    <button disabled={!cur} onClick={() => { playSfx('CLICK'); setExamPathViewNode(cur); }} className={'w-full py-3 min-h-[48px] text-[11px] font-black uppercase ' + (cur ? 'bg-blue-600 text-white' : 'border border-emerald-700 text-emerald-300')}>{cur ? '▶ HỌC TIẾP: ' + cur.title : '🏆 ĐÃ XONG ' + dn + '/' + ns.length + ' ẢI'}</button>
                                                    <div className="grid grid-cols-3 gap-1">{ns.map(n => { const lock = n.status === 'locked', dn1 = n.status === 'done';
                                                        return <button key={n.id} onClick={() => { if (lock) playSfx('WRONG'); else { playSfx('CLICK'); setExamPathViewNode(n); } }} aria-label={n.title + (lock ? ' (khoá)' : '')} className={'text-left border p-1.5 min-w-0 min-h-[56px] space-y-0.5 ' + (lock ? 'border-zinc-800 bg-black/40 opacity-60' : dn1 ? 'border-emerald-700 bg-emerald-950/20' : cur && cur.id === n.id ? 'border-yellow-400 bg-yellow-950/20' : 'border-blue-900/70 bg-black/50')}>
                                                            <p className="flex justify-between gap-1 text-[11px] font-black text-white"><span className="truncate">{n.title}</span><span>{lock ? '🔒' : n.type === 'boss' ? '👹' : n.type === 'review' ? '🔁' : dn1 ? '⭐' : '▶️'}</span></p>
                                                            <p className="text-[10px] text-zinc-400 truncate">{n.audio && n.audio.length > 0 ? '🎧 ' : ''}{n.bestScore != null ? n.bestScore + '%' : lock ? 'Chưa mở' : dn1 ? 'Đã xong' : 'Sẵn sàng'}</p></button>; })}</div></>}
                                            </div>; })()}
                                        <div className={((road === 'ex' || (lv === 'grid' && road !== 'ex')) ? 'hidden ' : '') + "exam-path-track has-final pt-2 pb-8"}>
                                            {user.examPath.nodes.filter(n => (n.type === 'lesson') === (road === 'lesson')).map((n, i) => {
                                                const pos = n.type === 'boss' ? 'pos-mid' : (i % 2 === 0 ? 'pos-left' : 'pos-right');
                                                const cls = n.status === 'done' ? 'exam-node-done' : n.status === 'unlocked' ? 'exam-node-unlocked' : 'exam-node-locked';
                                                const icon = n.status === 'locked' ? '🔒' : n.type === 'boss' ? '👹' : n.type === 'review' ? '🔁' : (n.status === 'done' ? '⭐' : '▶️');
                                                return (
                                                    <div key={n.id} className={`exam-node-wrap ${pos}`}>
                                                        <div className="relative flex flex-col items-center">
                                                            <button onClick={()=>{ if(n.status==='locked'){ playSfx('WRONG'); } else { playSfx('CLICK'); setExamPathViewNode(n); } }} className={`exam-node-btn ${cls} ${n.type==='boss'?'exam-node-boss':''} ${n.type==='review'?'exam-node-review':''}`}>{icon}</button>
                                                            <span className="exam-node-label">{n.audio && n.audio.length > 0 ? '🎧 ' : ''}{n.title}{n.bestScore!=null && <span className="block text-emerald-400">{n.bestScore}%</span>}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {/* 🏆 ĐÍCH ĐẾN: nút cuối sơ đồ cây. Khoá tới khi vượt hết Ải; xong hết -> phát sáng, bấm để xem lại tổng kết. */}
                                            {(() => {
                                                const epNodes = user.examPath.nodes;
                                                const doneCount = epNodes.filter(x => x.status === 'done').length;
                                                const allDone = epNodes.length > 0 && doneCount === epNodes.length;
                                                return (
                                                    <div className="exam-node-wrap pos-mid" style={{ marginTop: 14, marginBottom: 40 }}>
                                                        <div className="relative flex flex-col items-center">
                                                            <button onClick={() => {
                                                                if (allDone) { playSfx('SUCCESS'); setExamPathFinaleInfo({ title: user.examPath.title, totalNodes: epNodes.length, days: user.examPath.days }); }
                                                                else { playSfx('WRONG'); alert(`Còn ${epNodes.length - doneCount} Ải nữa là chạm tới ĐẠO THÀNH! Cố lên!`); }
                                                            }} className={`exam-node-btn exam-node-final ${allDone ? 'exam-node-final-done' : 'exam-node-locked'}`}>{allDone ? '🏆' : '🔒'}</button>
                                                            <span className="tk-ink exam-node-label" style={{ color: allDone ? '#facc15' : undefined }}>ĐẠO THÀNH<span className={`block ${allDone ? 'text-yellow-300' : 'text-zinc-500'}`}>{allDone ? 'ĐÃ VIÊN MÃN' : `${doneCount}/${epNodes.length} Ải`}</span></span>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                )
                            )}
                            {/* ===== TAB: BÁT QUÁI ĐỒ (biểu đồ mạng nhện phân tích thực lực) ===== */}
                            {examPathTab === 'RADAR' && (
                                <div className="animate-fadeIn space-y-4">
                                    {!user.examPath?.active ? (
                                        <p className="text-[11px] text-zinc-600 text-center py-10 italic">Hãy khai mở 1 Đạo Lộ ở tab ĐẠO ĐỒ trước!</p>
                                    ) : Object.keys(examPathTopicMastery).length === 0 ? (
                                        <p className="text-[11px] text-zinc-600 text-center py-10 italic">Chưa có dữ liệu - hoàn thành ít nhất 1 Ải để xem Bát Quái Đồ!</p>
                                    ) : (
                                        <>
                                            <RadarChart data={examPathTopicMastery} />
                                            <MasteryCard profiles={alepLoadProfiles(user && user.uid)} uiMode={uiMode} />
                                            <button onClick={getExamPathAiAdvice} disabled={examPathRadarLoading} className="w-full border border-indigo-500 text-indigo-300 py-3 text-[10px] font-black uppercase disabled:opacity-50">{examPathRadarLoading ? '🔮 AI ĐANG PHÂN TÍCH...' : '🔮 XIN SƯ PHỤ AI NHẬN XÉT'}</button>
                                            {examPathRadarAdvice && <div className="bg-indigo-950/40 border border-indigo-800 p-3 text-[11px] text-indigo-200 italic leading-relaxed animate-fadeIn">{examPathRadarAdvice}</div>}
                                        </>
                                    )}
                                </div>
                            )}
                            {/* ===== TAB: ĐẠO HỮU BẢNG (BXH thời gian luyện thi 4h00-23h00, reset mỗi ngày) ===== */}
                            {examPathTab === 'BOARD' && (
                                <div className="animate-fadeIn space-y-3">
                                    <div className="bg-black/60 border border-emerald-600/50 p-3 text-center">
                                        <p className="text-[9px] text-emerald-400 font-black uppercase mb-1">{examPathWindowOpen ? '🟢 Đang Tính Điểm (4h00-23h00)' : '🔴 Ngoài Khung Giờ Tính Điểm'}</p>
                                        <p className="text-[9px] text-zinc-400">Chốt hạng & làm mới sau: <span className="text-yellow-400 font-mono">{examPathTimeLeftStr}</span></p>
                                    </div>
                                    <p className="text-[9px] text-zinc-500 text-center italic">Điểm = số phút luyện thi tích luỹ trong khung giờ 4h00-23h00 hôm nay.</p>
                                    {/* 🆕 NÊU RÕ PHẦN THƯỞNG: trước đây chỉ có 1 dòng chữ chung chung "Top 3 nhận Danh Hiệu Phong Thái
                                        miễn phí!", không nói rõ TỪNG hạng nhận danh hiệu gì - khác với Phong Thần Bảng đã có sẵn dải
                                        thưởng rõ ràng (+5000/+3000/+1000 CT theo từng Top). Nay thêm dải xem trước tương tự, lấy đúng
                                        dữ liệu từ EXAM_PATH_TITLES để không thể lệch với danh hiệu thật sự phát ra. */}
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="bg-yellow-900/20 border border-yellow-600 p-2"><span className="block text-base">🥇</span><span className="text-[8px] text-yellow-400 font-black block">TOP 1</span><span className="text-[7px] text-zinc-400 block leading-tight mt-0.5">{EXAM_PATH_TITLES[0].name}</span></div>
                                        <div className="bg-gray-800/30 border border-gray-400 p-2"><span className="block text-base">🥈</span><span className="text-[8px] text-gray-300 font-black block">TOP 2</span><span className="text-[7px] text-zinc-400 block leading-tight mt-0.5">{EXAM_PATH_TITLES[1].name}</span></div>
                                        <div className="bg-orange-900/20 border border-orange-500 p-2"><span className="block text-base">🥉</span><span className="text-[8px] text-orange-400 font-black block">TOP 3</span><span className="text-[7px] text-zinc-400 block leading-tight mt-0.5">{EXAM_PATH_TITLES[2].name}</span></div>
                                    </div>
                                    <p className="text-[8px] text-zinc-600 text-center italic">Danh hiệu miễn phí, không cộng thêm Linh Thạch/Danh Vọng - chọn hiển thị ở tab PHONG THƯỞNG.</p>
                                    <div className="space-y-2">
                                        {examPathBoardList.length === 0 && <p className="text-[11px] text-zinc-600 text-center py-6 italic">{core.usersLive ? 'Chưa ai luyện thi hôm nay - hãy là người đầu tiên!' : T('Đang tải bảng xếp hạng...', 'Loading the ranking...')}</p>}
                                        {examPathBoardList.map((p, i) => (
                                            <div key={p.uid} className={`flex justify-between items-center p-3 border ${i===0?'border-yellow-500 bg-yellow-900/10':i===1?'border-gray-400 bg-gray-800/20':i===2?'border-orange-500 bg-orange-900/10':'border-zinc-800 bg-black/40'} ${p.uid===user.uid?'border-l-4 border-l-cyan-400':''}`}>
                                                <div className="flex items-center gap-3 overflow-hidden"><span className="text-[13px] font-black w-6 text-center text-zinc-400 flex-shrink-0">#{i+1}</span><img src={p.photo} className="w-9 h-9 object-cover border border-zinc-700 flex-shrink-0" alt="avatar" /><UserName u={p} cls="text-[11px] truncate" /></div>
                                                <span className="text-emerald-400 font-black text-[12px] flex-shrink-0 ml-2">⏱️ {(p.examPathDailyScore||0).toFixed(1)}p</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {/* ===== TAB: BẢNG PHONG THƯỞNG (danh hiệu đã nhận từ Đạo Hữu Bảng) ===== */}
                            {examPathTab === 'REWARDS' && (
                                <div className="animate-fadeIn space-y-3">
                                    <p className="text-[10px] text-zinc-400 text-center italic px-2 mb-2">Danh Hiệu Phong Thái nhận được từ Đạo Hữu Bảng - chọn 1 để hiển thị cạnh tên (hoặc gỡ bất kỳ lúc nào).</p>
                                    <div className="grid grid-cols-3 gap-2 text-center mb-4">
                                        <div className="bg-yellow-900/20 border border-yellow-600 p-2"><span className="block text-lg">🥇</span><span className="text-[9px] text-yellow-400 font-black">TOP 1</span></div>
                                        <div className="bg-gray-800/30 border border-gray-400 p-2"><span className="block text-lg">🥈</span><span className="text-[9px] text-gray-300 font-black">TOP 2</span></div>
                                        <div className="bg-orange-900/20 border border-orange-500 p-2"><span className="block text-lg">🥉</span><span className="text-[9px] text-orange-400 font-black">TOP 3</span></div>
                                    </div>
                                    <div className="space-y-2">
                                        <div onClick={()=>setExamPathActiveTitle(null)} className={`p-3 border cursor-pointer text-[10px] font-bold ${!user.examPathActiveTitle?'border-emerald-500 text-emerald-300 bg-emerald-900/20':'border-zinc-800 text-zinc-500'}`}>Không hiển thị danh hiệu</div>
                                        {EXAM_PATH_TITLES.map(t => {
                                            const owned = (user.examPathTitles||[]).includes(t.id);
                                            return (
                                                <div key={t.id} onClick={()=> owned && setExamPathActiveTitle(t.id)} className={`p-3 border flex justify-between items-center text-[10px] font-bold ${!owned?'border-zinc-800 text-zinc-500 opacity-70':user.examPathActiveTitle===t.id?'border-emerald-500 bg-emerald-900/20 cursor-pointer':'border-zinc-800 text-zinc-400 cursor-pointer'}`}>
                                                    <span className={t.class}>{t.name}</span>
                                                    <span>{owned ? (user.examPathActiveTitle===t.id?'✅':'') : '🔒'}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
    );
}
