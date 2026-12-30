// AI cắt bài tập in trong giáo trình thành Ải trắc nghiệm (lưu trên máy này).
import { geminiGenerateContent } from '../../lib/gemini.js';
import { parseExam, solveExam } from '../../lib/examParse.js';
import { addUnit } from '../library/UnitGates.jsx';
import { loadPdfJs } from '../../lib/pdfText.js';
const { useState } = React;

export const exKey = (contentKey, title) => 'tkbc_ex_' + (contentKey || '') + '_' + String(title || '').replace(/\s*\(\d+\/\d+\)\s*$/, '');
export const loadEx = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
const b64 = async (url) => { const blob = await (await fetch(url)).blob(); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ inline_data: { mime_type: blob.type || 'image/jpeg', data: String(r.result).split(',')[1] } }); r.onerror = no; r.readAsDataURL(blob); }); };
const dataPart = (url) => ({ inline_data: { mime_type: 'image/jpeg', data: url.split(',')[1] } });
const shrink = async (src, w, h) => { const k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); return dataPart(c.toDataURL('image/jpeg', 0.75)); };
// Đọc 1 tệp thành nhiều phần nhỏ (PDF -> từng trang ảnh) để không giới hạn số tệp / số trang.
async function* partsOf(f) {
    if (/\.pdf$/i.test(f.name)) {
        const lib = await loadPdfJs(), url = URL.createObjectURL(f);
        try { const pdf = await lib.getDocument({ url }).promise;
            for (let n = 1; n <= pdf.numPages; n++) { const page = await pdf.getPage(n), vp = page.getViewport({ scale: 1.6 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; yield { text: f.name + ' - trang ' + n }; yield await shrink(c, c.width, c.height); }
        } finally { URL.revokeObjectURL(url); }
    } else if (/\.docx$/i.test(f.name)) { if (!window.mammoth) throw new Error('Thư viện đọc Word chưa tải xong, thử lại.'); yield { text: f.name + '\n' + (await window.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value }; }
    else if (/\.txt$/i.test(f.name)) yield { text: f.name + '\n' + await f.text() };
    else { const bmp = await createImageBitmap(f); yield { text: f.name }; yield await shrink(bmp, bmp.width, bmp.height); }
}
const PROMPT = 'Đây là các trang giáo trình ngoại ngữ (và file nghe nếu có). Chỉ lấy các BÀI TẬP in trong sách, giữ đúng thứ tự, giải đúng đáp án. Mỗi câu chuyển thành trắc nghiệm 1 đáp án (đúng/sai, điền từ, nối, sắp xếp cũng chuyển thành lựa chọn). Câu cần hình mà không tả được bằng chữ thì bỏ qua. Câu nghe mà không có file nghe tương ứng thì bỏ qua. Trả về JSON: [{"title":"tên bài tập","track":"mã file nghe in trên sách hoặc rỗng","questions":[{"q":"đề đầy đủ","o":["...","..."],"c":0,"exp":"giải thích ngắn tiếng Việt"}]}]';

export function ExercisePanel({ uid, storeKey, pages = [], audio = [], loadPageUrl, loadAudioUrl, apiKey, onStart }) {
    const [sets, setSets] = useState(() => loadEx(storeKey)), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [files, setFiles] = useState([]), [sounds, setSounds] = useState([]);
    const cutAll = async (exam) => {
        if (!apiKey) return setMsg('Chưa có API Key Gemini (thêm trong phần cài đặt AI).');
        setBusy(true); setMsg('');
        const found = [], chia = []; let done = 0, skipped = 0;
        const save = () => {
            const qs = found.flatMap(x => x.questions);
            const add = exam ? (qs.length ? [{ title: 'Đề kiểm tra ' + new Date().toLocaleDateString('vi-VN'), track: '', questions: qs }] : []) : found;
            const all = files.length ? [...sets, ...add] : add;
            if (!add.length) return false;
            setSets(all); try { localStorage.setItem(storeKey, JSON.stringify(all)); } catch (e) { setMsg('Bộ nhớ trình duyệt đã đầy: đề này chỉ giữ đến khi tải lại trang.'); } return true;
        };
        try {
            const audioParts = []; let audioSize = 0;
            const addAudio = async (label, url) => { const x = await b64(url), n = x.inline_data.data.length; if (audioSize + n > 9e6) { skipped++; return; } audioSize += n; audioParts.push({ text: 'File nghe ' + label }, x); };
            for (const f of sounds) { const u = URL.createObjectURL(f); await addAudio(f.name, u); URL.revokeObjectURL(u); }
            for (const a of audio) { const u = await loadAudioUrl(a.id); if (u) { await addAudio(a.track || a.name, u); URL.revokeObjectURL(u); } }
            let batch = [], size = 0, imgs = 0;
            const send = async () => {
                if (!batch.length) return;
                setMsg('AI đang đọc phần ' + (++done) + '...');
                const note = exam ? ' Đây là các tệp của một ĐỀ KIỂM TRA: lấy đủ mọi câu hỏi; nếu có tệp đáp án thì theo đáp án đó.' : '';
                const data = await geminiGenerateContent(apiKey, [{ text: PROMPT + note }, ...batch, ...audioParts], false, { responseMimeType: 'application/json' });
                const raw = JSON.parse(String(data.candidates?.[0]?.content?.parts?.[0]?.text || '[]').replace(/```json|```/g, ''));
                (Array.isArray(raw) ? raw : []).forEach(x => { const questions = (x.questions || []).filter(q => q.q && Array.isArray(q.o) && q.o.length > 1 && q.o[q.c] !== undefined).map(q => ({ q: q.q, o: q.o.map(String), c: q.c, type: 'single', exp: q.exp || '' })); if (questions.length) found.push({ title: String(x.title || 'Bài tập'), track: String(x.track || ''), questions }); });
                batch = []; size = 0; imgs = 0;
            };
            const push = async (part) => { const n = part.inline_data ? part.inline_data.data.length : part.text.length; if (imgs >= 8 || size + n > 7e6) await send(); batch.push(part); size += n; if (part.inline_data) imgs++; };
            if (files.length) for (const f of files) {
                // Đề Word/TXT đúng khuôn PART / Question: tách bằng quy tắc, đủ câu, AI chỉ giải đáp án.
                if (/\.(docx|txt)$/i.test(f.name)) {
                    const text = /\.txt$/i.test(f.name) ? await f.text() : (await window.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
                    const parsed = parseExam(text);
                    if (uid && parsed.reduce((n, x) => n + x.questions.length, 0) >= 30) { // đề lớn: chia ải/đề ở trang chủ, không gộp cả nghìn câu vào một lượt
                        addUnit(uid, f.name.replace(/\.[^.]+$/, ''), parsed); chia.push(f.name); continue;
                    }
                    if (parsed.reduce((n, x) => n + x.questions.length, 0) >= 10) {
                        const r = await solveExam(apiKey, parsed, (n, t) => setMsg(f.name + ': AI đang giải ' + n + '/' + t + ' câu...'));
                        found.push(...r.sets);
                        if (r.error) throw r.error;
                        continue;
                    }
                }
                for await (const part of partsOf(f)) await push(part);
            }
            else for (const pg of pages) { const u = await loadPageUrl(pg); if (u) { await push({ text: 'Trang ' + pg }); await push(await b64(u)); URL.revokeObjectURL(u); } }
            await send();
            const kept = save();
            if (!kept && !chia.length) throw new Error('AI không tìm thấy câu hỏi nào.');
            setFiles([]); setMsg(chia.length ? 'Đã chia ' + chia.length + ' đề lớn thành ải và đề ở mục "Đề chia ải" trên Trang Chủ (AI chỉ giải khi bạn mở). ' : '' + (skipped ? skipped + ' file nghe quá nặng nên AI không nghe được (vẫn phát được khi làm bài nếu chọn ở ô audio).' : ''));
        } catch (e) { const kept = save(); setMsg((kept ? 'Mới làm được một phần, đã lưu phần đó. ' : 'Chưa làm được: ') + ((e && e.message) || e)); }
        setBusy(false);
    };
    return (
        <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
                <label className="tk-tile border-sky-600 text-sky-300"><span className="text-3xl">📄</span><span className="text-[11px] font-black uppercase">{files.length ? files.length + ' file bài tập' : 'Bổ sung file bài tập'}</span><span className="text-[10px] text-zinc-500">PDF, Word, ảnh, TXT</span><input type="file" accept=".pdf,.docx,.txt,image/*" multiple className="hidden" onChange={e => { const picked = [...e.target.files]; setFiles(v => [...v, ...picked]); e.target.value = ''; }} /></label>
                <label className="tk-tile border-pink-600 text-pink-300"><span className="text-3xl">🎧</span><span className="text-[11px] font-black uppercase">{sounds.length ? sounds.length + ' audio bài tập' : 'Audio bài tập'}</span><span className="text-[10px] text-zinc-500">MP3, M4A, WAV</span><input type="file" accept="audio/*,.mp3,.m4a,.wav" multiple className="hidden" onChange={e => { const picked = [...e.target.files]; setSounds(v => [...v, ...picked]); e.target.value = ''; }} /></label>
            </div>
            {files.concat(sounds).length > 0 && <div className="flex flex-wrap gap-1">{files.concat(sounds).map((f, i) => <button key={i} onClick={() => { setFiles(v => v.filter(x => x !== f)); setSounds(v => v.filter(x => x !== f)); }} className="border border-zinc-700 text-zinc-300 px-2 py-1 text-[10px] max-w-full truncate">{f.name} ✕</button>)}</div>}
            <div className="grid grid-cols-2 gap-2">{[[false, '✂ AI cắt thành Ải', 'bg-yellow-500'], [true, '📝 Làm đề kiểm tra', 'bg-emerald-500']].map(([exam, label, color]) => <button key={label} disabled={busy || (!files.length && !pages.length)} onClick={() => cutAll(exam)} className={color + ' text-black py-3 text-xs font-black uppercase disabled:opacity-50'}>{busy ? '⏳ Đang làm...' : label}</button>)}</div>
            {msg && <p className="text-[11px] text-orange-400">{msg}</p>}
            {sets.map((s, i) => <button key={i} onClick={() => onStart(s, sounds.map(f => ({ name: f.name, url: URL.createObjectURL(f) })))} className="w-full text-left border-2 border-emerald-800 bg-zinc-900 p-3"><span className="block text-sm font-black text-white">⚔ Ải {i + 1}: {s.title}</span><span className="text-[10px] text-zinc-400">{s.questions.length} câu{s.track ? ' · 🎧 ' + s.track : ''} · đáp án do AI giải, nên đối chiếu lại</span></button>)}
        </div>
    );
}
