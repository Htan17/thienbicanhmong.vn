/* Service worker — giúp app mở được khi mất mạng.
 *  - Cùng nguồn (HTML/JS/CSS của app): ưu tiên MẠNG (luôn lấy bản mới), mạng lỗi/chậm thì dùng bản đã lưu.
 *  - CDN (React, Firebase SDK, Tailwind, font...): dùng bản đã lưu ngay, cập nhật ngầm.
 *  - KHÔNG đụng tới Firestore/Auth/YouTube/API: các yêu cầu đó đi thẳng ra mạng.
 * Muốn buộc mọi máy tải lại bản mới: đổi số VERSION. */
const VERSION = 'tkbc-v16-shell-101';
const CACHE = VERSION;
const PRECACHE = ['./', 'index.html', 'app.html', 'css/styles.css', 'css/tailwind.css', 'css/calm.css', 'js/lang-dict.js', 'js/boot.js', 'js/guard.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/logo-320.webp',
  // hiệu ứng âm thanh nhỏ (≈190 KB) lưu sẵn để dùng khi mất mạng; (nhạc nền đã bỏ)
  'audio/sfx/click.mp3', 'audio/sfx/hint.mp3', 'audio/sfx/correct.mp3', 'audio/sfx/wrong.mp3', 'audio/sfx/success.mp3', 'audio/sfx/fail.mp3', 'audio/sfx/gacha.mp3', 'audio/sfx/victory.mp3', 'audio/sfx/combo.mp3', 'audio/sfx/error.mp3', 'audio/sfx/reward.mp3', 'audio/sfx/levelup.mp3', 'audio/sfx/fanfare.mp3', 'audio/sfx/ding.mp3', 'audio/sfx/magic.mp3', 'audio/sfx/buy.mp3', 'audio/sfx/quest_done.mp3', 'audio/sfx/coin.mp3', 'audio/sfx/rankup.mp3', 'audio/sfx/medal.mp3', 'audio/sfx/perfect.mp3', 'audio/sfx/pass_claim.mp3', 'audio/sfx/gate_open.mp3', 'audio/sfx/streak.mp3', 'audio/sfx/stageup.mp3', 'audio/sfx/tap.mp3', 'audio/sfx/type.mp3', 'audio/sfx/toggle.mp3', 'audio/sfx/open.mp3', 'audio/sfx/close.mp3', 'audio/sfx/select.mp3', 'audio/sfx/pop.mp3', 'audio/sfx/flip.mp3', 'audio/thanmoc/than_moc.mp3'];
const CDN_HOSTS = ['unpkg.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];
const NETWORK_TIMEOUT_MS = 2500; // mạng chậm hơn mức này thì dùng bản đã lưu (trước đây 5s khiến mở app bị khựng)

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(PRECACHE.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tkbc-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const cacheable = (res) => res && (res.ok || res.type === 'opaque');
async function put(req, res) { try { const c = await caches.open(CACHE); await c.put(req, res); } catch (e) {} }

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const fromCache = () => cache.match(req).then((r) => r || cache.match(req, { ignoreSearch: true }));
  try {
    const hasCache = await fromCache();
    const net = fetch(req);
    // Có bản lưu: đợi mạng tối đa vài giây rồi dùng bản lưu (mạng yếu không treo app). Chưa có bản lưu: đợi mạng.
    const res = hasCache ? await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), NETWORK_TIMEOUT_MS))]) : await net;
    if (cacheable(res) && res.status === 200) put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await fromCache();
    if (hit) return hit;
    if (req.mode === 'navigate') { const shell = await cache.match('app.html'); if (shell) return shell; }
    return new Response('Không có kết nối mạng.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

// File JS/CSS có ?v=<hash> là BẤT BIẾN (đổi nội dung -> đổi hash): lấy thẳng từ bộ nhớ, không chờ mạng -> mở app lần 2 trở đi gần như tức thì.
async function cacheFirstVersioned(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req); // khớp CHÍNH XÁC cả ?v= (không ignoreSearch) nên không bao giờ dính bản cũ
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok && res.status === 200) put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const refresh = fetch(req).then((res) => { if (cacheable(res)) put(req, res.clone()); return res; }).catch(() => null);
  if (hit) { refresh.catch(() => {}); return hit; }
  const res = await refresh;
  return res || new Response('', { status: 504 });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    // js/chunks/*.js: tên có hash nội dung (bất biến) -> cache-first như file có ?v=
    if (/\/js\/chunks\/[^/]+\.js$/.test(url.pathname) || (url.searchParams.has('v') && /\.(js|css)$/.test(url.pathname))) { e.respondWith(cacheFirstVersioned(req).catch(() => networkFirst(req))); return; }
    e.respondWith(networkFirst(req)); return;
  }
  if (CDN_HOSTS.includes(url.hostname)) {
    if (url.hostname === 'www.gstatic.com' && !url.pathname.startsWith('/firebasejs/')) return;
    e.respondWith(staleWhileRevalidate(req));
  }
});

/* ===== REV13: Web Push (FCM) =====
 * Dùng CHÍNH service worker này (không có SW thứ hai). Server gửi tin DỮ LIỆU thuần {title, body, route, tag}; ở đây tự hiển thị.
 * Nếu cửa sổ app đang mở và đang nhìn thấy thì KHÔNG bật thông báo hệ thống (trung tâm thông báo trong app đã cập nhật theo thời gian thực). */
self.addEventListener('push', (e) => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch (x) { try { p = { data: { body: e.data.text() } }; } catch (y) {} }
  const d = (p && (p.data || p.notification)) || p || {};
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(String(d.title || 'Thiên Kiêu Bí Cảnh').slice(0, 120), {
      body: String(d.body || '').slice(0, 240), icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png', tag: d.tag ? String(d.tag).slice(0, 80) : undefined, data: { route: d.route || 'NOTIFICATIONS' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { await w.focus(); w.postMessage({ type: 'tkbc-open', route: 'NOTIFICATIONS' }); return; } }
    if (self.clients.openWindow) await self.clients.openWindow('app.html?open=notifications');
  })());
});
