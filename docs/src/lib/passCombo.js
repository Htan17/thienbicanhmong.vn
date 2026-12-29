// 🔥 COMBO khi làm quiz: trả lời đúng LIÊN TIẾP càng nhiều, mỗi câu đúng càng được cộng thêm XP Thẻ Vô Cực.
//   chuỗi 3-4: +1 | 5-6: +2 | 7-9: +3 | từ 10: +4 (mỗi câu, cộng vào 2 XP gốc)
//   mốc chuỗi 5: +3 | 10: +8 | 15: +12 | 20: +20 | rồi cứ mỗi 10 câu: +20
// Sai 1 câu => chuỗi về 0. Tổng thưởng combo mỗi lượt giới hạn ở COMBO_RUN_CAP để không lệch cân bằng (rules vẫn cho ≤120 XP/lần ghi).
import { XP_BOOST } from './passXp.js'; // số hiện trên màn hình = XP thực nhận
export const COMBO_RUN_CAP = 60;
export const comboBonusXp = (streak) => { const s = Math.floor(Number(streak) || 0); return s < 3 ? 0 : s < 5 ? 1 : s < 7 ? 2 : s < 10 ? 3 : 4; };
export const comboMilestoneXp = (streak) => { const s = Math.floor(Number(streak) || 0); const t = { 5: 3, 10: 8, 15: 12, 20: 20 }; return t[s] || (s > 20 && s % 10 === 0 ? 20 : 0); };
export const comboTier = (streak) => (streak >= 10 ? 'fire' : streak >= 5 ? 'hot' : streak >= 3 ? 'warm' : '');
/** Tên âm báo khi đạt chuỗi `streak` (rỗng = dùng âm đúng thường). */
export const comboSfx = (streak) => (streak >= 10 && streak % 5 === 0 ? 'COMBO_FIRE' : streak === 5 || (streak > 5 && streak % 5 === 0) ? 'COMBO_HOT' : streak === 3 ? 'COMBO' : '');

/** Bộ đếm 1 lượt làm quiz. hit() khi đúng -> { streak, bonus, tier, sfx }; miss() khi sai -> { broke } (broke=true nếu vừa đứt combo ≥3). */
export function createCombo() {
    const st = { streak: 0, best: 0, xp: 0, hits: 0 };
    return {
        hit() { st.streak++; st.hits++; st.best = Math.max(st.best, st.streak); const raw = comboBonusXp(st.streak) + comboMilestoneXp(st.streak), bonus = Math.max(0, Math.min(raw, COMBO_RUN_CAP - st.xp)); st.xp += bonus; return { streak: st.streak, bonus, tier: comboTier(st.streak), sfx: comboSfx(st.streak) }; },
        miss() { const broke = st.streak >= 3; st.streak = 0; return { broke }; },
        get streak() { return st.streak; }, get best() { return st.best; }, get xp() { return st.xp; }, get hits() { return st.hits; },
    };
}

// Cục "COMBO xN +X XP" nổi lên ở góc màn hình (không chặn bấm, tôn trọng giảm chuyển động qua CSS).
let popT = 0;
export function showComboPop(c) {
    if (typeof document === 'undefined' || !c || c.streak < 3) return;
    let el = document.getElementById('tkbc-combo-pop');
    if (!el) { el = document.createElement('div'); el.id = 'tkbc-combo-pop'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = '🔥 COMBO ×' + c.streak + (c.bonus > 0 ? '  +' + c.bonus * XP_BOOST + ' XP' : ''); el.className = 'show ' + (c.tier || 'warm');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(popT); popT = setTimeout(() => { el.className = ''; }, 1500);
}
