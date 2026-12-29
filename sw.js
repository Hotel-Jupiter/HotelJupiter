/* Hotel Jupiter: page works without internet.
   Page: always the newest version when online, saved copy when offline or after 4 s of waiting.
   Fonts, icons, posters: saved copy first, refreshed in the background. Films are never saved. */
const CACHE = 'jupiter-1';
const CORE = ['./', 'manifest.webmanifest', 'favicon.svg', 'icons/icon-192.png', 'fonts/fonts.css', 'fonts/montagu-slab-latin.woff2', 'fonts/roboto-serif-cyrillic.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('jupiter-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function page(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req.url, {cache: 'no-cache'}).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
  const saved = await cache.match('./');
  if (!saved) return net;
  const late = new Promise(ok => setTimeout(() => ok(saved), 4000));
  return Promise.race([net.then(r => r.ok ? r : saved, () => saved), late]);
}
async function asset(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req);
  const net = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; });
  if (saved) { net.catch(() => {}); return saved; }
  return net;
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    /* only the page itself, not the printable files in qr/ */
    const here = new URL('./', location).pathname;
    if (u.pathname === here || u.pathname === here + 'index.html') e.respondWith(page(e.request));
    return;
  }
  if (/\/(fonts|icons|poster)\/|favicon|webmanifest$/.test(u.pathname)) e.respondWith(asset(e.request));
});
