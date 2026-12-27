// ============================================================
// 🪶 TÁCH NỘI DUNG NẶNG CỦA ĐẠO LỘ RA KHỎI HỒ SƠ NGƯỜI DÙNG (sửa lỗi Firestore "cannot be written because its size exceeds 1,048,576 bytes").
//
// Vì sao: toàn bộ user.examPath nằm TRONG document users/{uid} (giới hạn 1 MiB, dùng chung với Bí Tịch, Kho Đạo Lộ, hồ sơ...) và bị ghi lại
// nguyên khối mỗi lần hoàn thành 1 Ải. Từ vựng + câu + ngữ pháp của sách dày chiếm phần lớn dung lượng đó.
// Cách làm: giữ trong hồ sơ phần NHẸ (tiêu đề, câu hỏi, trang, audio, tóm tắt) và đẩy phần NẶNG (vocab, sentences, gram, grammar) sang
// users/{uid}/private/pathbook_{key}_{n} (rules cho chủ tài khoản đọc/ghi, mỗi mảnh <= ~700 KB). Mở Ải thì tải mảnh tương ứng (có cache).
//
//   splitHeavyLessons(nodes)            -> { nodes (nhẹ), content, chunks }   THUẦN
//   fitNodesToBudget(nodes, budget)     rút gọn câu hỏi theo từng nấc cho vừa ngân sách byte, ném lỗi rõ ràng nếu vẫn quá
//   docBudgetFor(user, limit)           ngân sách còn lại cho examPath = limit - dung lượng phần còn lại của hồ sơ (+ top 3 trường nặng nhất)
//   savePathContent / loadLessonFull    ghi/đọc Firestore (db được tiêm vào, test bằng db giả)
// ============================================================
export const DOC_LIMIT_BYTES = 940000;          // < 1 048 576 để chừa phần tên trường/đệm mà Firestore tính thêm
export const CHUNK_BYTES = 700000;
export const bytesOf = (v) => { try { return new TextEncoder().encode(JSON.stringify(v === undefined ? null : v)).length; } catch (e) { return JSON.stringify(v).length * 3; } };   // UTF-8 thật (chữ Hán/Việt 2-3 byte), không dùng .length

const HEAVY = ['vocab', 'sentences', 'gram', 'grammar'];

/**
 * Tách phần nặng của các Ải bài học. Ải nhẹ giữ: summary, nos, pages, pt, tracks, words (<=12 chữ Hán để AI khớp audio), counts, ref (số mảnh).
 * @returns {{nodes:object[], content:Record<string,object>, chunks:Array<Record<string,object>>}} content: nodeId -> phần nặng; chunks: content gom thành các mảnh <= CHUNK_BYTES
 */
export function splitHeavyLessons(nodes, chunkBytes = CHUNK_BYTES) {
    const content = {}, light = nodes.map(n => {
        if (!n.lesson || !HEAVY.some(k => Array.isArray(n.lesson[k]) && n.lesson[k].length)) return n;
        const heavy = {}; HEAVY.forEach(k => { if (n.lesson[k] && n.lesson[k].length) heavy[k] = n.lesson[k]; });
        content[n.id] = heavy;
        const rest = { ...n.lesson }; HEAVY.forEach(k => delete rest[k]);
        return { ...n, lesson: { ...rest, words: (n.lesson.vocab || []).slice(0, 12).map(v => v.original), counts: { v: (n.lesson.vocab || []).length, s: (n.lesson.sentences || []).length, g: (n.lesson.gram || n.lesson.grammar || []).length } } };
    });
    const chunks = [{}]; let size = 0;
    for (const id of Object.keys(content)) {
        const b = bytesOf(content[id]) + id.length + 8;
        if (size + b > chunkBytes && Object.keys(chunks[chunks.length - 1]).length) { chunks.push({}); size = 0; }
        chunks[chunks.length - 1][id] = content[id]; size += b;
    }
    const idxOf = {}; chunks.forEach((c, i) => Object.keys(c).forEach(id => { idxOf[id] = i; }));
    return { nodes: light.map(n => idxOf[n.id] !== undefined ? { ...n, lesson: { ...n.lesson, ref: idxOf[n.id] } } : n), content, chunks: Object.keys(content).length ? chunks : [] };
}

