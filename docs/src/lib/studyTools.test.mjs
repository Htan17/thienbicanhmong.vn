import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createStudyStore, createStudyTools, STUDY_TOOLS, STUDY_TOOL_IDS, questionId, correctText, viewUser, DECORATION_FIELDS } from './studyTools.js';
import { APP_THEMES, FRAMES, ITEMS, NAME_COLORS, NAME_FRAMES, PERSONAL_AURAS, SFX_PACKS } from '../config/gameData.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
const mk = (t0 = 1_700_000_000_000) => { const storage = mem(); const clock = { t: t0 }; const store = createStudyStore({ storage, now: () => clock.t }); return { T: createStudyTools({ store }), storage, clock }; };
const Q = { q: 'Thủ đô của Việt Nam là gì?', o: ['Huế', 'Hà Nội', 'Đà Nẵng', 'Huế'], c: 1 };

test('catalog: 6 dụng cụ đúng nhóm yêu cầu, không trùng id', () => {
    assert.equal(STUDY_TOOLS.length, 6); assert.equal(new Set(STUDY_TOOL_IDS).size, 6);
    for (const k of ['st_flag', 'st_wrongbook', 'st_note', 'st_dict', 'st_timer', 'st_review']) assert.ok(STUDY_TOOL_IDS.includes(k), k);
});
test('chưa trang bị => mọi thao tác không làm gì (UI cũ giữ nguyên)', () => {
    const { T, storage } = mk();
    assert.deepEqual(T.equipped('u1'), []); assert.equal(T.toggleFlag('u1', Q), null); assert.equal(T.recordAnswer('u1', Q, false), false);
    assert.equal(T.setNote('u1', Q, 'x'), false); assert.equal(T.addWord('u1', 'a', 'b'), false); assert.equal(storage._m.size, 0);
});
test('TÁCH CHẾ ĐỘ: chế độ thienkieu (Bí Tịch) không đọc/ghi gì', () => {
    const { T, storage } = mk();
    assert.deepEqual(T.setEquipped('u1', 'st_flag', true, 'thienkieu'), []); assert.deepEqual(T.equipped('u1', 'thienkieu'), []);
    assert.equal(storage._m.size, 0);
    T.setEquipped('u1', 'st_flag', true); assert.deepEqual(T.equipped('u1'), ['st_flag']); assert.deepEqual(T.equipped('u1', 'thienkieu'), []);
    assert.ok([...storage._m.keys()].every(k => k.startsWith('tkbc_study_v1:u1:study')));
});
test('mỗi tài khoản một sổ riêng', () => {
    const { T } = mk(); T.setEquipped('a', 'st_flag', true); assert.deepEqual(T.equipped('b'), []);
});
test('cờ đánh dấu: bật/tắt, nhận diện sau khi xáo đáp án', () => {
    const { T } = mk(); T.setEquipped('u', 'st_flag', true);
    assert.equal(T.toggleFlag('u', Q), true); assert.equal(T.isFlagged('u', Q), true);
    const shuffled = { ...Q, o: ['Hà Nội', 'Huế', 'Đà Nẵng', 'Huế'], c: 0 }; assert.equal(questionId(shuffled), questionId(Q)); assert.equal(T.isFlagged('u', shuffled), true);
    assert.equal(T.flagList('u')[0].a, 'B. Hà Nội');
    assert.equal(T.toggleFlag('u', Q), false); assert.equal(T.isFlagged('u', Q), false);
});
test('sổ câu sai: sai => lưu (đếm lần), đúng lại => gỡ; tự luận bị bỏ qua', () => {
    const { T } = mk(); T.setEquipped('u', 'st_wrongbook', true);
    assert.equal(T.recordAnswer('u', Q, false), 'saved'); assert.equal(T.recordAnswer('u', Q, false), 'saved');
    assert.equal(T.wrongList('u')[0].times, 2); assert.equal(T.wrongList('u')[0].a, 'B. Hà Nội');
    assert.equal(T.recordAnswer('u', Q, true), 'cleared'); assert.equal(T.wrongList('u').length, 0);
    assert.equal(T.recordAnswer('u', { q: 'Bàn về...', type: 'essay' }, false), false);
});
test('correctText: nhiều đáp án, điền số, trả lời ngắn', () => {
    assert.equal(correctText({ o: ['a', 'b', 'c'], c: [0, 2] }), 'A. a | C. c'); assert.equal(correctText({ q: 'x', c: 42 }), '42'); assert.equal(correctText({ q: 'x', c: 'abc' }), 'abc');
});
test('ghi chú: lưu, đọc, xoá khi rỗng', () => {
    const { T } = mk(); T.setEquipped('u', 'st_note', true);
    assert.equal(T.setNote('u', Q, 'nhớ: Hà Nội'), true); assert.equal(T.getNote('u', Q), 'nhớ: Hà Nội'); assert.equal(T.noteList('u').length, 1);
    T.setNote('u', Q, '   '); assert.equal(T.getNote('u', Q), ''); assert.equal(T.noteList('u').length, 0);
});
test('tra từ: thêm, tra đúng/gần đúng, tìm trong câu hỏi, xoá', () => {
    const { T } = mk(); T.setEquipped('u', 'st_dict', true);
    assert.equal(T.addWord('u', 'ephemeral', 'phù du'), true); assert.equal(T.addWord('u', '', 'x'), false); assert.equal(T.addWord('u', 'x', ''), false);
    assert.equal(T.lookup('u', 'Ephemeral').meaning, 'phù du'); assert.equal(T.lookup('u', 'ephemeral,').meaning, 'phù du'); assert.equal(T.lookup('u', 'zzz'), null);
    assert.equal(T.wordsIn('u', 'The ephemeral nature of fame').length, 1);
    T.addWord('u', '学', 'học'); assert.equal(T.lookup('u', '学').meaning, 'học');
    assert.equal(T.removeWord('u', 'ephemeral'), true); assert.equal(T.lookup('u', 'ephemeral'), null);
});
test('ôn tập cách quãng: đến hạn, nhớ => hẹn 3 ngày, quên => 10 phút, cờ nhớ hết hộp => gỡ', () => {
    const { T, clock } = mk(); ['st_wrongbook', 'st_flag', 'st_review'].forEach(i => T.setEquipped('u', i, true));
    T.recordAnswer('u', Q, false); assert.equal(T.dueItems('u').length, 1);
    assert.deepEqual(T.gradeReview('u', 'wrong', questionId(Q), true), { box: 1, done: false }); assert.equal(T.dueItems('u').length, 0);
    clock.t += 2 * 86400000; assert.equal(T.dueItems('u').length, 0); clock.t += 2 * 86400000; assert.equal(T.dueItems('u').length, 1);
    T.gradeReview('u', 'wrong', questionId(Q), false); assert.equal(T.dueItems('u').length, 0); clock.t += 11 * 60000; assert.equal(T.dueItems('u').length, 1);
    const Q2 = { q: 'Câu đánh dấu', o: ['a', 'b'], c: 0 }; T.toggleFlag('u', Q2);
    let last, n = 0; for (; n < 6 && !(last && last.done); n++) { clock.t += 15 * 86400000; last = T.gradeReview('u', 'flag', questionId(Q2), true); }
    assert.equal(n, 4); // hộp 0->1->2->3 rồi lần thứ 4 hoàn tất
    assert.equal(last.done, true); assert.equal(T.flagList('u').length, 0);
    const noReview = mk(); noReview.T.setEquipped('u', 'st_wrongbook', true); noReview.T.recordAnswer('u', Q, false); assert.equal(noReview.T.dueItems('u').length, 0); // chưa trang bị Ôn tập
});
test('đồng hồ tập trung: chạy, hết giờ => nghỉ => rảnh; đếm phiên', () => {
    const { T, clock } = mk(); T.setEquipped('u', 'st_timer', true);
    assert.equal(T.timerState('u').phase, 'idle'); T.startTimer('u', 'p25');
    assert.equal(T.timerState('u').phase, 'focus'); assert.equal(T.fmtClock(T.timerState('u').left), '25:00');
    clock.t += 25 * 60000 + 1; assert.equal(T.timerState('u').phase, 'finished-focus');
    assert.equal(T.finishTimer('u'), 'rest'); assert.equal(T.timerState('u').phase, 'rest'); assert.equal(T.timerState('u').done, 1);
    clock.t += 5 * 60000 + 1; assert.equal(T.timerState('u').phase, 'finished-rest'); assert.equal(T.finishTimer('u'), 'idle'); assert.equal(T.timerState('u').phase, 'idle');
    T.startTimer('u', 'p15'); assert.equal(T.fmtClock(T.timerState('u').left), '15:00'); T.stopTimer('u'); assert.equal(T.timerState('u').phase, 'idle');
});
test('localStorage hỏng/đầy không ném lỗi', () => {
    const bad = { getItem: () => '{lỗi', setItem: () => { throw new Error('full'); }, removeItem() {} };
    const T = createStudyTools({ store: createStudyStore({ storage: bad }) });
    assert.deepEqual(T.equipped('u'), []); assert.doesNotThrow(() => T.setEquipped('u', 'st_flag', true));
});
test('viewUser: Học tập ẩn trang trí; Bí Tịch trả NGUYÊN đối tượng', () => {
    const u = { name: 'A', frame: 'luctruc', nameFrame: 'nf_vip', nameColor: '#00ffff', aura: 'aura-gold', appTheme: 'theme-gold', inventory: ['luctruc', 'aura_laoma'], spirit: 99 };
    const s = viewUser(u, 'study'); DECORATION_FIELDS.forEach(k => assert.equal(s[k], '')); assert.deepEqual(s.inventory, ['luctruc']); assert.equal(s.spirit, 99);
    assert.equal(u.frame, 'luctruc'); assert.equal(u.nameColor, '#00ffff'); assert.deepEqual(u.inventory, ['luctruc', 'aura_laoma']); // dữ liệu gốc không bị sửa
    assert.equal(viewUser(u, 'thienkieu'), u); assert.equal(viewUser(null, 'study'), null);
});
test('KHÔNG đụng kinh tế/quyền sở hữu: catalog vật phẩm cũ còn nguyên, studyTools không dính tới Firestore/Functions', () => {
    const ids = new Set([...FRAMES, ...NAME_FRAMES, ...NAME_COLORS, ...PERSONAL_AURAS, ...APP_THEMES, ...ITEMS, ...SFX_PACKS].map(x => x.id));
    for (const id of ['luctruc', 'nf_vip', 'nc_cyan', 'pa_gold', 'theme-blood', 'aura_laoma', 'x2_card']) assert.ok(ids.has(id), id + ' phải còn trong gameData');
    assert.ok(![...ids].some(k => String(k).startsWith('st_')), 'dụng cụ học tập không được vào bảng giá/Rules');
    const code = readFileSync(new URL('./studyTools.js', import.meta.url), 'utf8').split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');
    assert.ok(!/from '\.\.?\/(config\/firebase|lib\/firebaseDataService|lib\/serverApi)|firestore\(|saveProgress|purchaseItem|spirit|fame/.test(code), 'không được gọi Firestore/Functions hay đụng Linh Thạch');
});
test('firebaseDataService.js đúng bản đã duyệt (đợt 5: saveProgress 1 lượt gọi, được người dùng cho phép)', () => {
    const h = createHash('sha256').update(readFileSync(new URL('./firebaseDataService.js', import.meta.url))).digest('hex');
    assert.equal(h, 'db5200e528a00368f78451fa1ac8247169426aaca50f06dd436ee4e0ce4cb68a');
});
