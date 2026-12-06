// ============================================================================
// studyTools — DỤNG CỤ HỌC TẬP của CHẾ ĐỘ HỌC TẬP (uiMode === 'study').
// Thay các vật phẩm trang trí (khung ảnh, hào quang, danh hiệu, màu tên, nền) trong Shop của chế độ Học tập.
//
// NGUYÊN TẮC:
//  - TÁCH THEO CHẾ ĐỘ: mọi dữ liệu nằm dưới khóa `tkbc_study_v1:<uid>:<mode>`. Hiện chỉ chế độ 'study' có dụng cụ;
//    chế độ 'thienkieu' (Bí Tịch) KHÔNG đọc/ghi gì ở đây (mọi hàm trả về rỗng / không làm gì với mode khác 'study').
//  - KHÔNG đụng kinh tế: không đọc/ghi spirit, fame, inventory, rank... và không gọi firebaseDataService / Cloud Functions.
//    Dụng cụ miễn phí, bật/tắt tự do, lưu cục bộ trên thiết bị (localStorage) theo từng tài khoản.
//  - Không ném lỗi ra ngoài: localStorage hỏng/đầy => hàm trả giá trị mặc định.
// ============================================================================
export const STUDY_MODE = 'study';

export const STUDY_TOOLS = [
    { id: 'st_flag', icon: '🚩', name: 'Cờ Đánh Dấu', short: 'Đánh dấu', desc: 'Đánh dấu câu hỏi khó khi đang làm bài, xem lại trong Sổ Học Tập.' },
    { id: 'st_wrongbook', icon: '📕', name: 'Sổ Câu Sai', short: 'Câu sai', desc: 'Tự lưu mọi câu làm sai kèm đáp án đúng; câu làm đúng lại sẽ được gỡ khỏi sổ.' },
    { id: 'st_note', icon: '📝', name: 'Ghi Chú Câu Hỏi', short: 'Ghi chú', desc: 'Viết ghi chú riêng cho từng câu hỏi ngay lúc làm bài.' },
    { id: 'st_dict', icon: '🔎', name: 'Tra Từ Vựng', short: 'Tra từ', desc: 'Tra nghĩa từ trong sổ từ vựng của bạn và thêm từ mới ngay khi gặp.' },
    { id: 'st_timer', icon: '⏱️', name: 'Đồng Hồ Tập Trung', short: 'Hẹn giờ', desc: 'Đếm giờ học tập trung (25/5, 15 hoặc 45 phút), nhắc nghỉ khi hết giờ.' },
    { id: 'st_review', icon: '🔁', name: 'Ôn Tập Cách Quãng', short: 'Ôn tập', desc: 'Ôn lại câu sai và câu đã đánh dấu theo lịch 1 – 3 – 7 – 14 ngày.' },
];
export const STUDY_TOOL_IDS = STUDY_TOOLS.map(t => t.id);

// Loại vật phẩm TRANG TRÍ bị ẩn khỏi Shop + giao diện của chế độ Học tập (dữ liệu sở hữu/trang bị vẫn nguyên, chỉ không hiển thị ở chế độ này)
export const DECORATION_FIELDS = ['frame', 'nameFrame', 'nameColor', 'aura', 'appTheme'];
export const isStudyMode = (mode) => mode === STUDY_MODE;
export const currentMode = () => (typeof window !== 'undefined' && window.__uiMode === 'study' ? 'study' : 'thienkieu');

// Bản hồ sơ dùng để HIỂN THỊ: ở chế độ Học tập bỏ các trường trang trí; chế độ khác trả NGUYÊN đối tượng (cùng tham chiếu).
export const viewUser = (u, mode = currentMode()) => {
    if (!u || !isStudyMode(mode)) return u;
    const c = { ...u }; DECORATION_FIELDS.forEach(k => { c[k] = ''; });
    if (Array.isArray(u.inventory)) c.inventory = u.inventory.filter(id => id !== 'aura_laoma');
    return c;
};

