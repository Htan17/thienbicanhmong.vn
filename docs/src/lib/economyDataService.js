// ============================================================================
// economyDataService — phần MỞ RỘNG của lớp dữ liệu Firestore (firebaseDataService.js được GIỮ NGUYÊN, không sửa): các giao dịch xử lý TRỰC TIẾP ở client,
// KHÔNG cần Cloud Functions (chạy được trên Firebase Spark): kích hoạt bùa, đột phá cảnh giới, thưởng học + điểm mùa BXH + chuỗi điểm danh (Vượt Ải, lưu video,
// ôn video, SRS), khôi phục chuỗi điểm danh, đọc BXH. MUA vật phẩm và TRANG BỊ/THÁO vẫn nằm ở firebaseDataService.js (purchaseItem, equipItem).
// Công thức thuần: src/lib/economyPlans.js. firestore.rules là CHỐT CHẶN (đúng giá, số dư, ngày VN từ request.time, trần thưởng/ngày users/{uid}/rewardState/daily).
//  - GIỚI HẠN THẬT: số câu đúng / thời gian học do client khai báo, Rules chỉ chặn trần/ngày và giá trị phi lý — KHÔNG chứng minh được học thật.
//    Gacha, đổi tên tốn phí, Tông Môn, mã quà, đóng mùa/trao thưởng mùa vẫn là Cloud Functions (source giữ nguyên, không bắt buộc cho các luồng ở đây).
//  - Giao dịch kinh tế KHÔNG xếp hàng offline (cần mạng để Firestore kiểm tra số dư mới nhất).
// ============================================================================
import { firestore as defaultFirestore } from '../config/firebase.js';
import { DataServiceError, isNetworkError } from './firebaseDataService.js';
import { activatePlan, streakUpdate, vnDate, isStreakBroken, quizClaimPlan, rankBoard, rankPlan, restoreStreakPlan, simpleRewardPlan, videoSaveAmount } from './economyPlans.js';

const isDenied = (e) => !!e && /permission-denied/.test(String(e.code || ''));
const wrap = (e) => e instanceof DataServiceError ? e : isDenied(e) ? new DataServiceError('denied', 'Máy chủ từ chối thao tác này (quy tắc bảo mật). Nếu vừa cập nhật bản mới, hãy deploy lại firestore.rules rồi thử lại.', e) : isNetworkError(e) ? new DataServiceError('offline', 'Không kết nối được Firestore.', e) : new DataServiceError(String((e && e.code) || 'error').replace(/^firestore\//, ''), (e && e.message) || 'Lỗi không xác định', e);
const withTimeout = (p, ms) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new DataServiceError('deadline-exceeded', 'timeout')), ms); })]).finally(() => clearTimeout(t)); };

