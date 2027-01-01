// File nghe cho bất kỳ Ải/Bí Tịch nào: chọn từ máy, chỉ dùng trong lượt làm (không tải lên mạng, không lưu).
const { useState } = React;
export function QuizAudio() {
    const [list, setList] = useState(() => { const v = window.__tkQuizAudio || []; window.__tkQuizAudio = null; return v; });
    return (
        <div className="border border-pink-800 p-2 mb-2 space-y-1 w-full">
            <label className="block text-[10px] font-black text-pink-300 uppercase cursor-pointer py-1">🎧 + Thêm file nghe bài tập<input type="file" accept="audio/*,.mp3,.m4a,.wav" multiple className="hidden" onChange={e => { const f = [...e.target.files].map(x => ({ name: x.name, url: URL.createObjectURL(x) })); setList(l => [...l, ...f]); e.target.value = ''; }} /></label>
            {list.map(a => <div key={a.url}><p className="text-[10px] text-zinc-400 truncate">{a.name}</p><audio controls src={a.url} onEnded={() => window.dispatchEvent(new Event('tkbc-listened'))} className="w-full h-8" /></div>)}
        </div>
    );
}
