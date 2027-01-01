// ============================================================
// 🎧 AUDIO GIÁO TRÌNH -> GẮN VÀO ĐÚNG NGÀY/BÀI.
// Phần THUẦN (matchByName, buildAudioMatchPrompt, parseAudioMatchJson) test được ở textbookAudio.test.mjs.
// Phần lưu trữ (IndexedDB) chỉ chạy trên trình duyệt: file âm thanh nằm TRÊN MÁY người học (hồ sơ Firestore giới hạn
// 1 MB nên không thể chứa audio; Firebase Storage chưa bật). Hồ sơ chỉ giữ metadata {id,name,size} để biết ngày nào có audio.
// ============================================================
import { lessonNo, extractJsonObject } from './textbook.js';

export const AUDIO_LIMITS = Object.freeze({ maxFileBytes: 1024 * 1024 * 1024, maxAiBytes: 8 * 1024 * 1024, maxPerDay: 20 });
export const isAudioFile = (f) => !!f && (/^audio\//.test(f.type || '') || /\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i.test(f.name || ''));

// Mã audio kiểu giáo trình "1-4" (bài 1, track 4): 1-4.mp3, Track 01_04, HSK3_1-4... -> { lesson, n, track:'1-4' } hoặc null.
export const fileTrack = (name) => { const base = String(name || '').replace(/\.[^.]+$/, ''); // không dùng lookbehind (Safari cũ không hỗ trợ)
    const re = /(^|[^A-Za-z0-9])(\d{1,2})\s*[-_.]\s*(\d{1,3})(?![0-9])/g; let m;
    while ((m = re.exec(base))) { const lesson = parseInt(m[2], 10), n = parseInt(m[3], 10); if (lesson > 0 && n > 0) return { lesson, n, track: lesson + '-' + n }; } // "HSK3_12-30": số 3 dính chữ HSK nên không bị nhận là bài
    return null; };
// Số trong tên tệp -> { kind: 'lesson' | 'day' | 'num', n } hoặc null.
export const fileNumber = (name) => {
    const base = String(name || '').replace(/\.[^.]+$/, '');
    const day = base.match(/(?:ngày|ngay|day)[\s_.\-]*([0-9]+)/i); if (day) return { kind: 'day', n: parseInt(day[1], 10) };
    const les = lessonNo(base); if (les != null) return { kind: 'lesson', n: les };
    const nums = base.match(/[0-9]+/g); return nums ? { kind: 'num', n: parseInt(nums[nums.length - 1], 10) } : null;
};

// nodes: các Ải (chỉ xét type 'lesson'). Trả { nodeId, how } hoặc { nodeId: null }.
export const matchByName = (name, nodes) => {
    const lessons = (nodes || []).filter(n => n.type === 'lesson');
    const ft = fileTrack(name), isDay = /(?:ngày|ngay|day)[\s_.\-]*[0-9]/i.test(String(name));
    if (ft && !isDay) { // mã audio của sách: ưu tiên Ải có đúng mã đó trong bài, rồi tới Ải chứa số bài
        const byTrack = lessons.find(x => (x.lesson && x.lesson.tracks || []).includes(ft.track)); if (byTrack) return { nodeId: byTrack.id, how: 'mã audio ' + ft.track, track: ft.track };
        const byLesson = lessons.find(x => (x.lesson && x.lesson.nos || []).includes(ft.lesson)); if (byLesson) return { nodeId: byLesson.id, how: 'bài ' + ft.lesson, track: ft.track };
    }
    const fn = fileNumber(name); if (!fn) return { nodeId: null };
    const byDay = () => { const n = lessons.find(x => x.day === fn.n); return n ? { nodeId: n.id, how: 'ngày' } : { nodeId: null }; };
    if (fn.kind === 'day') return byDay();
    const byNo = lessons.find(x => (x.lesson && x.lesson.nos || []).includes(fn.n)); if (byNo) return { nodeId: byNo.id, how: 'tên tệp' };
    const anyNos = lessons.some(x => x.lesson && x.lesson.nos && x.lesson.nos.length);
    return (fn.kind === 'num' && !anyNos) ? byDay() : { nodeId: null }; // giáo trình có số bài mà tệp không khớp -> để AI nghe và quyết định
};

// AI nghe audio rồi chọn ngày khớp nhất. brief: [{ day, title, words:[...] }]
export const buildAudioMatchPrompt = (brief) => `Đây là file âm thanh của một giáo trình ngoại ngữ. Hãy NGHE file, nhận biết nội dung (từ vựng/hội thoại/bài nghe) rồi chọn NGÀY HỌC khớp nhất trong danh sách dưới đây. Nếu không khớp ngày nào, trả day = 0.
Trả lời DUY NHẤT bằng JSON hợp lệ, không markdown: {"day":số ngày,"confidence":số từ 0 đến 1,"heard":"vài từ/câu chính nghe được"}

DANH SÁCH NGÀY:
${(brief || []).map(b => `Ngày ${b.day}: ${b.title}${b.words && b.words.length ? ' | từ: ' + b.words.slice(0, 12).join(', ') : ''}`).join('\n').slice(0, 9000)}`;

export const parseAudioMatchJson = (resp, validDays) => {
    const d = extractJsonObject(resp); const day = parseInt(d.day, 10), conf = Number(d.confidence);
    const ok = Number.isInteger(day) && (validDays || []).includes(day) && conf >= 0.5;
    return { day: ok ? day : 0, confidence: isFinite(conf) ? conf : 0, heard: String(d.heard || '').slice(0, 120) };
};

export const briefOf = (nodes) => (nodes || []).filter(n => n.type === 'lesson').map(n => ({ day: n.day, title: n.title, words: (n.lesson && n.lesson.words) || ((n.lesson && n.lesson.vocab) || []).map(v => v.original) }));

// ---------- IndexedDB (trình duyệt) ----------
const DB = 'tkbc-textbook-audio', ST = 'files';
const open = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('IndexedDB lỗi')); } catch (e) { rej(e); } });
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode); const out = fn(t.objectStore(ST)); t.oncomplete = () => { db.close(); res(out && out.result !== undefined ? out.result : undefined); }; t.onerror = () => { db.close(); rej(t.error); }; t.onabort = () => { db.close(); rej(t.error || new Error('abort')); }; }); };
export const audioKey = (pathId, audioId) => String(pathId) + ':' + audioId;
export const audioPut = (key, blob) => tx('readwrite', s => s.put(blob, key));
export const audioGet = (key) => tx('readonly', s => s.get(key));
export const audioDelete = (key) => tx('readwrite', s => s.delete(key));
export const newAudioId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Lưu các audio đã được lập kế hoạch trong Ải ({ sourceIndex } = chỉ số trong mảng tệp người học chọn) vào IndexedDB, đổi kế hoạch thành {id,...}.
// Tệp nào không lưu được (hết dung lượng trình duyệt...) bị bỏ khỏi Ải và ghi vào failed. io.put/io.newId tiêm vào để test không cần IndexedDB.
export const persistPlannedAudios = async (nodes, files, pathId, io = {}) => {
    const put = io.put || audioPut, newId = io.newId || newAudioId, failed = []; let stored = 0; const out = [];
    for (const n of nodes) {
        if (!(n.audio || []).some(a => 'sourceIndex' in a)) { out.push(n); continue; }
        const kept = [];
        for (const a of n.audio) {
            if (!('sourceIndex' in a)) { kept.push(a); continue; }
            try { const f = files[a.sourceIndex]; if (!f) throw new Error('thiếu tệp'); const id = newId(); await put(audioKey(pathId, id), f); const { sourceIndex, ...meta } = a; kept.push({ id, ...meta }); stored++; }
            catch (e) { failed.push(a.name); }
        }
        out.push({ ...n, audio: kept });
    }
    return { nodes: out, stored, failed };
};
