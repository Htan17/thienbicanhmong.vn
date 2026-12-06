import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePost, normCode, isCodeShape, postId, sortPosts, filterPosts, relTime } from './community.js';

test('mã & id', () => {
  assert.equal(normCode(' ab-cd 2345 '), 'ABCD2345');
  assert.ok(isCodeShape('quiz', 'ABCD2345')); assert.ok(!isCodeShape('quiz', 'ABCD234'));
  assert.ok(isCodeShape('video', '123456789012')); assert.ok(!isCodeShape('quiz', '123456789012'));
  assert.equal(postId('quiz', 'abcd2345'), 'quiz__ABCD2345');
});
test('validatePost', () => {
  const ok = validatePost({ type: 'quiz', code: 'abcd2345', title: '  Từ vựng N5  ', desc: 'x', subject: 'Ngoại ngữ', count: 12 });
  assert.ok(ok.ok); assert.equal(ok.post.code, 'ABCD2345'); assert.equal(ok.post.title, 'Từ vựng N5');
  assert.equal(validatePost({ type: 'x', code: 'ABCD2345', title: 'abc' }).ok, false);
  assert.equal(validatePost({ type: 'quiz', code: 'short', title: 'abc' }).ok, false);
  assert.equal(validatePost({ type: 'quiz', code: 'ABCD2345', title: 'a' }).ok, false);
  assert.equal(validatePost({ type: 'quiz', code: 'ABCD2345', title: 'bad word' }, (t) => /bad/.test(t)).ok, false);
  assert.equal(validatePost({ type: 'quiz', code: 'ABCD2345', title: 'abc', subject: 'Lạ' }).post.subject, 'Khác');
});
test('sort/filter/relTime', () => {
  const l = [{ id: 'a', title: 'Toán', likes: 1, createdAt: 5, type: 'quiz', subject: 'Toán' }, { id: 'b', title: 'Anh', likes: 9, createdAt: 1, type: 'video', subject: 'Ngoại ngữ', authorName: 'Linh' }];
  assert.deepEqual(sortPosts(l, 'new').map(x => x.id), ['a', 'b']);
  assert.deepEqual(sortPosts(l, 'hot').map(x => x.id), ['b', 'a']);
  assert.deepEqual(filterPosts(l, { type: 'video' }).map(x => x.id), ['b']);
  assert.deepEqual(filterPosts(l, { q: 'linh' }).map(x => x.id), ['b']);
  assert.deepEqual(filterPosts(l, { hidden: { a: 1 } }).map(x => x.id), ['b']);
  assert.equal(relTime(0, 30000), 'vừa xong'); assert.equal(relTime(0, 3 * 3600000), '3 giờ trước');
});
