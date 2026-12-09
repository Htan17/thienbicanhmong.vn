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
    // Ngoại lệ DUY NHẤT được phép: ownerGacha() (độ lệch cố định -200/+80 sao, khớp gachaOutcome) — đã cắt khỏi chuỗi kiểm tra
    // và ownerPassBonus() (Thẻ Vô Cực vượt cấp 100: +10..50 MỘT loại, bắt buộc kèm studyPass.over +1 trong cùng batch)
    const rulesNoGacha = rules.replace(/function ownerGacha\(\) \{[\s\S]*?\n    \}\n/, '').replace(/function ownerPassBonus\(\) \{[\s\S]*?\n    \}\n/, '');
    assert.ok(!/hasOnly\(\['spirit', 'fame'\]\)/.test(rulesNoGacha), 'còn nhánh tăng spirit/fame');
    assert.match(rules, /allow delete: if false;/); assert.match(rules, /allow create: if isOwner\(uid\) && startingProfile\(\)/);
    assert.ok(!/allow update: if\s*\n\s*\/\/ Chủ tài khoản được sửa hồ sơ của mình \(gồm/.test(rules), 'còn nhánh owner sửa mọi trường');
});
test('Rules: cân bằng ngoặc và có đủ hàm', () => {
    for (const [a, b] of [['(', ')'], ['{', '}'], ['[', ']']]) assert.equal(rules.split(a).length, rules.split(b).length, 'lệch ' + a + b);
    ['ownerPurchase', 'ownerEquip', 'purchaseDaily', 'vnToday', 'startingProfile'].forEach(f => assert.match(rules, new RegExp('function ' + f + '\\(')));
});

// ===== Bổ sung: giao dịch kinh tế trực tiếp ngoài mua hàng (bùa, đột phá, thưởng/BXH, chuỗi) =====
test('Rules: bảng bùa/cảnh giới khớp catalog server (lệch = lỗ hổng hoặc đột phá/kích hoạt lỗi)', () => {
    assert.deepEqual(mapOf(fn('buffHours')), Object.fromEntries(Object.entries(C.BUFF_DEFS).map(([i, d]) => [i, d.hours])));
    assert.deepEqual(mapOf(fn('rankLevel')), Object.fromEntries(C.RANKS.map(r => [r.id, r.level]))); assert.deepEqual(mapOf(fn('rankPrice')), Object.fromEntries(C.RANKS.map(r => [r.id, r.price])));
    assert.deepEqual(mapOf(fn('rankReqFame')), Object.fromEntries(C.RANKS.map(r => [r.id, r.reqFame])));
});
test('Rules: có đủ nhánh kích hoạt bùa/đột phá/thưởng/khôi phục chuỗi + ledger/claims/rewardState; không còn nhánh BẤT KỲ ai ghi điểm/danh hiệu', () => {
    const code = rules.replace(/\/\/.*$/gm, '');
    for (const f of ['ownerActivate', 'ownerRank', 'ownerReward', 'streakOk', 'ownerRestoreStreak', 'vnYesterday']) assert.ok(new RegExp('function ' + f + '\\(').test(code), 'thiếu hàm rules ' + f);
    for (const f of ['ownerActivate', 'ownerRank', 'ownerReward', 'ownerRestoreStreak']) assert.ok(new RegExp('isOwner\\(uid\\) && ' + f + '\\(\\)').test(code), f + ' chưa nối vào allow update');
    for (const m of ['ledger/{rid}', 'claims/{key}', 'rewardState/{id}']) assert.ok(code.includes('match /' + m + ' {'), 'thiếu match ' + m);
    assert.ok(!/signedIn\(\) && changedKeys\(\)\.hasOnly\(\['(seasonScore|examPathDailyScore|examPathTitles)/.test(code), 'không được để BẤT KỲ ai đăng nhập ghi điểm/danh hiệu của người khác');
});
test('Rules: trần thưởng/ngày + giới hạn điểm mùa khớp hằng số client (economyPlans)', async () => {
    const E = await import('../src/lib/economyPlans.js'); const body = rules.replace(/\/\/.*$/gm, '');
    for (const [k, v] of Object.entries(E.DAILY_CAPS)) assert.match(body, new RegExp('request\\.resource\\.data\\.' + k + ' <= ' + v), 'trần ' + k);
    assert.match(body, new RegExp('dsea <= ' + E.SEASON_PER_WRITE_MAX));
});
test('KIẾN TRÚC: bùa/đột phá/thưởng/chuỗi/BXH gọi economyDataService (Firestore), mua/trang bị gọi firebaseDataService; gacha/đổi tên/đặt tên/mã quà ghi thẳng Firestore (directApi + Rules); source functions/ còn nguyên', () => {
    const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const f of ['src/features/streak/useStreakRestore.js', 'src/features/quiz/useQuiz.js', 'src/features/video/useVideoNotes.js', 'src/features/video/useVideoQuiz.js', 'src/lib/srs.js']) { const t = rd(f); assert.match(t, /economyDataService\.js/, f); assert.ok(!/from '[^']*serverApi\.js'/.test(t), f + ' vẫn phụ thuộc serverApi'); }
    const shop = rd('src/features/shop/useShop.js'); assert.match(shop, /purchaseItem[^\n]*firebaseDataService\.js/); assert.match(shop, /activateBuffItem[^\n]*economyDataService\.js/); assert.match(shop, /import \{ rollGacha \} from '\.\.\/\.\.\/lib\/directApi\.js'/);
    assert.ok(rd('functions/index.js').includes('exports.purchaseItem') && rd('functions/index.js').includes('exports.restoreStreak') && rd('functions/index.js').includes('exports.finalizeSeason'), 'không được xóa Cloud Functions');
});
