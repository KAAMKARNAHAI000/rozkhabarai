'use strict';
/* RozKhabarAI restart — live layer (rk-v94)
   - Live news: legal publisher RSS only, headline+summary+source link, exact publisher photo first.
   - Auto-refresh: on load (cache 20 min), every 30 min, on tab focus. Hourly cron also checks content.
   - Videos: official video embeds autoplay muted (browser policy: sound needs one tap),
     official Instagram embeds auto-load on snap (Instagram controls its own autoplay/login).
     No creator media is copied or downloaded.
   - Auth: Supabase Google (PKCE) + email/password + email OTP. Publishable key is public client config. */
window.RK_VERSION='rk-v119';
window.RK_LIVE={updated:0,loading:false,ok:false};
const RK_SUPA='https://leoxvejoigcncoonhwhh.supabase.co';
const RK_KEY='sb_publishable_iQc3kaSnez4Lul872qthVQ_4CXqUt19';

/* ---------- feeds: [name, url, category, india] ---------- */
const RK_FEEDS=[
 ['PIB','https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3','India',1],
 ['The Hindu','https://www.thehindu.com/news/national/feeder/default.rss','India',1],
 ['Indian Express','https://indianexpress.com/section/india/feed/','India',1],
 ['NDTV','https://feeds.feedburner.com/ndtvnews-india-news','India',1],
 ['Hindustan Times','https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml','India',1],
 ['Times of India','https://timesofindia.indiatimes.com/rssfeeds/296589292.cms','India',1],
 ['Scroll','https://feeds.feedburner.com/ScrollinArticles.rss','India',1],
 ['BBC India','https://feeds.bbci.co.uk/news/world/asia/india/rss.xml','India',1],
 ['India Today','https://www.indiatoday.in/rss/home','India',1],
 ['News18','https://www.news18.com/rss/india.xml','India',1],
 ['Times of India Top','https://timesofindia.indiatimes.com/rssfeedstopstories.cms','India',1],
 ['DNA India','https://www.dnaindia.com/feeds/india.xml','India',1],
 ['France 24','https://www.france24.com/en/rss','World',0],
 ['Indian Express Politics','https://indianexpress.com/section/political-pulse/feed/','Politics',1],
 ['The Print','https://theprint.in/feed/','Politics',1],
 ['Mint','https://www.livemint.com/rss/news','Business',1],
 ['Economic Times','https://economictimes.indiatimes.com/rssfeedstopstories.cms','Business',1],
 ['The Hindu Business','https://www.thehindu.com/business/feeder/default.rss','Business',1],
 ['BBC Business','https://feeds.bbci.co.uk/news/business/rss.xml','Business',0],
 ['BBC World','https://feeds.bbci.co.uk/news/world/rss.xml','World',0],
 ['Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml','World',0],
 ['The Guardian','https://www.theguardian.com/world/rss','World',0],
 ['BBC Science','https://feeds.bbci.co.uk/news/science_and_environment/rss.xml','Science',0],
 ['NASA','https://www.nasa.gov/news-release/feed/','Science',0],
 ['ScienceDaily','https://www.sciencedaily.com/rss/top/science.xml','Science',0],
 ['Bollywood Hungama','https://www.bollywoodhungama.com/feed/','Entertainment',1],
 ['Pinkvilla','https://www.pinkvilla.com/feed','Entertainment',1],
 ['Variety','https://variety.com/feed/','Entertainment',0],
 ['ESPNcricinfo','https://www.espncricinfo.com/rss/content/story/feeds/0.xml','Sports',1],
 ['Sportstar','https://sportstar.thehindu.com/feeder/default.rss','Sports',1],
 ['BBC Sport','https://feeds.bbci.co.uk/sport/rss.xml','Sports',0],
 /* AI only -> AI News & Tools > AI Global News */
 ['OpenAI','https://openai.com/news/rss.xml','AI',0],
 ['Google AI','https://blog.google/technology/ai/rss/','AI',0],
 ['DeepMind','https://deepmind.google/blog/rss.xml','AI',0],
 ['Hugging Face','https://huggingface.co/blog/feed.xml','AI',0],
 ['MIT Tech Review','https://www.technologyreview.com/topic/artificial-intelligence/feed/','AI',0],
 ['The Verge AI','https://www.theverge.com/rss/ai-artificial-intelligence/index.xml','AI',0],
 ['Ars Technica AI','https://arstechnica.com/ai/feed/','AI',0],
 ['Microsoft AI','https://blogs.microsoft.com/feed/','AI',0],
 ['Analytics India','https://analyticsindiamag.com/feed/','AI',1],
 ['Inc42','https://inc42.com/feed/','AI',1],
 ['YourStory','https://yourstory.com/feed','AI',1]
];
const RK_AI_RE=/\b(ai|artificial intelligence|chatgpt|gemini|claude|openai|llm|gpt|machine learning|deepmind|anthropic|nvidia|chatbot)\b/i;
const RK_INDIA_RE=/\b(india|indian|delhi|mumbai|modi|bengaluru|bangalore|hyderabad|chennai|kolkata|pune|isro|rupee|nifty|sensex|ipl|cricket team india)\b/i;

