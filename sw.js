const prefix = 'myagko-' + self.registration.scope + '-';
const version = prefix + 'b3d8b820fb6d6a14';
const files = ["index.html", "app.js", "style.css", "app.webmanifest", "assets/arm.webp", "assets/chair.webp", "assets/cleaning.webp", "assets/compact.webp", "assets/corner.webp", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "assets/icon-safe.png", "assets/probe.webp", "assets/sofa.webp"];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(files)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  const path = url.href.slice(self.registration.scope.length).split('?')[0];
  const file = path || 'index.html';
  if (!files.includes(file)) return;
  event.respondWith(caches.open(version).then(async cache => (await cache.match(file)) || fetch(request)));
});
