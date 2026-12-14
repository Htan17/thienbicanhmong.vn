import test from 'node:test';
import assert from 'node:assert/strict';
import { pullFoxSave, pushFoxSave } from './foxSaves.js';
const mkLs = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const mkFs = (doc) => { const w = []; return { w, fs: { collection: () => ({ doc: () => ({ get: async () => ({ exists: !!doc, data: () => doc }), set: async d => { w.push(d); } }) }) } }; };
test('remote save wins and best is max', async () => {
  const ls = mkLs({ 'hr.best.u': '50' }); const { fs } = mkFs({ save: '{"wallet":9}', stats: '{"games":2}', best: 80 });
  assert.equal(await pullFoxSave(fs, 'u', ls), 'remote'); assert.equal(ls.getItem('hr.save.u'), '{"wallet":9}'); assert.equal(ls.getItem('hr.best.u'), '80');
});
test('new account adopts legacy local data once', async () => {
  const ls = mkLs({ 'hr.save': '{"wallet":5}', 'hr.best': '10' }); const { fs } = mkFs(null);
  assert.equal(await pullFoxSave(fs, 'u', ls), 'adopted'); assert.equal(ls.getItem('hr.save.u'), '{"wallet":5}'); assert.equal(ls.getItem('hr.save'), null);
  assert.equal(await pullFoxSave(fs, 'other', ls), 'empty');
});
test('dirty local data is kept, push clears the flag', async () => {
  const ls = mkLs({ 'hr.dirty.u': '1', 'hr.save.u': '{"wallet":1}' }); const { fs, w } = mkFs({ save: '{"wallet":99}' });
  assert.equal(await pullFoxSave(fs, 'u', ls), 'dirty'); assert.equal(ls.getItem('hr.save.u'), '{"wallet":1}');
  assert.equal(await pushFoxSave(fs, { serverTimestamp: () => 'T' }, 'u', ls), true); assert.equal(w[0].save, '{"wallet":1}'); assert.equal(ls.getItem('hr.dirty.u'), null);
});
test('push refuses invalid or missing save', async () => { const { fs } = mkFs(null); assert.equal(await pushFoxSave(fs, {}, 'u', mkLs({ 'hr.save.u': 'nope' })), false); assert.equal(await pushFoxSave(fs, {}, '', mkLs()), false); });