function rkStrip(html){const d=document.createElement('div');d.innerHTML=String(html||'');return (d.textContent||'').replace(/\s+/g,' ').trim()}
function rkHash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)}
function rkNormImg(u){ /* rk-v119: ESPN feed photo http:// hoti hai, https-only filter use phenk deta tha */
  let x=String(u||'').replace(/&amp;/g,'&').trim();if(!x)return '';
  if(x.startsWith('//'))x='https:'+x;if(/^http:\/\//i.test(x))x='https://'+x.slice(7);
  if(!/^https:\/\//i.test(x))return '';
  if(/favicon|sprite|placeholder|generic|default[-_]?image|fallback|1x1|pixel|c\.ndtvimg\.com|theme\/images\/og-image/i.test(x))return '';
  return x;
}
function rkImg(item){
  const enc=item.enclosure||{};
  const cands=[item.thumbnail,enc.link,enc.thumbnail,
    ...(Array.isArray(enc.media)?enc.media.flatMap(m=>[m&&m.link,m&&m.thumbnail]):[])];
  for(const c of cands){const n=rkNormImg(c);if(n)return n}
  const html=String(item.description||'')+' '+String(item.content||'');
  for(const m of html.matchAll(/<img[^>]+(?:data-src|data-original|src)=["']([^"']+)["']/gi)){const n=rkNormImg(m[1]);if(n)return n}
  return '';
}
/* rk-v118 image load: resized exact publisher photo (weserv) -> original -> chhota proxy -> branded placeholder.
   Original photos 1-2.5MB tak hoti thi, phone par load hi nahi hoti thi. Photo wahi publisher wali, sirf size chhota. */
window.rkProxy=function(u,w){return 'https://images.weserv.nl/?url='+encodeURIComponent(String(u||'').replace(/^https:\/\//,''))+'&w='+(w||800)+'&q=75&output=jpg'};
window.rkImgFail=function(img){
  const orig=img.dataset.orig||'';
  const step=Number(img.dataset.step||0);
  img.dataset.t=String(Date.now());
  if(orig&&step<1){img.dataset.step='1';img.src=orig;return}
  if(orig&&step<2){img.dataset.step='2';img.src=window.rkProxy(orig,480);return}
  const ph=document.createElement('span');
  ph.className=(img.className||'thumb')+' noPhoto';ph.setAttribute('role','img');ph.setAttribute('aria-label','RozKhabarAI');
  ph.innerHTML='<i class="noPhotoMark">R</i><b>RozKhabar<span>AI</span></b><small>'+(img.dataset.cat||'News')+'</small>';
  img.replaceWith(ph);
};
/* atki hui image watchdog: 9s me load na ho to agla fallback try karo, blank kabhi nahi */
setInterval(function(){
  document.querySelectorAll('img.rkPhoto').forEach(function(img){
    if(img.complete&&img.naturalWidth>0)return;
    const t=Number(img.dataset.t||0);
    if(!t){img.dataset.t=String(Date.now());return}
    if(Date.now()-t>9000&&img.getBoundingClientRect().top<innerHeight*2)window.rkImgFail(img);
  });
},3000);
async function rkFetchFeed(feed){
  const [name,url,cat,india]=feed;
  const tries=[
    'https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),
    'https://api.allorigins.win/raw?url='+encodeURIComponent(url)
  ];
  for(const t of tries){
    try{
      const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),12000);
      const r=await fetch(t,{signal:ctl.signal});clearTimeout(to);
      if(!r.ok)continue;
      if(t.includes('rss2json')){
        const j=await r.json();
        if(j.status!=='ok'||!Array.isArray(j.items))continue;
        return j.items.slice(0,14).map(it=>({title:rkStrip(it.title),link:it.link,desc:[rkStrip(it.description),rkStrip(it.content)].sort((a,b)=>b.length-a.length)[0]||'',date:it.pubDate,img:rkImg(it),name,cat,india}));
      }
      const txt=await r.text();
      const doc=new DOMParser().parseFromString(txt,'text/xml');
      const items=[...doc.querySelectorAll('item,entry')].slice(0,14);
      if(!items.length)continue;
      return items.map(it=>{
        const g=s=>it.querySelector(s)?.textContent||'';
        const link=g('link')||it.querySelector('link')?.getAttribute('href')||'';
        const desc=[g('description'),g('summary'),g('content')].sort((a,b)=>String(b).length-String(a).length)[0]||'';
        const media=it.getElementsByTagName('media:content')[0]?.getAttribute('url')||it.getElementsByTagName('media:thumbnail')[0]?.getAttribute('url')||it.querySelector('enclosure')?.getAttribute('url')||'';
        return {title:rkStrip(g('title')),link,desc:rkStrip(desc),date:g('pubDate')||g('published')||g('updated'),img:rkImg({thumbnail:media,description:desc}),name,cat,india};
      });
    }catch(e){/* next proxy */}
  }
  return [];
}
function rkParseDate(v){let x=String(v||'').trim();if(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(x))x=x.replace(' ','T')+'Z';return new Date(x)} /* rss2json time UTC hota hai, bina Z phone use IST samajhkar 5.5 ghante purana dikhata tha */
function rkToStory(it){
  const title=it.title;if(!title||!it.link)return null;
  const d=rkParseDate(it.date);if(isNaN(d))return null;const when=d;
  if(Date.now()-when.getTime()>1000*60*60*24*21||when.getTime()-Date.now()>15*60e3)return null; /* stale out */
  let cat=it.cat;
  const aiHit=RK_AI_RE.test(title+' '+it.desc);
  if(cat!=='AI'&&aiHit&&/\b(ai|chatgpt|gemini|claude|openai|artificial intelligence)\b/i.test(title))cat='AI'; /* AI news only in AI tab */
  if(cat==='AI'&&!aiHit&&['Inc42','YourStory','Microsoft AI'].includes(it.name))return null;
  const summary=(it.desc||title).replace(/\s+/g,' ').slice(0,1400); const sents=summary.split(/(?<=[.!?।])\s+/).filter(x=>x.length>25);
  const india=(cat==='India'||cat==='Politics')?!!it.india||RK_INDIA_RE.test(title):RK_INDIA_RE.test(title);
  return {
    id:'live-'+rkHash(it.link),cat,india:cat==='AI'?india:india,
    date:when.toISOString(),title,summary,
    facts:(sents.length?sents.slice(0,8):[summary]),
    unknown:'Details may still be developing. Anything not confirmed by the publisher stays unconfirmed here.',
    why:'This is among the latest reports from '+it.name+'. Checking the original source shows what is confirmed and what is still changing.',
    detail:summary,more:[],
    sources:[[it.name,it.link]],credit:it.name,imageUrl:it.link,imgUrl:it.img||'',
    illustrative:false,alt:title,tags:(title+' '+cat+' '+(india?'india':'')).toLowerCase(),live:true,ts:when.getTime()
  };
}
async function rkLoadLive(force){
  if(window.RK_LIVE.loading)return;
  try{
    const cache=JSON.parse(localStorage.getItem('rk-live-cache-v119')||'null');
    if(cache&&cache.stories&&cache.stories.length>10){
      rkApplyLive(cache.stories,cache.at);
      const freshest=Math.max(...cache.stories.map(x=>x.ts||0));if(!force&&Date.now()-cache.at<5*60*1000&&Date.now()-freshest<45*60*1000)return;
    }
  }catch(e){}
  window.RK_LIVE.loading=true;
  try{
    const batches=await Promise.allSettled(RK_FEEDS.map(rkFetchFeed));
    let items=[];batches.forEach(b=>{if(b.status==='fulfilled')items=items.concat(b.value)});
    const seen=new Map();
    items.map(rkToStory).filter(Boolean).forEach(s=>{
      const k=s.title.toLowerCase().replace(/[^a-z0-9 ]/g,'').split(' ').slice(0,8).join(' ');
      const old=seen.get(k);
      if(!old){seen.set(k,s)}
      else{ /* same story, more sources — unique facts merge, credit ke saath */
        if(!old.sources.some(x=>x[0]===s.sources[0][0]))old.sources.push(s.sources[0]);
        if(!old.imgUrl&&s.imgUrl){old.imgUrl=s.imgUrl} old.india=old.india||s.india;
        old.more=old.more||[];
        if(s.summary.length>old.summary.length&&old.summary.length<220){old.more.push(old.sources[0][0]+' ke mutabik: '+old.summary);old.summary=s.summary;old.detail=s.summary}
        else if(s.summary.length>60&&!old.summary.includes(s.summary.slice(0,50)))old.more.push(s.sources[0][0]+' ke mutabik: '+s.summary);
        old.more=[...new Set(old.more)].slice(0,4);
        if(s.ts>old.ts){old.ts=s.ts;old.date=s.date}
      }
    });
    let list=[...seen.values()].sort((a,b)=>b.ts-a.ts);
    /* keep a healthy mix: cap per category, India + AI guaranteed */
    const cap={};const picked=[];
    for(const s of list){cap[s.cat]=(cap[s.cat]||0)+1;if(cap[s.cat]<=46)picked.push(s)}
    list=picked.slice(0,260);
    if(list.length>=12){
      try{localStorage.setItem('rk-live-cache-v119',JSON.stringify({at:Date.now(),stories:list}))}catch(e){}
      rkApplyLive(list,Date.now());
    }
  }catch(e){/* archive fallback stays */}
  window.RK_LIVE.loading=false;
}
function rkApplyLive(list,at){
  const archive=stories.filter(s=>!s.live);
  const previous=stories.filter(s=>s.live); /* purani khabar refresh par gayab nahi hogi */
  /* rk-v107: seed ki enriched detail live refresh par gayab na ho */
  const rich=new Map();stories.forEach(s=>{if(s.live&&((s.more||[]).length||s.imgUrl))rich.set(s.id,s)});
  list.forEach(s=>{const old=rich.get(s.id);if(old){if(!s.imgUrl&&old.imgUrl)s.imgUrl=old.imgUrl;s.more=[...new Set([...(s.more||[]),...old.more])].slice(0,9);if((old.summary||'').length>(s.summary||'').length){s.summary=old.summary;s.detail=old.detail}}});
  stories.length=0;
  list.forEach(s=>{if(s.live){s.india=(s.cat==='India'||s.cat==='Politics')?!!s.india||RK_INDIA_RE.test(s.title):RK_INDIA_RE.test(s.title);s.illustrative=false;if(s.imgUrl&&/generic|default[-_]?image|placeholder|fallback|c\.ndtvimg\.com|theme\/images\/og-image/i.test(s.imgUrl))s.imgUrl=''}});
  /* one photo, one story: repeated image across unrelated stories -> later ones get no photo */
  const seenImg=new Set();
  list.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).forEach(s=>{if(!s.imgUrl)return;const k=s.imgUrl.split('?')[0].toLowerCase();if(seenImg.has(k))s.imgUrl='';else seenImg.add(k)});
  /* News mix: India pehle, phir foreign, phir 2 India / 1 foreign — foreign upar hi dikhe,
     India highlight bana rahe. AI khabar News mein nahi, sirf AI tab ke liye aakhir mein. */
  const byFresh=(a,b)=>((b.ts||0)-(a.ts||0))||((b.imgUrl?1:0)-(a.imgUrl?1:0)); /* latest pehle, photo sirf tie-break */
  const indiaQ=list.filter(s=>s.cat!=='AI'&&s.india).sort(byFresh);
  const foreignQ=list.filter(s=>s.cat!=='AI'&&!s.india).sort(byFresh);
  const aiQ=list.filter(s=>s.cat==='AI').sort(byFresh);
  /* Prince rule: last 1 hour ki khabar sabse upar, freshest first.
     Uske baad India/foreign mix. AI sirf AI tab. */
  const nowTs=Date.now();
  const lastHour=list.filter(s=>s.cat!=='AI'&&nowTs-(s.ts||0)<60*60*1000).sort(byFresh);
  const lastIds=new Set(lastHour.map(s=>s.id));
  const indiaRest=indiaQ.filter(s=>!lastIds.has(s.id));
  const foreignRest=foreignQ.filter(s=>!lastIds.has(s.id));
  const ordered=[...lastHour];let ii=0,fi=0,first=true;
  while(ii<indiaRest.length||fi<foreignRest.length){
    const takeIndia=first?1:2;first=false;
    for(let n=0;n<takeIndia&&ii<indiaRest.length;n++)ordered.push(indiaRest[ii++]);
    if(fi<foreignRest.length)ordered.push(foreignRest[fi++]);
    if(ii>=indiaRest.length)while(fi<foreignRest.length)ordered.push(foreignRest[fi++]);
  }
  aiQ.forEach(s=>ordered.push(s));
  ordered.forEach(s=>stories.push(s));
  /* stable feed: nayi khabar upar, pichhli khabar usi order mein neeche (archive), search mein bhi milegi */
  const have=new Set(stories.map(x=>x.id));
  previous.forEach(s=>{if(!have.has(s.id)&&Date.now()-(s.ts||0)<=7*24*3600e3){s.archive=true;stories.push(s);have.add(s.id)}});
  if(stories.length>950)stories.length=950;
  archive.forEach(s=>{if(!stories.some(x=>x.id===s.id))stories.push(s)});
  window.RK_LIVE.updated=at;window.RK_LIVE.ok=true;
  if(typeof render==='function'&&!['videos','auth','welcome','setup'].includes(page))render(true);
  const el=document.getElementById('rk-live-at');
  if(el)el.textContent=rkLiveLabel();
}
function rkLiveLabel(){
  if(!window.RK_LIVE.updated)return 'Live · updating…';
  const d=new Date(window.RK_LIVE.updated);
  return 'Live · updated '+d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST';
}
window.rkRefresh=()=>{rkLoadSeed();rkLoadLive(true);if(typeof toast==='function')toast('Fresh news la raha hoon…')};
setInterval(()=>{rkLoadSeed();rkLoadLive(false)},5*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){rkLoadSeed();rkLoadLive(false)}});

