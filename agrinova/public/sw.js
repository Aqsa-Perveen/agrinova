/* AgriNova service worker: keeps the shell available offline and serves the
   friendly offline page when a navigation cannot reach the network. */
// Bump this string when the shell or the build changes, so old bundled assets
// are removed from the cache on the next visit.
const VERSION = 'agrinova-v2';
const SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/404.html',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/fonts/plus-jakarta-sans-latin.woff2',
  '/fonts/fraunces-latin.woff2',
  '/fonts/noto-naskh-arabic.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Live data and uploaded photos must never come from the cache, otherwise a
  // refreshed listing looks stale. API calls go straight to the network.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;

  // Pages: network first, then the cached app shell, then the offline page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Only a good response is the app shell. A 5xx or 404 must not
          // overwrite the cached shell.
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/index.html')) || (await caches.match('/offline.html'))),
    );
    return;
  }

  // Static assets: serve from cache immediately, refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
