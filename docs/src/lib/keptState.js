// Giữ mục con đang mở khi bấm "Tải lại mục này" (màn được dựng lại nên state cục bộ bị mất).
// App xoá bộ nhớ này mỗi khi chuyển sang màn khác, nên điều hướng bình thường vẫn như cũ.
const kept = new Map();
export const clearKeptState = () => kept.clear();
export const useKeptState = (key, initial) => {
    const [value, setValue] = React.useState(() => (kept.has(key) ? kept.get(key) : initial));
    React.useEffect(() => { kept.set(key, value); }, [value]);
    return [value, setValue];
};
