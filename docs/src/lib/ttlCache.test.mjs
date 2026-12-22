import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTtlCache } from './ttlCache.js';

test('gọi trùng khi đang chờ chỉ chạy loader 1 lần; trong hạn dùng không chạy lại; hết hạn thì chạy lại', async () => {
    let t = 0, n = 0; const c = makeTtlCache(1000, () => t);
    const load = async () => ++n;
    const [a, b] = await Promise.all([c.get('k', load), c.get('k', load)]);
    assert.deepEqual([a, b, n], [1, 1, 1]);
    t = 999; assert.equal(await c.get('k', load), 1);
    t = 1001; assert.equal(await c.get('k', load), 2);
});
test('loader lỗi hoặc cacheIf=false thì không nhớ', async () => {
    let n = 0; const c = makeTtlCache(1000, () => 0);
    await assert.rejects(c.get('e', async () => { n++; throw new Error('x'); }));
    await assert.rejects(c.get('e', async () => { n++; throw new Error('x'); }));
    assert.equal(n, 2);
    let m = 0; const bad = async () => { m++; return { posts: null }; };
    await c.get('p', bad, (v) => v.posts !== null); await c.get('p', bad, (v) => v.posts !== null);
    assert.equal(m, 2);
});
test('delete/clear xoá bản nhớ', async () => {
    let n = 0; const c = makeTtlCache(1000, () => 0); const load = async () => ++n;
    await c.get('a', load); c.delete('a'); await c.get('a', load); assert.equal(n, 2);
    c.clear(); assert.equal(c.size, 0);
});
