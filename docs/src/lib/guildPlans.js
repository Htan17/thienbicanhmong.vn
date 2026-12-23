// Phần THUẦN của Tông Môn (không đụng Firebase): kế hoạch tham gia/trục xuất/chuyển ngôi/giải tán/nâng cấp/giá trang hoàng.
// PHẢI khớp functions/lib/economy.js + catalog.js (test: guildPlans.test.mjs) và firestore.rules (ownerGuildPay/ownerGuildExchange).
import { RANKS } from '../config/gameData.js';
export const GUILD_PERKS = {"beast": {"🐉": 1500, "🐅": 1500, "🦅": 1500, "🐢": 1500}, "color": {"#00ffff": 1000, "#ff00ff": 1000, "#22c55e": 1000, "#a855f7": 1000, "#ffdf00": 1000, "#dc2626": 1000, "#b8860b": 1000}, "frame": {"luctruc": 2000, "huyetma": 2000, "cuuu": 2000, "chanlong": 2000, "viemde": 2000, "banghan": 2000, "mathan": 2000}, "theme": {"theme-blood": 3000, "theme-abyss": 3000, "theme-gold": 3000}, "aura": {"guild-aura-sacred": {"spirit": 5000}, "guild-aura-rainbow": {"exp": 5000}}};
export const GUILD_OFFERS = { spirit5000: { cost: 2000, type: 'spirit', value: 5000 }, x2pair: { cost: 1000, type: 'x2' }, nf_tongsu: { cost: 5000, type: 'item', value: 'nf_tongsu' }, pa_chaos: { cost: 10000, type: 'item', value: 'pa_chaos' } };
export const GUILD_MAX_LEVEL = 5, GUILD_UPGRADE_MEMBERS = 3, GUILD_CREATE_COST = 500, GUILD_LEAVE_FINE = 500;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export function guildPerkCost(perkType, value) {
  if (!own(GUILD_PERKS, perkType)) return { error: 'Loại trang hoàng không tồn tại' };
  const tbl = GUILD_PERKS[perkType]; if (!tbl) return { error: 'Loại trang hoàng không tồn tại' };
  if (value === '') return {};
  if (!own(tbl, value)) return { error: 'Vật phẩm trang hoàng không hợp lệ' };
  const e = tbl[value]; if (e === undefined) return { error: 'Vật phẩm trang hoàng không hợp lệ' };
  return typeof e === 'number' ? { spirit: e } : e;
}
export function guildUpgradePlan(guild, memberRanks) {
  if ((guild.level || 1) >= GUILD_MAX_LEVEL) return { error: 'Tông môn đã đạt đỉnh cấp' };
  const need = (guild.level || 1) + 1;
  const ok = memberRanks.filter((r) => { const x = RANKS.find((k) => k.id === r); return x && x.level >= need; }).length;
  if (ok < GUILD_UPGRADE_MEMBERS) return { error: `Chưa đủ môn đồ (${ok}/${GUILD_UPGRADE_MEMBERS}) đạt cảnh giới cấp ${need}` };
  return { level: need };
}
export function guildJoinPlan(guild, uid, userGuild) {
  if (userGuild) return { error: 'Đã ở trong một Tông môn, hãy rời trước' };
  if (!guild) return { error: 'Tông môn không tồn tại' };
  const members = Array.isArray(guild.members) ? guild.members : [];
  if (members.includes(uid)) return { error: 'Đã ở trong Tông môn này' };
  if (members.length >= (guild.level || 1) * 5) return { error: 'Tông môn đã đầy người' };
  return { members: members.concat(uid) };
}
const isLeader = (g, uid, name) => !!g && (g.leader === uid || (!!name && g.leader === name));
export function guildKickPlan(g, uid, name, targetUid) {
  if (!g) return { error: 'Tông môn không tồn tại' };
  if (!isLeader(g, uid, name)) return { error: 'Chỉ Bang Chủ mới có quyền này', code: 'permission-denied' };
  const members = Array.isArray(g.members) ? g.members : [];
  if (targetUid === uid || targetUid === g.leader) return { error: 'Không thể trục xuất Bang Chủ' };
  if (!members.includes(targetUid)) return { error: 'Người này không ở trong Tông môn' };
  return { members: members.filter((m) => m !== targetUid) };
}
export function guildTransferPlan(g, uid, name, targetUid) {
  if (!g) return { error: 'Tông môn không tồn tại' };
  if (!isLeader(g, uid, name)) return { error: 'Chỉ Bang Chủ mới có quyền này', code: 'permission-denied' };
  const members = Array.isArray(g.members) ? g.members : [];
  if (targetUid === uid || targetUid === g.leader) return { error: 'Người này đã là Bang Chủ' };
  if (!members.includes(targetUid)) return { error: 'Chỉ chuyển quyền cho thành viên trong Tông môn' };
  return { leader: targetUid };
}
export function guildDissolvePlan(g, uid, name) {
  if (!g) return { error: 'Tông môn không tồn tại' };
  if (!isLeader(g, uid, name)) return { error: 'Chỉ Bang Chủ mới có quyền này', code: 'permission-denied' };
  return { members: Array.isArray(g.members) ? g.members.slice(0, 100) : [] };
}
export { isLeader as isGuildLeader };