/* ---------- videos ---------- */
window.RK_SHORTS=[
 {id:'dsZYoxcd_zQ',creator:'OpenAI',title:'Lay down your own greatest hits with ChatGPT Voice'},
 {id:'5QSvEFeWSXc',creator:'OpenAI',title:'Plan your next group trip with ChatGPT'},
 {id:'Ky6YeISP5KY',creator:'AI',title:'AI video'}
];
window.RK_IG=[
 {code:'DXcOp8-iFyZ',creator:'Ankit Arora',handle:'@ai_ankitarora',title:'AI image model ke kamaal use-cases',cat:'AI Tools'},
 {code:'DhCMNpUg8_v',creator:'Nandini Shukla',handle:'@techwithnandini.ai',title:'ChatGPT voice se computer control demo',cat:'ChatGPT'},
 {code:'Dg0oqHiT4JQ',creator:'Vaibhav Sisinty',handle:'@vaibhavsisinty',title:'Naye AI model ke 6 use-cases',cat:'ChatGPT'},
 {code:'DS4nynUjxfb',creator:'SWITCH',handle:'@zeeswitch',title:'Top 10 Trending AI Tools in India',cat:'AI Tools'},
 {code:'DWq1EoYgFJg',creator:'Beebom',handle:'@beebomco',title:'AI video India rollout',cat:'AI Video'},
 {code:'DUayeEsDKby',creator:'Tejas Patil',handle:'@elementec',title:'Gemini vs ChatGPT — live comparison',cat:'Comparison'},
 {code:'DbA9ustz3MM',creator:'Pari Jain',handle:'@officialparijain',title:'Creators ke liye free AI tools',cat:'AI Tools'},
 {code:'DLO2d6-S7Uw',creator:'The Better India',handle:'@thebetterindia',title:'Student ka AI Sign Language tool',cat:'India AI'},
 {code:'Df7MhLbgXW7',creator:'Nishant Chahar',handle:'@nishantchahar.ai',title:'AI video editing workflow',cat:'Claude'},
 {code:'DMQHrhxvasR',creator:'AevyTV',handle:'@aevytvdaily',title:'AI Agent samjhaya gaya',cat:'AI Agents'},
 {code:'Dclhu7Usd8X',creator:'Isabella',handle:'@isabellagerli',title:'Gemini Notebook tutorial',cat:'Gemini'},
 {code:'DhGP5uSpI67',creator:'OpenAI',handle:'@openai',title:'Live Video in ChatGPT',cat:'ChatGPT',ad:true},
 {code:'DLohwAUJ5ho',creator:'Google India',handle:'@googleindia',title:'Gemini India',cat:'Gemini',ad:true}
];
/* fresh videos from official channels (legal, embed only) */
const RK_YT_CHANNELS=[
 ['OpenAI','UCXZCJLdBC09xxGZ6gcdrc6A'],['Google DeepMind','UCP7jMXSY2xbc3KCAE0MHQ-A'],
 ['Google','UCK8sQmJBp8GCxrOtXWBpyEA'],['Microsoft','UCFtEEv80fQVKkD4h1PF-Xqw']
];
async function rkLoadShorts(){
  try{
    const cache=JSON.parse(localStorage.getItem('rk-shorts-v94')||'null');
    if(cache&&cache.list&&cache.list.length){window.RK_SHORTS=cache.list;if(Date.now()-cache.at<60*60*1000)return}
  }catch(e){}
  let found=[];
  for(const [name,ch] of RK_YT_CHANNELS){
    try{
      const r=await fetch('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent('https://www.youtube.com/feeds/videos.xml?channel_id='+ch));
      const j=await r.json();if(j.status!=='ok')continue;
      (j.items||[]).forEach(it=>{
        const m=String(it.link||'').match(/shorts\/([A-Za-z0-9_-]{6,})/);
        if(m)found.push({id:m[1],creator:name,title:rkStrip(it.title),date:it.pubDate,channelUrl:'https://www.youtube.com/channel/'+ch});
      });
    }catch(e){}
  }
  if(found.length>=3){
    found=found.filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i).slice(0,24);
    window.RK_SHORTS=found;
    try{localStorage.setItem('rk-shorts-v94',JSON.stringify({at:Date.now(),list:found}))}catch(e){}
    /* fresh list applies next time Videos opens — never rebuild the playing video */
  }
}

