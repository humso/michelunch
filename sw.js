// Offline support. Online, every file comes fresh from the network, so the page and
// its scripts always match. Offline (or on a very slow connection), the last copy
// saved in the cache is used instead.
const VERSION = 'lunch-picker-v0.6.1';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'pick.js', 'faces.js', 'places.json',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-small.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'themes/candy.css', 'themes/arcade.css', 'themes/bento.css', 'themes/player.css',
];
const NETWORK_TIMEOUT = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const network = fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT));
    try {
      const res = await Promise.race([network, timeout]);
      if (res) return res;
    } catch { /* offline */ }
    const hit = await cache.match(e.request, { ignoreSearch: true });
    return hit || network;
  })());
});
