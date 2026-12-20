/* RozKhabarAI service worker rk-v84
   Fix: precache pehle cache.addAll() tha — publish-live mein img/* files
   nahi hain, ek 404 se poora SW install fail ho jata tha, isliye Windows/
   Edge/Chrome par PWA install nahi hota tha (sirf browser shortcut banta
   tha). Ab har file alag se cache hoti hai; missing file install nahi rokegi.
   PNG icons binary hone se GitHub snapshot se push nahi hote, isliye SW
   icons/*.png request par brand PNG khud bana kar deta hai (network par
   asli PNG ho to wahi chalega). */
const VERSION = 'rk-v87';
const SHELL = VERSION + '-shell';
const RUNTIME = VERSION + '-runtime';
const CORE_FILES = ['./', './index.html', './offline.html', './privacy.html',
  './terms.html', './about.html', './manifest.webmanifest', './icons/icon.svg'];
const OPTIONAL_FILES = ['./icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  './img/fallback/models.jpg','./img/fallback/tools.jpg','./img/fallback/business.jpg',
  './img/fallback/startups.jpg','./img/fallback/research.jpg','./img/fallback/policy.jpg',
  './img/fallback/india.jpg','./img/fallback/health.jpg','./img/fallback/education.jpg',
  './img/fallback/entertainment.jpg','./img/fallback/jobs.jpg','./img/fallback/default.jpg',
  './img/fallback/data.jpg','./img/fallback/india2.jpg','./img/fallback/education2.jpg',
  './img/fallback/education3.jpg','./img/fallback/gaming.jpg','./img/fallback/robot2.jpg',
  './img/fallback/phone.jpg','./img/fallback/phone2.jpg','./img/fallback/phone3.jpg',
  './img/fallback/vr.jpg','./img/fallback/drone.jpg','./img/fallback/solar.jpg',
  './img/fallback/security.jpg','./img/fallback/market.jpg','./img/fallback/coffee-phone.jpg',
  './img/fallback/phone4.jpg','./img/fallback/solar2.jpg','./img/fallback/solar3.jpg',
  './img/fallback/vr2.jpg','./img/fallback/security2.jpg','./img/guide-cutout.webp',
  './img/guide/frame1-present.webp','./img/guide/frame2-talk.webp',
  './img/guide/frame3-smile.webp','./img/guide/frame4-thumbs.webp',
  './img/logos/chatgpt.png','./img/logos/gemini.png','./img/logos/canva.png',
  './img/logos/perplexity.png','./img/logos/copilot.png','./img/logos/claude.png',
  './img/logos/deepseek.png','./img/logos/grok.png','./img/logos/midjourney.png',
  './img/logos/elevenlabs.png','./img/logos/runway.png','./img/logos/suno.png',
  './img/viral/shredded.jpg','./img/viral/handwriting.jpg','./img/viral/arena.jpg',
  './img/viral/tea.jpg','./img/viral/paris.jpg','./img/viral/sf.jpg',
  './img/viral/recording.jpg','./img/viral/skydive.jpg','./img/viral/mouse-lab.jpg',
  './img/viral/my-channel.jpg','./img/viral/ramayana-game.jpg','./img/viral/gpt-live.jpg',
  './img/viral/happywAN.jpg','./img/viral/artificial-film.jpg'];

async function precache() {
  const cache = await caches.open(SHELL);
  // Har file alag: ek bhi 404 ho to baaki cache + install phir bhi hoga
  await Promise.allSettled([...CORE_FILES, ...OPTIONAL_FILES].map(async f => {
    const r = await fetch(f, {cache: 'reload'});
    if (r && r.ok) await cache.put(f, r);
  }));
}

self.addEventListener('install', e => {
  e.waitUntil(precache().then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

/* rk-v84: update banner ka "Update karo" — naya SW turant activate */
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'GET_VERSION' && e.ports && e.ports[0])
    e.ports[0].postMessage({version: VERSION});
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Brand PNG icon banana (192/512/maskable/apple) — red & white editorial */
async function makeIconPng(size, maskable) {
  const c = new OffscreenCanvas(size, size);
  const x = c.getContext('2d');
  x.fillStyle = '#a31621'; x.fillRect(0, 0, size, size);
  if (!maskable) { // halka safed frame, maskable mein full-bleed safe zone
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = Math.max(2, size * 0.02);
    const m = size * 0.07; x.strokeRect(m, m, size - 2 * m, size - 2 * m);
  }
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 ' + Math.round(size * 0.58) + 'px Georgia, "Times New Roman", serif';
  x.fillText('R', size / 2, size * 0.54);
  const blob = await c.convertToBlob({type: 'image/png'});
  return new Response(blob, {headers: {'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400'}});
}
function iconSpec(pathname) {
  if (/icon-192\.png$/.test(pathname)) return [192, false];
  if (/icon-512\.png$/.test(pathname)) return [512, false];
  if (/maskable-192\.png$/.test(pathname)) return [192, true];
  if (/maskable-512\.png$/.test(pathname)) return [512, true];
  if (/apple-touch-icon\.png$/.test(pathname)) return [180, false];
  return null;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Page navigations: network first, fall back to cached shell, then offline page
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req)
      .then(r => { if(r&&r.ok&&new URL(req.url).pathname.endsWith('/')){const cp=r.clone();caches.open(SHELL).then(c=>c.put('./index.html',cp)).catch(()=>{})} return r; })
      .catch(() => caches.match('./index.html').then(m => m || caches.match('./offline.html'))));
    return;
  }

  if (url.origin === self.location.origin) {
    const spec = iconSpec(url.pathname);
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const r = await fetch(req);
        if (r && r.ok) {
          if (r.type === 'basic') { const cp = r.clone(); caches.open(SHELL).then(c => c.put(req, cp)).catch(() => {}); }
          return r;
        }
        if (spec) return makeIconPng(spec[0], spec[1]); // asli PNG live par nahi hai
        return r;
      } catch (err) {
        if (spec) return makeIconPng(spec[0], spec[1]);
        throw err;
      }
    })());
    return;
  }

  // Cross-origin images (feed thumbnails): stale-while-revalidate
  if (req.destination === 'image' && url.protocol === 'https:') {
    e.respondWith(caches.open(RUNTIME).then(async cache => {
      const cached = await cache.match(req);
      const network = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => cached);
      return cached || network;
    }));
    return;
  }
  // Baaki (RSS/API): network only — news live rehni chahiye
});
