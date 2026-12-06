// Đối chiếu bảng giá/danh mục TRONG firestore.rules với catalog server (functions/lib/catalog.js) và catalog client (firebaseDataService).
// Lệch giá giữa các nơi = lỗ hổng hoặc mua hàng lỗi, nên test này phải xanh trước khi deploy rules.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../functions/lib/catalog.js');
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => ({ settings() {}, useEmulator() {} }), { FieldValue: class {} }), app: () => ({}) };
const { SHOP, PROTECTED_USER_KEYS } = await import('../src/lib/firebaseDataService.js');
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const fn = (name) => { const m = rules.match(new RegExp('function ' + name + '\\(\\) \\{ return ([\\s\\S]*?); \\}\\n')); assert.ok(m, 'thiếu hàm rules ' + name); return m[1]; };
const mapOf = (s) => Object.fromEntries([...s.matchAll(/'([^']+)':\s*(\d+|'[^']*')/g)].map(([, k, v]) => [k, v.startsWith("'") ? v.slice(1, -1) : Number(v)]));
const listOf = (s) => [...s.matchAll(/'([^']+)'/g)].map(m => m[1]);
test('bảng giá trong Rules == catalog server (theo inventoryId)', () => {
    const want = Object.fromEntries(Object.values(C.SHOP).map(v => [v.inventoryId, v.price])); assert.deepEqual(mapOf(fn('shopPrices')), want);
});
test('bảng giá trong Rules == catalog client (gameData)', () => {
    const want = Object.fromEntries(Object.values(SHOP).map(v => [v.inventoryId, v.price])); assert.deepEqual(mapOf(fn('shopPrices')), want);
});
test('danh sách stackable/buff/trang bị trong Rules khớp catalog', () => {
    assert.deepEqual(listOf(fn('stackableIds')).sort(), Object.values(C.SHOP).filter(v => v.stackable).map(v => v.inventoryId).sort());
    assert.deepEqual(listOf(fn('buffIds')).sort(), Object.keys(C.BUFF_DEFS).sort());
    const ids = (k) => Object.entries(C.SHOP).filter(([, v]) => v.kind === k).map(([i]) => i).sort();
    assert.deepEqual(listOf(fn('frameIds')).sort(), ids('frame')); assert.deepEqual(listOf(fn('nameFrameIds')).sort(), ids('nameFrame'));
    assert.deepEqual(listOf(fn('appThemeIds')).sort(), ids('appTheme')); assert.deepEqual(listOf(fn('sfxIds')).sort(), ids('sfx'));
    assert.deepEqual(mapOf(fn('nameColorInv')), Object.fromEntries(Object.entries(C.NAME_COLOR_VALUE).map(([i, c]) => [c, i])));
    assert.deepEqual(mapOf(fn('auraInv')), Object.fromEntries(Object.entries(C.AURA_CLASS).map(([i, c]) => [c, i])));
});
test('protectedKeys trong Rules == PROTECTED_USER_KEYS của service', () => {
    assert.deepEqual(listOf(fn('protectedKeys')).sort(), [...PROTECTED_USER_KEYS].sort());
});
test('Rules: không còn nhánh cho client tự cộng spirit/fame, không cho xoá hồ sơ, create ép giá trị khởi điểm', () => {
    assert.ok(!/hasOnly\(\['spirit', 'fame'\]\)/.test(rules), 'còn nhánh tăng spirit/fame');
    assert.match(rules, /allow delete: if false;/); assert.match(rules, /allow create: if isOwner\(uid\) && startingProfile\(\)/);
    assert.ok(!/allow update: if\s*\n\s*\/\/ Chủ tài khoản được sửa hồ sơ của mình \(gồm/.test(rules), 'còn nhánh owner sửa mọi trường');
});
test('Rules: cân bằng ngoặc và có đủ hàm', () => {
    for (const [a, b] of [['(', ')'], ['{', '}'], ['[', ']']]) assert.equal(rules.split(a).length, rules.split(b).length, 'lệch ' + a + b);
    ['ownerPurchase', 'ownerEquip', 'purchaseDaily', 'vnToday', 'startingProfile'].forEach(f => assert.match(rules, new RegExp('function ' + f + '\\(')));
});
