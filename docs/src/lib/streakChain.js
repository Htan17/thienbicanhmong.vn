// Gộp hai bản ghi chuỗi ngày đến từ hai máy. Mỗi chuỗi { count, last } nghĩa là `count` ngày LIÊN TIẾP kết thúc ở ngày `last` (YYYY-MM-DD, giờ VN).
// Trước đây bản có `last` mới hơn thắng tuyệt đối: máy mới / máy offline vừa học 1 lượt (count 1) đè mất chuỗi dài trên máy chủ.
const dayNo = (key) => Math.round(Date.parse(key + 'T00:00:00Z') / 864e5);
const valid = (c) => !!c && c.count > 0 && Number.isFinite(dayNo(c.last));

export function mergeChains(a, b) {
    if (!valid(b)) return a;
    if (!valid(a)) return b;
    const [hi, lo] = dayNo(a.last) >= dayNo(b.last) ? [a, b] : [b, a];
    const hiFirst = dayNo(hi.last) - hi.count + 1;
    if (dayNo(lo.last) < hiFirst - 1) return hi; // cách nhau ít nhất một ngày trống → chuỗi cũ đã đứt thật
    const first = Math.min(hiFirst, dayNo(lo.last) - lo.count + 1);
    return { count: dayNo(hi.last) - first + 1, last: hi.last };
}
