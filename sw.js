/* RozKhabarAI service worker — app shell precache, offline fallback, thumbnail runtime cache */
const VERSION = 'rk-v49';
const SHELL = VERSION + '-shell';
const RUNTIME = VERSION + '-runtime';
const SHELL_FILES = ['./', './index.html', './offline.html','./privacy.html','./terms.html','./about.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png',
  './icons/maskable-512.png', './icons/apple-touch-icon.png',
  './img/fallback/models.jpg','./img/fallback/tools.jpg','./img/fallback/business.jpg',
  './img/fallback/startups.jpg','./img/fallback/research.jpg','./img/fallback/policy.jpg',
  './img/fallback/india.jpg','./img/fallback/health.jpg','./img/fallback/education.jpg',
  './img/fallback/entertainment.jpg','./img/fallback/jobs.jpg','./img/fallback/default.jpg','./img/fallback/data.jpg','./img/fallback/india2.jpg','./img/fallback/education2.jpg','./img/fallback/education3.jpg','./img/fallback/gaming.jpg','./img/fallback/robot2.jpg','./img/fallback/phone.jpg','./img/fallback/phone2.jpg','./img/fallback/phone3.jpg','./img/fallback/vr.jpg','./img/fallback/drone.jpg','./img/fallback/solar.jpg','./img/fallback/security.jpg','./img/fallback/market.jpg','./img/fallback/coffee-phone.jpg','./img/fallback/phone4.jpg','./img/fallback/solar2.jpg','./img/fallback/solar3.jpg','./img/fallback/vr2.jpg','./img/fallback/security2.jpg','./img/guide-cutout.webp','./img/guide/frame1-present.webp','./img/guide/frame2-talk.webp','./img/guide/frame3-smile.webp','./img/guide/frame4-thumbs.webp','./img/logos/chatgpt.png','./img/logos/gemini.png','./img/logos/canva.png','./img/logos/perplexity.png','./img/logos/copilot.png','./img/logos/claude.png','./img/logos/deepseek.png','./img/logos/grok.png','./img/logos/midjourney.png','./img/logos/elevenlabs.png','./img/logos/runway.png','./img/logos/suno.png','./img/viral/shredded.jpg','./img/viral/handwriting.jpg','./img/viral/arena.jpg','./img/viral/tea.jpg','./img/viral/paris.jpg','./img/viral/sf.jpg','./img/viral/recording.jpg','./img/viral/skydive.jpg','./img/viral/mouse-lab.jpg','./img/viral/my-channel.jpg','./img/viral/ramayana-game.jpg','./img/viral/gpt-live.jpg','./img/viral/happywAN.jpg','./img/viral/artificial-film.jpg'];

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
      if(r.status===200&&r.type==='basic'){const cp=r.clone();caches.open(SHELL).then(c=>c.put(req,cp)).catch(()=>{})} return r;
    })));
    return;
  }

  // Cross-origin images (feed thumbnails): stale-while-revalidate, opaque responses cached as-is
  if (req.destination === 'image' && url.protocol === 'https:') {
    e.respondWith(caches.open(RUNTIME).then(async cache => {
      const cached = await cache.match(req);
      const network = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => cached);
      return cached || network;
    }));
    return;
  }

  // Everything else (RSS/API feeds): network only — news must stay live, app has its own localStorage cache
});
