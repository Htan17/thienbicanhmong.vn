import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeFor } from './resultGrade.js';
test('gradeFor các mốc', () => {
  assert.deepEqual([gradeFor(10, 10).rank, gradeFor(10, 10).stars], ['S', 3]);
  assert.equal(gradeFor(9, 10).rank, 'A');
  assert.equal(gradeFor(7, 10).rank, 'B');
  assert.equal(gradeFor(5, 10).rank, 'C');
  assert.deepEqual([gradeFor(1, 10).rank, gradeFor(1, 10).stars], ['D', 0]);
});
test('gradeFor đầu vào xấu', () => {
  const g = gradeFor(5, 0); assert.equal(g.rank, 'D'); assert.equal(g.pct, 0);
  assert.equal(gradeFor(99, 4).correct, 4); assert.equal(gradeFor(-3, 4).correct, 0); assert.equal(gradeFor(NaN, NaN).total, 0);
});
