// Keep the original scope prefix so activation also retires pre-Cleanova caches.
const prefix = 'myagko-' + self.registration.scope + '-';
const version = prefix + 'c66903fd0d3eaa97';
const files = ["index.html", "estimate.js", "streets.js", "address.js", "cart.js", "app.js", "style.css", "app.webmanifest", "assets/arm.webp", "assets/chair.webp", "assets/cleaning.webp", "assets/compact.webp", "assets/corner.webp", "assets/icon-16.png", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-32.png", "assets/icon-512.png", "assets/icon-safe.png", "assets/mattress.webp", "assets/probe.webp", "assets/signature-dark.svg", "assets/signature.svg", "assets/sofa.webp"];

self.addEventListener('install', event => {
  const requests = files.map(file => new Request(new URL(file, self.registration.scope), {cache: 'reload'}));
  event.waitUntil(caches.open(version).then(cache => cache.addAll(requests)));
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
