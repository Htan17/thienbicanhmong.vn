// API Key Gemini được nhớ trong localStorage để dùng được ngay, nhưng localStorage là CHUNG cho cả trình duyệt.
// Ghi kèm uid chủ khoá: tài khoản KHÁC đăng nhập trên cùng máy thì xoá khoá cũ, không cho dùng ké.
// (Bản của chủ khoá vẫn nằm ở users/{uid}/private/settings và tự về lại khi họ đăng nhập.)
export const KEY_OWNER_ITEM = 'geminiApiKeyOwner';
const KEY_ITEMS = ['geminiApiKey', 'geminiApiKey2'];

// Gọi mỗi khi Auth báo đã đăng nhập. Trả true nếu vừa xoá khoá của người khác (nơi gọi phải xoá cả bản đang giữ trong bộ nhớ).
export function claimGeminiKeys(uid, storage) {
    if (!uid) return false; // đăng xuất: giữ nguyên để chính chủ đăng nhập lại không mất khoá
    try {
        const store = storage || localStorage;
        const owner = store.getItem(KEY_OWNER_ITEM);
        const foreign = !!owner && owner !== uid;
        if (foreign) KEY_ITEMS.forEach(k => store.removeItem(k));
        store.setItem(KEY_OWNER_ITEM, uid);
        return foreign;
    } catch (e) { return false; }
}
