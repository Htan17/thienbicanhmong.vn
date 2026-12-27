// THẺ VÔ CỰC mùa học tập: XP học tích lũy -> mỗi 100 XP = 1 cấp. Cấp 1..100 mở khóa quà theo chu kỳ 3 cấp:
//   (cấp 100 = KHUNG ẢNH + CHỦ ĐỀ NỀN + ÂM THANH độc quyền)
//   cấp%3==1 -> Bùa (xen kẽ 🍀 Bùa May Mắn = Gợi Ý, 🕊 Bùa Tha Lỗi = Xóa Bỏ)   cấp%3==2 -> 🎁 Túi xu trò chơi   cấp%3==0 -> 🖼 Khung trang trí
// Vượt cấp 100: mỗi cấp mới thưởng ngẫu nhiên 10–50 Linh Thạch HOẶC 10–50 Danh Vọng (sao).
// Dữ liệu: studyPass/{uid} = { xp, claimed, over, decor[], equip, updatedAt }
export const PASS_COL = 'studyPass';
export const XP_PER_LEVEL = 100;
export const MAX_LEVEL = 100;
export const XP_PER_CORRECT = 2;
export const XP_PER_RUN_CAP = 100;
// MÙA: hết tháng 12/2026 thì sang Mùa Xuân (từ 01/01/2027). Mốc theo giờ Việt Nam (UTC+7). XP/cấp/quà reset mỗi mùa; bộ khung trang trí đã nhận được GIỮ LẠI.
export const SEASONS = Object.freeze([
  { id: '2026-12', name: 'Mùa Đông', icon: '❄️', title: 'Mùa Băng Giá 2026', start: '2026-12-01', end: '2027-01-01', finale: true },
  { id: '2027-01', name: 'Mùa Xuân', icon: '🌸', title: 'Mùa Xuân Hoa Nở 2027', start: '2027-01-01', end: '2027-04-01', finale: false },
]);
const vnMs = (d) => Date.parse(d + 'T00:00:00+07:00');
export function currentSeason(now = Date.now()) {
  let cur = SEASONS[0]; for (const s of SEASONS) { if (now >= vnMs(s.start)) cur = s; }
  return { ...cur, endsAt: vnMs(cur.end), over: now >= vnMs(cur.end) };
}
export const daysLeft = (s, now = Date.now()) => Math.max(0, Math.ceil((s.endsAt - now) / 86400000));
// Hồ sơ của mùa hiện tại: khác mùa => bắt đầu lại (giữ decor + equip)
export function seasonDoc(doc, sid) { const d = doc || {}; return d.season === sid ? d : { xp: 0, claimed: 0, over: 0, decor: Array.isArray(d.decor) ? d.decor : [], equip: d.equip, season: sid }; }
const int = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
export const levelOf = (xp) => Math.floor(int(xp, 1e9) / XP_PER_LEVEL);
export const xpInLevel = (xp) => int(xp, 1e9) % XP_PER_LEVEL;
// bonus = XP thưởng COMBO (passCombo.js), cộng riêng ngoài trần 100 của XP gốc; bản thân bonus đã có trần 60/lượt.
export const xpForRun = (correct, bonus = 0) => Math.min(XP_PER_RUN_CAP, int(correct, 1000) * XP_PER_CORRECT) + int(bonus, 60);

export const FINALE_ITEMS = Object.freeze(['vocuc', 'theme-vocuc', 'sfx_vocucam']); // khung ảnh, chủ đề nền, bộ âm thanh (độc quyền cấp 100)
const DECOR_BASE = ['Trúc Xanh', 'Hồ Điệp', 'Mai Vàng', 'Tinh Vân', 'Hỏa Liên', 'Băng Tâm', 'Lôi Văn', 'Ngọc Bích', 'Kim Loan', 'Nguyệt Quang', 'Thiên Kiêu'];
export const DECOR_COUNT = 33;
export function decorFor(i) { // i = 1..33
  const k = Math.max(1, Math.min(DECOR_COUNT, int(i, 99)));
  const tier = Math.floor((k - 1) / DECOR_BASE.length); const name = DECOR_BASE[(k - 1) % DECOR_BASE.length];
  return { id: 'd' + k, name: 'Khung ' + name + (tier ? ' ' + ['', 'II', 'III'][tier] : ''), hue: (k * 37) % 360, tier };
}
export const decorById = (id) => { const m = /^d(\d+)$/.exec(String(id || '')); return m ? decorFor(Number(m[1])) : null; };

export function rewardFor(level, finaleOk = true) {
  const lv = int(level, 1e6); if (lv < 1) return null;
  if (lv === MAX_LEVEL && finaleOk) return { type: 'finale', level: lv, icon: '♾️', label: 'Khung Vô Cực + Chủ đề Vô Cực + Âm thanh Vô Cực', items: FINALE_ITEMS };
  if (lv > MAX_LEVEL) return { type: 'over', level: lv, icon: '💎', label: '10–50 Linh Thạch hoặc Danh Vọng' };
  const m = lv % 3;
  // MỖI MÙA CHỈ 1 KHUNG tượng trưng (cấp 100). Các cấp còn lại: bùa / túi xu (cấp chia hết cho 3 = túi xu lớn thay cho khung trang trí cũ).
  if (m === 0) { const c = 60 + lv; return { type: 'coins', level: lv, n: c, big: true, icon: '💰', label: 'Túi xu lớn +' + c }; }
  if (m === 1) { const lucky = ((lv - 1) / 3) % 2 === 0; const n = 1 + Math.floor(lv / 30); return { type: 'charm', level: lv, item: lucky ? 'hints' : 'removes', n, icon: lucky ? '🍀' : '🕊', label: (lucky ? 'Bùa May Mắn' : 'Bùa Tha Lỗi') + ' x' + n }; }
  const c = 30 + lv; return { type: 'coins', level: lv, n: c, icon: '🎁', label: 'Túi xu trò chơi +' + c };
}
// Gom quà các cấp CHƯA nhận (claimed+1 .. min(level,100))
export function pendingPlan(doc, finaleOk = true) {
  const xp = int(doc && doc.xp, 1e9); const claimed = int(doc && doc.claimed, MAX_LEVEL); const top = Math.min(levelOf(xp), MAX_LEVEL);
  const out = { levels: [], hints: 0, removes: 0, coins: 0, decor: [], finale: false, claimed: Math.max(claimed, top) };
  for (let l = claimed + 1; l <= top; l++) { const r = rewardFor(l); out.levels.push(l); if (r.type === 'charm') out[r.item] += r.n; else if (r.type === 'coins') out.coins += r.n; else if (r.type === 'decor') out.decor.push(r.id); else if (r.type === 'finale' && finaleOk) out.finale = true; }
  return out;
}
export const overPending = (doc) => Math.max(0, levelOf(doc && doc.xp) - MAX_LEVEL - int(doc && doc.over, 1e6));
export function rollOver(rand = Math.random) { const n = 10 + Math.floor(rand() * 41); return { kind: rand() < 0.5 ? 'spirit' : 'fame', n: Math.max(10, Math.min(50, n)) }; }

// DANH HIỆU MÙA: nhận khi mở quà cấp 100 của mùa. Lưu trong studyPass.decor dưới dạng 't:<idMùa>' (giữ lại qua các mùa; rules chỉ giới hạn kích thước mảng).
export const titleKey = (sid) => 't:' + sid;
export const titlesOf = (doc) => { const d = (doc && Array.isArray(doc.decor)) ? doc.decor : []; return SEASONS.filter(x => d.includes(titleKey(x.id))).map(x => ({ id: x.id, text: x.title, icon: x.icon })); };
