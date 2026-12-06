// Chạy các bước kiểm tra kết nối từng lớp (mạng → đăng nhập → Firestore → mốc mùa giải → Cloud Functions → thông báo đẩy). Mỗi bước độc lập, lỗi bước này không chặn bước sau.
import { firestore, auth } from '../config/firebase.js';
import { FUNCTIONS_REGION } from '../config/functionsConfig.js';
import { getFunctions } from '../config/firebase.js';
import { describeFunctionsOptional, classifyFirestoreError, classifySeasonMeta, formatReport } from './diagnosticsModel.js';
import { dataService } from './firebaseDataService.js';
import { pushSupport } from '../features/notifications/fcmService.js';

const withTimeout = (p, ms, label) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout ' + label), { code: 'deadline-exceeded' })), ms))]);
export const projectIdOf = () => { try { return window.firebase.app().options.projectId || ''; } catch (e) { return ''; } };

export async function runDiagnostics(onRow) {
    const rows = []; const add = (r) => { rows.push(r); if (onRow) onRow([...rows]); };
    add({ id: 'net', label: 'Mạng của thiết bị', ok: navigator.onLine !== false, summary: navigator.onLine === false ? 'Thiết bị đang offline.' : 'Thiết bị báo có mạng.', hint: navigator.onLine === false ? 'Bật Wi-Fi/4G rồi thử lại.' : '' });
    const u = auth.currentUser;
    add({ id: 'auth', label: 'Đăng nhập', ok: !!u, summary: u ? 'Đã đăng nhập.' : 'Chưa đăng nhập.', hint: u ? '' : 'Đăng nhập rồi chạy lại.' });
    try { const s = await withTimeout(firestore.collection('meta').doc('season').get({ source: 'server' }), 12000, 'firestore'); add({ id: 'fs', label: 'Firestore (đọc từ máy chủ)', ok: true, summary: 'Đọc được dữ liệu từ máy chủ.', hint: '' });
        const m = classifySeasonMeta(s.exists, s.data()); add({ id: 'season', label: 'Mốc mùa giải (đồng hồ bảng xếp hạng)', ok: m.ok, summary: m.summary, hint: m.hint }); }
    catch (e) { const c = classifyFirestoreError(e); add({ id: 'fs', label: 'Firestore (đọc từ máy chủ)', ok: false, summary: c.summary, hint: c.hint }); }
    const ss = dataService.getStatus(u && u.uid); // hàng đợi ghi offline của firebaseDataService
    add({ id: 'sync', label: 'Đồng bộ ghi dữ liệu (Firestore trực tiếp)', ok: ss.pending === 0 || ss.online, summary: ss.pending ? ss.pending + ' thay đổi đang chờ đồng bộ' + (ss.online ? ' (sẽ tự gửi lại).' : ' (đang offline).') : 'Không có thay đổi nào đang chờ.', hint: ss.conflicts ? ss.conflicts + ' thay đổi bị bỏ vì dữ liệu máy chủ mới hơn.' : '' });
    try { const r = await withTimeout(getFunctions().httpsCallable('ping')({}), 15000, 'functions'); const o = describeFunctionsOptional(r.data || {}, null); add({ id: 'fn', label: 'Cloud Functions (tùy chọn)', ...o }); }
    catch (e) { const o = describeFunctionsOptional(null, e, { projectId: projectIdOf(), region: FUNCTIONS_REGION }); add({ id: 'fn', label: 'Cloud Functions (tùy chọn)', ...o }); }
    const ps = pushSupport(); add({ id: 'push', label: 'Thông báo đẩy', ok: ps.ok, summary: ps.ok ? 'Trình duyệt hỗ trợ.' : 'Chưa dùng được (' + ps.reason + ').', hint: '' });
    return rows;
}
export const reportText = (rows) => formatReport(rows, { projectId: projectIdOf(), region: FUNCTIONS_REGION, ua: navigator.userAgent });
