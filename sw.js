/* RozKhabarAI service worker rk-v174 — app shell cache, live news network-first */
const CACHE='rk-v174';const PAGES='rk-pages-rk-v174';const PAGE_MAX=60;
async function rkTrimPages(){const x=await caches.open(PAGES);const ks=await x.keys();for(const k of ks.slice(0,Math.max(0,ks.length-PAGE_MAX)))await x.delete(k)}
const SHELL=['index.html','manifest.webmanifest','offline.html','icons/logo.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!==PAGES).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting();if(e.data&&e.data.type==='rk-purge-pages')e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('rk-pages-')).map(k=>caches.delete(k)))))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.endsWith('/live-seed.json')||u.pathname.endsWith('live-seed.json')||u.pathname.endsWith('/archive.json')||u.pathname.endsWith('archive.json')){
    e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(u.pathname.endsWith('archive.json')?'archive.json':'live-seed.json',c))}return r}).catch(()=>caches.match(u.pathname.endsWith('archive.json')?'archive.json':'live-seed.json').then(r=>r||new Response(JSON.stringify({stories:[]}),{status:503,headers:{'Content-Type':'application/json'}}))));
    return;
  }
  if(u.pathname.endsWith('/RozKhabarAI.apk')){
    e.respondWith((async()=>{try{const [a,b]=await Promise.all([fetch('apk-part1.txt',{cache:'no-store'}),fetch('apk-part2.txt',{cache:'no-store'})]);if(!a.ok||!b.ok)throw new Error('apk parts');const b64=((await a.text())+(await b.text())).replace(/\s/g,'');const bin=atob(b64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new Response(bytes,{headers:{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':'attachment; filename="RozKhabarAI.apk"','Content-Length':String(bytes.length)}})}catch(err){return new Response('Download nahi hua, dobara try karo',{status:503})}})());
    return;
  }
  if(e.request.mode==='navigate'){
    const isAppShell=u.pathname==='/'||u.pathname.endsWith('/index.html');const pageKey=u.origin+u.pathname;const hasAuthParam=['code','token','token_hash','access_token','refresh_token','type','error','error_code'].some(k=>u.searchParams.has(k));const rkCacheableRes=r=>r.ok&&!hasAuthParam&&!r.headers.get('set-cookie')&&!/no-store|private/i.test(r.headers.get('cache-control')||'')&&!/cookie|authorization/i.test(r.headers.get('vary')||'');/* S108: personalized/auth response SW cache mein kabhi nahi — Set-Cookie/no-store/private/Vary:Cookie wala jawab sirf usi reader ka hai */const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(rkCacheableRes(r)){const c=r.clone();if(isAppShell){const x=await caches.open(CACHE);await x.put('index.html',c)}else{const x=await caches.open(PAGES);await x.put(pageKey,c);await rkTrimPages()}}return r});const timed=Promise.race([net,new Promise((_,rej)=>setTimeout(()=>rej(new Error('nav-timeout')),3000))]);const rkOffline=()=>caches.match('offline.html').then(r=>r||new Response('<!DOCTYPE html><html lang="hi-Latn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RozKhabarAI offline</title><body style="font-family:sans-serif;padding:24px"><h1>Internet nahi hai</h1><p>Connection aate hi khabar phir load hogi.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}}));e.respondWith(timed.catch(()=>isAppShell?caches.match('index.html').then(r=>r||rkOffline()):caches.open(PAGES).then(x=>x.match(pageKey)).then(r=>r||rkOffline())));
    return;
  }
  const cacheable=/(\/icons\/[^/]+|\/manifest\.webmanifest|\/offline\.html|\.(?:css|js|woff2))$/.test(u.pathname);e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(cacheable&&r.ok&&!r.headers.get('set-cookie')&&!/no-store|private/i.test(r.headers.get('cache-control')||'')){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>hit||new Response('',{status:504}))));
});
