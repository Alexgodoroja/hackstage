// Keeps the app itself available offline. Data comes from the server, and from the last answer when there is no connection.
const CACHE = 'synaptic-7';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /^\/(clips|uploads)\//.test(url.pathname) || e.request.headers.has('range')) return;
  const keep = (res) => { if (res.ok && res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request.mode === 'navigate' ? '/' : e.request, copy))); } return res; };
  if (url.pathname.startsWith('/api/')) e.respondWith(fetch(e.request).then(keep).catch(async () => (await caches.match(e.request)) ?? Response.error()));
  else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(keep).catch(() => caches.match('/')));
  else if (url.pathname.startsWith('/assets/') || url.pathname.endsWith('.jpg') || url.pathname.endsWith('.png')) e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then(keep)));
});
