const CACHE = 'pocket-ledger-' + (self.ledgerBuild?.version ?? 'v2');
const BASE = self.ledgerBuild?.base ?? (self.location.href ? new URL('./', self.location.href).pathname : '/');
const SHELL = [
  BASE,
  `${BASE}index.html`,
  `${BASE}manifest.webmanifest`,
  `${BASE}icon.svg`,
  ...(self.ledgerBuild?.assets ?? []),
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(path =>
    new Request(new URL(path, self.location.origin), { mode: 'same-origin', redirect: 'error' })
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('pocket-ledger-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== 'GET'
    || url.origin !== self.location.origin
    || url.pathname.startsWith('/api/')
    || url.pathname.startsWith(`${BASE}api/`)
  ) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
      }
      return response;
    } catch {
      const indexUrl = new URL(`${BASE}index.html`, self.location.origin).href;
      return await caches.match(request)
        || (request.mode === 'navigate' && (await caches.match(indexUrl) || await caches.match(`${BASE}index.html`)))
        || Response.error();
    }
  })());
});
