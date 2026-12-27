import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
test('ThanMocTab: không có hook nào sau return sớm (tránh "Rendered more hooks")', () => {
  const s = rd('./ThanMocTab.jsx'), i = s.indexOf('if (!tree) {'); assert.ok(i > 0);
  assert.doesNotMatch(s.slice(i), /\b(useState|useEffect|useRef|useCallback|useMemo)\(/);
});
test('Cây không có đường tự lớn theo thời gian/đăng nhập: model và store không dùng bộ hẹn giờ để cộng điểm', () => {
  assert.doesNotMatch(rd('./treeModel.js'), /setInterval|setTimeout|Date\.now\(\)\s*-/);
  const st = rd('./treeStore.js'); assert.doesNotMatch(st, /setInterval/); assert.match(st, /'tkbc:pass-xp'/);
  assert.doesNotMatch(st, /streakCount|lastLogin|presence/i);
});
test('Nối dây: tab trong Khu GAME, nguồn XP "tree", useAppCore gắn store, Dashboard có lối vào, không đổi rules', () => {
  assert.match(rd('../games/gameRegistry.js'), /TREE_TAB/); assert.match(rd('../games/GamesHub.jsx'), /ThanMocTab/);
  assert.match(rd('../../lib/passXp.js'), /\btree:\s*\{/); assert.match(rd('../../app/useAppCore.js'), /bindTree\(user\.uid/); assert.match(rd('../../app/useAppCore.js'), /hydrateTree\(/);
  assert.match(rd('../dashboard/DashboardScreen.jsx'), /THẦN MỘC/);
  assert.doesNotMatch(rd('../../../firestore.rules'), /thanMoc/, 'dữ liệu nằm ở trường chưa bảo vệ của users/{uid}, không cần sửa rules');
});
test('Nhạc nền: chỉ chạy trong mục Thần Mộc, có nút tắt và dọn khi rời', () => {
  const a = rd('./treeAmbience.js'), t = rd('./ThanMocTab.jsx');
  assert.match(a, /__audioPrefs/); assert.match(a, /sfxOn/); assert.match(t, /syncAmbience\(false\)/); assert.match(t, /aria-pressed=\{bgm\}/);
});
test('Tối ưu hiệu ứng: cảnh chính vẽ nhiều lớp do GPU ghép, không filter trên phần tử đang chuyển động', () => {
  const svg = rd('./TreeSvg.jsx'), tab = rd('./ThanMocTab.jsx'), amb = rd('./treeAmbience.js'), css = rd('../../../css/styles.css');
  assert.match(svg, /export const TreeSvg = memo\(/, 'TreeSvg phải memo để không vẽ lại khi trạng thái khác đổi');
  assert.match(svg, /tm-L-lfA/); assert.match(svg, /LITE/);
  const scene = css.match(/\.tm-scene>\.tm-svg\{[^}]*\}/)[0];
  assert.doesNotMatch(scene, /filter/, 'filter trên SVG đang đung đưa buộc vẽ lại mỗi khung hình');
  for (const k of ['tm-L-halo', 'tm-L-aura', 'tm-L-lfA', 'tm-L-lfB', 'tm-L-pend', 'tm-L-sp0']) assert.match(css, new RegExp('\\.' + k + '\\{[^}]*animation'), k + ' cần hoạt ảnh');
  assert.doesNotMatch(css, /\.tm-L-[a-z0-9]+\{[^}]*(box-shadow|filter|stroke-dash)/, 'lớp GPU chỉ được đổi transform/opacity');
  assert.match(tab, /animate=\{false\}/, 'ảnh lịch trình đứng yên (không tạo thêm cây động thứ hai)');
  assert.match(tab, /IntersectionObserver/); assert.match(tab, /tm-paused/); assert.match(css, /\.tm-paused/);
  assert.match(amb, /nodes = new Set\(\)/); assert.doesNotMatch(amb, /nodes\.push|timers\.push/, 'danh sách nốt/hẹn giờ không được phình mãi');
});

test('Bụi sáng quanh cây: ít lớp, nhấp nháy theo lớp, tắt khi giảm chuyển động', () => {
  const tab = rd('./ThanMocTab.jsx'), css = rd('../../../css/styles.css');
  assert.match(tab, /\{motes\}\{glit\}/); assert.match(tab, /\[0, 1\]\.map\(\(L\)/, 'bụi sáng chỉ 2 lớp');
  assert.match(tab, /className="tm-scene-bg" aria-hidden="true">\{sky\}<\/div>/, 'trời vẽ chung lớp với nền, không thêm lớp ghép');
  assert.match(css, /\.tm-glit i\{[^}]*animation:tm-glit/); assert.match(css, /@keyframes tm-glit\{[^}]*opacity[^}]*\}/);
  assert.match(css, /reduced-motion[^\n]*\.tm-glit\{display:none\}/);
  assert.doesNotMatch(css, /\.tm-glit i\{[^}]*(box-shadow|filter)/, 'không dùng box-shadow/filter trên phần tử chuyển động');
});