/** deps (tùy chọn, để test bằng Firestore giả): firestore, FieldValue, now(), isOnline(), timeoutMs, newId() */
export function createEconomyService(deps = {}) {
    const fs = deps.firestore || defaultFirestore;
    const FV = deps.FieldValue || (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue);
    const now = deps.now || (() => Date.now());
    const isOnline = deps.isOnline || (() => typeof navigator === 'undefined' || navigator.onLine !== false);
    const timeoutMs = deps.timeoutMs || 10000;
    const userRef = (uid) => fs.collection('users').doc(uid);
    const run = (fn) => withTimeout(fs.runTransaction(fn), timeoutMs);

    // ======================= GIAO DỊCH KINH TẾ (Firestore Transaction; Rules kiểm tra lại) =======================
    // Quy ước: đọc HẾT rồi mới ghi; ledger users/{uid}/ledger/{requestId} (create-only) làm khóa idempotent: cùng requestId => trả kết quả cũ, không trừ tiền lần 2.
    const ledgerRef = (uid, id) => userRef(uid).collection('ledger').doc(id);
    const claimRef = (uid, key) => userRef(uid).collection('claims').doc(key);
    const rewardRef = (uid) => userRef(uid).collection('rewardState').doc('daily'); // bộ đếm trần thưởng/ngày VN (Rules ràng buộc cùng lúc với users/{uid})
    const rid = () => (deps.newId ? deps.newId() : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(now()) + Math.random().toString(36).slice(2, 12)));
    const fail = (m) => new DataServiceError('failed-precondition', m);
    const econ = async (uid, fn) => {
        if (!uid) throw new DataServiceError('unauthenticated', 'Chưa đăng nhập');
        if (!isOnline()) throw new DataServiceError('offline', 'Cần kết nối mạng để thực hiện giao dịch này.');
        try { return await run(fn); } catch (e) { throw wrap(e); }
    };
    const ts = () => (FV && FV.serverTimestamp ? FV.serverTimestamp() : now());
    const readUserTx = async (tx, uid, requestId) => {
        const [snap, led] = await Promise.all([tx.get(userRef(uid)), requestId ? tx.get(ledgerRef(uid, requestId)) : null]); // đọc song song cho nhanh
        return { snap, led };
    };
    const writeLedger = (tx, uid, requestId, type, detail) => { if (requestId) tx.set(ledgerRef(uid, requestId), { type, detail, at: ts() }); };

    const activateBuff = (uid, itemId, requestId = rid()) => econ(uid, async (tx) => {
        const { snap, led } = await readUserTx(tx, uid, requestId);
        if (led && led.exists) return { ...(led.data().detail || {}), replay: true };
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const p = activatePlan(snap.data(), itemId, now()); if (p.error) throw fail(p.error);
        const upd = { inventory: p.inventory }; if (p.buffs) upd.buffs = p.buffs; if (p.x2BoostExpiresAt) upd.x2BoostExpiresAt = p.x2BoostExpiresAt;
        tx.update(userRef(uid), upd); const detail = { itemId }; writeLedger(tx, uid, requestId, 'activate', detail); return detail;
    });
    const buyRank = (uid, rankId, requestId = rid()) => econ(uid, async (tx) => {
        const { snap, led } = await readUserTx(tx, uid, requestId);
        if (led && led.exists) return { ...(led.data().detail || {}), replay: true };
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const p = rankPlan(snap.data(), rankId); if (p.error) throw fail(p.error);
        tx.update(userRef(uid), { rank: p.rank, spirit: p.spirit, fame: p.fame }); const detail = { rank: rankId }; writeLedger(tx, uid, requestId, 'rank', detail); return detail;
    });

    // ----- THƯỞNG HỌC + ĐIỂM MÙA (BXH) + CHUỖI ĐIỂM DANH: một transaction duy nhất -----
    // input: { correct, total, examPath, startedAt }. requestId = mã phiên làm bài (cùng mã => không nhận thưởng hai lần).
    const claimQuizReward = (uid, input, requestId = rid()) => econ(uid, async (tx) => {
        const uRef = userRef(uid); const [{ snap, led }, rw] = await Promise.all([readUserTx(tx, uid, 'quiz_' + requestId), tx.get(rewardRef(uid))]);
        if (led && led.exists) return { ...(led.data().detail || {}), replay: true };
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const u = { ...snap.data(), dailyReward: rw.exists ? rw.data() : null };
        const gRef = u.guild ? fs.collection('guilds').doc(String(u.guild)) : null; const g = gRef ? await tx.get(gRef) : null;
        const p = quizClaimPlan(u, input, now()); if (p.error) throw fail(p.error);
        const { dailyReward, ...upd } = p.upd; if (p.clearPending && FV) upd.streakRestorePending = FV.delete();
        tx.update(uRef, upd); tx.set(rewardRef(uid), dailyReward);
        if (g && g.exists && Array.isArray(g.data().members) && g.data().members.includes(uid) && input.correct > 0) tx.update(gRef, { exp: (g.data().exp || 0) + input.correct });
        writeLedger(tx, uid, 'quiz_' + requestId, 'quiz', p.result); return p.result;
    });
    const linkKey = (link) => { let a = 0x811c9dc5, b = 0x01000193; const t = String(link || ''); for (let i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 31) + t.charCodeAt(i)) >>> 0; } return 'v' + a.toString(16) + b.toString(16) + t.length.toString(16); };
    // Lưu bài học video: thưởng 1 lần cho mỗi link (users/{uid}/claims/{key}, create-only)
    const claimVideoReward = (uid, link) => econ(uid, async (tx) => {
        const key = linkKey(link); const snap = await tx.get(userRef(uid)); const c = await tx.get(claimRef(uid, key)); const rw = await tx.get(rewardRef(uid));
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        if (c.exists) return { spirit: 0, already: true };
        const u = { ...snap.data(), dailyReward: rw.exists ? rw.data() : null }; const p = simpleRewardPlan(u, { spirit: videoSaveAmount(u, now()) }, now());
        const { dailyReward, ...upd } = p.upd; tx.update(userRef(uid), upd); tx.set(rewardRef(uid), dailyReward); tx.set(claimRef(uid, key), { at: now() }); return { spirit: p.result.spirit };
    });
    // Ải ôn tập video / thưởng SRS: số cần nhận do nơi gọi tính (cùng công thức hiển thị), chịu trần/ngày. requestId bắt buộc để chống nhận lặp.
    const claimRewardBatch = (uid, type, want, requestId) => econ(uid, async (tx) => {
        const { snap, led } = await readUserTx(tx, uid, requestId);
        if (led && led.exists) return { ...(led.data().detail || {}), replay: true };
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const rw = await tx.get(rewardRef(uid)); const p = simpleRewardPlan({ ...snap.data(), dailyReward: rw.exists ? rw.data() : null }, want, now());
        const { dailyReward, ...upd } = p.upd; tx.update(userRef(uid), upd); tx.set(rewardRef(uid), dailyReward); writeLedger(tx, uid, requestId, type, p.result); return p.result;
    });
    const claimVideoQuizRound = (uid, want, requestId = rid()) => claimRewardBatch(uid, 'videoQuiz', want, requestId);
    const claimSrsReward = (uid, want, requestId = rid()) => claimRewardBatch(uid, 'srs', want, requestId);

    // ----- KHÔI PHỤC CHUỖI: method = study | dismiss | shield | spirit | fame -----
    const restoreStreak = (uid, method, requestId = rid()) => econ(uid, async (tx) => {
        const { snap, led } = await readUserTx(tx, uid, requestId);
        if (led && led.exists) return { ...(led.data().detail || {}), replay: true };
        if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const p = restoreStreakPlan(snap.data(), method, now()); if (p.error) throw fail(p.error);
        tx.update(userRef(uid), p.set); const detail = { method }; writeLedger(tx, uid, requestId, 'restoreStreak', detail); return detail;
    });

    // ----- ĐIỂM DANH: online >= 5 phút/ngày (client đếm) hoặc học bài => chuỗi +1 (1 lần/ngày VN). Rules: ownerStreakTick -----
    const tickStreak = (uid) => econ(uid, async (tx) => {
        const snap = await tx.get(userRef(uid)); if (!snap.exists) throw new DataServiceError('not-found', 'Chưa có hồ sơ');
        const u = snap.data(), t = now(), today = vnDate(t), ol = u.lastPlayedDate || '';
        if (ol === today) return { streakCount: u.streakCount || 0, noop: true };
        if (isStreakBroken(u, t)) return { streakCount: u.streakCount, skipped: 'broken' }; // để modal khôi phục chuỗi xử lý trước
        if (u.streakRestorePending) return { streakCount: u.streakCount || 0, skipped: 'pending' }; // người chơi chọn "Học 1 Ải để khôi phục": chỉ lượt học thật mới nối chuỗi
        const st = streakUpdate(u, t); const upd = { streakCount: st.streakCount, lastPlayedDate: st.lastPlayedDate };
        tx.update(userRef(uid), upd); return { streakCount: st.streakCount, lastPlayedDate: st.lastPlayedDate };
    });

    // ----- BẢNG XẾP HẠNG: đọc điểm THẬT từ Firestore (cùng collection users mọi tài khoản ghi vào) -----
    const lbQuery = (kind, limit) => kind === 'fame' ? fs.collection('users').orderBy('fame', 'desc').limit(limit) : fs.collection('users').where('seasonScore', '>', 0).orderBy('seasonScore', 'desc').limit(limit);
    const lbRows = (snap, kind, limit) => { const rows = []; snap.forEach((d) => rows.push({ ...d.data(), uid: d.id })); return rankBoard(rows, kind, limit); };
    const getLeaderboard = async ({ kind = 'season', limit = 100 } = {}) => { try { return lbRows(await withTimeout(lbQuery(kind, limit).get({ source: 'server' }), timeoutMs), kind, limit); } catch (e) { throw wrap(e); } };
    const onLeaderboard = (cb, { kind = 'season', limit = 100 } = {}, onErr) => lbQuery(kind, limit).onSnapshot((s) => cb(lbRows(s, kind, limit), s.metadata), (e) => onErr && onErr(wrap(e)));

    return { activateBuff, buyRank, claimQuizReward, claimVideoReward, claimVideoQuizRound, claimSrsReward, restoreStreak, tickStreak, getLeaderboard, onLeaderboard };
}

export const economyService = createEconomyService();
export const activateBuffItem = (uid, itemId, requestId) => economyService.activateBuff(uid, itemId, requestId);
export const buyRankItem = (uid, rankId, requestId) => economyService.buyRank(uid, rankId, requestId);
export const claimQuizReward = (uid, input, requestId) => economyService.claimQuizReward(uid, input, requestId);
export const claimVideoReward = (uid, link) => economyService.claimVideoReward(uid, link);
export const claimVideoQuizRound = (uid, want, requestId) => economyService.claimVideoQuizRound(uid, want, requestId);
export const claimSrsReward = (uid, want, requestId) => economyService.claimSrsReward(uid, want, requestId);
export const restoreStreak = (uid, method, requestId) => economyService.restoreStreak(uid, method, requestId);
export const tickDailyStreak = (uid) => economyService.tickStreak(uid);
export const getLeaderboard = (opts) => economyService.getLeaderboard(opts);
export const onLeaderboard = (cb, opts, onErr) => economyService.onLeaderboard(cb, opts, onErr);
export { newRequestId } from './requestId.js';
