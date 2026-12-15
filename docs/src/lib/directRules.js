// Phần THUẦN (không đụng Firebase) của ghi trực tiếp: hằng số + bảng kết cục gacha. Khớp functions/lib/economy.js và firestore.rules.
export const NAME_RE = /^[a-z0-9]{3,30}$/;
export const GACHA_COST = 200;
export const RENAME_SPIRIT = 1000, RENAME_FAME = 100;
// PHẢI khớp functions/lib/economy.js (test: src/lib/directApi.test.mjs) và firestore.rules ownerGacha().
export function gachaOutcome(roll, hasX2) {
  if (roll < 0.4) return { text: 'Nổ Lô! Lỗ chỏng vó! Trả lại 50 LT.', spirit: 50, fame: 0, x2: false };
  if (roll < 0.7) return { text: 'Tiểu Duyên! Nhận 300 LT.', spirit: 300, fame: 0, x2: false };
  if (roll < 0.9) return { text: 'Thiên Đạo Chúc Phúc! +80 Sao.', spirit: 0, fame: 80, x2: false };
  if (!hasX2) return { text: 'KỲ NGỘ! Nhận Bùa x2 vĩnh viễn!', spirit: 0, fame: 0, x2: true };
  return { text: 'Linh Mạch Bạo Phát! Nhận 1500 LT!', spirit: 1500, fame: 0, x2: false };
}
