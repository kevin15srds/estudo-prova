const CACHE_NAME = 'ifsmg-quest-v3';

const APP_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './css/styles.css',
  './js/sm2.js',
  './js/storage.js',
  './js/data-loader.js',
  './js/simulado.js',
  './js/glossary.js',
  './js/app.js',
  './data/modules.json',
  './data/glossary.json',
  './data/q-portugues.json',
  './data/q-legislacao.json',
  './data/q-ti-comum.json',
  './data/q-ti-tecnico.json',
  './data/q-ti-analista.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for JSON/HTML so updates roll out cleanly, fallback to cache offline
  const isFreshPreferred = request.mode === 'navigate' || url.pathname.endsWith('.json') || url.pathname.endsWith('.html');

  if (isFreshPreferred) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
