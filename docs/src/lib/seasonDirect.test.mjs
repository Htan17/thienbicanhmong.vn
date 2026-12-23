import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeasonResults, buildGuildAwards, peekSeasonClaim, claimSeasonDetailed, claimSeason } from './seasonDirect.js';
test('bảng mùa: lọc <3 bài, xếp hạng, thưởng đúng bậc', () => {
  const docs = Array.from({ length: 12 }, (_, i) => ({ uid: 'u' + i, seasonScore: 100 - i, seasonLessons: 3 }));
  docs.push({ uid: 'x', seasonScore: 999, seasonLessons: 1 }, { uid: 'z', seasonScore: 0, seasonLessons: 9 });
  const r = buildSeasonResults(docs);
  assert.equal(r.x, undefined); assert.equal(r.z, undefined);
  assert.deepEqual(r.u0, { s: 3000, f: 80, k: 1 }); assert.deepEqual(r.u1, { s: 2000, f: 50, k: 2 }); assert.deepEqual(r.u2, { s: 1200, f: 30, k: 3 });
  assert.deepEqual(r.u3, { s: 400, f: 10, k: 4 }); assert.deepEqual(r.u10, { s: 150, f: 0, k: 11 });
});
test('top 3 tông môn theo cấp rồi exp', () => {
  const a = buildGuildAwards([{ id: 'a', level: 1, exp: 9 }, { id: 'b', level: 3, exp: 1 }, { id: 'c', level: 3, exp: 5 }, { id: 'd', level: 2, exp: 99 }]);
  assert.deepEqual(a, [{ id: 'c', add: 5000 }, { id: 'b', add: 3000 }, { id: 'd', add: 1000 }]);
});

// ---- nhận thưởng mùa: firestore giả ----
const FV = { increment: (n) => ({ inc: n }) };
function fakeFs({ results, user, failUpdate }) {
  const log = [];
  return { log,
    collection: () => ({ orderBy: () => ({ limit: () => ({ get: async () => results ? { empty: false, docs: [{ id: String(results.key), data: () => ({ r: results.r, at: 1 }) }] } : { empty: true, docs: [] } }) }) }),
    doc: () => ({ get: async () => ({ exists: !!user, data: () => user }), update: async (p) => { if (failUpdate) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); log.push(p); } }) };
}
test('claimSeasonDetailed: có tên trong bảng -> cộng thưởng + reset điểm mùa', async () => {
  const fs = fakeFs({ results: { key: 100, r: { me: { s: 400, f: 10, k: 4 } } }, user: { seasonClaimed: 50, seasonScore: 77 } });
  const r = await claimSeasonDetailed(fs, FV, 'me');
  assert.deepEqual(r, { ok: true, status: 'rewarded', rank: 4, s: 400, f: 10 });
  assert.deepEqual(fs.log[0], { seasonClaimed: 100, seasonScore: 0, seasonLessons: 0, spirit: { inc: 400 }, fame: { inc: 10 } });
});
test('claimSeasonDetailed: KHÔNG có trong bảng -> vẫn phải reset điểm mùa (rules ownerSeasonClaim đòi seasonScore==0)', async () => {
  const fs = fakeFs({ results: { key: 100, r: {} }, user: { seasonClaimed: 0, seasonScore: 30 } });
  const r = await claimSeasonDetailed(fs, FV, 'me');
  assert.equal(r.status, 'marked'); assert.deepEqual(fs.log[0], { seasonClaimed: 100, seasonScore: 0, seasonLessons: 0 });
});
test('peek/claim: đã nhận rồi, chưa chốt mùa, lỗi quyền được báo rõ (không nuốt im)', async () => {
  assert.equal((await peekSeasonClaim(fakeFs({ results: { key: 100, r: {} }, user: { seasonClaimed: 100 } }), 'me')).status, 'claimed');
  assert.equal((await peekSeasonClaim(fakeFs({ results: null, user: {} }), 'me')).status, 'none');
  const bad = await claimSeasonDetailed(fakeFs({ results: { key: 100, r: { me: { s: 1, f: 0, k: 1 } } }, user: { seasonClaimed: 0 }, failUpdate: true }), FV, 'me');
  assert.equal(bad.ok, false); assert.equal(bad.code, 'permission-denied');
  assert.equal(await claimSeason(fakeFs({ results: { key: 100, r: { me: { s: 5, f: 1, k: 9 } } }, user: { seasonClaimed: 0 } }), FV, 'me').then(x => x.s), 5);
});
