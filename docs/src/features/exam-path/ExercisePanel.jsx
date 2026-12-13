// AI cắt bài tập in trong giáo trình thành Ải trắc nghiệm (lưu trên máy này).
import { geminiGenerateContent } from '../../lib/gemini.js';
const { useState } = React;

export const exKey = (contentKey, title) => 'tkbc_ex_' + (contentKey || '') + '_' + String(title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
export const loadEx = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
const b64 = async (url) => { const blob = await (await fetch(url)).blob(); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ inline_data: { mime_type: blob.type || 'image/jpeg', data: String(r.result).split(',')[1] } }); r.onerror = no; r.readAsDataURL(blob); }); };
const PROMPT = 'Đây là các trang giáo trình ngoại ngữ (và file nghe nếu có). Chỉ lấy các BÀI TẬP in trong sách, giữ đúng thứ tự, giải đúng đáp án. Mỗi câu chuyển thành trắc nghiệm 1 đáp án (đúng/sai, điền từ, nối, sắp xếp cũng chuyển thành lựa chọn). Câu cần hình mà không tả được bằng chữ thì bỏ qua. Câu nghe mà không có file nghe tương ứng thì bỏ qua. Trả về JSON: [{"title":"tên bài tập","track":"mã file nghe in trên sách hoặc rỗng","questions":[{"q":"đề đầy đủ","o":["...","..."],"c":0,"exp":"giải thích ngắn tiếng Việt"}]}]';

export function ExercisePanel({ storeKey, pages = [], audio = [], loadPageUrl, loadAudioUrl, apiKey, onStart }) {
    const [sets, setSets] = useState(() => loadEx(storeKey)), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [files, setFiles] = useState([]), [sounds, setSounds] = useState([]);
    const cutAll = async () => {
        if (!apiKey) return setMsg('Chưa có API Key Gemini (thêm trong phần cài đặt AI).');
        setBusy(true); setMsg('');
        try {
            const parts = [{ text: PROMPT }];
            if (files.length) for (const f of files) {
                if (/\.docx$/i.test(f.name)) { if (!window.mammoth) throw new Error('Thư viện đọc Word chưa tải xong, thử lại.'); parts.push({ text: (await window.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value }); }
                else if (/\.txt$/i.test(f.name)) parts.push({ text: await f.text() });
                else { const u = URL.createObjectURL(f); parts.push(await b64(u)); URL.revokeObjectURL(u); }
            }
            else for (const p of pages.slice(0, 10)) { const u = await loadPageUrl(p); if (u) { parts.push({ text: 'Trang ' + p }, await b64(u)); URL.revokeObjectURL(u); } }
            if (parts.length === 1) throw new Error('Chưa có file bài tập (hoặc máy này không có ảnh trang sách).');
            for (const f of sounds) { const u = URL.createObjectURL(f); parts.push({ text: 'File nghe ' + f.name }, await b64(u)); URL.revokeObjectURL(u); }
            if (JSON.stringify(parts).length > 18e6) throw new Error('File quá nặng (khoảng 13 MB là tối đa). Hãy chia nhỏ rồi thêm từng phần.');
            let size = 0;
            for (const a of audio) { const u = await loadAudioUrl(a.id); if (!u) continue; const x = await b64(u); URL.revokeObjectURL(u); size += x.inline_data.data.length; if (size > 12e6) break; parts.push({ text: 'File nghe ' + (a.track || a.name) }, x); }
            const data = await geminiGenerateContent(apiKey, parts, false, { responseMimeType: 'application/json' });
            const raw = JSON.parse(String(data.candidates?.[0]?.content?.parts?.[0]?.text || '[]').replace(/```json|```/g, ''));
            const out = (Array.isArray(raw) ? raw : []).map(s => ({ title: String(s.title || 'Bài tập'), track: String(s.track || ''), questions: (s.questions || []).filter(q => q.q && Array.isArray(q.o) && q.o.length > 1 && q.o[q.c] !== undefined).map(q => ({ q: q.q, o: q.o.map(String), c: q.c, type: 'single', exp: q.exp || '' })) })).filter(s => s.questions.length);
            if (!out.length) throw new Error('AI không tìm thấy bài tập nào trong các trang này.');
            const all = files.length ? [...sets, ...out] : out; localStorage.setItem(storeKey, JSON.stringify(all)); setSets(all); setFiles([]);
        } catch (e) { setMsg('Chưa cắt được: ' + ((e && e.message) || e)); }
        setBusy(false);
    };
    return (
        <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
                <label className="tk-tile border-sky-600 text-sky-300"><span className="text-3xl">📄</span><span className="text-[11px] font-black uppercase">{files.length ? files.length + ' file bài tập' : 'Bổ sung file bài tập'}</span><span className="text-[10px] text-zinc-500">PDF, Word, ảnh, TXT</span><input type="file" accept=".pdf,.docx,.txt,image/*" multiple className="hidden" onChange={e => { setFiles([...e.target.files]); e.target.value = ''; }} /></label>
                <label className="tk-tile border-pink-600 text-pink-300"><span className="text-3xl">🎧</span><span className="text-[11px] font-black uppercase">{sounds.length ? sounds.length + ' audio bài tập' : 'Audio bài tập'}</span><span className="text-[10px] text-zinc-500">MP3, M4A, WAV</span><input type="file" accept="audio/*,.mp3,.m4a,.wav" multiple className="hidden" onChange={e => { setSounds([...e.target.files]); e.target.value = ''; }} /></label>
            </div>
            <button disabled={busy || (!files.length && !pages.length)} onClick={cutAll} className="w-full bg-yellow-500 text-black py-3 text-xs font-black uppercase disabled:opacity-50">{busy ? '⏳ AI đang cắt bài tập...' : sets.length ? '✂ Cắt lại bài tập' : '✂ AI cắt bài tập thành Ải'}</button>
            {msg && <p className="text-[11px] text-orange-400">{msg}</p>}
            {sets.map((s, i) => <button key={i} onClick={() => onStart(s, sounds.map(f => ({ name: f.name, url: URL.createObjectURL(f) })))} className="w-full text-left border-2 border-emerald-800 bg-zinc-900 p-3"><span className="block text-sm font-black text-white">⚔ Ải {i + 1}: {s.title}</span><span className="text-[10px] text-zinc-400">{s.questions.length} câu{s.track ? ' · 🎧 ' + s.track : ''} · đáp án do AI giải, nên đối chiếu lại</span></button>)}
        </div>
    );
}
