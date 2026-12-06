import { getFunctions } from '../config/firebase.js';
import { isMessagingError, primeMessagingSw, warnOnce } from '../features/notifications/messagingGuard.js';
// Lớp gọi Cloud Functions (firebase-functions-compat đã được nạp trong index.html).
// Đã nối một phần vào App.jsx (xem docs/technical/SECURITY_AUDIT.md và docs/technical/KNOWN_ISSUES.md). Instance Functions + Emulator nằm ở config/firebase.js.
const fn = () => getFunctions();
// Lỗi 'internal' với thông điệp đúng 'internal' = trình duyệt không nhận được phản hồi hợp lệ từ hàm (chưa deploy / sai vùng / hàm sập / mạng chặn) -> nói rõ để người dùng biết cần kiểm tra kết nối máy chủ.
const invoke = async (name, data) => {
    try { const r = await fn().httpsCallable(name)(data); return r.data; }
    catch (e) {
        // Lỗi Firebase Messaging (không đăng ký được service worker mặc định ở gốc domain) KHÔNG thuộc nghiệp vụ: cấu hình lại rồi thử đúng 1 lần,
        // vẫn lỗi thì báo thông điệp thân thiện, không lộ nguyên văn lỗi push cho người dùng.
        if (!isMessagingError(e)) throw e;
        warnOnce('call-' + name, 'Lỗi Messaging khi gọi ' + name + ' (đã bỏ qua, thử lại):', e && e.message);
        await primeMessagingSw();
        try { const r = await fn().httpsCallable(name)(data); return r.data; }
        catch (e2) { if (!isMessagingError(e2)) throw e2; const x = new Error('Không kết nối được máy chủ lúc này (thông báo đẩy chưa sẵn sàng). Hãy tải lại trang rồi thử lại.'); x.code = 'tkbc/messaging'; throw x; }
    }
};
const call = async (name, data) => {
    try { return await invoke(name, data); }
    catch (e) {
        const c = String((e && e.code) || ''), m = String((e && e.message) || '');
        if ((/internal$/.test(c) && m.toLowerCase() === 'internal') || /unavailable$|deadline-exceeded$/.test(c)) { const x = new Error('Không kết nối được máy chủ (Cloud Functions). Vào Hồ sơ → Cá nhân hóa → Kết nối máy chủ để kiểm tra.'); x.code = e.code; x.cause = e; throw x; }
        throw e;
    }
};
export const pingServer = () => call('ping', {});
export const newRequestId = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2, 12));
export const startQuiz = (total, fingerprint = null) => call('startQuiz', { total, fingerprint });
export const claimQuizReward = (sessionId, correct, examPath = false) => call('claimQuizReward', { sessionId, correct, examPath });
export const claimVideoReward = (link, requestId = newRequestId()) => call('claimVideoReward', { link, requestId });
export const claimSrsReward = ({ spirit = 0, fame = 0, ct = 0 }, requestId = newRequestId()) => call('claimSrsReward', { spirit, fame, ct, requestId });
export const redeemGiftCode = (code) => call('redeemGiftCode', { code });
export const purchaseItem = (itemId, requestId = newRequestId()) => call('purchaseItem', { itemId, requestId });
export const buyRank = (rankId, requestId = newRequestId()) => call('buyRank', { rankId, requestId });
export const activateBuff = (itemId, requestId = newRequestId()) => call('activateBuff', { itemId, requestId });
export const setInitialName = (name = '', requestId = newRequestId()) => call('setInitialName', { name, requestId });
export const renameUser = (name, requestId = newRequestId()) => call('renameUser', { name, requestId });
export const createGuild = (name, requestId = newRequestId()) => call('createGuild', { name, requestId });
export const joinGuild = (guild, inviteId = null, requestId = newRequestId()) => call('joinGuild', { guild, inviteId, requestId });
export const rollGacha = (requestId = newRequestId()) => call('rollGacha', { requestId });
export const claimVideoQuizRound = (score, total, requestId = newRequestId()) => call('claimVideoQuizRound', { score, total, requestId });
export const kickGuildMember = (targetUid, requestId = newRequestId()) => call('kickGuildMember', { targetUid, requestId });
export const transferGuildLeader = (targetUid, requestId = newRequestId()) => call('transferGuildLeader', { targetUid, requestId });
export const dissolveGuild = (requestId = newRequestId()) => call('dissolveGuild', { requestId });
export const leaveGuild = (requestId = newRequestId()) => call('leaveGuild', { requestId });
export const deleteAccount = () => call('deleteAccount', { confirm: 'DELETE' });
export const getResearchStats = () => call('getResearchStats', {});

export const upgradeGuild = (requestId = newRequestId()) => call('upgradeGuild', { requestId });
export const buyGuildPerk = (perkType, value, requestId = newRequestId()) => call('buyGuildPerk', { perkType, value, requestId });
export const exchangeGuildExp = (offerId, requestId = newRequestId()) => call('exchangeGuildExp', { offerId, requestId });
export const restoreStreak = (method, requestId = newRequestId()) => call('restoreStreak', { method, requestId });
export const adminModerate = (payload) => call('adminModerate', payload);
export const equipItem = (slot, itemId = '') => call('equipItem', { slot, itemId });