/* ---------- Supabase auth (real) ---------- */
function rkSession(){try{return JSON.parse(localStorage.getItem('rk-session-v94')||'null')}catch(e){return null}}
function rkSaveSession(s){try{s?localStorage.setItem('rk-session-v94',JSON.stringify(s)):localStorage.removeItem('rk-session-v94')}catch(e){}}
async function rkRefreshSession(){
  const s=rkSession();if(!s||!s.refresh_token)return false;
  try{const r=await fetch(RK_SUPA+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'apikey':RK_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
  const j=await r.json().catch(()=>null);
  if(r.ok&&j&&j.access_token){rkSaveSession(j);return true}}catch(e){}
  return false;
}
async function rkAuthFetch(path,opts,retried){
  opts=opts||{};opts.headers=Object.assign({'apikey':RK_KEY,'Content-Type':'application/json'},opts.headers||{});
  const s=rkSession();if(s&&s.access_token)opts.headers.Authorization='Bearer '+s.access_token;
  const r=await fetch(RK_SUPA+path,opts);
  let j=null;try{j=await r.json()}catch(e){}
  if(r.status===401&&!retried&&s&&s.refresh_token&&await rkRefreshSession())return rkAuthFetch(path,opts,true);
  return {ok:r.ok,status:r.status,j};
}
window.rkSyncProfile=async function(){
  const s=rkSession();if(!s||!state.user||!state.user.uid)return;
  try{await rkAuthFetch('/rest/v1/profiles?id=eq.'+state.user.uid,{method:'PATCH',headers:{'Prefer':'return=minimal'},
    body:JSON.stringify({display_name:(state.user.name||'').slice(0,60),bio:(state.user.bio||'').slice(0,160)})})}catch(e){}
};
window.rkPostComment=async function(storyKey,text){
  const s=rkSession();if(!s||!state.user||!state.user.uid||!state.user.handle)return {ok:false,msg:'Sign in + username claim ke baad comment server par jayega.'};
  const r=await rkAuthFetch('/rest/v1/comments',{method:'POST',headers:{'Prefer':'return=representation'},
    body:JSON.stringify({user_id:state.user.uid,article_key:String(storyKey),body:String(text).slice(0,500)})});
  return r.ok?{ok:true,row:Array.isArray(r.j)?r.j[0]:null}:{ok:false,msg:'Comment server par nahi gaya, is device par save hai.'};
};
window.rkLoadComments=async function(storyKey){
  try{const r=await rkAuthFetch('/rest/v1/comments?article_key=eq.'+encodeURIComponent(storyKey)+'&status=eq.visible&select=id,user_id,body,created_at&order=created_at.desc&limit=50');
  if(Array.isArray(r.j))return r.j}catch(e){}
  return [];
};
function rkAuthError(j,fallback){
  const m=(j&&(j.msg||j.message||j.error_description||j.error))||'';
  if(/invalid login|invalid credentials/i.test(m))return 'Email ya password galat hai.';
  if(/already registered|already exists/i.test(m))return 'Ye email pehle se registered hai. Sign in karo.';
  if(/email not confirmed/i.test(m))return 'Pehle email confirm karo — inbox mein link gaya hai.';
  if(/rate|too many/i.test(m))return 'Bahut zyada try ho gaya. Thodi der baad try karo.';
  if(/password/i.test(m))return 'Password kam se kam 8 characters ka rakho.';
  return fallback||'Kuch gadbad ho gayi. Dobara try karo.';
}
async function rkAfterLogin(session){
  if(!session||!session.access_token)return false;
  rkSaveSession(session);
  const me=await rkAuthFetch('/auth/v1/user');
  const user=me.j||session.user||{};
  const meta=user.user_metadata||{};
  let handle='',name=meta.full_name||meta.name||(user.email||'Reader').split('@')[0];
  try{
    const p=await rkAuthFetch('/rest/v1/profiles?id=eq.'+user.id+'&select=username,display_name,bio,avatar_url');
    if(Array.isArray(p.j)&&p.j[0]){handle=p.j[0].username||'';name=p.j[0].display_name||name;var rkBio=p.j[0].bio||'';var rkAvatar=p.j[0].avatar_url||''}
  }catch(e){}
  state.user={name,handle:handle||'',bio:(typeof rkBio!=='undefined'?rkBio:''),photo:(typeof rkAvatar!=='undefined'&&rkAvatar)||meta.avatar_url||'',email:user.email||'',uid:user.id};
  state.logged=true;state.onboarded=true;persist();
  rkSyncLibrary();
  if(!handle){go('setup');toast('Ek unique username choose karo')}
  else{go(backAuth||'profile');backAuth='';toast('Welcome, '+name+' 👋')}
  return true;
}
window.rkGoogle=async function(){
  try{
    const verifier=[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
    const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    sessionStorage.setItem('rk-pkce',verifier);
    const redirect=location.origin+location.pathname;
    location.href=RK_SUPA+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(redirect)+'&code_challenge='+challenge+'&code_challenge_method=s256';
  }catch(e){toast('Google login shuru nahi ho paya. Dobara try karo.')}
};
window.rkEmailAuth=async function(email,password,signup){
  const r=await rkAuthFetch(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',
    {method:'POST',body:JSON.stringify({email,password})});
  if(r.ok&&r.j&&r.j.access_token)return rkAfterLogin(r.j);
  if(r.ok&&signup){toast('Email confirm karo — inbox mein link bheja hai 📩');go('auth');return}
  toast(rkAuthError(r.j));
};
window.rkOtpSend=async function(email){
  const r=await rkAuthFetch('/auth/v1/otp',{method:'POST',body:JSON.stringify({email,create_user:true})});
  if(r.ok){sessionStorage.setItem('rk-otp-email',email);toast('Code email par bheja hai 📩');go('auth/verify')}
  else toast(rkAuthError(r.j,'Code nahi gaya. Dobara try karo.'));
};
window.rkOtpVerify=async function(code){
  const email=sessionStorage.getItem('rk-otp-email')||'';
  const r=await rkAuthFetch('/auth/v1/verify',{method:'POST',body:JSON.stringify({type:'email',email,token:code})});
  if(r.ok&&r.j&&r.j.access_token)return rkAfterLogin(r.j);
  toast('Code galat ya expire ho gaya. Naya code mangao.');
};
window.rkClaimUsername=async function(handle){
  const r=await rkAuthFetch('/rest/v1/rpc/claim_username',{method:'POST',body:JSON.stringify({p_username:handle})});
  if(r.ok)return {ok:true};
  const m=JSON.stringify(r.j||'');
  if(/taken|already|unique/i.test(m))return {ok:false,msg:'Ye username already used hai. Dusra choose karo.'};
  if(/reserved/i.test(m))return {ok:false,msg:'Ye username reserved hai.'};
  if(/login/i.test(m))return {ok:false,msg:'Pehle sign in karo, phir username claim hoga.'};
  return {ok:false,msg:'Username abhi claim nahi ho paya. Dobara try karo.'};
};
window.rkLogout=async function(){
  try{await rkAuthFetch('/auth/v1/logout',{method:'POST'})}catch(e){}
  rkSaveSession(null);state.logged=false;persist();go('news',true);toast('Log out ho gaya');
};
/* save/like sync to server when logged in (local always works first) */
window.rkSyncItem=async function(kind,key,title,url,on){
  const s=rkSession();if(!s||!state.user||!state.user.uid)return;
  try{
    if(on)await rkAuthFetch('/rest/v1/saved_items',{method:'POST',headers:{'Prefer':'resolution=merge-duplicates'},
      body:JSON.stringify({user_id:state.user.uid,item_type:kind,item_key:key,title:title||'',url:url||''})});
    else await rkAuthFetch('/rest/v1/saved_items?user_id=eq.'+state.user.uid+'&item_type=eq.'+kind+'&item_key=eq.'+encodeURIComponent(key),{method:'DELETE'});
  }catch(e){/* local copy is the source of truth on this device */}
};
async function rkSyncLibrary(){
  const s=rkSession();if(!s||!state.user||!state.user.uid)return;
  try{
    const r=await rkAuthFetch('/rest/v1/saved_items?user_id=eq.'+state.user.uid+'&select=item_type,item_key,title,url');
    if(Array.isArray(r.j))r.j.forEach(row=>{
      if(row.item_type==='article'&&row.item_key.startsWith('like:')){const k=row.item_key.slice(5);if(!state.liked.includes(k))state.liked.unshift(k)}
      else if(row.item_type==='article'&&!state.saved.includes(row.item_key))state.saved.unshift(row.item_key);
      if(row.item_type==='video'&&row.item_key.startsWith('like:')){const k=row.item_key.slice(5);if(!state.likedVideos.includes(k))state.likedVideos.unshift(k)}
      else if(row.item_type==='video'&&!state.savedVideos.includes(row.item_key))state.savedVideos.unshift(row.item_key);
      if(row.item_type==='ai_tool'&&!state.follow.includes(row.item_key))state.follow.unshift(row.item_key);
    });
    persist();
  }catch(e){}
}
/* return from Google / email link */
async function rkHandleReturn(){
  const q=new URLSearchParams(location.search);
  const code=q.get('code');
  if(code){
    const verifier=sessionStorage.getItem('rk-pkce')||'';
    history.replaceState({},'',location.pathname+location.hash);
    const r=await rkAuthFetch('/auth/v1/token?grant_type=pkce',{method:'POST',body:JSON.stringify({auth_code:code,code_verifier:verifier})});
    if(r.ok&&r.j&&r.j.access_token){await rkAfterLogin(r.j);return}
    toast('Google login pura nahi ho paya. Dobara try karo.');return;
  }
  if(location.hash.includes('access_token=')){
    const h=new URLSearchParams(location.hash.slice(1));
    const session={access_token:h.get('access_token'),refresh_token:h.get('refresh_token')};
    history.replaceState({},'',location.pathname);
    if(session.access_token)await rkAfterLogin(session);
  }
}
async function rkLoadSeed(){
  try{
    const r=await fetch('live-seed.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;
    const j=await r.json();
    if(j&&j.stories&&j.stories.length>10){
      const seedFresh=Math.max(...j.stories.map(x=>x.ts||0));
      const curFresh=Math.max(0,...stories.filter(x=>x.live).map(x=>x.ts||0));
      if(j.at>=window.RK_LIVE.updated||seedFresh>curFresh)rkApplyLive(j.stories,j.at||Date.now());
    }
  }catch(e){}
}
window.addEventListener('load',async()=>{await rkLoadSeed();rkLoadLive(false);rkLoadShorts();await rkHandleReturn();
  const s=rkSession();if(s&&s.access_token&&state.logged&&state.user&&state.user.uid){rkSyncLibrary()}});

/* ---------- rk-v104 language translation + quick summary + narrator ---------- */
const RK_LANG_CODE={'English':'en','हिन्दी':'hi','Hinglish':'hi-Latn','தமிழ்':'ta','తెలుగు':'te','বাংলা':'bn','मराठी':'mr','ಕನ್ನಡ':'kn','മലയാളം':'ml','ગુજરાતી':'gu','ਪੰਜਾਬੀ':'pa'};
const RK_TTS_LANG={en:'en-IN',hi:'hi-IN','hi-Latn':'hi-IN',ta:'ta-IN',te:'te-IN',bn:'bn-IN',mr:'mr-IN',kn:'kn-IN',ml:'ml-IN',gu:'gu-IN',pa:'pa-IN'};
const RK_UI={
 en:{quick:'Quick whole summary',full:'Full story',listen:'Listen',pause:'Pause',stop:'Stop',note:'Same news, selected language. Publisher summary only — full report original source par hai.',playing:'Sunaya ja raha hai…',paused:'Ruka hua hai',done:'Khatam',translating:'Language badal raha hai…',voice:'Voice choose karo',preview:'Voice suno',resume:'Continue',tone:'Tone',failed:'Translation abhi nahi ho paya, original language dikha raha hoon.'},
 hi:{quick:'पूरी खबर का क्विक सारांश',full:'पूरी खबर',listen:'सुनें',pause:'रोकें',stop:'बंद करें',note:'वही खबर, चुनी हुई भाषा में। केवल प्रकाशक का सारांश — पूरी रिपोर्ट मूल स्रोत पर है।',playing:'सुनाया जा रहा है…',paused:'रुका हुआ है',done:'समाप्त',translating:'भाषा बदली जा रही है…',voice:'आवाज़ चुनें',preview:'आवाज़ सुनें',resume:'जारी रखें',tone:'भाव',failed:'अनुवाद अभी नहीं हो पाया, मूल भाषा दिखा रहे हैं।'},
 'hi-Latn':{quick:'Poori khabar ka quick summary',full:'Poori khabar',listen:'Suno',pause:'Roko',stop:'Band karo',note:'Wahi khabar, selected language mein. Publisher summary only — poori report original source par hai.',playing:'Sunaya ja raha hai…',paused:'Ruka hua hai',done:'Khatam',translating:'Language badal raha hai…',voice:'Voice choose karo',preview:'Voice suno',resume:'Continue',tone:'Tone',failed:'Translation abhi nahi ho paya, original dikha raha hoon.'},
 ta:{quick:'முழு செய்தியின் சுருக்கம்',full:'முழு செய்தி',listen:'கேளுங்கள்',pause:'நிறுத்து',stop:'முடி',note:'அதே செய்தி, தேர்ந்த மொழியில். முழு அறிக்கை மூலத்தில் உள்ளது.',playing:'ஒலிக்கிறது…',paused:'நிறுத்தப்பட்டது',done:'முடிந்தது',translating:'மொழி மாற்றப்படுகிறது…',failed:'மொழிபெயர்ப்பு முடியவில்லை.'},
 te:{quick:'పూర్తి వార్త సారాంశం',full:'పూర్తి వార్త',listen:'వినండి',pause:'ఆపండి',stop:'ముగించండి',note:'అదే వార్త, ఎంచుకున్న భాషలో. పూర్తి నివేదిక మూలంలో ఉంది.',playing:'వినిపిస్తోంది…',paused:'ఆగింది',done:'పూర్తయింది',translating:'భాష మారుతోంది…',failed:'అనువాదం కుదరలేదు.'},
 bn:{quick:'পুরো খবরের সারাংশ',full:'পুরো খবর',listen:'শুনুন',pause:'থামান',stop:'বন্ধ',note:'একই খবর, বেছে নেওয়া ভাষায়। পুরো রিপোর্ট মূল সূত্রে আছে।',playing:'শোনানো হচ্ছে…',paused:'থেমে আছে',done:'শেষ',translating:'ভাষা বদলানো হচ্ছে…',failed:'অনুবাদ হয়নি।'},
 mr:{quick:'संपूर्ण बातमीचा सारांश',full:'संपूर्ण बातमी',listen:'ऐका',pause:'थांबवा',stop:'बंद',note:'तीच बातमी, निवडलेल्या भाषेत. पूर्ण अहवाल मूळ स्रोतावर आहे.',playing:'ऐकवले जात आहे…',paused:'थांबले आहे',done:'समाप्त',translating:'भाषा बदलत आहे…',failed:'भाषांतर झाले नाही.'},
 kn:{quick:'ಪೂರ್ಣ ಸುದ್ದಿ ಸಾರಾಂಶ',full:'ಪೂರ್ಣ ಸುದ್ದಿ',listen:'ಕೇಳಿ',pause:'ನಿಲ್ಲಿಸಿ',stop:'ಮುಚ್ಚಿ',note:'ಅದೇ ಸುದ್ದಿ, ಆಯ್ಕೆ ಮಾಡಿದ ಭಾಷೆಯಲ್ಲಿ. ಪೂರ್ಣ ವರದಿ ಮೂಲದಲ್ಲಿದೆ.',playing:'ಕೇಳಿಸುತ್ತಿದೆ…',paused:'ನಿಂತಿದೆ',done:'ಮುಗಿದಿದೆ',translating:'ಭಾಷೆ ಬದಲಾಗುತ್ತಿದೆ…',failed:'ಅನುವಾದ ಆಗಲಿಲ್ಲ.'},
 ml:{quick:'മുഴുവൻ വാർത്തയുടെ സംഗ്രഹം',full:'മുഴുവൻ വാർത്ത',listen:'കേൾക്കുക',pause:'നിർത്തുക',stop:'അവസാനിപ്പിക്കുക',note:'അതേ വാർത്ത, തിരഞ്ഞെടുത്ത ഭാഷയിൽ. മുഴുവൻ റിപ്പോർട്ട് ഉറവിടത്തിലുണ്ട്.',playing:'കേൾപ്പിക്കുന്നു…',paused:'നിർത്തി',done:'കഴിഞ്ഞു',translating:'ഭാഷ മാറുന്നു…',failed:'വിവർത്തനം നടന്നില്ല.'},
 gu:{quick:'આખા સમાચારનો સારાંશ',full:'આખા સમાચાર',listen:'સાંભળો',pause:'રોકો',stop:'બંધ',note:'એ જ સમાચાર, પસંદ કરેલી ભાષામાં. આખો અહેવાલ મૂળ સ્ત્રોત પર છે.',playing:'સંભળાવવામાં આવે છે…',paused:'રોકાયેલ છે',done:'પૂર્ણ',translating:'ભાષા બદલાય છે…',failed:'અનુવાદ થયો નથી.'},
 pa:{quick:'ਪੂਰੀ ਖ਼ਬਰ ਦਾ ਸਾਰ',full:'ਪੂਰੀ ਖ਼ਬਰ',listen:'ਸੁਣੋ',pause:'ਰੋਕੋ',stop:'ਬੰਦ',note:'ਉਹੀ ਖ਼ਬਰ, ਚੁਣੀ ਭਾਸ਼ਾ ਵਿੱਚ। ਪੂਰੀ ਰਿਪੋਰਟ ਮੂਲ ਸਰੋਤ ਤੇ ਹੈ।',playing:'ਸੁਣਾਇਆ ਜਾ ਰਿਹਾ ਹੈ…',paused:'ਰੁਕਿਆ ਹੈ',done:'ਖਤਮ',translating:'ਭਾਸ਼ਾ ਬਦਲ ਰਹੀ ਹੈ…',failed:'ਅਨੁਵਾਦ ਨਹੀਂ ਹੋਇਆ।'}
};
function rkLang(){try{return RK_LANG_CODE[state.lang]||'en'}catch(e){return 'en'}}
window.rkUiLabel=function(k){const L=RK_UI[rkLang()]||RK_UI.en;return L[k]||RK_UI.en[k]||k};
window.rkQuick=function(s){
  const text=String(s.summary||s.title||'').replace(/\s+/g,' ').trim();
  const sents=text.split(/(?<=[.!?।])\s+/).filter(x=>x.length>20);
  let q=(sents.slice(0,3).join(' ')||text).slice(0,620);
  if(q.length<160&&s.facts&&s.facts[0]&&!q.includes(s.facts[0].slice(0,40)))q=(q+' '+s.facts[0]).slice(0,620);
  return q;
};
/* rk-v107: poori khabar pehle (publisher detail + cross-source facts), quick summary last */
window.rkFullText=function(s){
  const parts=[];
  const add=t=>{t=String(t||'').replace(/\s+/g,' ').trim();if(t&&!parts.some(x=>x.includes(t.slice(0,60))||t.includes(x.slice(0,60))))parts.push(t)};
  add(s.summary);
  String(s.detail||'').split(/\n+/).forEach(add);
  const more=(s.more||[]).filter(Boolean);
  for(let i=0;i<more.length;i+=2)add(more.slice(i,i+2).join(' '));
  if(parts.join(' ').length<500)(s.facts||[]).forEach(add);
  const src=(s.sources||[]).map(x=>x[0]).filter(Boolean);
  if(src.length)add('Ye report '+src.join(', ')+' ki reporting par based hai. Poori original report aur taaza update ke liye neeche diya source link kholo.');
  return parts.join('\n\n');
};
window.rkFullHtml=function(s,esc){
  const paras=rkFullText(s).split(/\n\n+/).filter(Boolean);
  const out=[];
  paras.forEach(p=>{
    const sents=p.split(/(?<=[.!?।])\s+/).filter(Boolean);
    if(sents.length>3){for(let i=0;i<sents.length;i+=3)out.push(sents.slice(i,i+3).join(' '))}
    else out.push(p);
  });
  return out.map(p=>'<p>'+esc(p)+'</p>').join('');
};
let rkTrCache={};try{rkTrCache=JSON.parse(localStorage.getItem('rk-tr-v104')||'{}')}catch(e){}
function rkTrSave(){try{const ks=Object.keys(rkTrCache);if(ks.length>900)ks.slice(0,ks.length-900).forEach(k=>delete rkTrCache[k]);localStorage.setItem('rk-tr-v104',JSON.stringify(rkTrCache))}catch(e){}}
async function rkTranslateText(text,lang){
  text=String(text||'').trim();lang=lang||rkLang();
  if(!text||lang==='en')return text;
  const key=lang+'|'+rkHash(text)+'|'+text.length;
  if(rkTrCache[key])return rkTrCache[key];
  const tl=lang==='hi-Latn'?'hi':lang;
  try{
    const u='https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl='+tl+'&dt=t'+(lang==='hi-Latn'?'&dt=rm':'')+'&q='+encodeURIComponent(text.slice(0,1400));
    const r=await fetch(u);if(!r.ok)throw new Error('tr');
    const j=await r.json();
    let out=(j[0]||[]).map(seg=>lang==='hi-Latn'?(seg[3]||seg[0]||''):(seg[0]||'')).join('').trim();
    if(out){rkTrCache[key]=out;rkTrSave();return out}
  }catch(e){}
  try{ /* zero-cost fallback */
    const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(text.slice(0,480))+'&langpair=autodetect|'+tl);
    const j=await r.json();const out=j&&j.responseData&&j.responseData.translatedText;
    if(out&&!/quota|invalid|error/i.test(out)){rkTrCache[key]=out;rkTrSave();return out}
  }catch(e){}
  return text; /* honest fallback: original */
}
window.rkTranslateText=rkTranslateText;
const RK_TR_SEL='.lead h1 .storyTitle,.standfirst,.newsrow h3 .storyTitle,.newsrow .rowInfo>p,.trendCopy b,.article>h1,.quickBox>p,.readBody>p,.readBody .facts li,.relatedrow b,.viral .newsrow h3 .storyTitle';
let rkTrBusy=false,rkTrAgain=false;
async function rkTranslatePage(){
  const lang=rkLang();
  if(lang==='en')return;
  if(rkTrBusy){rkTrAgain=true;return}
  rkTrBusy=true;
  try{
    const els=[...document.querySelectorAll(RK_TR_SEL)].filter(el=>el.dataset.rkTr!==lang&&el.textContent.trim().length>8).slice(0,42);
    let idx=0;
    async function worker(){
      while(idx<els.length){
        const el=els[idx++];const orig=el.dataset.rkOrig||el.textContent.trim();el.dataset.rkOrig=orig;
        const out=await rkTranslateText(orig,lang);
        if(rkLang()!==lang)return;
        if(out&&out!==orig){el.textContent=out;el.dataset.rkTr=lang}
        else el.dataset.rkTr=lang+'-orig';
      }
    }
    await Promise.all([worker(),worker(),worker()]);
  }finally{rkTrBusy=false;if(rkTrAgain){rkTrAgain=false;setTimeout(rkTranslatePage,250)}}
}
window.rkTranslatePage=rkTranslatePage;
let rkTrTimer=null;
const rkTrObserver=new MutationObserver(()=>{clearTimeout(rkTrTimer);rkTrTimer=setTimeout(rkTranslatePage,180)});
window.addEventListener('load',()=>{const rootEl=document.getElementById('root');if(rootEl)rkTrObserver.observe(rootEl,{childList:true,subtree:true});setTimeout(rkTranslatePage,600)});
/* narrator rk-v108: Play=shuru se, Pause toggle=wahin se continue, Stop=reset.
   Browser speechSynthesis.pause()/resume() Android par unreliable hai, isliye
   apna chunk queue hai: pause par current chunk cancel + jagah yaad,
   continue par usi chunk/offset se dobara bolta hai. */
const RK_TONE={
 serious:{rate:.88,pitch:.85,pause:520,label:'Serious / dukh bhari'},
 urgent:{rate:1.04,pitch:1.05,pause:260,label:'Breaking / tez'},
 happy:{rate:1.03,pitch:1.12,pause:320,label:'Khushi / jeet'},
 calm:{rate:.93,pitch:.97,pause:420,label:'Shaant'},
 normal:{rate:.97,pitch:1,pause:340,label:'Normal news'}
};
function rkToneOf(s){
  const t=((s.cat||'')+' '+(s.title||'')+' '+(s.summary||'')).toLowerCase();
  if(/death|dead|killed|dies|accident|crash|flood|earthquake|fire|attack|blast|tragedy|मौत|हादसा|मारा|आग|बाढ़/.test(t))return 'serious';
  if(/breaking|urgent|alert|live updates|just in/.test(t))return 'urgent';
  if(/win|won|victory|champion|gold|celebrat|record|jeet|जीत|खेल|sport|cricket/.test(t))return 'happy';
  if(/science|space|health|weather|mausam|विज्ञान/.test(t))return 'calm';
  return 'normal';
}
let rkNar={id:null,chunks:[],idx:0,offset:0,playing:false,paused:false,gen:0,timer:null,tone:'normal',lang:'en'};
function rkNarratorStatus(msg){document.querySelectorAll('.narratorStatus').forEach(el=>el.textContent=msg||'')}
function rkPauseBtnLabel(){
  document.querySelectorAll('[data-narrate-action="pause"]').forEach(b=>{
    b.textContent=rkNar.paused?('▶ '+rkUiLabel('resume')):('⏸ '+rkUiLabel('pause'));
  });
}
function rkVoiceKey(){return 'rk-voice-'+rkLang()}
function rkVoicesForLang(){
  if(!('speechSynthesis' in window))return [];
  const want=(RK_TTS_LANG[rkLang()]||'en-IN').toLowerCase(),pre=want.slice(0,2);
  const all=speechSynthesis.getVoices();
  const match=all.filter(v=>v.lang&&v.lang.toLowerCase().startsWith(pre));
  return match.length?match:all;
}
function rkChosenVoice(){
  const vs=rkVoicesForLang();if(!vs.length)return null;
  let saved='';try{saved=localStorage.getItem(rkVoiceKey())||''}catch(e){}
  return vs.find(v=>(v.voiceURI||v.name)===saved)||vs.find(v=>v.lang&&v.lang.toLowerCase()===(RK_TTS_LANG[rkLang()]||'').toLowerCase())||vs[0];
}
function rkFillVoicePickers(){
  const vs=rkVoicesForLang(),chosen=rkChosenVoice();
  document.querySelectorAll('.narratorVoice').forEach(sel=>{
    const sig=vs.map(v=>v.voiceURI||v.name).join('|')+'#'+rkLang();
    if(sel.dataset.sig===sig)return;sel.dataset.sig=sig;
    sel.innerHTML='';
    if(!vs.length){const o=document.createElement('option');o.textContent='Voice load ho rahi hai…';sel.append(o);return}
    vs.forEach(v=>{const o=document.createElement('option');o.value=v.voiceURI||v.name;
      o.textContent=v.name+' ('+v.lang+')';if(chosen&&(v.voiceURI||v.name)===(chosen.voiceURI||chosen.name))o.selected=true;sel.append(o)});
  });
}
function rkChunks(text){
  const out=[];
  String(text).split(/\n+/).forEach((para,pi)=>{
    para.split(/(?<=[.!?।])\s+/).filter(Boolean).forEach(sent=>{
      let rest=sent.trim();
      while(rest.length>190){let cut=rest.lastIndexOf(',',190);if(cut<80)cut=rest.lastIndexOf(' ',190);if(cut<80)cut=190;
        out.push({text:rest.slice(0,cut+1).trim(),pause:180});rest=rest.slice(cut+1).trim();}
      if(rest)out.push({text:rest,pause:340});
    });
    if(out.length)out[out.length-1].pause=620;
  });
  return out.filter(c=>c.text.length>1);
}
function rkSpeakChunk(){
  const gen=rkNar.gen;
  if(rkNar.idx>=rkNar.chunks.length){rkNar.playing=false;rkNar.paused=false;rkNar.idx=0;rkNar.offset=0;rkPauseBtnLabel();rkNarratorStatus(rkUiLabel('done'));return}
  const chunk=rkNar.chunks[rkNar.idx];
  let text=chunk.text;
  if(rkNar.offset>0&&rkNar.offset<text.length-4){text=text.slice(rkNar.offset);const sp=text.indexOf(' ');if(sp>0&&sp<24)text=text.slice(sp+1)}
  const tone=RK_TONE[rkNar.tone]||RK_TONE.normal;
  const u=new SpeechSynthesisUtterance(text);
  u.lang=RK_TTS_LANG[rkNar.lang]||'en-IN';
  const voice=rkChosenVoice();if(voice)u.voice=voice;
  u.rate=tone.rate;u.pitch=tone.pitch;
  u.onboundary=e=>{if(gen===rkNar.gen&&typeof e.charIndex==='number')rkNar.offset=(chunk.text.length-text.length)+e.charIndex};
  u.onend=()=>{if(gen!==rkNar.gen||rkNar.paused)return;
    rkNar.idx++;rkNar.offset=0;
    rkNar.timer=setTimeout(()=>{if(gen===rkNar.gen&&!rkNar.paused)rkSpeakChunk()},Math.max(chunk.pause,tone.pause-80));};
  u.onerror=e=>{if(gen!==rkNar.gen)return;
    if(e&&(e.error==='interrupted'||e.error==='canceled'))return;
    rkNar.idx++;rkNar.offset=0;rkSpeakChunk();};
  speechSynthesis.speak(u);
}
function rkNarStop(silent){
  rkNar.gen++;clearTimeout(rkNar.timer);
  if('speechSynthesis' in window)speechSynthesis.cancel();
  rkNar.playing=false;rkNar.paused=false;rkNar.idx=0;rkNar.offset=0;rkNar.id=null;
  rkPauseBtnLabel();if(!silent)rkNarratorStatus('');
}
async function rkNarrate(id){ /* Play: hamesha shuru se */
  const s=(window.stories||[]).find(x=>x.id===id)||(typeof stories!=='undefined'?stories.find(x=>x.id===id):null);
  if(!s)return;
  if(!('speechSynthesis' in window)){rkNarratorStatus('Is browser mein narrator nahi hai.');return}
  rkNarStop(true);
  const gen=rkNar.gen;
  rkNarratorStatus(rkUiLabel('translating'));
  const lang=rkLang();
  const raw=s.title+'.\n'+rkFullText(s)+'\n'+(s.why||'')+'.\n'+rkUiLabel('quick')+': '+rkQuick(s);
  const text=await rkTranslateText(raw.slice(0,3200),lang);
  if(gen!==rkNar.gen)return;
  rkNar={id,chunks:rkChunks(text),idx:0,offset:0,playing:true,paused:false,gen,timer:null,tone:rkToneOf(s),lang};
  rkPauseBtnLabel();rkFillVoicePickers();
  rkNarratorStatus(rkUiLabel('playing')+' · '+rkUiLabel('tone')+': '+RK_TONE[rkNar.tone].label);
  rkSpeakChunk();
}
function rkNarPauseToggle(){ /* Pause: roko, wapis dabao to wahin se continue */
  if(!('speechSynthesis' in window))return;
  if(rkNar.paused){
    rkNar.paused=false;rkNar.gen++;rkPauseBtnLabel();
    rkNarratorStatus(rkUiLabel('playing')+' · '+rkUiLabel('tone')+': '+RK_TONE[rkNar.tone].label);
    rkSpeakChunk();return;
  }
  if(rkNar.playing){
    rkNar.paused=true;rkNar.gen++;clearTimeout(rkNar.timer);
    speechSynthesis.cancel();rkPauseBtnLabel();
    rkNarratorStatus(rkUiLabel('paused')+' — '+rkUiLabel('resume'));return;
  }
  rkNarratorStatus('Pehle ▶ '+rkUiLabel('listen')+' dabao');
}
const RK_PREVIEW={en:'Namaste, main RozKhabarAI narrator hoon. Aaj ki taaza khabar suniye.',hi:'नमस्ते, मैं रोज़ख़बर एआई की आवाज़ हूँ। आज की ताज़ा खबर सुनिए।','hi-Latn':'Namaste, main RozKhabarAI narrator hoon. Aaj ki taaza khabar suniye.'};
async function rkVoicePreview(){
  if(!('speechSynthesis' in window))return;
  rkNarStop(true);
  const lang=rkLang();
  const sample=RK_PREVIEW[lang]||await rkTranslateText(RK_PREVIEW.en,lang);
  const u=new SpeechSynthesisUtterance(sample);
  u.lang=RK_TTS_LANG[lang]||'en-IN';const v=rkChosenVoice();if(v)u.voice=v;u.rate=.97;u.pitch=1.02;
  speechSynthesis.speak(u);
}
document.addEventListener('click',ev=>{
  const play=ev.target.closest('[data-narrate]');
  if(play){rkNarrate(play.dataset.narrate);return}
  if(ev.target.closest('[data-narrate-preview]')){rkVoicePreview();return}
  const act=ev.target.closest('[data-narrate-action]');
  if(!act)return;
  if(act.dataset.narrateAction==='pause')rkNarPauseToggle();
  if(act.dataset.narrateAction==='stop')rkNarStop(false);
});
document.addEventListener('change',ev=>{
  const sel=ev.target.closest('.narratorVoice');if(!sel)return;
  try{localStorage.setItem(rkVoiceKey(),sel.value)}catch(e){}
  rkVoicePreview();
});
window.addEventListener('hashchange',()=>rkNarStop(true));
if('speechSynthesis' in window){
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener&&speechSynthesis.addEventListener('voiceschanged',rkFillVoicePickers);
  let rkVoiceTimer=null;
  window.addEventListener('load',()=>{
    const rootEl=document.getElementById('root');
    if(rootEl)new MutationObserver(()=>{clearTimeout(rkVoiceTimer);rkVoiceTimer=setTimeout(()=>{rkFillVoicePickers();rkPauseBtnLabel()},150)}).observe(rootEl,{childList:true,subtree:true});
    setTimeout(rkFillVoicePickers,500);setTimeout(rkFillVoicePickers,1800);setTimeout(rkFillVoicePickers,4000);
  });
}
