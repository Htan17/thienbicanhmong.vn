// LOG THỜI GIAN TỪNG BƯỚC (auth / đọc hồ sơ / chuyển màn hình) để biết bước nào chậm. CHỈ bật khi phát triển:
// localhost, hoặc thêm ?debug=1 vào địa chỉ, hoặc localStorage.tkbc_debug = '1'. Tắt hoàn toàn trong môi trường thật (không tốn chi phí, không log).
const on = () => {
    try {
        if (typeof location !== 'undefined' && (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]debug=1\b/.test(location.search))) return true;
        if (typeof localStorage !== 'undefined' && localStorage.getItem('tkbc_debug') === '1') return true;
    } catch (e) { /* storage bị chặn */ }
    return false;
};
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const marks = new Map();
/** Đánh dấu bắt đầu một bước. */
export const tstart = (name) => { if (!on()) return; marks.set(name, now()); };
/** Kết thúc bước: in "[TKBC⏱] +<ms từ lúc tải trang> <tên> (<ms bước>)". Trả số ms (hoặc null khi tắt/không có mốc đầu). */
export const tend = (name, note = '') => {
    if (!on()) return null; const s = marks.get(name); marks.delete(name); const t = now();
    const took = s == null ? null : Math.round(t - s);
    try { console.log(`[TKBC⏱] +${Math.round(t)}ms ${name}${took == null ? '' : ` (${took}ms)`}${note ? ' ' + note : ''}`); } catch (e) {}
    return took;
};
/** Ghi nhanh một mốc thời gian không có bước đo. */
export const tlog = (label, note = '') => { if (!on()) return; try { console.log(`[TKBC⏱] +${Math.round(now())}ms ${label}${note ? ' ' + note : ''}`); } catch (e) {} };
export const __timingEnabled = on;
