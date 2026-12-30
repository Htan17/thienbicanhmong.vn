
const { useState, useEffect } = React;

function NodeAudio({ node, exampath }) {
    const { loadAudioUrl, removeNodeAudio, attachAudioFiles } = exampath;
    const list = node.audio || [];
    const [urls, setUrls] = useState({});
    useEffect(() => { let dead = false; const made = []; (async () => { const m = {}; for (const a of list) { try { const u = await loadAudioUrl(a.id); if (u) { m[a.id] = u; made.push(u); } } catch (e) {} } if (!dead) setUrls(m); })(); return () => { dead = true; made.forEach(u => URL.revokeObjectURL(u)); }; }, [list.map(a => a.id).join(',')]);
    return (
        <div className="text-left bg-black/40 border border-zinc-800 p-3 mb-4 space-y-2">
            <p className="text-[9px] text-pink-400 font-black uppercase">🎧 Audio bài nghe ({list.length})</p>
            {list.map(a => (
                <div key={a.id} className="space-y-1">
                    <div className="flex justify-between gap-2"><span className="text-[10px] text-zinc-300 truncate">{a.name}</span><button onClick={() => removeNodeAudio(node, a.id)} className="text-red-500 text-[10px] font-black flex-shrink-0">✕</button></div>
                    {urls[a.id] ? <audio controls preload="none" src={urls[a.id]} className="w-full h-8" /> : <p className="text-[9px] text-orange-400 italic">Audio này nằm trên thiết bị khác - hãy gắn lại tệp ở máy này.</p>}
                </div>
            ))}
            <label className="block w-full border border-pink-800 text-pink-300 py-2 text-[9px] font-black uppercase text-center cursor-pointer">+ Gắn audio hoặc 1 tệp ZIP cho ngày này<input type="file" accept="audio/*,.mp3,.m4a,.wav,.zip,application/zip" multiple className="hidden" onChange={e => { const fl = e.target.files; attachAudioFiles(fl, node.id); e.target.value = ''; }} /></label>
        </div>
    );
}

export function ExamPathNodeModal({ exampath, quiz }) {
    const { examPathViewNode, setExamPathViewNode, saveNodeVocabDeck, setExamPathStudyNode, hydrateLesson } = exampath;
    const [full, setFull] = useState(null);   // nội dung đầy đủ của Ải (tải từ tài liệu riêng với sách scan)
    useEffect(() => { let dead = false; setFull(null); if (examPathViewNode.lesson) hydrateLesson(examPathViewNode).then(l => { if (!dead) setFull(l); }).catch(() => {}); return () => { dead = true; }; }, [examPathViewNode.id]);
    const lesson = full || examPathViewNode.lesson;
    const { startExamPathNode } = quiz;
    return (
                    <div className="absolute inset-0 bg-black/90 z-[250] flex items-center justify-center p-4 animate-fadeIn" onClick={()=>setExamPathViewNode(null)}>
                        <div className="bg-zinc-900 border-2 border-emerald-600 p-6 w-full max-w-sm text-center max-h-[90vh] overflow-y-auto custom-scrollbar" onClick={e=>e.stopPropagation()}>
                            <h3 className="text-lg font-black text-emerald-400 mb-1 uppercase">{examPathViewNode.title}</h3>
                            <p className="text-[9px] text-zinc-500 font-bold uppercase mb-4">{examPathViewNode.type === 'boss' ? '👹 Ải Boss Tổng Kết' : examPathViewNode.type === 'review' ? '🔁 Ải Ôn Tập' : '📖 Ải Thường'} · {examPathViewNode.questions.length} câu</p>
                            {examPathViewNode.topics?.length > 0 && <div className="flex flex-wrap gap-1 justify-center mb-4">{examPathViewNode.topics.map(t => <span key={t} className="text-[8px] bg-zinc-800 text-zinc-400 px-2 py-1">{t}</span>)}</div>}
                            {lesson && (lesson.summary || lesson.vocab?.length > 0 || lesson.grammar?.length > 0) && (
                                <div className="text-left bg-black/40 border border-zinc-800 p-3 mb-4 max-h-56 overflow-y-auto custom-scrollbar space-y-2">
                                    {lesson.summary && <p className="text-[11px] text-zinc-300 leading-relaxed">{lesson.summary}</p>}
                                    {lesson.grammar?.length > 0 && <div><p className="text-[9px] text-cyan-400 font-black uppercase mb-1">Ngữ pháp</p>{lesson.grammar.map((g, i) => <p key={i} className="text-[10px] text-zinc-400">• {g}</p>)}</div>}
                                    {lesson.vocab?.length > 0 && <div><p className="text-[9px] text-yellow-500 font-black uppercase mb-1">Từ vựng ({lesson.vocab.length})</p>{lesson.vocab.map((v, i) => <p key={i} className="text-[10px] text-zinc-300"><b className="text-white">{v.original}</b>{v.pinyin ? ' (' + v.pinyin + ')' : ''} - {v.translated}</p>)}</div>}
                                    {lesson.vocab?.length > 0 && <button onClick={()=>saveNodeVocabDeck(examPathViewNode)} className="w-full border border-sky-700 text-sky-300 py-2 text-[9px] font-black uppercase">📇 Lưu từ vựng ngày này thành bộ thẻ</button>}
                                </div>
                            )}
                            
                            {examPathViewNode.type === 'lesson' && examPathViewNode.lesson && <NodeAudio node={examPathViewNode} exampath={exampath} />}
                            {examPathViewNode.bestScore != null && <p className="text-[10px] text-yellow-500 font-black mb-4">Điểm tốt nhất: {examPathViewNode.bestScore}%</p>}
                            <div className="flex gap-2">
                                <button onClick={()=>setExamPathViewNode(null)} className="flex-1 bg-zinc-800 text-zinc-400 py-3 text-[10px] font-black uppercase">Đóng</button>
                                {examPathViewNode.type === 'lesson' && lesson && ((lesson.pages || []).length > 0 || (lesson.sentences || []).length > 0 || (lesson.vocab || []).length > 0 || (lesson.counts && lesson.counts.v > 0)) && <button onClick={() => { const n = examPathViewNode; setExamPathViewNode(null); setExamPathStudyNode(n); }} className="flex-[1.4] bg-indigo-600 hover:bg-indigo-500 text-white py-3 text-[10px] font-black uppercase">📖 HỌC BÀI</button>}
                                <button onClick={()=>{ const n = examPathViewNode; setExamPathViewNode(null); startExamPathNode(n); }} className="flex-1 bg-emerald-600 text-black py-3 text-[10px] font-black uppercase">⚔ QUIZ</button>
                            </div>
                        </div>
                    </div>
    );
}
