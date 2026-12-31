import test from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.window = globalThis; globalThis.TKBC_USE_EMULATORS = true; globalThis.firebase = { apps: [{}], initializeApp() {}, auth: () => ({ useEmulator() {} }), firestore: () => ({ useEmulator() {} }), app: () => ({ functions: () => ({ useEmulator() {} }) }) };
const { SRS } = await import('./srs.js');
const { groupDecks, tileLabel } = await import('./deckGroups.js');
SRS.init({ uid: 'lesson-test', videoNotes: [] }, null);
await new Promise(r => setTimeout(r, 20));

const it = w => ({ original: w, translated: 'nghĩa ' + w });
const L = (no, words) => ({ lessonId: 'n' + no, label: 'Bài ' + no, kw: 'Bài', no, items: words.map(it) });
const decks = c => SRS.deckList().filter(d => d.course === c).sort((a, b) => a.no - b.no);
const words = d => SRS.deckCards(d.id).map(c => c.original).sort();

test('hai giáo trình trùng tên, trùng tên bài: 2 nhóm riêng, đủ bài, đủ từ, chạy lại không trùng', () => {
    SRS.syncLessonDecks({ id: 'A', title: 'HSK 3' }, 'Tiếng Trung', [L(1, ['你', '好']), L(2, ['好', '吃'])]);
    const r = SRS.syncLessonDecks({ id: 'B', title: 'HSK 3' }, 'Tiếng Trung', [L(1, ['你', '好'])]);   // mọi từ đã có thẻ
    assert.equal(r.lessons, 1); assert.deepEqual(r.missing, []);
    SRS.syncLessonDecks({ id: 'A', title: 'HSK 3' }, 'Tiếng Trung', [L(1, ['你', '好']), L(2, ['好', '吃'])]);
    assert.equal(SRS.deckList().length, 3); assert.equal(SRS.allCards().length, 3);
    assert.deepEqual(decks('A').map(words), [['你', '好'], ['吃', '好']]); assert.deepEqual(decks('B').map(words), [['你', '好']]);
    assert.deepEqual(groupDecks(SRS.deckList()).map(g => g.name).sort(), ['HSK 3', 'HSK 3 (2)']);
    assert.equal(tileLabel(decks('A')[1], 'HSK 3'), 'Bài 2');
});

test('xoá bộ: thẻ còn ở bài khác thì giữ; tạo lại thì dùng đúng id cũ', () => {
    const [a1, a2] = decks('A');
    SRS.removeDeck(a2.id);
    assert.deepEqual(words(a1), ['你', '好']); assert.equal(SRS.allCards().length, 2);
    SRS.syncLessonDecks({ id: 'A', title: 'HSK 3' }, 'Tiếng Trung', [L(2, ['好', '吃'])]);
    assert.equal(decks('A')[1].id, a2.id); assert.deepEqual(words(a2), ['吃', '好']);
});

test('bộ gộp cũ được chia vào bài và giữ tiến độ; bộ trùng tên của sách khác để yên', () => {
    const merged = SRS.addDeck({ name: 'Sách C', lang: 'Tiếng Trung', ai: 1 }, ['山', '水'].map(it));
    const other = SRS.addDeck({ name: 'Sách C Bài 9', lang: 'Tiếng Trung', ai: 1 }, ['火'].map(it));
    const card = SRS.allCards().find(c => c.original === '山'); SRS.markLearned(card.id, true); SRS.grade(card.id, true);
    SRS.syncLessonDecks({ id: 'C', title: 'Sách C' }, 'Tiếng Trung', [L(1, ['山']), L(2, ['水'])]);
    assert.ok(!SRS.deckList().some(d => d.id === merged.id)); assert.ok(SRS.deckList().some(d => d.id === other.id));
    assert.equal(SRS.allCards().find(c => c.original === '山').reps, 1);
});

test('bộ v60 gộp nhầm từ bài 2 và 3 vào "Bài 2" được tách lại đúng bài', () => {
    const v60 = SRS.addDeck({ name: 'Sách D Bài 2', group: 'Sách D', no: 2, ai: 1, lang: 'Tiếng Trung' }, ['一', '二', '三'].map(it));
    SRS.syncLessonDecks({ id: 'D', title: 'Sách D' }, 'Tiếng Trung', [L(2, ['一', '二']), L(3, ['三'])]);
    assert.equal(decks('D')[0].id, v60.id); assert.deepEqual(decks('D').map(words), [['一', '二'], ['三']]);
});

test('bài không có từ kèm nghĩa được báo là thiếu', () => {
    const r = SRS.syncLessonDecks({ id: 'E', title: 'E' }, 'Tiếng Trung', [L(1, ['木']), { ...L(2, []), items: [{ original: '金', translated: '' }] }]);
    assert.deepEqual(r.missing, ['Bài 2']); assert.equal(r.noMeaning, 1);
});
