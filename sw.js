/* RozKhabarAI service worker — app shell precache, offline fallback, thumbnail runtime cache */
const VERSION = 'rk-v36';
const SHELL = VERSION + '-shell';
const RUNTIME = VERSION + '-runtime';
const SHELL_FILES = ['./','./index.html','./offline.html','./privacy.html','./terms.html','./about.html','./manifest.webmanifest','./icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Page navigations: network first, fall back to cached shell, then offline page
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req)
      .then(r => { const cp = r.clone(); caches.open(SHELL).then(c => c.put('./index.html', cp)); return r; })
      .catch(() => caches.match('./index.html').then(m => m || caches.match('./offline.html'))));
    return;
  }

  // Same-origin app shell assets: cache first
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => {
      if(r.status===200){const cp=r.clone();caches.open(SHELL).then(c=>c.put(req,cp)).catch(()=>{})} return r;
    })));
    return;
  }

  // Cross-origin images (feed thumbnails): stale-while-revalidate, opaque responses cached as-is
  if (req.destination === 'image') {
    e.respondWith(caches.open(RUNTIME).then(async cache => {
      const cached = await cache.match(req);
      const network = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => cached);
      return cached || network;
    }));
    return;
  }

  // Everything else (RSS/API feeds): network only — news must stay live, app has its own localStorage cache
});
