import { claimSrsReward } from './economyDataService.js';
import { newRequestId } from './requestId.js';
import { studyXp } from './passXp.js';
import { lessonInfo, deckGroupOf } from './deckGroups.js';
import { applyDrill, remeetGrade, masteryInfo, isMastered, clampTarget, dayKey as masteryDay } from './vocabMastery.js';
import { mergeChains } from './streakChain.js';
// ================= AI SƯ PHỤ + FLASHCARD SRS (module thêm mới) =================
// Lưu offline-first ở localStorage, đồng bộ Firestore vào users/{uid}/srs/* (không đụng dữ liệu cũ).
export const SRS = (() => {
    const D = 864e5, INT = [10*60e3, D, 3*D, 7*D, 14*D, 30*D, 60*D];
    const dk = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(t));
    const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'c' + (h >>> 0).toString(36); };
    const norm = s => (s || '').toString().trim().toLowerCase();
    const LANG_KEY = 'tkbc_srs_lang_v1'; // nhớ ngôn ngữ đang ôn: tránh tự động trộn thẻ Anh/Nhật/Hàn vào lúc đang ôn tiếng Trung
    let LANG = (() => { try { return localStorage.getItem(LANG_KEY) || ''; } catch (e) { return ''; } })(); // '' = chưa chọn bao giờ -> langs() tự chọn ngôn ngữ nhiều thẻ nhất
    const saveLang = () => { try { localStorage.setItem(LANG_KEY, LANG || 'ALL'); } catch (e) {} };
    const langOfText = t => { t = t || ''; if (/[\u3040-\u30ff]/.test(t)) return 'Tiếng Nhật'; if (/[\uac00-\ud7af]/.test(t)) return 'Tiếng Hàn'; if (/[\u4e00-\u9fff]/.test(t)) return 'Tiếng Trung'; if (/[\u0400-\u04ff]/.test(t)) return 'Tiếng Nga'; if (/[\u0600-\u06ff]/.test(t)) return 'Tiếng Ả Rập'; return 'Tiếng Anh / Latinh'; };
    const langOf = c => c.lang || langOfText(c.original);
    const LVX = [0, 40, 120, 250, 450, 700], lvOf = xp => { let l = 1; LVX.forEach((t, i) => { if (xp >= t) l = i + 1; }); return l; };
    let S = null, uid = null, db = null, tmr = null, busy = false, chain = 0;
    const vis = () => Object.values(S.cards).filter(c => !LANG || LANG === 'ALL' || langOf(c) === LANG); const subs = new Set();
    const key = () => 'srs_v1_' + uid;
    const blank = () => ({ cards: {}, decks: {}, del: {}, log: {}, quest: {}, streak: { count: 0, last: '' }, best: 0, pend: { spirit: 0, fame: 0, ct: 0 }, gram: { d: {}, a: {} }, upd: 0 });
    const emit = () => subs.forEach(f => f());
    const persist = (push = true) => { S.upd = Date.now(); try { localStorage.setItem(key(), JSON.stringify(S)); } catch (e) {} if (push) { clearTimeout(tmr); tmr = setTimeout(() => { tmr = null; cloudPush(); }, 3000); } emit(); };
    const dayLog = () => { const k = dk(); return S.log[k] || (S.log[k] = { reviews: 0, correct: 0, secs: 0, quizC: 0, quizT: 0, lookups: 0, videos: 0 }); };
    const stateOf = c => c.reps === 0 ? 'New' : (c.reviewLevel >= 7 || isMastered(c)) ? 'Mastered' : c.reviewLevel >= 3 ? 'Review' : 'Learning';
    // Từ đã được người học "học" chưa? Thẻ trong bộ từ/giáo trình phải qua bước HỌC TỪ trước khi vào lịch ôn; thẻ từ video/tra từ coi như đã học.
    const isLearned = c => c.reps > 0 || (c.learned === 0 ? false : (c.learned === 1 || !c.deck || (c.ls || 0) >= 1));
    // Một từ (1 thẻ, 1 tiến độ) có thể nằm ở NHIỀU bộ: c.deck = bộ chính, c.in = các bài học cũng chứa từ đó.
    const decksOf = c => [...new Set([c.deck, ...(c.in || [])].filter(Boolean))];
    const inDeck = (c, id) => c.deck === id || !!(c.in && c.in.includes(id));
    // Gộp 2 bản của một thẻ từ 2 máy: bản mới hơn thắng, riêng danh sách bài thì cộng dồn (không để mất bài).
    const mergeCard = (m, c) => { if (!m) return c; const win = (c.updAt || 0) > (m.updAt || 0) ? c : m; if (!m.in && !c.in) return win; return { ...win, in: [...new Set([...(m.in || []), ...(c.in || [])])] }; };
    const touchStreak = () => { const t = dk(); if (S.streak.last === t) return; S.streak.count = S.streak.last === dk(Date.now() - D) ? S.streak.count + 1 : 1; S.streak.last = t; S.best = Math.max(S.best || 0, S.streak.count); };
    const DIFF = { n5: 1, n4: 2, n3: 3, n2: 4, n1: 5, hsk1: 1, hsk2: 2, hsk3: 3, hsk4: 4, hsk5: 5, hsk6: 5, a1: 1, a2: 2, b1: 3, b2: 4, c1: 5, c2: 5 };
    const add = (o, t, x = {}) => {
        if (!o || !norm(o)) return false;
        const id = hash(norm(o)), ex = S.cards[id], now = Date.now();
        if (ex) { let ch = false; if (!ex.lang && x.lang) { ex.lang = x.lang; ch = true; } [['translated', t], ['pinyin', x.pinyin], ['example', x.example], ['partOfSpeech', x.partOfSpeech]].forEach(([k, v]) => { if (!ex[k] && v) { ex[k] = String(v); ch = true; } }); if (ch) ex.updAt = now; return false; }
        // Thẻ do migrate() quét lại từ video cũ KHÔNG được hồi sinh nếu người dùng đã xoá (dấu "đã xoá" còn hiệu lực).
        // Chỉ hành động chủ động (tra từ, học video mới, nhập bộ từ) mới thêm lại và gỡ dấu xoá.
        if (x.mig && S.del && S.del[id]) return false;
        S.cards[id] = { id, original: String(o).trim(), translated: String(t || x.meaning || '').trim(), pinyin: x.pinyin || '', example: x.example || '', partOfSpeech: x.partOfSpeech || '',
            difficulty: DIFF[norm(x.level).replace(/\s+/g, '')] || 2, createdAt: now, nextReviewAt: now, reviewLevel: 0, state: 'New', reps: 0, lapses: 0, prio: 0, src: x.src || 'video', vid: x.vid || '', lang: x.lang || '', deck: x.deck || '', updAt: now };
        if (S.del) delete S.del[id]; // thẻ đã từng xoá nay được thêm lại -> bỏ dấu "đã xoá"
        return true;
    };
    const migrate = (user) => { let n = 0;
        (user.videoNotes || []).forEach(v => {
            const vl = (v.transcript && v.transcript.length) ? langOfText(v.transcript.join('')) : ''; (v.translations || []).forEach(t => { if (add(t.original, t.translated, { level: t.level, pinyin: t.pinyin, src: 'video', vid: v.link, lang: vl, mig: 1 })) n++; });
            Object.entries(v.wordCache || {}).forEach(([k, d]) => { if (d && add(k.split('|')[0], d.meaning, { ...d, src: 'lookup', vid: v.link, mig: 1 })) n++; });
        }); return n; };
    // Trạng thái đồng bộ để giao diện báo rõ (trước đây lỗi chỉ console.warn nên người dùng không biết dữ liệu chưa lên Firestore).
    let sync = { state: 'idle', at: 0, err: '' }, retryN = 0, retryT = null, lastPull = 0; const setSync = (st, err) => { sync = { state: st, at: st === 'ok' ? Date.now() : sync.at, err: err || '' }; emit(); };
    const scheduleRetry = () => { clearTimeout(retryT); if (retryN >= 6) return; retryN++; retryT = setTimeout(() => { cloudPush(); }, Math.min(60e3, 4e3 * Math.pow(2, retryN - 1))); };
    const cloudPush = async () => {
        if (!db || !uid) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) { setSync('offline'); return; }
        setSync('pending');
        try {
            const col = db.collection('users').doc(uid).collection('srs'), arr = Object.values(S.cards), n = Math.max(1, Math.ceil(arr.length / 400)), b = db.batch();
            for (let i = 0; i < n; i++) b.set(col.doc('deck_' + i), { cards: arr.slice(i * 400, (i + 1) * 400), upd: S.upd });
            for (let i = n; i < (S.shardsN || 0); i++) b.delete(col.doc('deck_' + i)); // thẻ giảm do xoá bộ từ -> dọn shard thừa
            const keep = Object.keys(S.log).sort().slice(-120), log = {}; keep.forEach(k => log[k] = S.log[k]);
            const del = {}; Object.entries(S.del || {}).sort((a, b) => b[1] - a[1]).slice(0, 2500).forEach(([k, t]) => del[k] = t);
            b.set(col.doc('meta'), { log, quest: S.quest, streak: S.streak, best: S.best || 0, xp: S.xp || 0, shards: n, decks: S.decks || {}, del, upd: S.upd });
            if (S.gram && (Object.keys(S.gram.d || {}).length || Object.keys(S.gram.a || {}).length)) b.set(col.doc('gram'), { d: S.gram.d || {}, a: S.gram.a || {}, upd: S.upd });
            await b.commit(); S.shardsN = n; retryN = 0; clearTimeout(retryT); setSync('ok');
        } catch (e) { console.warn('SRS cloud:', e.code || e.message); setSync('error', e.code || e.message || ''); scheduleRetry(); }
    };
    const cloudPull = async () => {
        try {
            const snap = await db.collection('users').doc(uid).collection('srs').get();
            snap.forEach(d => { const v = d.data();
                if (d.id === 'meta') {
                    Object.entries(v.log || {}).forEach(([k, l]) => { if (!S.log[k] || (l.reviews || 0) > S.log[k].reviews) S.log[k] = l; });
                    if ((v.quest?.date || '') > (S.quest.date || '')) S.quest = v.quest;
                    S.streak = mergeChains(S.streak, v.streak);
                    S.best = Math.max(S.best || 0, v.best || 0, S.streak.count || 0); S.xp = Math.max(S.xp || 0, v.xp || 0); S.shardsN = Math.max(S.shardsN || 0, v.shards || 0);
                    S.del = S.del || {}; Object.entries(v.del || {}).forEach(([k, t]) => { if (t > (S.del[k] || 0)) S.del[k] = t; });
                    S.decks = S.decks || {}; Object.entries(v.decks || {}).forEach(([k, dk0]) => { if (!S.decks[k]) S.decks[k] = dk0; else if ((dk0.upd || 0) > (S.decks[k].upd || 0)) S.decks[k] = dk0; });
                } else if (d.id === 'gram') {
                    S.gram = S.gram || { d: {}, a: {} };
                    Object.entries(v.d || {}).forEach(([k, t]) => { const cur = S.gram.d[k]; if (cur === undefined || Math.abs(t) > Math.abs(cur)) S.gram.d[k] = t; });
                    Object.entries(v.a || {}).forEach(([k, o]) => { const cur = S.gram.a[k]; if (!cur || ((o && o.u) || 0) > (cur.u || 0)) S.gram.a[k] = o; });
                } else (v.cards || []).forEach(c => { S.cards[c.id] = mergeCard(S.cards[c.id], c); });
            });
            // áp dụng dấu "đã xoá" (từ máy khác): thẻ/bộ từ nào bị xoá sau khi tạo thì bỏ
            Object.entries(S.del || {}).forEach(([k, t]) => { if (k.indexOf('deck:') === 0) { const d = S.decks[k.slice(5)]; if (d && (d.createdAt || 0) <= t) delete S.decks[k.slice(5)]; } /* bộ bài học có id cố định: tạo lại sau khi xoá thì giữ */ else if (S.cards[k] && (S.cards[k].createdAt || 0) <= t) delete S.cards[k]; });
            persist(false); lastPull = Date.now(); return true;
        } catch (e) { /* offline hoặc chưa cấp rule: vẫn chạy bằng dữ liệu cục bộ */ if (e && e.code === 'permission-denied') setSync('error', 'permission-denied'); return false; }
    };
    // Đồng bộ 2 chiều: kéo dữ liệu máy khác về (gộp theo updAt) rồi đẩy bản đã gộp lên.
    const syncAll = async () => { if (!db || !uid) return false; if (typeof navigator !== 'undefined' && navigator.onLine === false) { setSync('offline'); return false; } setSync('pending'); const ok = await cloudPull(); if (!ok && sync.state === 'error') return false; await cloudPush(); return sync.state === 'ok'; };
    // Điện thoại hay đóng/chuyển tab ngay sau khi học: đẩy ngay khi ẩn trang; quay lại trang (hoặc có mạng lại) thì kéo dữ liệu mới.
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => { if (!S || !uid) return; if (document.visibilityState === 'hidden') { if (tmr) { clearTimeout(tmr); tmr = null; cloudPush(); } } else if (Date.now() - lastPull > 20e3) syncAll().then(() => emit()); });
        window.addEventListener('pagehide', () => { if (S && uid && tmr) { clearTimeout(tmr); tmr = null; cloudPush(); } });
        window.addEventListener('online', () => { if (S && uid) { retryN = 0; syncAll(); } });
    }
    // Thưởng SRS do MÁY CHỦ cấp (claimSrsReward). Số cần nhận được gom ở `pend` (localStorage) rồi gửi theo "lô" có requestId cố định
    // (S.pend.inflight) => thử lại sau khi mất mạng sẽ không bị cộng 2 lần. Số liệu pend do client khai: máy chủ chỉ chặn trần/lần + trần/ngày.
    const flush = async () => {
        const p = S.pend; if (busy || !db || !(p.inflight || p.spirit || p.fame || p.ct)) return; busy = true;
        try {
            if (!p.inflight) p.inflight = { rid: newRequestId(), spirit: Math.min(p.spirit || 0, 5000), fame: Math.min(p.fame || 0, 500), ct: Math.min(p.ct || 0, 100) };
            const f = p.inflight;
            if (f.spirit || f.fame || f.ct) await claimSrsReward(uid, { spirit: f.spirit, fame: f.fame }, f.rid);
            p.spirit -= f.spirit; p.fame -= f.fame; p.ct -= f.ct; p.inflight = null; persist(false);
        } catch (e) { console.warn('SRS reward:', e.code || e.message); }
        busy = false;
    };
    const dueList = () => { const now = Date.now(), d = vis().filter(c => c.nextReviewAt <= now && isLearned(c));
        const old = d.filter(c => c.reps > 0).sort((a, b) => (b.prio - a.prio) || (a.nextReviewAt - b.nextReviewAt));
        return [...old, ...d.filter(c => c.reps === 0).slice(0, 10)]; };
    // XP Thẻ Vô Cực cho lượt ôn: addXp() và grade() thường chạy liền nhau cho cùng 1 câu → chỉ tính 1 lần (cách nhau <400ms bỏ qua)
    let passAt = 0; const passTick = (n) => { const t = Date.now(); if (t - passAt < 400) return; passAt = t; studyXp('srs', n); };
    const api = {
        subscribe: f => { subs.add(f); return () => subs.delete(f); },
        ready: () => !!S,
        syncState: () => ({ ...sync, pending: !!tmr }),
        syncNow: () => syncAll(),
        // ----- NGỮ PHÁP: điểm "đã nắm" + lời AI giải thích, đồng bộ Firestore (srs/gram) để máy khác dùng chung -----
        // d[key] = mốc thời gian (>0: đã nắm, <0: vừa bỏ nắm — giữ dấu để gộp đúng giữa các máy); a[id] = { t: nội dung, u: mốc }.
        gramDone(key) { return !!(S && S.gram && S.gram.d[key] > 0); },
        gramDoneMap(prefix) { const o = {}; if (S && S.gram) Object.entries(S.gram.d).forEach(([k, t]) => { if (t > 0 && k.indexOf(prefix) === 0) o[k] = 1; }); return o; },
        gramMark(keys, on) { if (!S) return; S.gram = S.gram || { d: {}, a: {} }; const t = Date.now(); [].concat(keys).forEach(k => { S.gram.d[k] = on ? t : -t; }); persist(); },
        gramAiGet(id) { return (S && S.gram && S.gram.a[id] && S.gram.a[id].t) || ''; },
        gramAiSet(id, txt) { if (!S) return; S.gram = S.gram || { d: {}, a: {} }; S.gram.a[id] = { t: String(txt || '').slice(0, 1500), u: Date.now() }; const ks = Object.keys(S.gram.a); if (ks.length > 150) ks.sort((x, y) => (S.gram.a[x].u || 0) - (S.gram.a[y].u || 0)).slice(0, ks.length - 150).forEach(k => delete S.gram.a[k]); persist(); },
        init(user, fs) {
            if (!user || !user.uid) return;
            if (uid !== user.uid) { uid = user.uid; db = fs; try { S = { ...blank(), ...JSON.parse(localStorage.getItem(key()) || '{}') }; } catch (e) { S = blank(); } S.cards = S.cards || {}; S.decks = S.decks || {}; S.del = S.del || {}; S.pend = S.pend || { spirit: 0, fame: 0, ct: 0 }; S.gram = S.gram || { d: {}, a: {} };
                migrate(user); persist(false); cloudPull().then(() => { migrate(user); persist(); flush(); }); }
            else if (migrate(user)) persist();
        },
        addLookup(word, data, ctx) { if (!S || !data) return; if (add(word, data.meaning, { ...data, example: data.example || ctx || '', src: 'lookup' })) { dayLog().lookups++; studyXp('lookup', 1); } touchStreak(); persist(); },
        addMany(list, tx) { if (!S) return; const vl = tx ? langOfText(tx) : ''; (list || []).forEach(t => add(t.original, t.translated, { level: t.level, pinyin: t.pinyin, src: 'video', lang: vl })); dayLog().videos++; studyXp('video', 10); touchStreak(); persist(); },
        logQuiz(c, t) { if (!S) return; const L = dayLog(); L.quizC += c || 0; L.quizT += t || 0; touchStreak(); persist(); },
        // ----- Luyện gõ văn bản: ghi nhận đúng/sai theo chế độ (MEANING/WORD/SENTENCE) vào nhật ký ngày -----
        logMode(mode, ok) { if (!S || !mode) return; const L = dayLog(); L.modes = L.modes || {}; const m = L.modes[mode] || { o: 0, t: 0 }; m.t++; if (ok) m.o++; L.modes[mode] = m; persist(); },
        modeStats() { const r = { MEANING: { o: 0, t: 0 }, WORD: { o: 0, t: 0 }, SENTENCE: { o: 0, t: 0 }, LISTEN: { o: 0, t: 0 }, COPY: { o: 0, t: 0 } }, now = Date.now();
            for (let i = 0; i < 30; i++) { const l = S.log[dk(now - i * D)]; if (l && l.modes) Object.keys(r).forEach(k => { const m = l.modes[k]; if (m) { r[k].o += m.o || 0; r[k].t += m.t || 0; } }); } return r; },
        cards() { return vis(); },
        allCards() { return S ? Object.values(S.cards) : []; }, // KHÔNG lọc theo ngôn ngữ (dùng cho Truy xuất dữ liệu)
        // Tiến độ ghi nhớ theo từng ngôn ngữ (không bị ảnh hưởng bộ lọc ngôn ngữ): pct = trung bình cấp ghi nhớ / 7.
        langProgress() { const m = {}; Object.values(S.cards).forEach(c => { const k = langOf(c), g = m[k] || (m[k] = { k, n: 0, mastered: 0, lv: 0, started: 0 }); g.n++; g.lv += Math.min(7, c.reviewLevel || 0); if (c.reps > 0) g.started++; if (c.state === 'Mastered') g.mastered++; });
            return Object.values(m).map(g => ({ ...g, pct: g.n ? Math.round(g.lv / (g.n * 7) * 100) : 0 })).sort((a, b) => b.n - a.n); },
        // ----- BỘ TỪ NHẬP TỪ TÀI LIỆU: mỗi bộ có id; thẻ giữ `deck`=id. Xoá bộ -> xoá thẻ do bộ tạo (thẻ vốn có từ video/tra từ chỉ bị gỡ khỏi bộ) -----
        addDeck(meta, items) { if (!S) return null; meta = meta || {}; // meta.group/meta.no: tên giáo trình + số bài, để giao diện gom các bài vào 1 nhóm
            const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), lang = meta.lang || '', t0 = Date.now(); let added = 0, adopted = 0, dup = 0;
            (items || []).forEach(t => { if (!t || !t.original || !t.translated) return; const before = S.cards[hash(norm(t.original))];
                if (add(t.original, t.translated, { pinyin: t.pinyin, example: t.example, partOfSpeech: t.pos, lang, src: 'doc', deck: id })) added++;
                else if (before && !before.deck) { before.deck = id; before.da = 1; before.updAt = t0; adopted++; } else dup++; });
            if (!added && !adopted) return { id: null, added, adopted, dup };
            (S.decks = S.decks || {})[id] = { id, name: String(meta.name || 'Bộ từ').slice(0, 60), lang, mode: ['WORD', 'MEANING', 'BOTH'].includes(meta.mode) ? meta.mode : 'BOTH', ...(meta.group ? { group: String(meta.group).slice(0, 60) } : {}), ...(meta.ai ? { ai: 1 } : {}), ...(meta.no != null && Number.isFinite(+meta.no) ? { no: +meta.no } : {}), createdAt: t0, upd: t0 };
            touchStreak(); persist(); return { id, added, adopted, dup }; },
        // Mỗi bài = 1 bộ, khoá duy nhất course.id/lessonId (xem lib/lessonDecks.js). Chạy lại nhiều lần không tạo trùng; giữ nguyên tiến độ ôn.
        // Từ đã có thẻ thì bài này cùng dùng thẻ đó (không lấy mất của bài/bộ khác). Trả { lessons, added, moved, shared, noMeaning, full, missing }.
        syncLessonDecks(course, lang, lessons) { if (!S) return null; S.decks = S.decks || {}; S.del = S.del || {};
            const cid = String(course.id), title = String(course.title || 'Giáo trình').slice(0, 50), low = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(), t0 = Date.now();
            const res = { lessons: 0, added: 0, moved: 0, shared: 0, noMeaning: 0, full: false, missing: [] }, done = new Map();
            const plan = (lessons || []).map(l => ({ ...l, key: cid + '/' + l.lessonId, want: new Set(l.items.map(t => hash(norm(t.original)))) }));
            const all = new Set(plan.flatMap(l => [...l.want]));
            const members = id => Object.values(S.cards).filter(c => inDeck(c, id));
            const mostly = (cards, set) => cards.length > 0 && cards.filter(c => set.has(c.id)).length * 2 > cards.length;
            // Bộ AI kiểu cũ (chưa có khoá) cùng tên: chỉ coi là của giáo trình này khi ĐA SỐ từ trong bộ trùng với bài tương ứng.
            const legacy = Object.values(S.decks).map(d => ({ d, gi: deckGroupOf(d) })).filter(x => x.d.ai && !x.d.key && low(x.gi ? x.gi.group : x.d.name) === low(title));
            const adopted = new Set();
            let total = Object.keys(S.cards).length;
            plan.forEach((l, i) => {
                let id = (Object.values(S.decks).find(d => d.key === l.key) || {}).id;
                if (!id) { const hit = legacy.find(x => !adopted.has(x.d.id) && x.gi && x.gi.no === l.no && low(x.gi.kw) === low(l.kw) && mostly(members(x.d.id), l.want));
                    if (hit) { id = hit.d.id; adopted.add(id); members(id).forEach(c => { if (all.has(c.id) && !l.want.has(c.id)) { if (c.in) c.in = c.in.filter(x => x !== id); if (c.deck === id) c.deck = (c.in && c.in[0]) || ''; c.updAt = t0; } }); } }   // bản cũ gộp nhầm từ bài khác -> trả về đúng bài
                if (!id) id = 'L' + hash(l.key).slice(1);
                let n = 0;
                l.items.forEach(t => {
                    let c = S.cards[hash(norm(t.original))];
                    if (!c) { if (!t.translated) { res.noMeaning++; return; } if (total >= 4000) { res.full = true; return; }
                        if (!add(t.original, t.translated, { pinyin: t.pinyin, example: t.example, partOfSpeech: t.pos, lang, src: 'doc', deck: id })) return;
                        c = S.cards[hash(norm(t.original))]; c.in = [id]; res.added++; total++; }
                    else if (!(c.in && c.in.includes(id))) {
                        if (!c.deck) { if (c.src !== 'doc') c.da = 1; c.deck = id; res.moved++; } else if (c.deck !== id) res.moved++;
                        c.in = [...(c.in || []), id]; c.updAt = t0; }
                    n++;
                });
                if (!n && !members(id).length) { res.missing.push(l.label); return; }
                res.lessons++; done.set(l.key, id);
                S.decks[id] = { mode: 'BOTH', createdAt: t0 + i, ...S.decks[id], id, key: l.key, course: cid, group: title, label: l.label, no: l.no, name: (title + ' ' + l.label).slice(0, 60), lang, ai: 1, upd: t0 };
                delete S.del['deck:' + id];
            });
            // Bộ gộp cả sách / bộ trùng do bản cũ tạo: chuyển thẻ sang các bài, rỗng thì bỏ.
            const lessonIds = new Set(done.values());
            legacy.forEach(x => { const d = x.d; if (lessonIds.has(d.id) || !S.decks[d.id]) return;
                const hit = x.gi && x.gi.no != null && x.gi.kw !== 'Ngày' ? plan.find(l => l.no === x.gi.no) : null;
                if (x.gi && x.gi.no != null && x.gi.kw !== 'Ngày' && !hit) return;          // bài không có trong lộ trình này: để yên
                const cards = members(d.id); if (!mostly(cards, hit ? hit.want : all)) return;   // giáo trình khác trùng tên: để yên
                cards.forEach(c => { const to = decksOf(c).find(x2 => x2 !== d.id && lessonIds.has(x2)); if (!to) return; if (c.in) c.in = c.in.filter(x2 => x2 !== d.id); if (c.deck === d.id) c.deck = to; c.updAt = t0; });
                if (!members(d.id).length) { delete S.decks[d.id]; S.del['deck:' + d.id] = t0; } });
            // Bộ "Ngày N" do bản cũ chia sai: mọi thẻ đã nằm trong bộ theo bài thì bỏ (không mất thẻ, không mất tiến độ).
            Object.values(S.decks).filter(d => d.course === cid && /\/d\d+$/.test(d.key || '') && !lessonIds.has(d.id)).forEach(d => {
                const cards = members(d.id); if (!cards.every(c => decksOf(c).some(x => x !== d.id && lessonIds.has(x)))) return;
                cards.forEach(c => { if (c.in) c.in = c.in.filter(x => x !== d.id); if (c.deck === d.id) c.deck = decksOf(c).find(x => x !== d.id && lessonIds.has(x)); c.updAt = t0; });
                delete S.decks[d.id]; S.del['deck:' + d.id] = t0; });
            res.shared = Object.values(S.cards).filter(c => { const ds = decksOf(c).filter(d => S.decks[d]); return ds.length > 1 && ds.some(d => lessonIds.has(d)); }).length;
            persist(); return res; },
        deckList() { const now = Date.now(), m = {}; Object.values(S.decks || {}).forEach(d => m[d.id] = { ...d, n: 0, due: 0, mastered: 0, started: 0, lv: 0, st: [0, 0, 0, 0, 0], ls: 0, sb: [0, 0, 0, 0], unl: 0, lapses: 0 });
            Object.values(S.cards).forEach(c => decksOf(c).forEach(did => { const g = m[did]; if (!g) return; const lr = isLearned(c); g.n++; g.lv += Math.min(7, c.reviewLevel || 0); if (lr && c.nextReviewAt <= now) g.due++; g.sb[!lr ? 0 : c.state === 'Mastered' ? 3 : c.state === 'Review' ? 2 : 1]++; if (!lr) g.unl++; g.lapses += c.lapses || 0; if (c.reps > 0) g.started++; if (c.state === 'Mastered') g.mastered++; const l = Math.max(0, Math.min(4, c.ls || 0)); g.st[l]++; g.ls += l; }));
            return Object.values(m).map(g => ({ ...g, pct: g.n ? Math.round(g.lv / (g.n * 7) * 100) : 0, pathPct: g.n ? Math.round(g.ls / (g.n * 4) * 100) : 0, remaining: g.n - g.st[4] })).sort((a, b) => b.createdAt - a.createdAt); },
        setDeck(id, patch) { const d = S.decks && S.decks[id]; if (!d || !patch) return; if (['WORD', 'MEANING', 'BOTH'].includes(patch.mode)) d.mode = patch.mode; if (patch.name) d.name = String(patch.name).slice(0, 60); d.upd = Date.now(); persist(); },
        sharesOf(id) { return (S && S.decks && S.decks[id] && S.decks[id].shares) || []; },
        addShare(id, code) { const d = S && S.decks && S.decks[id]; if (!d) return; d.shares = [...(d.shares || []), code]; d.upd = Date.now(); persist(); },
        removeDeck(id) { if (!S || !S.decks || !S.decks[id]) return 0; const t = Date.now(); let n = 0; S.del = S.del || {};
            Object.values(S.cards).forEach(c => { if (!inDeck(c, id)) return; const rest = decksOf(c).filter(d => d !== id && S.decks[d]);
                if (c.in) c.in = c.in.filter(d => d !== id);
                if (rest.length) { if (c.deck === id || !S.decks[c.deck]) c.deck = rest[0]; c.updAt = t; }   // còn ở bài khác: giữ thẻ và tiến độ
                else if (c.da) { c.deck = ''; delete c.da; c.updAt = t; } else { delete S.cards[c.id]; S.del[c.id] = t; n++; } });
            delete S.decks[id]; S.del['deck:' + id] = t; persist(); return n; },
        // ----- XOÁ THEO NGÔN NGỮ / XOÁ TOÀN BỘ + HOÀN TÁC -----
        // Trả về { n, snap }: n = số thẻ đã xoá, snap = ảnh chụp để undo(snap) trong vài giây đầu. Dấu "đã xoá" giúp máy khác không khôi phục lại;
        // migrate() cũng không còn hồi sinh các thẻ này từ video cũ (xem add()).
        removeLang(k) { if (!S) return null; const t = Date.now(); S.del = S.del || {};
            const ids = Object.values(S.cards).filter(c => langOf(c) === k).map(c => c.id); if (!ids.length) return null;
            const snap = { cards: ids.map(id => ({ ...S.cards[id] })), decks: [] };
            ids.forEach(id => { delete S.cards[id]; S.del[id] = t; });
            Object.values(S.decks || {}).forEach(d => { if (!Object.values(S.cards).some(c => inDeck(c, d.id))) { snap.decks.push({ ...d }); delete S.decks[d.id]; S.del['deck:' + d.id] = t; } });
            if (LANG === k) LANG = 'ALL'; persist(); return { n: ids.length, snap }; },
        removeAll() { if (!S) return null; const t = Date.now(); S.del = S.del || {}; const ids = Object.keys(S.cards); if (!ids.length && !Object.keys(S.decks || {}).length) return null;
            const snap = { cards: ids.map(id => ({ ...S.cards[id] })), decks: Object.values(S.decks || {}).map(d => ({ ...d })) };
            ids.forEach(id => { S.del[id] = t; }); snap.decks.forEach(d => { S.del['deck:' + d.id] = t; });
            S.cards = {}; S.decks = {}; LANG = 'ALL'; persist(); return { n: ids.length, snap }; },
        undo(snap) { if (!S || !snap) return 0; const t = Date.now(); S.del = S.del || {};
            (snap.cards || []).forEach(c => { S.cards[c.id] = { ...c, updAt: t }; delete S.del[c.id]; });
            (snap.decks || []).forEach(d => { S.decks[d.id] = { ...d, upd: t }; delete S.del['deck:' + d.id]; });
            persist(); return (snap.cards || []).length; },
        // ----- ẢI HỌC THUỘC: ls = số ải đã qua (0..4). Lưu ngay mỗi lần đổi để thoát giữa chừng không mất tiến trình. -----
        deckCards(id) { return Object.values(S.cards).filter(c => inDeck(c, id)); },
        inAny(c, ids) { return decksOf(c).some(d => ids.has(d)); },
        // Lưu câu ví dụ do AI tạo (chỉ khi thẻ chưa có ví dụ, hoặc ví dụ cũ cũng do AI tạo) để không ghi đè ví dụ gốc của người dùng.
        setExample(id, ex, vi = '') { const c = S && S.cards[id]; if (!c || !ex) return false; if (c.example && !c.exampleAi) return false;
            c.example = String(ex).slice(0, 240); c.exampleVi = String(vi || '').slice(0, 240); c.exampleAi = 1; c.updAt = Date.now(); persist(); return true; },
        // ----- LUYỆN TỪ -> THÀNH THẠO (đúng 15-20 lần/ngày, gặp lại sau 2-3 ngày). Mọi dạng luyện trong Khung Tu Luyện gọi hàm này. -----
        // x = { translated, pinyin, example, pos, lang }: dùng tạo thẻ nếu từ chưa có trong kho (vd chưa bấm "Flashcard"). Trả { n, target, newlyMastered, lost, advanced, dueAt } hoặc null.
        drill(word, ok, x = {}) { if (!S || !norm(word)) return null; const id = hash(norm(word)); let c = S.cards[id];
            if (!c) { if (!x.translated) return null; add(word, x.translated, { pinyin: x.pinyin, example: x.example, partOfSpeech: x.pos, lang: x.lang, src: 'doc' }); c = S.cards[id]; if (!c) return null; }
            const L = dayLog(), r = applyDrill(c, !!ok, Date.now(), api.masteryTarget()); L.drills = (L.drills || 0) + 1; if (ok) L.drillOk = (L.drillOk || 0) + 1; if (!c.lang && x.lang) c.lang = x.lang;
            if (r.newlyMastered) { S.pend.spirit += 20; L.mastered = (L.mastered || 0) + 1; studyXp('srs', 5); }
            touchStreak(); persist(); if (r.newlyMastered) flush(); return r; },
        drillInfo(word) { const c = S && S.cards[hash(norm(word))]; return masteryInfo(c, api.masteryTarget()); },
        // Từ ĐÃ thành thạo và đã đến hạn gặp lại (2-3 ngày sau). words (tuỳ chọn) = chỉ xét các từ gốc này.
        remeetDue(words) { if (!S) return []; const now = Date.now(), set = words ? new Set(words.map(w => hash(norm(w)))) : null;
            return Object.values(S.cards).filter(c => isMastered(c) && c.nextReviewAt <= now && (!set || set.has(c.id))).sort((a, b) => a.nextReviewAt - b.nextReviewAt); },
        masteryTarget() { try { return clampTarget(localStorage.getItem('tkbc_mastery_target')); } catch (e) { return 15; } },
        setMasteryTarget(n) { try { localStorage.setItem('tkbc_mastery_target', String(clampTarget(n))); } catch (e) {} emit(); return clampTarget(n); },
        masteryStats() { const arr = S ? Object.values(S.cards) : [], now = Date.now(), d = masteryDay(now); return { mastered: arr.filter(isMastered).length, dueAgain: arr.filter(c => isMastered(c) && c.nextReviewAt <= now).length, inProgressToday: arr.filter(c => !isMastered(c) && c.dc && c.dc.d === d && c.dc.ok > 0).length }; },
        // Xoá 1 thẻ (vd từ AI đọc sai) và nhớ dấu "đã xoá" để máy khác/ migrate không hồi sinh.
        removeCard(id) { const c = S && S.cards[id]; if (!c) return false; S.del = S.del || {}; S.del[id] = Date.now(); delete S.cards[id]; persist(); return true; },
        findByOriginal(word) { return (S && S.cards[hash(norm(word))]) || null; },
        // ----- HỌC TỪ trước, ÔN sau + SỬA NGHĨA -----
        isLearned,
        markLearned(ids, flag) { if (!S) return 0; const t = Date.now(); let n = 0; [].concat(ids).forEach(id => { const c = S.cards[id]; if (!c) return; c.learned = flag ? 1 : 0; if (flag && !c.reps) c.nextReviewAt = t; c.updAt = t; n++; }); if (n) persist(); return n; },
        // Sửa nghĩa/phiên âm/loại từ của thẻ (vd nghĩa trong giáo trình khác nghĩa AI dịch). Trả thẻ mới hoặc null nếu nghĩa trống.
        editCard(id, patch) { const c = S && S.cards[id]; if (!c || !patch) return null; const cl = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
            if (patch.restore) { if (c.t0 === undefined || c.t0 === '') return null; c.translated = c.t0; c.edited = 0; c.updAt = Date.now(); persist(); return { ...c }; }
            if ('translated' in patch) { const t = cl(patch.translated).slice(0, 200); if (!t) return null; if (c.t0 === undefined) c.t0 = c.translated || ''; /* giữ nghĩa gốc (AI/sách) để khôi phục */ c.translated = t; }
            if ('pinyin' in patch) c.pinyin = cl(patch.pinyin).slice(0, 120);
            if ('partOfSpeech' in patch) c.partOfSpeech = cl(patch.partOfSpeech).slice(0, 40);
            if ('example' in patch) { c.example = cl(patch.example).slice(0, 300); c.exampleAi = 0; }
            if ('exampleVi' in patch) c.exampleVi = cl(patch.exampleVi).slice(0, 300);
            c.edited = c.t0 !== undefined && c.translated === c.t0 && !('pinyin' in patch) ? 0 : 1; c.updAt = Date.now(); persist(); return { ...c }; },
        // Dấu hiệu nhận biết nguồn nghĩa: 'edited' (bạn đã sửa) | 'ai' (AI phân tích từ giáo trình, chưa kiểm) | ''
        aiOf(c) { if (c.edited) return 'edited'; const d = c.deck && S && S.decks && S.decks[c.deck]; return d && (d.ai === 1 || d.group || lessonInfo(d.name)) ? 'ai' : ''; },
        setStage(id, ls) { const c = S.cards[id]; if (!c) return; const v = Math.max(0, Math.min(4, Math.floor(+ls || 0))); if ((c.ls || 0) === v) return; c.ls = v; c.updAt = Date.now(); persist(); },
        resetPath(id) { let n = 0; Object.values(S.cards).forEach(c => { if (inDeck(c, id) && (c.ls || 0) > 0) { c.ls = 0; c.updAt = Date.now(); n++; } }); if (n) persist(); return n; },
        // Phiên ôn riêng cho 1 bộ từ: thẻ đến hạn (cũ trước), tối đa newCap thẻ mới.
        startDeck(id, newCap = 20) { chain = 0; const now = Date.now(), due = Object.values(S.cards).filter(c => inDeck(c, id) && c.translated && c.nextReviewAt <= now && isLearned(c));
            const old = due.filter(c => c.reps > 0).sort((a, b) => (b.prio - a.prio) || (a.nextReviewAt - b.nextReviewAt)); return [...old, ...due.filter(c => c.reps === 0).slice(0, newCap)].slice(0, 40); },
        startSession() { chain = 0; return dueList().filter(c => c.translated).slice(0, 40); },
        langOf, setLang(l) { LANG = l || 'ALL'; saveLang(); emit(); }, lang: () => LANG || 'ALL',
        langs() { const m = {}, now = Date.now(); Object.values(S.cards).forEach(c => { const k = langOf(c); (m[k] = m[k] || { k, n: 0, due: 0 }).n++; if (c.nextReviewAt <= now && isLearned(c)) m[k].due++; }); const arr = Object.values(m).sort((a, b) => b.n - a.n);
            if (!LANG) { LANG = arr.length > 1 ? arr[0].k : 'ALL'; saveLang(); } // lần đầu: chọn sẵn ngôn ngữ chính (vd Tiếng Trung), không gộp tất cả
            else if (LANG !== 'ALL' && !m[LANG]) { LANG = 'ALL'; saveLang(); }
            return arr; },
        xpInfo() { const xp = S.xp || 0, lv = lvOf(xp); return { xp, lv, cur: LVX[lv - 1], next: LVX[lv] == null ? null : LVX[lv], max: lv >= LVX.length }; },
        addXp(n) { passTick(Math.max(1, Math.round((n || 0) / 3))); const b = lvOf(S.xp || 0); S.xp = (S.xp || 0) + n; const a = lvOf(S.xp); if (a > b) S.pend.spirit += 100 * a; persist(); flush(); return a > b ? a : 0; },
        grade(id, ok) {
            const c = S.cards[id]; if (!c) return; passTick(ok ? 2 : 1); const now = Date.now(), L = dayLog(); L.reviews++;
            // Từ đã THÀNH THẠO (đúng 15-20 lần/ngày): lịch gặp lại riêng 2 -> 3 -> 7 -> 14 -> 30 ngày; sai là mất thành thạo (xem vocabMastery.js)
            if (isMastered(c)) { const was = c.nextReviewAt <= now; if (was || !ok) { remeetGrade(c, ok, now); if (ok) { L.correct++; chain++; S.pend.spirit += 10; } else chain = 0; } else { c.reps++; if (ok) { L.correct++; chain++; } } touchStreak(); persist(); flush(); return; }
            c.reps++;
            if (ok) { c.reviewLevel = Math.min(7, c.reviewLevel + 1); c.nextReviewAt = now + INT[c.reviewLevel - 1]; c.prio = Math.max(0, c.prio - 1); L.correct++; chain++; S.pend.spirit += 10 + (lvOf(S.xp || 0) >= 6 ? 5 : 0); if (chain % 10 === 0) S.pend.spirit += 50; }
            else { c.lapses++; c.reviewLevel = c.reviewLevel >= 6 ? 3 : Math.floor(c.reviewLevel / 2); c.nextReviewAt = now + INT[0]; c.prio += 2; chain = 0; }
            c.state = stateOf(c); c.updAt = now; touchStreak(); persist(); flush();
        },
        finish(secs) { const L = dayLog(); L.secs += Math.min(1800, Math.round(secs || 0)); let bonus = false;
            if (dueList().length === 0 && L.reviews > 0 && !L.cleared) { L.cleared = 1; S.pend.fame += 100; bonus = true; }
            persist(); flush(); return bonus; },
        quest() { const t = dk(); if (S.quest.date !== t) S.quest = { date: t, claimed: false }; const L = dayLog();
            const items = [['Ôn 20 flashcard', L.reviews, 20], ['Xem 1 video', L.videos, 1], ['Đúng 15 câu quiz', L.quizC, 15], ['Tra 5 từ mới', L.lookups, 5]].map(([n, p, g]) => ({ n, p: Math.min(p, g), g, done: p >= g }));
            return { items, all: items.every(i => i.done), claimed: !!S.quest.claimed }; },
        claim() { const q = api.quest(); if (!q.all || q.claimed) return false; S.quest.claimed = true; studyXp('quest', 20); S.pend.spirit += 200; S.pend.fame += 50; S.pend.ct += 20; persist(); flush(); return true; },
        stats() {
            const arr = vis(), now = Date.now(), eod = new Date(dk() + 'T23:59:59+07:00').getTime(), by = { New: 0, Learning: 0, Review: 0, Mastered: 0 };
            arr.forEach(c => by[c.state]++);
            const days = n => Array.from({ length: n }, (_, i) => dk(now - (n - 1 - i) * D));
            const l30 = days(30).map(k => S.log[k] || { reviews: 0, correct: 0, secs: 0 });
            const rv = l30.reduce((a, l) => a + l.reviews, 0), cr = l30.reduce((a, l) => a + l.correct, 0);
            return { total: arr.length, by, due: dueList().length, dueToday: arr.filter(c => c.nextReviewAt <= eod && isLearned(c)).length, unlearned: arr.filter(c => !isLearned(c)).length, overdue: arr.filter(c => c.nextReviewAt < now - D && c.reps > 0).length,
                retention: rv ? Math.round(cr / rv * 100) : null, secs14: days(14).map(k => Math.round(((S.log[k] || {}).secs || 0) / 60)), rev30: l30.map(l => l.reviews),
                streak: S.streak.last === dk() || S.streak.last === dk(now - D) ? S.streak.count : 0, best: S.best || 0, today: dayLog() };
        },
        analyze(user) {
            const arr = vis().filter(c => c.reps > 0), st = api.stats();
            const weak = [...arr].filter(c => c.lapses > 0 || c.reviewLevel <= 1).sort((a, b) => (b.lapses - a.lapses) || (a.reviewLevel - b.reviewLevel)).slice(0, 6);
            const strong = [...arr].filter(c => c.lapses === 0).sort((a, b) => b.reviewLevel - a.reviewLevel).slice(0, 6);
            const g = {}; arr.filter(c => c.lapses > 0).forEach(c => { const p = (c.partOfSpeech || 'từ vựng').split(/[\/,(]/)[0].trim().toLowerCase() || 'từ vựng'; g[p] = (g[p] || 0) + c.lapses; });
            const worstGroup = Object.entries(g).sort((a, b) => b[1] - a[1])[0]?.[0];
            const hard = arr.filter(c => c.lapses >= 2 || (c.reps >= 2 && c.reviewLevel <= 1)).length;
            let vid = null, best = 0; (user?.videoNotes || []).forEach(v => { const cs = vis().filter(c => c.vid === v.link); const w = cs.reduce((a, c) => a + c.lapses + (c.reviewLevel < 3 ? 1 : 0), 0); if (w > best) { best = w; vid = v; } });
            const rate = st.retention;
            return { weak, strong, worstGroup, hard, vid, rate, st,
                comment: rate == null ? 'Đệ tử chưa ôn thẻ nào. Hãy khai mở Đại Đạo Ôn Tập để sư phụ bắt đầu theo dõi.' : rate >= 85 ? `Đạo tâm vững vàng, tỷ lệ nhớ ${rate}%. Có thể tăng tốc học từ mới.` : rate >= 60 ? `Tỷ lệ nhớ ${rate}%, tạm ổn. Cần ôn đều mỗi ngày để tránh quên.` : `Tỷ lệ nhớ chỉ ${rate}%, căn cơ còn yếu. Nên ôn lại từ khó trước khi học thêm.`,
                advice: worstGroup ? `Đệ tử đang yếu nhóm ${worstGroup}. Đề xuất ôn lại ${Math.max(hard, weak.length)} từ khó${vid ? ' và xem lại 1 video liên quan' : ' và xem thêm 1 video mới'}.` : 'Chưa phát hiện điểm yếu rõ rệt. Đề xuất xem thêm 1 video mới để mở rộng vốn từ.' };
        }
    };
    return api;
})();
window.SRS = SRS;
export const SRS_PERKS = [
    { lv: 2, n: '💡 Gợi ý chữ cái đầu', d: 'Nút Gợi ý hiện chữ cái đầu của mỗi từ trong nghĩa' },
    { lv: 3, n: '📖 Gợi ý câu ví dụ', d: 'Bấm Gợi ý lần 2 để xem câu ví dụ có từ đó' },
    { lv: 4, n: '🔊 Nghe phát âm', d: 'Nút NGHE đọc to từ gốc (giọng đúng ngôn ngữ)' },
    { lv: 5, n: '🛡️ Bùa tha lỗi', d: '1 lần/phiên: trả lời sai mà không bị tính quên' },
    { lv: 6, n: '💎 Thưởng +50%', d: 'Mỗi từ nhớ đúng được thêm 5 Linh Thạch' }
];
const STREAK_TITLES = [[365, 'Hóa Thần'], [100, 'Nguyên Anh'], [30, 'Kim Đan'], [7, 'Trúc Cơ'], [3, 'Luyện Khí']];
export const titleOf = n => (STREAK_TITLES.find(([d]) => n >= d) || [0, 'Phàm Nhân'])[1];
