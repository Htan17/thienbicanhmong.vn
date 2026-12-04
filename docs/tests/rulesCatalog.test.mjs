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
test('KIẾN TRÚC: Rules KHÔNG còn bảng giá/nhánh mua/đổi tên tốn phí (mọi giao dịch kinh tế chỉ qua Cloud Functions)', () => {
    for (const f of ['shopPrices', 'stackableIds', 'buffIds', 'ownerPurchase', 'purchaseDaily', 'ownerRename', 'vnToday']) assert.ok(!new RegExp('function ' + f + '\\(').test(rules), 'Rules còn hàm ' + f);
    assert.ok(!/ownerPurchase|ownerRename/.test(rules.replace(/\/\/.*$/gm, '')), 'còn tham chiếu nhánh mua/đổi tên tốn phí');
});
test('KIẾN TRÚC: Shop/đổi tên tốn phí ở client gọi serverApi (Cloud Functions), không gọi firebaseDataService', () => {
    const shop = readFileSync(new URL('../src/features/shop/useShop.js', import.meta.url), 'utf8'); const prof = readFileSync(new URL('../src/features/profile/useProfile.js', import.meta.url), 'utf8');
    assert.match(shop, /import \{[^}]*\bpurchaseItem\b[^}]*\} from '\.\.\/\.\.\/lib\/serverApi\.js'/); assert.ok(!/purchaseItem[^\n]*firebaseDataService/.test(shop));
    assert.match(prof, /import \{ renameUser \} from '\.\.\/\.\.\/lib\/serverApi\.js'/);
});
test('Cloud Function purchaseItem tồn tại, dùng requestId idempotent + ledger; Rules cũng cấm client ghi spirit/inventory/dailyPurchases', () => {
    const idx = readFileSync(new URL('../functions/index.js', import.meta.url), 'utf8');
    const m = idx.match(/exports\.purchaseItem = onCall[\s\S]*?\n\}\);/); assert.ok(m, 'thiếu exports.purchaseItem');
    assert.match(m[0], /reqId\(/); assert.match(m[0], /idempotent\(/); assert.match(m[0], /logTx\(/); assert.match(m[0], /E\.purchasePlan\(/);
    for (const k of ['spirit', 'inventory', 'dailyPurchases']) assert.ok(listOf(fn('protectedKeys')).includes(k), k + ' phải nằm trong protectedKeys');
});
test('giá server (catalog.js) khớp catalog client gameData (client chỉ dùng để hiển thị/kiểm tra sớm)', () => {
    const want = Object.fromEntries(Object.values(C.SHOP).map(v => [v.inventoryId, v.price])); const got = Object.fromEntries(Object.values(SHOP).map(v => [v.inventoryId, v.price])); assert.deepEqual(got, want);
});
test('danh sách stackable/buff/trang bị trong Rules khớp catalog', () => {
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
    ['ownerEquip', 'startingProfile', 'ownerInitialName', 'validName', 'nameReservedByMe'].forEach(f => assert.match(rules, new RegExp('function ' + f + '\\(')));
});

test('Rules đặt tên khớp NAME_RE của service và có khối usernames', async () => {
    const { NAME_RE } = await import('../src/lib/firebaseDataService.js');
    assert.equal(NAME_RE.source, '^[a-z0-9]{3,20}$');
    assert.ok(rules.includes("n.matches('^[a-z0-9]{3,20}$')"), 'regex tên trong Rules lệch NAME_RE');
    assert.match(rules, /match \/usernames\/\{name\} \{/); assert.match(rules, /allow list: if false;\s*\n\s*allow create: if signedIn\(\) && name\.matches/);
    assert.ok(/'name', 'nameSetup', 'currentSession'/.test(rules), 'nameSetup phải nằm trong protectedKeys (chống tự hạ cờ để đổi tên miễn phí nhiều lần)');
});
