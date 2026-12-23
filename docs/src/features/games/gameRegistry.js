// Danh sách game của khu GAME. Thêm game mới = thêm một phần tử vào GAMES (không cần sửa GamesHub).
// launch: 'suphu-bridge' = mở qua AI Sư Phụ để dùng phiên ôn tập thật (Hồi Sinh Tri Thức) và bảng xếp hạng TKBC.
export const GAMES = Object.freeze([
  {
    id: 'fox-runner', icon: '🦊', launch: 'suphu-bridge',
    name: 'Fox Runner',
    tagline: { vi: 'Chạy xuyên bốn mùa, đầm lầy và sa mạc', en: 'Run through four seasons, swamp and desert' },
    desc: {
      vi: 'Chú cáo chạy vô tận: vượt chướng ngại, nhặt xu, làm nhiệm vụ hằng ngày, mua trang bị ở cửa hàng và leo bảng xếp hạng.',
      en: 'An endless runner: dodge obstacles, collect coins, finish daily quests, shop for gear and climb the leaderboard.',
    },
    perks: [
      { vi: '🧠 Hồi Sinh Tri Thức: đang ôn từ vựng với AI Sư Phụ thì chết có thể trả lời để hồi sinh (tối đa 3 lần/ván)', en: '🧠 Knowledge Revive: while reviewing with AI Su Phu, answer a card to revive (max 3 per run)' },
      { vi: '🏆 Bảng xếp hạng có tên người chơi', en: '🏆 Leaderboard with player names' },
      { vi: '🛒 Cửa hàng trang bị, nhiệm vụ hằng ngày', en: '🛒 Gear shop and daily quests' },
    ],
    needsReview: true,
  },
  {
    id: 'match-flip', icon: '🃏', launch: 'inline',
    name: 'Lật Thẻ Ghép Nghĩa',
    tagline: { vi: 'Lật thẻ, ghép từ với nghĩa, nhiều màu sắc', en: 'Flip cards, match words with meanings, colorful' },
    desc: {
      vi: 'Lật hai ô để ghép đúng từ với nghĩa của nó. Ghép đúng thì cặp thẻ đổi màu và hiện lại nghĩa để bạn nhớ. Dùng chính flashcard trong kho thẻ của AI Sư Phụ.',
      en: 'Flip two tiles to match a word with its meaning. Matched pairs light up and show the meaning. Uses your own AI Su Phu flashcards.',
    },
    perks: [
      { vi: '🎨 Mỗi cặp một màu, ghép xong hiện nghĩa', en: '🎨 One color per pair, meaning shown on match' },
      { vi: '⏱ Tính điểm theo số lượt và thời gian, có kỷ lục', en: '⏱ Score by moves and time, with a personal best' },
      { vi: '📚 Cần ≥ 3 flashcard thật (không dùng dữ liệu giả)', en: '📚 Needs ≥ 3 real flashcards (no fake data)' },
    ],
    needsReview: false,
  },
]);
// Thẻ Vô Cực không phải game: tab riêng trong Khu GAME (StudyPassTab).
export const PASS_TAB = Object.freeze({ id: 'study-pass', icon: '♾️', name: 'Thẻ Vô Cực' });
// Thần Mộc – Mầm Sinh Trưởng: cây lớn theo quá trình học thật (ThanMocTab). Cũng là tab riêng trong Khu GAME.
export const TREE_TAB = Object.freeze({ id: 'than-moc', icon: '🌳', name: 'Thần Mộc', en: 'Divine Tree' });
export const getGame = (id) => GAMES.find(g => g.id === id) || null;
export const GAMES_TAB_KEY = 'tkbc_games_tab_v1';
