/* RozKhabarAI service worker rk-v116 — app shell cache, live news network-first */
const CACHE='rk-v116';
const SHELL=['./','index.html','styles.css','extra.css','app.js','live.js','data.js','icons.js','india.js','world.js','manifest.webmanifest','offline.html','about.html','privacy.html','terms.html','download.html','icons/logo.svg','icons/logo.png','icons/icon-192.png','icons/icon-512.png','fonts/newsreader.woff2','fonts/dmsans.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.endsWith('/live-seed.json')||u.pathname.endsWith('live-seed.json')){
    e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put('live-seed.json',c));return r}).catch(()=>caches.match('live-seed.json')));
    return;
  }
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put('index.html',c));return r}).catch(()=>caches.match('index.html').then(r=>r||caches.match('offline.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>hit)));
});