/**
 * Rút câu hỏi của các Ải cho vừa budget byte (mỗi nấc chỉ chạy khi còn vượt): review/boss 8/12 -> 6/8 -> Ải bài học 8 -> 6 câu.
 * Câu hỏi luôn giữ >= 5 mỗi Ải bài học. Vẫn quá thì ném Error nói rõ cần bao nhiêu / còn bao nhiêu.
 */
export function fitNodesToBudget(nodes, budget) {
    const cut = (ns, rv, bs, ls) => { let changed = false; const out = ns.map(n => { const cap = n.type === 'review' ? rv : n.type === 'boss' ? bs : ls; if (n.questions && n.questions.length > cap) { changed = true; return { ...n, questions: n.questions.slice(0, cap) }; } return n; }); return changed ? out : ns; };
    let cur = nodes;
    for (const [rv, bs, ls] of [[1e9, 1e9, 1e9], [8, 12, 1e9], [6, 8, 1e9], [6, 8, 8], [5, 6, 6], [5, 5, 5]]) {
        cur = cut(cur, rv, bs, ls); if (bytesOf(cur) <= budget) return cur;
    }
    throw new Error(`Đạo Lộ này cần ~${Math.round(bytesOf(cur) / 1024)} KB nhưng hồ sơ chỉ còn ~${Math.max(0, Math.round(budget / 1024))} KB (giới hạn Firestore 1 MB/hồ sơ). Hãy giảm số ngày hoặc độ khó, hoặc xoá bớt Đạo Lộ trong Kho / Bí Tịch cũ rồi thử lại.`);
}

/** Ngân sách còn lại cho examPath: limit - dung lượng hồ sơ KHÔNG tính examPath. Trả { budget, otherBytes, top:[[trường, KB]...] } để báo lỗi dễ hiểu. */
export function docBudgetFor(user, limit = DOC_LIMIT_BYTES) {
    const sizes = Object.entries(user || {}).filter(([k, v]) => k !== 'examPath' && v !== undefined && typeof v !== 'function').map(([k, v]) => [k, bytesOf(v)]);
    const otherBytes = sizes.reduce((a, [, b]) => a + b, 0);
    return { budget: limit - otherBytes, otherBytes, top: sizes.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, b]) => [k, Math.round(b / 1024)]) };
}

// ---------- Firestore (db tiêm từ ngoài: firebase.firestore() hoặc bản giả khi test) ----------
const docRef = (db, uid, key, i) => db.collection('users').doc(uid).collection('private').doc('pathbook_' + key + '_' + i);
export const newContentKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Ghi các mảnh nội dung nặng. Ném lỗi (kèm mảnh nào) nếu không ghi được -> KHÔNG được lưu Đạo Lộ trỏ vào nội dung chưa có. */
export async function savePathContent(db, uid, key, chunks) {
    for (let i = 0; i < chunks.length; i++) {
        try { await docRef(db, uid, key, i).set({ key, i, nodes: chunks[i], savedAt: Date.now() }); }
        catch (e) { throw new Error('Không lưu được nội dung bài học (mảnh ' + (i + 1) + '/' + chunks.length + '): ' + ((e && e.message) || e)); }
    }
}
export async function deletePathContent(db, uid, key, max = 40) {   // dọn khi xoá Đạo Lộ (best-effort)
    for (let i = 0; i < max; i++) { try { const r = docRef(db, uid, key, i), s = await r.get(); if (!s.exists) break; await r.delete(); } catch (e) { break; } }
}

