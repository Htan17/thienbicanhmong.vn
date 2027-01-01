// node push-server/test.mjs  — Firebase giả, không cần mạng
import assert from 'node:assert/strict';
import Module from 'node:module';
Module.register('data:text/javascript,export async function resolve(s,c,n){if(s==="firebase-admin")return{url:"data:text/javascript,export default {apps:[]}",shortCircuit:true};return n(s,c)}');
const { handle } = await import('./api/push.js');
const store = new Map([
  ['users/B/notifications/follow__A', { title: 't', body: 'b', group: 'community', data: { actorUid: 'A' } }],
  ['users/B/preferences/notifications', { push: true, quiet: { start: '00:00', end: '00:00' } }],
]);
const sent = [];
const doc = (p) => ({ get: async () => ({ exists: store.has(p), data: () => store.get(p) }), p });
const sdk = {
  auth: () => ({ verifyIdToken: async (t) => { if (t === 'bad') throw 1; return { uid: t }; } }),
  firestore: () => ({ doc, runTransaction: (f) => f({ get: (r) => r.get(), set: (r, v) => store.set(r.p, v) }),
    collection: () => ({ limit: () => ({ get: async () => ({ docs: [{ data: () => ({ token: 'x'.repeat(30) }), ref: { delete: async () => {} } }] }) }) }) }),
  messaging: () => ({ sendEachForMulticast: async (m) => { sent.push(m); return { successCount: 1, responses: [{ success: true }] }; } }),
};
const call = async (token, body) => { const o = {}; await handle({ method: 'POST', headers: { authorization: 'Bearer ' + token }, body }, { setHeader() {}, status(s) { o.s = s; return this; }, json(j) { o.j = j; return this; }, end() { return this; } }, sdk); return o; };
const body = { uid: 'B', nid: 'follow__A' };
assert.equal((await call('bad', body)).s, 401);
assert.equal((await call('C', body)).s, 403);
assert.equal((await call('A', body)).j.sent, 1);
assert.equal((await call('A', body)).j.reason, 'rate');
assert.equal(sent.length, 1);
console.log('push-server: 5/5 OK');
