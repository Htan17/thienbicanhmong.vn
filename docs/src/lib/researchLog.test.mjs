import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.TKBC_USE_EMULATORS = true;
const calls = [];
const FV = { serverTimestamp: () => ({ __ts: 1 }), increment: (n) => ({ __inc: n }) };
const db = { settings() {}, useEmulator() {}, collection: (c) => ({ add: async (d) => { calls.push(['add', c, d]); }, doc: (id) => ({ set: async (d, o) => { calls.push(['set', c, id, d, o]); } }) }) };
globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: Object.assign(() => db, { FieldValue: FV }), app: () => ({}) };
const { researchHash, dayKeyVN, buildEvent, createStudyMeter, summarizeDaily, summarizeLogs, logActivity, TICK_SEC, FLUSH_SEC, MAX_FLUSH_SEC } = await import('./researchLog.js');

test('mã băm ẩn danh: ổn định, không chứa uid, 8 hex', () => {
    const h = researchHash('abc123'); assert.match(h, /^HS-[0-9A-F]{8}$/); assert.equal(h, researchHash('abc123')); assert.notEqual(h, researchHash('abc124')); assert.ok(!h.includes('abc'));
});
test('ngày VN: 23:30 UTC đã là ngày hôm sau', () => {
    assert.equal(dayKeyVN(Date.UTC(2026, 11, 17, 23, 30)), '2026-12-18'); assert.equal(dayKeyVN(Date.UTC(2026, 11, 17, 16, 59)), '2026-12-17');
});
test('buildEvent: chỉ giữ trường cho phép, ép chế độ/loại', () => {
    const e = buildEvent('u1', 'lesson_done', 'study', Date.UTC(2026, 11, 17, 5)); assert.deepEqual(Object.keys(e).sort(), ['day', 'mode', 'type', 'uidHash']);
    assert.equal(buildEvent('u1', 'hack', 'study'), null); assert.equal(buildEvent('', 'session', 'study'), null); assert.equal(buildEvent('u1', 'session', 'x').mode, 'thienkieu');
});
test('đếm giờ: chỉ tính khi tab hiện + có thao tác; bỏ qua lúc treo máy', () => {
    const m = createStudyMeter(); const now = 1e12;
    assert.equal(m.tick(now, { visible: false, lastInput: now, mode: 'study' }), false);
    assert.equal(m.tick(now, { visible: true, lastInput: now - 91000, mode: 'study' }), false);
    assert.equal(m.tick(now, { visible: true, lastInput: now - 30000, mode: 'study' }), true); assert.equal(m.pending(), TICK_SEC);
    assert.equal(m.take(false), null); // chưa đủ lô
    const p = m.take(true); assert.deepEqual(p, { sec: { study: TICK_SEC, thienkieu: 0 }, total: TICK_SEC }); assert.equal(m.pending(), 0);
});
test('đếm giờ: đủ 5 phút thì lấy, chia lô ≤ trần rules, ghi lỗi thì restore', () => {
    const m = createStudyMeter(); for (let i = 0; i < FLUSH_SEC / TICK_SEC; i++) m.tick(1e12, { visible: true, lastInput: 1e12, mode: i % 2 ? 'study' : 'thienkieu' });
    const p = m.take(false); assert.equal(p.total, FLUSH_SEC); m.restore(p.sec); assert.equal(m.pending(), FLUSH_SEC);
    const big = createStudyMeter(); for (let i = 0; i < 100; i++) big.tick(1e12, { visible: true, lastInput: 1e12, mode: 'study' }); // 1500s
    const a = big.take(true); assert.equal(a.total, MAX_FLUSH_SEC); assert.equal(big.pending(), 1500 - MAX_FLUSH_SEC);
});
test('summarizeDaily: sắp tăng dần, bỏ dòng sai định dạng', () => {
    const r = summarizeDaily([{ id: '2026-12-18', studySeconds: 600, activeUsers: 2 }, { id: 'x' }, { id: '2026-12-17', studySeconds: 300, secStudy: 300, activeUsers: 1 }]);
    assert.deepEqual(r.map(x => x.day), ['2026-12-17', '2026-12-18']); assert.equal(r[1].users, 2);
});
test('summarizeLogs: đếm theo chế độ, người dùng khác nhau, bài bắt đầu/hoàn thành', () => {
    const logs = [{ mode: 'study', type: 'lesson_start', uidHash: 'A', ts: 10 }, { mode: 'study', type: 'lesson_done', uidHash: 'A', ts: 11 }, { mode: 'study', type: 'lesson_start', uidHash: 'B', ts: 12 },
        { mode: 'thienkieu', type: 'session', uidHash: 'A', ts: 13 }, { mode: 'zzz', type: 'session', uidHash: 'C', ts: 14 }, { mode: 'study', type: 'lesson_start', uidHash: 'D', ts: 1 }];
    const s = summarizeLogs(logs, 5); assert.deepEqual(s.modes.study, { events: 3, users: 2, start: 2, done: 1 }); assert.equal(s.modes.thienkieu.events, 1); assert.ok(s.hasLessons && s.hasData);
    assert.equal(summarizeLogs([]).hasData, false);
});

test('logActivity ghi đúng trường vào activityLogs (không uid thô); loại lạ bị bỏ', () => {
    calls.length = 0; globalThis.__uiMode = 'study';
    assert.equal(logActivity('lesson_start', 'uid-xyz'), true);
    const [op, col, doc] = calls[0]; assert.equal(op, 'add'); assert.equal(col, 'activityLogs');
    assert.deepEqual(Object.keys(doc).sort(), ['day', 'mode', 'ts', 'type', 'uidHash']); assert.equal(doc.mode, 'study'); assert.ok(!JSON.stringify(doc).includes('uid-xyz'));
    assert.equal(logActivity('nope', 'uid-xyz'), false); assert.equal(calls.length, 1);
});
