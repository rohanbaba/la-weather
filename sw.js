/* Keeps a copy of the app itself so it opens offline. Always tries the network first, and never stores weather. */
const CACHE = 'rimjhim-app', SHELL = ['./', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  // Ask the server whether the page changed, so updates show up at once.
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request)).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});
