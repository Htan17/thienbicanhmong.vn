// ✍️ ĐẶT TÊN LẦN ĐẦU (miễn phí 1 lần): hàm thuần để kiểm tra + gợi ý Đạo hiệu. Tên thật sự là mã định danh a-z0-9.
export const slugName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
export const NAME_MIN = 3, NAME_MAX = 20;

// Trả { ok, name, error?, hint? }. deps: { taken(name)->bool, blocked(name)->bool, reserved(name)->bool }
export function validateName(raw, deps = {}) {
    const name = slugName(raw);
    if (!String(raw || '').trim()) return { ok: false, name, error: 'Hãy nhập tên bạn muốn dùng.', hint: 'empty' };
    if (name !== String(raw).trim().toLowerCase()) return { ok: true, name, fixed: true };   // đã được làm sạch (bỏ dấu/khoảng trắng); UI sẽ hiện tên sau khi sửa
    return finish(name, deps);
}
function finish(name, deps) {
    if (name.length < NAME_MIN) return { ok: false, name, error: `Tên cần ít nhất ${NAME_MIN} ký tự.`, hint: 'short' };
    if (name.length > NAME_MAX) return { ok: false, name, error: `Tên tối đa ${NAME_MAX} ký tự.`, hint: 'long' };
    if (deps.reserved && deps.reserved(name)) return { ok: false, name, error: 'Tên này là tên dành riêng, hãy chọn tên khác.', hint: 'reserved' };
    if (deps.blocked && deps.blocked(name)) return { ok: false, name, error: 'Tên chứa từ không phù hợp.', hint: 'blocked' };
    if (deps.taken && deps.taken(name)) return { ok: false, name, error: 'Tên này đã có người dùng.', hint: 'taken' };
    return { ok: true, name };
}
// Kiểm tra đầy đủ sau khi đã làm sạch (dùng khi bấm xác nhận)
export const checkName = (raw, deps) => finish(slugName(raw).slice(0, 60), deps);

// Gợi ý tên: dựa vào tên hiển thị/email, thêm hậu tố ngắn, cố định theo seed để không nhảy lung tung mỗi lần vẽ lại
export function suggestNames(base, seed, deps = {}, count = 3) {
    const b = slugName(base).slice(0, 12) || 'thienkieu';
    const h = [...String(seed || b)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const pool = [b, b + (h % 90 + 10), b + 'hoc', 'tu' + b, b + ((h >> 3) % 900 + 100), b + 'x' + ((h >> 5) % 9 + 1), b + 'tk', 'dao' + b];
    const out = [];
    for (const n of pool) { if (out.length >= count) break; const t = n.slice(0, NAME_MAX); if (!out.includes(t) && checkName(t, deps).ok) out.push(t); }
    return out;
}
// Có nên hiện màn "Chào mừng" không? Chỉ tài khoản mới (<= 3 ngày) và chưa đặt tên lần đầu
export const shouldPromptName = (user, createdMs, now = Date.now()) => !!user && user.name !== undefined && user.nameSetup !== true && Number(createdMs) > 0 && (now - Number(createdMs)) <= 3 * 86400000;
