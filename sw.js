/* RozKhabarAI maintenance service worker rk-v92-maintenance
   Prince ke kehne par app kuch samay ke liye inactive hai (poora restart/
   redesign). Ye SW purane app-shell caches saaf karke sirf coming-soon
   page cache karta hai, taaki installed PWA users ko bhi purana app na
   dikhe. User data (localStorage/IndexedDB/Supabase) bilkul touch nahi
   hota — sirf Cache Storage ke purane shell caches delete hote hain. */
const VERSION = 'rk-v92-maintenance';
const SHELL = VERSION + '-shell';
const CORE_FILES = ['./', './index.html', './offline.html', './privacy.html',
  './terms.html', './about.html', './manifest.webmanifest', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await Promise.allSettled(CORE_FILES.map(async f => {
      const r = await fetch(f, {cache: 'reload'});
      if (r && r.ok) await cache.put(f, r);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(e.request, {cache: 'no-store'});
        if (fresh && fresh.ok) return fresh;
        throw new Error('bad response');
      } catch (_) {
        const cache = await caches.open(SHELL);
        return (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const hit = await cache.match(e.request);
    if (hit) return hit;
    return fetch(e.request);
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
