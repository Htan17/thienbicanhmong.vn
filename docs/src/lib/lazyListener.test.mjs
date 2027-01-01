import test from 'node:test'; import assert from 'node:assert/strict';
import { makeLazyListener, needsAllUsers } from './lazyListener.js';

const harness = () => {
    let next = 1; const timers = new Map(); const log = [];
    const l = makeLazyListener(() => { log.push('attach'); return () => log.push('off'); }, {
        idleMs: 100, setT: (fn) => { const id = next++; timers.set(id, fn); return id; }, clearT: (id) => timers.delete(id), onDetach: () => log.push('detached'),
    });
    return { l, log, timers, fire: () => [...timers].forEach(([id, fn]) => { timers.delete(id); fn(); }) };
};

test('không cần thì không bao giờ nối', () => {
    const h = harness(); h.l.want(false); h.l.want(false);
    assert.deepEqual(h.log, []); assert.equal(h.timers.size, 0); assert.equal(h.l.active, false);
});
test('cần thì nối đúng một lần', () => {
    const h = harness(); h.l.want(true); h.l.want(true);
    assert.deepEqual(h.log, ['attach']); assert.equal(h.l.active, true);
});
test('hết cần: chờ hết thời gian rỗi mới ngắt, gọi lặp không đẩy lùi hẹn giờ', () => {
    const h = harness(); h.l.want(true); h.l.want(false); const first = [...h.timers.keys()]; h.l.want(false);
    assert.deepEqual([...h.timers.keys()], first); assert.equal(h.l.active, true);
    h.fire(); assert.deepEqual(h.log, ['attach', 'off', 'detached']); assert.equal(h.l.active, false);
});
test('quay lại trước khi hết giờ thì giữ nguyên kết nối', () => {
    const h = harness(); h.l.want(true); h.l.want(false); h.l.want(true);
    assert.equal(h.timers.size, 0); assert.deepEqual(h.log, ['attach']);
});
test('stop ngắt ngay và huỷ hẹn giờ; nối lại được', () => {
    const h = harness(); h.l.want(true); h.l.want(false); h.l.stop();
    assert.equal(h.timers.size, 0); h.l.want(true);
    assert.deepEqual(h.log, ['attach', 'off', 'detached', 'attach']);
});
test('trang chủ, làm bài, kết quả: không cần danh sách mọi người', () => {
    for (const appState of ['LOADING', 'LOGIN', 'DASHBOARD', 'QUIZ', 'RESULT', 'SHOP', 'PROFILE', 'VIDEO_LEARN', 'SUPHU', 'GAMES', 'MODERATION', 'RESEARCH_DASHBOARD']) assert.equal(needsAllUsers({ appState }), false, appState);
});
test('màn xã hội, hỏi đạo hiệu, bấm xem Top 5, bảng Đạo Hữu: cần', () => {
    for (const appState of ['LEADERBOARD', 'GUILD', 'COMMUNITY', 'MAIL', 'NOTIFICATIONS', 'VIEW_PROFILE']) assert.equal(needsAllUsers({ appState }), true, appState);
    assert.equal(needsAllUsers({ appState: 'DASHBOARD', namePrompt: true }), true);
    assert.equal(needsAllUsers({ appState: 'RESULT', ranking: true }), true);
    assert.equal(needsAllUsers({ appState: 'EXAM_PATH', examPathTab: 'TREE' }), false);
    assert.equal(needsAllUsers({ appState: 'EXAM_PATH', examPathTab: 'BOARD' }), true);
});
