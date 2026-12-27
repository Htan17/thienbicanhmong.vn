import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// PassLevelBadge.jsx dùng React toàn cục + JSX nên không import trực tiếp được trong Node: tách phần dữ liệu bậc ra khỏi nguồn rồi kiểm.
const src = fs.readFileSync(new URL('./PassLevelBadge.jsx', import.meta.url), 'utf8');
test('bậc huy hiệu theo cấp', () => {
    const PASS_TIERS = eval('(' + /export const PASS_TIERS = Object\.freeze\(([\s\S]*?)\);\nexport/.exec(src)[1] + ')');
    const tierOf = (lv) => { const n = Math.max(0, Math.floor(Number(lv) || 0)); let t = PASS_TIERS[0]; for (const x of PASS_TIERS) if (n >= x.from) t = x; return t; };
    assert.deepEqual([0, 24, 25, 49, 50, 74, 75, 99, 100].map(l => tierOf(l).id), ['bronze', 'bronze', 'silver', 'silver', 'gold', 'gold', 'diamond', 'diamond', 'infinity']);
    assert.ok(/export const tierProgress/.test(src) && /export const tierOf/.test(src));
});
