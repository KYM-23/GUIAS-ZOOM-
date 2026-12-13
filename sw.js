const CACHE_NAME = 'zoom-guias-v6';
const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/guide-utils.js',
  './js/db-config.js',
  './js/storage.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;

  const isIconAsset = url.pathname.indexOf('/icons/') !== -1;

  if (isIconAsset) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetchAndCache(event.request);
      })
    );
    return;
  }

  // Network-first for HTML, CSS, JS, and manifest so updates apply immediately while staying offline-ready
  event.respondWith(
    fetchAndCache(event.request).catch(() => caches.match(event.request))
  );
});

function fetchAndCache(request) {
  return fetch(request).then((networkResponse) => {
    if (!networkResponse || networkResponse.status !== 200) {
      return networkResponse;
    }
    const responseCopy = networkResponse.clone();
    caches.open(CACHE_NAME).then((cache) => {
      cache.put(request, responseCopy);
    });
    return networkResponse;
  });
}
