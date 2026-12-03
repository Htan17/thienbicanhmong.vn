import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, serialize, exportFileName } from './dataExport.js';

test('buildExport: gom đủ mục, đếm summary, tách library khỏi account', () => {
  const e = buildExport({ user: { uid: 'u1', name: 'A', library: [{ title: 'Q1' }, { title: 'Q2' }] }, notif: { enabled: true }, personal: { ui: {} },
    cards: [{ id: 'c1' }], decks: [{ id: 'd1' }], posts: [{ id: 'p1' }], notifications: [], now: Date.UTC(2026, 10, 30) });
  assert.equal(e.schema, 1); assert.equal(e.exportedAt, '2026-11-30T00:00:00.000Z');
  assert.deepEqual(e.summary, { vocabCards: 1, vocabDecks: 1, quizzes: 2, communityPosts: 1, notifications: 0 });
  assert.equal(e.account.name, 'A'); assert.equal('library' in e.account, false); assert.equal(e.library.length, 2); assert.equal(e.preferences.notifications.enabled, true);
});
test('buildExport: đầu vào thiếu/rác không làm sập', () => {
  const e = buildExport({}); assert.equal(e.summary.vocabCards, 0); assert.deepEqual(e.library, []); assert.equal(e.preferences.personal, null);
  assert.equal(buildExport({ user: 'x' }).account && Object.keys(buildExport({ user: 'x' }).account).length, 0);
});
test('serialize: Timestamp Firestore -> ISO, bỏ hàm/undefined, JSON hợp lệ', () => {
  const s = serialize({ at: { toMillis: () => Date.UTC(2026, 0, 2) }, fn() {}, u: undefined, n: 1 });
  const o = JSON.parse(s); assert.equal(o.at, '2026-01-02T00:00:00.000Z'); assert.equal('fn' in o, false); assert.equal(o.n, 1);
});
test('exportFileName: dạng tkbc-du-lieu-<uid8>-<ngày>.json', () => { assert.equal(exportFileName('abcdefghijk', Date.UTC(2026, 11, 1)), 'tkbc-du-lieu-abcdefgh-2026-12-01.json'); });
