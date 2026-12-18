import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
// Quy tắc hooks: mọi useState/useEffect/useRef/useCallback phải đứng TRƯỚC `if (!doc) return` (nếu không, khi dữ liệu Thẻ tải xong React ném "Rendered more hooks…" và cả app hiện "Có lỗi xảy ra").
test('StudyPassTab: không có hook nào sau return sớm', () => {
  const s = readFileSync(new URL('./StudyPassTab.jsx', import.meta.url), 'utf8');
  const i = s.indexOf('if (!doc) return'); assert.ok(i > 0);
  const after = s.slice(i); assert.doesNotMatch(after, /\b(useState|useEffect|useRef|useCallback|useMemo)\(|React\.use[A-Z]\w*\(/);
});
