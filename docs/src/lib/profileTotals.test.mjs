import test from 'node:test'; import assert from 'node:assert/strict';
import { fmtStudyTime, spiritPeakOf, trackSpiritPeak, _resetPeakThrottle } from './profileTotals.js';
test('fmtStudyTime', () => {
  assert.equal(fmtStudyTime(0), '0 phút'); assert.equal(fmtStudyTime(30), '<1 phút'); assert.equal(fmtStudyTime(600), '10 phút');
  assert.equal(fmtStudyTime(3600), '1 giờ'); assert.equal(fmtStudyTime(3600 * 12 + 1800), '12 giờ 30 phút'); assert.equal(fmtStudyTime(undefined), '0 phút');
});
test('spiritPeakOf lấy số lớn hơn', () => { assert.equal(spiritPeakOf({ spirit: 50, spiritPeak: 300 }), 300); assert.equal(spiritPeakOf({ spirit: 500 }), 500); assert.equal(spiritPeakOf(null), 0); });
test('trackSpiritPeak chỉ ghi khi vượt đỉnh và có giãn cách', () => {
  _resetPeakThrottle(); const calls = []; const db = { collection: () => ({ doc: (id) => ({ update: (d) => { calls.push([id, d]); return Promise.resolve(); } }) }) };
  assert.equal(trackSpiritPeak(db, { uid: 'a', spirit: 100, spiritPeak: 200 }, 1000000), false);
  assert.equal(trackSpiritPeak(db, { uid: 'a', spirit: 300, spiritPeak: 200 }, 1000000), true);
  assert.equal(trackSpiritPeak(db, { uid: 'a', spirit: 400, spiritPeak: 200 }, 1002000), false);
  assert.equal(trackSpiritPeak(db, { uid: 'a', spirit: 400, spiritPeak: 200 }, 1070000), true);
  assert.deepEqual(calls, [['a', { spiritPeak: 300 }], ['a', { spiritPeak: 400 }]]);
});
