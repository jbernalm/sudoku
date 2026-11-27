// Service worker: guarda la app en el móvil para que funcione sin conexión.
// IMPORTANTE: cada vez que cambies algún archivo, sube el número de VERSION
// para que el móvil descargue la versión nueva.
const VERSION = 'v2';
const CACHE = `sudoku-${VERSION}`;
const FILES = [
  './',
  './index.html',
  './styles.css',
  './engine.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' evita que se guarde una copia antigua de la caché del navegador
  const requests = FILES.map((f) => new Request(f, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la copia guardada; si no está, se pide a la red.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request))
  );
});
