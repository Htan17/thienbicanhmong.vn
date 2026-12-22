// CHẨN ĐOÁN KẾT NỐI: phân loại lỗi Firestore / Cloud Functions thành lời giải thích + cách xử lý. THUẦN HÀM -> test diagnosticsModel.test.mjs.
// Ghi chú: Firebase JS SDK báo lỗi 'internal' với đúng thông điệp 'internal' (chữ thường) khi trình duyệt KHÔNG nhận được phản hồi hợp lệ
// từ hàm (status 0): hàm chưa deploy / sai vùng, hàm sập khi khởi động, hoặc mạng chặn. Lỗi thật từ trong hàm thì có thông điệp riêng.
const codeOf = (e) => String((e && e.code) || '').replace(/^functions\//, '').replace(/^firestore\//, '');

export function classifyFunctionsError(e, ctx = {}) {
    const c = codeOf(e), m = String((e && e.message) || '');
    const url = ctx.projectId ? `https://${ctx.region || 'asia-southeast1'}-${ctx.projectId}.cloudfunctions.net/ping` : '';
    if (c === 'internal' && m.toLowerCase() === 'internal') return { kind: 'unreachable', summary: 'Không nhận được phản hồi từ Cloud Functions.',
        hint: 'Thường do hàm CHƯA được deploy (hoặc sai vùng ' + (ctx.region || 'asia-southeast1') + '), hoặc hàm bị lỗi khi khởi động, hoặc mạng chặn Google. Mở Firebase Console → Functions xem danh sách hàm có dấu xanh không; xem Logs. Thử mở ' + (url || 'địa chỉ hàm') + ' trên trình duyệt: "Page Not Found" = chưa deploy.' };
    if (c === 'not-found') return { kind: 'not-deployed', summary: 'Hàm chưa tồn tại trên máy chủ.', hint: 'Chạy: firebase deploy --only functions (cần gói Blaze).' };
    if (c === 'unauthenticated') return { kind: 'auth', summary: 'Máy chủ nói bạn chưa đăng nhập.', hint: 'Đăng xuất rồi đăng nhập lại.' };
    if (c === 'permission-denied') return { kind: 'denied', summary: 'Máy chủ từ chối quyền gọi hàm.', hint: 'Kiểm tra quyền IAM của hàm (Cloud Run Invoker) hoặc App Check nếu đã bật.' };
    if (c === 'unavailable' || c === 'deadline-exceeded') return { kind: 'unavailable', summary: 'Máy chủ không phản hồi kịp.', hint: 'Mạng yếu hoặc hàm đang khởi động lạnh. Thử lại sau vài giây; nếu lặp lại, xem Logs của hàm.' };
    if (c === 'internal') return { kind: 'server-error', summary: 'Hàm gặp lỗi bên trong: ' + m.slice(0, 120), hint: 'Xem Firebase Console → Functions → Logs để biết dòng lỗi cụ thể.' };
    return { kind: 'other', summary: (c || 'lỗi') + ': ' + m.slice(0, 120), hint: '' };
}
// Cloud Functions là TÙY CHỌN cho mua sắm/trang bị/tiến độ/cài đặt (app ghi Firestore trực tiếp qua firebaseDataService).
// Chỉ các thao tác CỘNG thưởng (nhận Linh Thạch/Danh Vọng, mã quà, bùa, gacha, đột phá, tông môn) còn cần hàm. Không bao giờ trả lỗi đỏ cho dòng này.
export function describeFunctionsOptional(d, err, ctx = {}) {
    const NOTE = 'Mua vật phẩm, trang bị, tiến độ và cài đặt dùng Firestore trực tiếp nên KHÔNG cần Cloud Functions. Nhận thưởng học tập, mã quà, bùa, đột phá, tông môn vẫn cần.';
    if (!err && d && d.ok) return { ok: true, info: false, summary: 'Hàm phản hồi (vùng ' + d.region + ', ' + (d.signedIn ? 'nhận diện đăng nhập' : 'không thấy đăng nhập') + '). ' + NOTE, hint: d.signedIn ? '' : 'Đăng xuất/đăng nhập lại.' };
    const c = classifyFunctionsError(err || {}, ctx);
    return { ok: true, info: true, summary: 'Chưa dùng được Cloud Functions (không bắt buộc): ' + c.summary + ' ' + NOTE, hint: 'Chỉ cần xử lý nếu muốn nhận thưởng học tập/mã quà/bùa. ' + c.hint };
}
export function classifyFirestoreError(e) {
    const c = codeOf(e);
    if (c === 'permission-denied') return { kind: 'rules', summary: 'Firestore Rules chặn đọc.', hint: 'Deploy lại firestore.rules (firebase deploy --only firestore:rules) và chắc chắn đã đăng nhập.' };
    if (c === 'unavailable') return { kind: 'network', summary: 'Không kết nối được tới Firestore.', hint: 'Kiểm tra mạng/VPN/tường lửa chặn firestore.googleapis.com.' };
    if (c === 'resource-exhausted') return { kind: 'quota', summary: 'Đã hết hạn mức Firestore.', hint: 'Gói Spark có hạn mức đọc/ghi mỗi ngày; xem Firebase Console → Usage, hoặc nâng lên Blaze.' };
    if (c === 'failed-precondition') return { kind: 'index', summary: 'Truy vấn cần chỉ mục Firestore.', hint: 'Mở link trong Console của trình duyệt (F12) để tạo chỉ mục, hoặc firebase deploy --only firestore:indexes.' };
    return { kind: 'other', summary: (c || 'lỗi') + ': ' + String((e && e.message) || '').slice(0, 120), hint: '' };
}
// Mốc mùa giải: meta/season phải có nextReset (số, mili giây) thì đồng hồ đếm ngược mới chạy.
export function classifySeasonMeta(exists, data) {
    if (!exists) return { ok: false, summary: 'Chưa có mốc mùa giải (meta/season).', hint: 'Hàm lịch finalizeSeason chưa chạy lần nào: cần deploy functions và bật Cloud Scheduler API; sau tối đa 5 phút hàm sẽ tạo mốc.' };
    const n = data && data.nextReset;
    if (typeof n !== 'number' || !Number.isFinite(n)) return { ok: false, summary: 'meta/season thiếu nextReset hợp lệ.', hint: 'Chờ hàm finalizeSeason chạy lại (5 phút) hoặc xem Logs của nó.' };
    return { ok: true, summary: 'Mốc mùa giải hợp lệ, còn ' + Math.max(0, Math.round((n - Date.now()) / 3600e3)) + ' giờ.', hint: '' };
}
export const formatReport = (rows, meta = {}) => ['TKBC - bao cao ket noi ' + new Date(meta.now != null ? meta.now : Date.now()).toISOString(), 'project: ' + (meta.projectId || '?') + ' | region: ' + (meta.region || '?') + ' | UA: ' + String(meta.ua || '').slice(0, 80),
    ...rows.map(r => (r.info ? '[TUY CHON] ' : r.ok ? '[OK]   ' : '[LOI]  ') + r.label + ' - ' + r.summary + (r.hint ? ' => ' + r.hint : ''))].join('\n');
