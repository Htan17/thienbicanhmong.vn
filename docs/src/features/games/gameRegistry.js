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
]);
export const getGame = (id) => GAMES.find(g => g.id === id) || null;
export const GAMES_TAB_KEY = 'tkbc_games_tab_v1';
