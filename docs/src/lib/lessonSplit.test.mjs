import test from 'node:test';
import assert from 'node:assert/strict';
import { splitIntoDays, fallbackDay, buildTextbookNodes, tagLessonNos } from './textbook.js';
import { parseVocabText } from './vocabImport.js';
import { lessonDecksFromNodes } from './lessonDecks.js';

const text = [1, 2, 3].map(n => `Bài ${n}\n` + Array.from({ length: 24 }, (_, i) => `word${n}x${i} - nghĩa ${i}`).join('\n')).join('\n\n');
test('giáo trình chữ chia mấy ngày cũng ra đúng bộ theo bài, đủ từ', () => {
    for (const days of [2, 3, 9]) for (const tag of [true, false]) {
        const plan = splitIntoDays(text, days);
        const res = plan.parts.map((part, i) => ({ ...fallbackDay({ part, day: i + 1, qCount: 5, parseVocab: parseVocabText }), nos: part.nos }));
        if (tag) tagLessonNos(plan.parts, res.map(r => r.vocab)).forEach((v, i) => { res[i].vocab = v; });
        else if (days === 2) continue; // lộ trình cũ gộp 2 bài/ngày không có ln: giữ chia theo ngày
        const d = lessonDecksFromNodes(buildTextbookNodes(res, { reviewEvery: 0, bossEvery: 0 }));
        assert.deepEqual(d.map(x => x.label + ':' + x.items.length), ['Bài 1:24', 'Bài 2:24', 'Bài 3:24'], days + ' ngày, ln=' + tag);
    }
});

test('chia lại dọn bộ "Ngày N" cũ, không mất thẻ', async () => {
    const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    globalThis.window = globalThis; globalThis.TKBC_USE_EMULATORS = true; globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: () => ({ useEmulator() {} }), app: () => ({ functions: () => ({ useEmulator() {} }) }) };
    const { SRS } = await import('./srs.js'); SRS.init({ uid: 'split-test', videoNotes: [] }, null);
    const it = w => ({ original: w, translated: 'n ' + w }), L = (id, kw, no, w) => ({ lessonId: id, label: kw + ' ' + no, kw, no, items: w.map(it) });
    SRS.syncLessonDecks({ id: 'S', title: 'GT' }, 'Tiếng Anh', [L('d1', 'Ngày', 1, ['a']), L('d2', 'Ngày', 2, ['b'])]);
    SRS.syncLessonDecks({ id: 'S', title: 'GT' }, 'Tiếng Anh', [L('n1', 'Bài', 1, ['a', 'b'])]);
    assert.deepEqual(SRS.deckList().map(d => d.label), ['Bài 1']); assert.equal(SRS.allCards().length, 2);
});
