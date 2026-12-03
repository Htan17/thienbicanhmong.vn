import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFunctionsError, classifyFirestoreError, classifySeasonMeta, formatReport } from './diagnosticsModel.js';

test("classifyFunctionsError: 'internal'/'internal' (status 0) = không nhận được phản hồi, gợi ý URL thử", () => {
  const r = classifyFunctionsError({ code: 'functions/internal', message: 'internal' }, { projectId: 'p1', region: 'asia-southeast1' });
  assert.equal(r.kind, 'unreachable'); assert.match(r.hint, /asia-southeast1-p1\.cloudfunctions\.net\/ping/); assert.match(r.hint, /Page Not Found/);
});
test('classifyFunctionsError: lỗi thật từ hàm (thông điệp riêng) khác với mất kết nối; các mã khác', () => {
  assert.equal(classifyFunctionsError({ code: 'functions/internal', message: 'Cannot read properties of undefined' }).kind, 'server-error');
  assert.equal(classifyFunctionsError({ code: 'functions/not-found', message: 'x' }).kind, 'not-deployed');
  assert.equal(classifyFunctionsError({ code: 'functions/unauthenticated' }).kind, 'auth');
  assert.equal(classifyFunctionsError({ code: 'functions/deadline-exceeded' }).kind, 'unavailable');
  assert.equal(classifyFunctionsError(null).kind, 'other');
});
test('classifyFirestoreError: rules / mạng / hạn mức / chỉ mục', () => {
  assert.equal(classifyFirestoreError({ code: 'permission-denied' }).kind, 'rules'); assert.equal(classifyFirestoreError({ code: 'unavailable' }).kind, 'network');
  assert.equal(classifyFirestoreError({ code: 'resource-exhausted' }).kind, 'quota'); assert.equal(classifyFirestoreError({ code: 'failed-precondition' }).kind, 'index');
});
test('classifySeasonMeta: thiếu doc / thiếu nextReset / hợp lệ', () => {
  assert.equal(classifySeasonMeta(false, null).ok, false); assert.match(classifySeasonMeta(false, null).hint, /Cloud Scheduler/);
  assert.equal(classifySeasonMeta(true, { nextReset: 'x' }).ok, false);
  assert.equal(classifySeasonMeta(true, { nextReset: Date.now() + 5 * 3600e3 }).ok, true);
});
test('formatReport: dạng văn bản để dán gửi người hỗ trợ', () => {
  const t = formatReport([{ ok: true, label: 'Đăng nhập', summary: 'ok', hint: '' }, { ok: false, label: 'Hàm', summary: 'hỏng', hint: 'deploy' }], { projectId: 'p', region: 'r', now: 0 });
  assert.match(t, /\[OK\]\s+Đăng nhập/); assert.match(t, /\[LOI\]\s+Hàm - hỏng => deploy/); assert.match(t, /1970-01-01/);
});