// ---------- lưu trữ ----------
const keyOf = (uid, mode) => 'tkbc_study_v1:' + uid + ':' + mode;
const blank = () => ({ v: 1, equipped: [], flags: {}, wrong: {}, notes: {}, vocab: {}, timer: { mins: 25, endsAt: 0, phase: 'idle', done: 0 } });
export const createStudyStore = (deps = {}) => {
    const st = deps.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    const now = deps.now || (() => Date.now());
    const cache = new Map();
    const read = (uid, mode) => {
        if (!uid || !isStudyMode(mode)) return blank();
        const k = keyOf(uid, mode);
        try { const raw = st && st.getItem(k); const d = raw ? JSON.parse(raw) : null; return d && d.v === 1 ? { ...blank(), ...d } : blank(); } catch (e) { return blank(); }
    };
    const write = (uid, mode, data) => { if (!uid || !isStudyMode(mode)) return false; try { st && st.setItem(keyOf(uid, mode), JSON.stringify(data)); return true; } catch (e) { return false; } };
    const mutate = (uid, mode, fn) => { if (!uid || !isStudyMode(mode)) return null; const d = read(uid, mode); const r = fn(d); write(uid, mode, d); return r; };
    return { read, write, mutate, now, cache };
};
const defaultStore = createStudyStore();

// Mã câu hỏi ổn định (không phụ thuộc thứ tự đáp án đã xáo): băm nội dung đề.
export const questionId = (q) => {
    const t = String((q && q.q) || '').replace(/\s+/g, ' ').trim().toLowerCase();
    let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'q' + h.toString(36) + t.length.toString(36);
};
// Đáp án đúng dạng chữ để lưu vào sổ (đủ cho mọi loại câu; không cần giữ chỉ số đáp án đã xáo)
export const correctText = (q) => {
    if (!q) return '';
    const o = Array.isArray(q.o) ? q.o : [];
    const L = (i) => String.fromCharCode(65 + i) + '. ' + (o[i] != null ? o[i] : '');
    if (Array.isArray(q.c)) return q.c.map(L).join(' | ');
    if (typeof q.c === 'number' && o.length) return L(q.c);
    return q.c == null ? '' : String(q.c);
};

