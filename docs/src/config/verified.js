// ✔ HUY HIỆU XÁC MINH hiển thị cạnh tên: tích xanh = Quản trị viên, tích vàng = Kỳ cựu.
// CHỈ LÀ HIỂN THỊ: danh sách nằm trong mã nguồn nên người dùng không tự gắn cho mình được (không đọc từ hồ sơ do client ghi).
// Quyền admin thật vẫn do máy chủ kiểm tra admins/{uid}.
import { RESEARCH_UI_UIDS } from './researchUi.js';

export const ADMIN_UIDS = [...RESEARCH_UI_UIDS];
export const VETERAN_UIDS = ['0cVqfpjGzIXsz0gtXUsFw5OHl6M2'];

/** 'admin' | 'veteran' | '' - admin ưu tiên hơn kỳ cựu. */
export const verifiedKind = (uid) => (!uid ? '' : ADMIN_UIDS.includes(uid) ? 'admin' : VETERAN_UIDS.includes(uid) ? 'veteran' : '');

export const VERIFIED_INFO = {
    admin: { label: 'Quản trị viên đã xác minh', labelEn: 'Verified administrator' },
    veteran: { label: 'Kỳ cựu - thành viên lâu năm đã xác minh', labelEn: 'Verified veteran member' },
};
