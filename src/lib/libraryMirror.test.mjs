import test from 'node:test'; import assert from 'node:assert/strict';
import { touchesLibrary, mirrorDoc, MIRROR_MAX_BYTES } from './libraryMirror.js';
test('touchesLibrary', () => { assert.ok(touchesLibrary({ library: [] })); assert.ok(touchesLibrary({ 'library.0': 1 })); assert.ok(!touchesLibrary({ bio: 'x' })); assert.ok(!touchesLibrary(null)); });
test('mirrorDoc', () => { const d = mirrorDoc([{ id: 1 }], 5); assert.equal(d.count, 1); assert.equal(d.v, 1); assert.equal(mirrorDoc(null, 0).count, 0); assert.equal(mirrorDoc([{ t: 'x'.repeat(MIRROR_MAX_BYTES) }], 0), null); });
import { needsMirror } from './libraryMirror.js';
test('needsMirror', () => { const a = [{ id: 1 }]; assert.equal(needsMirror([], null), false); assert.equal(needsMirror(a, null), true); assert.equal(needsMirror(a, { count: 1, bytes: JSON.stringify(a).length }), false); assert.equal(needsMirror(a, { count: 2, bytes: 5 }), true); });