export function createStudyTools(deps = {}) {
    const S = deps.store || defaultStore;
    const now = () => S.now();
    const MODE = STUDY_MODE;

    // ----- dụng cụ đang trang bị (riêng từng chế độ) -----
    const equipped = (uid, mode = MODE) => (isStudyMode(mode) && uid ? S.read(uid, mode).equipped.filter(id => STUDY_TOOL_IDS.includes(id)) : []);
    const has = (uid, id, mode = MODE) => equipped(uid, mode).includes(id);
    const setEquipped = (uid, id, on, mode = MODE) => {
        if (!isStudyMode(mode) || !uid || !STUDY_TOOL_IDS.includes(id)) return equipped(uid, mode);
        return S.mutate(uid, mode, (d) => { const s = new Set(d.equipped); if (on) s.add(id); else s.delete(id); d.equipped = STUDY_TOOL_IDS.filter(x => s.has(x)); return d.equipped.slice(); });
    };

    // ----- Cờ đánh dấu -----
    const toggleFlag = (uid, q, src = '') => {
        if (!has(uid, 'st_flag') || !q) return null;
        const id = questionId(q);
        return S.mutate(uid, MODE, (d) => {
            if (d.flags[id]) { delete d.flags[id]; return false; }
            d.flags[id] = { id, q: String(q.q || '').slice(0, 600), a: correctText(q).slice(0, 400), src: String(src || '').slice(0, 80), at: now(), box: 0, due: now() };
            return true;
        });
    };
    const isFlagged = (uid, q) => !!(uid && q && has(uid, 'st_flag') && S.read(uid, MODE).flags[questionId(q)]);

    // ----- Sổ câu sai: lưu khi sai, GỠ khi làm đúng lại -----
    const recordAnswer = (uid, q, isCorrect, src = '') => {
        if (!uid || !q || !has(uid, 'st_wrongbook')) return false;
        if (q.type === 'essay') return false; // tự luận không có đúng/sai
        const id = questionId(q);
        return S.mutate(uid, MODE, (d) => {
            const cur = d.wrong[id];
            if (isCorrect) { if (cur) { delete d.wrong[id]; return 'cleared'; } return false; }
            d.wrong[id] = { id, q: String(q.q || '').slice(0, 600), a: correctText(q).slice(0, 400), src: String(src || '').slice(0, 80), at: now(), times: (cur ? cur.times : 0) + 1, box: 0, due: now() };
            return 'saved';
        });
    };

    // ----- Ghi chú -----
    const getNote = (uid, q) => (uid && q && has(uid, 'st_note') ? ((S.read(uid, MODE).notes[questionId(q)] || {}).text || '') : '');
    const setNote = (uid, q, text) => {
        if (!uid || !q || !has(uid, 'st_note')) return false;
        const id = questionId(q), t = String(text || '').slice(0, 2000);
        return S.mutate(uid, MODE, (d) => { if (!t.trim()) delete d.notes[id]; else d.notes[id] = { id, q: String(q.q || '').slice(0, 200), text: t, at: now() }; return true; });
    };

    // ----- Tra từ vựng (sổ từ riêng) -----
    const normWord = (w) => String(w || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const addWord = (uid, word, meaning, extra = {}) => {
        const w = normWord(word), m = String(meaning || '').trim().slice(0, 400);
        if (!uid || !has(uid, 'st_dict') || !w || !m) return false;
        return S.mutate(uid, MODE, (d) => { d.vocab[w] = { meaning: m, example: String(extra.example || '').slice(0, 300), at: now() }; return true; });
    };
    const removeWord = (uid, word) => { if (!uid || !has(uid, 'st_dict')) return false; return S.mutate(uid, MODE, (d) => { const had = !!d.vocab[normWord(word)]; delete d.vocab[normWord(word)]; return had; }); };
    // Khớp đúng -> bỏ dấu/hoa thường -> chứa nhau (ưu tiên mục dài nhất). Trả { word, meaning, example } hoặc null.
    const lookup = (uid, word) => {
        if (!uid || !has(uid, 'st_dict')) return null;
        const g = S.read(uid, MODE).vocab, w = normWord(word); if (!w) return null;
        const clean = (x) => String(x).toLowerCase().replace(/[\s.,!?;:、。，！？；：「」『』（）()"'“”‘’…-]+/g, '');
        const cw = clean(w); if (!cw) return null;
        let best = null, bl = 0;
        for (const k of Object.keys(g)) { const ck = clean(k); if (!ck) continue; if (ck === cw) return { word: k, ...g[k] }; if ((ck.includes(cw) || cw.includes(ck)) && Math.min(ck.length, cw.length) >= (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(cw) ? 1 : 3) && ck.length > bl) { best = { word: k, ...g[k] }; bl = ck.length; } }
        return best;
    };
    const vocabList = (uid) => (uid && has(uid, 'st_dict') ? Object.entries(S.read(uid, MODE).vocab).map(([word, v]) => ({ word, ...v })).sort((a, b) => b.at - a.at) : []);
    // Các từ đã lưu xuất hiện trong một đoạn văn (để gợi ý nhanh ngay trên câu hỏi)
    const wordsIn = (uid, text) => { const t = String(text || '').toLowerCase(); return vocabList(uid).filter(v => t.includes(v.word.toLowerCase())); };

    // ----- Danh sách cho Sổ Học Tập -----
    const wrongList = (uid) => (uid && has(uid, 'st_wrongbook') ? Object.values(S.read(uid, MODE).wrong).sort((a, b) => b.at - a.at) : []);
    const flagList = (uid) => (uid && has(uid, 'st_flag') ? Object.values(S.read(uid, MODE).flags).sort((a, b) => b.at - a.at) : []);
    const noteList = (uid) => (uid && has(uid, 'st_note') ? Object.values(S.read(uid, MODE).notes).sort((a, b) => b.at - a.at) : []);
    const removeEntry = (uid, kind, id) => { const f = { wrong: 'st_wrongbook', flags: 'st_flag', notes: 'st_note' }[kind]; if (!f || !has(uid, f)) return false; return S.mutate(uid, MODE, (d) => { const had = !!d[kind][id]; delete d[kind][id]; return had; }); };

    // ----- Ôn tập cách quãng (hộp Leitner: 1 – 3 – 7 – 14 ngày) -----
    const DAY = 86400000, GAPS = [1, 3, 7, 14].map(n => n * DAY);
    const dueItems = (uid, at = now()) => {
        if (!uid || !has(uid, 'st_review')) return [];
        const d = S.read(uid, MODE), out = [];
        Object.values(d.wrong).forEach(x => { if ((x.due || 0) <= at) out.push({ ...x, kind: 'wrong' }); });
        Object.values(d.flags).forEach(x => { if ((x.due || 0) <= at && !d.wrong[x.id]) out.push({ ...x, kind: 'flag' }); });
        return out.sort((a, b) => (a.due || 0) - (b.due || 0));
    };
    // Nhớ => lên hộp (hẹn xa hơn); quên => về hộp 0 (hẹn lại sau 10 phút). Nhớ hết hộp cuối => cờ/câu sai được gỡ.
    const gradeReview = (uid, kind, id, remembered) => {
        if (!uid || !has(uid, 'st_review')) return null;
        const bag = kind === 'wrong' ? 'wrong' : 'flags';
        return S.mutate(uid, MODE, (d) => {
            const it = d[bag][id]; if (!it) return null;
            if (!remembered) { it.box = 0; it.due = now() + 10 * 60000; return { box: 0, done: false }; }
            if ((it.box || 0) >= GAPS.length - 1 && kind === 'flag') { delete d[bag][id]; return { box: GAPS.length, done: true }; }
            it.box = Math.min((it.box || 0) + 1, GAPS.length - 1); it.due = now() + GAPS[it.box]; return { box: it.box, done: false };
        });
    };

    // ----- Đồng hồ tập trung -----
    const PRESETS = [{ id: 'p25', mins: 25, label: '25 phút (nghỉ 5)', rest: 5 }, { id: 'p15', mins: 15, label: '15 phút', rest: 3 }, { id: 'p45', mins: 45, label: '45 phút', rest: 10 }];
    const timerState = (uid, at = now()) => {
        const base = { phase: 'idle', left: 0, mins: 25, done: 0 };
        if (!uid || !has(uid, 'st_timer')) return base;
        const t = S.read(uid, MODE).timer || {};
        if (t.phase === 'focus' || t.phase === 'rest') { const left = Math.max(0, (t.endsAt || 0) - at); return { phase: left > 0 ? t.phase : 'finished-' + t.phase, left, mins: t.mins || 25, done: t.done || 0 }; }
        return { ...base, mins: t.mins || 25, done: t.done || 0 };
    };
    const startTimer = (uid, presetId = 'p25') => {
        if (!uid || !has(uid, 'st_timer')) return null; const p = PRESETS.find(x => x.id === presetId) || PRESETS[0];
        return S.mutate(uid, MODE, (d) => { d.timer = { ...d.timer, mins: p.mins, phase: 'focus', endsAt: now() + p.mins * 60000, rest: p.rest }; return timerState(uid); });
    };
    const finishTimer = (uid) => {
        if (!uid || !has(uid, 'st_timer')) return null;
        return S.mutate(uid, MODE, (d) => { const t = d.timer || {}; if (t.phase === 'focus') { d.timer = { ...t, phase: 'rest', endsAt: now() + (t.rest || 5) * 60000, done: (t.done || 0) + 1 }; return 'rest'; } d.timer = { ...t, phase: 'idle', endsAt: 0 }; return 'idle'; });
    };
    const stopTimer = (uid) => { if (!uid || !has(uid, 'st_timer')) return null; return S.mutate(uid, MODE, (d) => { d.timer = { ...(d.timer || {}), phase: 'idle', endsAt: 0 }; return true; }); };
    const fmtClock = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

    const summary = (uid) => ({ wrong: wrongList(uid).length, flags: flagList(uid).length, notes: noteList(uid).length, words: vocabList(uid).length, due: dueItems(uid).length });

    return { equipped, has, setEquipped, toggleFlag, isFlagged, recordAnswer, getNote, setNote, addWord, removeWord, lookup, vocabList, wordsIn,
        wrongList, flagList, noteList, removeEntry, dueItems, gradeReview, PRESETS, timerState, startTimer, finishTimer, stopTimer, fmtClock, summary };
}
export const studyTools = createStudyTools();
// Cầu nối cho useQuiz: chỉ chạy ở chế độ Học tập và khi đã trang bị Sổ Câu Sai; mọi lỗi bị nuốt để không ảnh hưởng chấm điểm/thưởng.
export const recordStudyAnswer = (uid, q, isCorrect, src) => { try { if (currentMode() !== 'study') return false; return studyTools.recordAnswer(uid, q, isCorrect, src); } catch (e) { return false; } };