const cache = new Map();   // `${uid}|${key}|${i}` -> { nodeId: heavy }
/** Nội dung ĐẦY ĐỦ của 1 Ải bài học: Ải cũ (còn nguyên vocab trong hồ sơ) trả luôn; Ải mới tải mảnh `lesson.ref` (cache trong phiên). Lỗi mạng -> trả bản nhẹ + missing:true. */
export async function loadLessonFull(db, uid, key, node) {
    const l = (node && node.lesson) || {};
    if (l.ref === undefined || !key) return l;
    const ck = uid + '|' + key + '|' + l.ref;
    try {
        // KHÔNG cache kết quả rỗng: tài liệu chưa kịp ghi/đang offline từng bị nhớ là "trống" cả phiên => tab Từ vựng trống mãi dù nội dung đã có (phải tải lại trang mới hết).
        if (!cache.has(ck)) { const s = await docRef(db, uid, key, l.ref).get(); if (s.exists) cache.set(ck, s.data().nodes || {}); else return { ...l, missing: true }; }
        const heavy = cache.get(ck)[node.id];
        return heavy ? { ...l, ...heavy } : { ...l, missing: true };
    } catch (e) { return { ...l, missing: true }; }
}
// Mảnh nội dung là 1 document Firestore (<= 1 MiB). Ghi merge thêm từ/câu có thể làm mảnh phình ra: kiểm tra TRƯỚC khi ghi để báo lỗi dễ hiểu thay vì lỗi Firestore.
export const CHUNK_HARD_LIMIT = 1000000;
const guardChunk = (ck, nodeId, patch) => { const cur = cache.get(ck); if (!cur) return;
    const next = { ...cur, [nodeId]: { ...(cur[nodeId] || {}), ...patch } };
    if (bytesOf(next) > CHUNK_HARD_LIMIT) throw new Error('Mảnh nội dung bài này sắp chạm giới hạn 1 MB của Firestore (~' + Math.round(bytesOf(next) / 1024) + ' KB). Hãy xoá bớt từ/câu của bài này hoặc chia sách thành nhiều Đạo Lộ nhỏ hơn.'); };
/** Ghi đè danh sách từ vựng của 1 Ải đã tách nặng (sửa/xoá/thêm từ trong Khung Tu Luyện). Chỉ chạm đúng trường vocab của đúng Ải, các Ải khác trong mảnh giữ nguyên. */
export async function saveLessonVocab(db, uid, key, node, vocab) {
    const l = (node && node.lesson) || {};
    if (l.ref === undefined || !key) throw new Error('Ải này lưu từ vựng trong hồ sơ, không phải mảnh riêng.');
    guardChunk(uid + '|' + key + '|' + l.ref, node.id, { vocab });
    await docRef(db, uid, key, l.ref).set({ nodes: { [node.id]: { vocab } } }, { merge: true });
    const ck = uid + '|' + key + '|' + l.ref; if (cache.has(ck)) cache.get(ck)[node.id] = { ...(cache.get(ck)[node.id] || {}), vocab };
}
/** Ghi đè danh sách CÂU bài khoá của 1 Ải đã tách nặng (sau khi AI dịch bổ sung). Cách làm giống saveLessonVocab. */
export async function saveLessonSentences(db, uid, key, node, sentences) {
    const l = (node && node.lesson) || {};
    if (l.ref === undefined || !key) throw new Error('Ải này lưu câu bài khoá trong hồ sơ, không phải mảnh riêng.');
    guardChunk(uid + '|' + key + '|' + l.ref, node.id, { sentences });
    await docRef(db, uid, key, l.ref).set({ nodes: { [node.id]: { sentences } } }, { merge: true });
    const ck = uid + '|' + key + '|' + l.ref; if (cache.has(ck)) cache.get(ck)[node.id] = { ...(cache.get(ck)[node.id] || {}), sentences };
}
export const clearContentCache = () => cache.clear();
