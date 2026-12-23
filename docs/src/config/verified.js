// ✔ HUY HIỆU XÁC MINH hiển thị cạnh tên: tích xanh = Quản trị viên, tích vàng = Kỳ cựu.
// CHỈ LÀ HIỂN THỊ: danh sách nằm trong mã nguồn nên người dùng không tự gắn cho mình được (không đọc từ hồ sơ do client ghi).
// Quyền admin thật vẫn do máy chủ kiểm tra admins/{uid}.
import { RESEARCH_UI_UIDS } from './researchUi.js';

// UID Firebase phân biệt hoa/thường và rất dễ nhầm l/I, 0/O khi gõ lại -> nhận cả các biến thể dễ nhầm (xác suất trùng UID người khác ≈ 0).
export const expandConfusable = (uid) => {
    let out = [String(uid)];
    [['l', 'I'], ['I', 'l'], ['0', 'O'], ['O', '0']].forEach(([a, b]) => { out = out.flatMap(x => (x.includes(a) ? [x, x.split(a).join(b)] : [x])); });
    return [...new Set(out)];
};
const ADMIN_BADGE_IDS = [...RESEARCH_UI_UIDS, 'AYZ4l2EdgwR90t9e2VUAFiDGBLh1'];
export const ADMIN_UIDS = [...new Set(ADMIN_BADGE_IDS.flatMap(expandConfusable))];
export const VETERAN_UIDS = ['0cVqfpjGzIXsz0gtXUsFw5OHl6M2'];
// Admin THẬT của phiên hiện tại (server xác nhận admins/{uid}) cũng được gắn tick, không phụ thuộc danh sách trên. Chỉ ảnh hưởng hiển thị trên máy này.
let selfAdminUid = '';
export const markSelfAdmin = (uid, isAdmin) => { selfAdminUid = isAdmin && uid ? String(uid) : ''; };

/** 'admin' | 'veteran' | '' - admin ưu tiên hơn kỳ cựu. */
export const verifiedKind = (uid) => (!uid ? '' : (ADMIN_UIDS.includes(uid) || uid === selfAdminUid) ? 'admin' : VETERAN_UIDS.includes(uid) ? 'veteran' : '');

export const VERIFIED_INFO = {
    admin: { label: 'Quản trị viên đã xác minh', labelEn: 'Verified administrator' },
    veteran: { label: 'Kỳ cựu - thành viên lâu năm đã xác minh', labelEn: 'Verified veteran member' },
};
