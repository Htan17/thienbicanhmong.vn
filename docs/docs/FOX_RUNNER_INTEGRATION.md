# Fox Runner integration

Fox Runner is available from the AI Sư Phụ header button and served from `fox-runner/` (thư mục gốc, cạnh `app.html`). The integration uses same-origin `postMessage`. A session is active only while the AI Sư Phụ is on the REVIEW tab, `sess` exists, the current card exists, and `sess.res` is null.

At a collision, Fox Runner asks TKBC for a challenge. TKBC uses the current real flashcard's `original` field and validates the submitted meaning with the existing `checkAnswer('MEANING', answer, card)` function. It does not create cards, grade the card, or mutate SRS progress. A correct answer revives Fox Runner with 2 seconds of invulnerability; a wrong answer ends that run. The legacy charm revive remains independent.

The module preserves localStorage keys `hr.save`, `hr.stats`, and `hr.best`. Firebase score synchronization is deliberately not fabricated; wire a privileged score adapter only when the TKBC account/rules contract is chosen.

## Khu GAME
Dashboard -> `GAMES` (GamesHub) liệt kê game bằng `src/features/games/gameRegistry.js`. Game có `launch: 'suphu-bridge'` được mở qua `SuPhuHub` (cầu nối postMessage: phiên ôn, hồi sinh tối đa 3 lần/ván, bảng xếp hạng `foxRunnerScores`). Game mới không cần phiên ôn có thể thêm launcher riêng.
