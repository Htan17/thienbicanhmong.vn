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

// ---- Bộ nhớ đệm Cộng đồng (mở tab là hiện ngay) + đọc "đã thích" gọn ----
import { readPostsCache, writePostsCache, readLikedCache, writeLikedCache, resolveLiked, COMMUNITY_PAGE } from './community.js';
const memStore = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
test('bộ nhớ đệm bài đăng: ghi rồi đọc lại; hỏng/chưa có thì trả null; chỉ giữ 1 trang', () => {
    const st = memStore(); assert.equal(readPostsCache(st), null);
    const posts = Array.from({ length: COMMUNITY_PAGE + 10 }, (_, i) => ({ id: 'p' + i, title: 'T' + i }));
    assert.equal(writePostsCache(posts, st, 123), true);
    const c = readPostsCache(st); assert.equal(c.at, 123); assert.equal(c.posts.length, COMMUNITY_PAGE);
    st.setItem('tkbc_community_v1', '{hỏng'); assert.equal(readPostsCache(st), null);
    assert.equal(writePostsCache(posts, { setItem() { throw new Error('đầy'); } }), false);
});
test('bộ nhớ đệm "đã thích": chỉ nhớ bài đã thích, tách theo người dùng', () => {
    const st = memStore(); writeLikedCache('u1', { a: true, b: false, c: true }, st);
    assert.deepEqual(readLikedCache('u1', st), { a: 1, c: 1 }); assert.deepEqual(readLikedCache('u2', st), {});
});
test('resolveLiked: không hỏi lại bài đã biết, chỉ hỏi tối đa `limit` bài chưa biết', async () => {
    const asked = [];
    const fs = { collection: () => ({ doc: (id) => ({ collection: () => ({ doc: () => ({ get: async () => { asked.push(id); return { exists: id === 'p3' }; } }) }) }) }) };
    const posts = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + i }));
    const out = await resolveLiked(fs, 'u', posts, { p0: 1 }, 5);
    assert.equal(asked.length, 5); assert.ok(!asked.includes('p0'));
    assert.equal(out.p0, 1); assert.equal(out.p3, true); assert.equal(out.p1, undefined);
});
