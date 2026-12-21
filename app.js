'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const root=$('#root'),sheet=$('#sheet')
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const e=escapeHTML
const svg=(key,size=20,cls='')=>'<svg class="ico '+cls+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[key]||glyphs.info)+'</svg>'
const btn=(a,content,cls='',label='',attr='')=>'<button type="button" class="'+cls+'" data-a="'+e(a)+'" '+(label?'aria-label="'+e(label)+'" title="'+e(label)+'" ':'')+attr+'>'+content+'</button>'
const ib=(a,key,label,size=20,cls='')=>btn(a,svg(key,size),'ib '+cls,label)
const link=(href,title,c='')=>'<a target="_blank" rel="noopener noreferrer" class="'+c+'" href="'+e(href)+'">'+title+'</a>'
const defaults={lang:'English',theme:'maroon',saved:[],liked:[],savedVideos:[],likedVideos:[],videoMeta:{},videoMode:'shorts',sound:false,creatorDrafts:[],follow:[],comments:[],reports:[],user:null,two:false,logged:false,onboarded:false,read:false,hist:[],hide:[],update:0,ad:false}
const key='roz-reader-v94'
const asset=p=>(window.RK_ASSETS&&RK_ASSETS[p])||p
const photoSrc=s=>s.imgUrl?('https://images.weserv.nl/?url='+encodeURIComponent(s.imgUrl.replace(/^https:\/\//,''))+'&w=900'):asset('images/'+s.id+'.webp')
let state=JSON.parse(JSON.stringify(defaults))
try{Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
function persist(){try{localStorage.setItem(key,JSON.stringify(state))}catch{toast('Storage is unavailable. This change lasts for this session.')}}
const t=i=>i18n[state.lang]?.[i]||i18n.English[i]
const byId=id=>stories.find(s=>s.id===id), storyLink=s=>'go/article/'+s.id
const dateOf=(s,long=false)=>{if(s.live&&s.ts&&!long){let m=Math.floor((Date.now()-s.ts)/60000);if(m<0)return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short'}).format(new Date(s.date));return m<1?'just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago'}return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:long?'long':'short',year:long?'numeric':undefined}).format(new Date(s.date))}
let page='news',part='',extra='',leadNo=0,query='',tt,updateVisible=false,videoIndex=0,tour=-1,backAuth='',feedLimit=30,searchLimit=30
let lastFocus,activeShare,scrolls={}
history.scrollRestoration='manual'
function theme(){
 const opt=themes.find(x=>x[0]===state.theme)||themes[0]
 if(document.documentElement.dataset.theme!==opt[0]){
  document.documentElement.classList.add('newTheme')
  document.documentElement.dataset.theme=opt[0]
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.documentElement.classList.remove('newTheme')))
 }
 document.documentElement.lang=t(0);document.querySelector('meta[name="theme-color"]').content=opt[2]
}
function toast(text){let node=$('#toast');node.textContent=text;node.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>node.classList.remove('show'),2750)}
function modal(label,html,cls=''){
 if(!sheet.open)lastFocus=document.activeElement
 sheet.className=cls
 sheet.innerHTML='<div class="sheetHead"><h2 id="sheetlabel">'+label+'</h2>'+ib('close','x','Close')+'</div><div class="sheetBody">'+html+'</div>'
 if(!sheet.open)sheet.showModal()
 document.body.classList.add('locked');sheet.scrollTop=0
}
function closeSheet(){
 if(sheet.open)sheet.close()
 sheet.innerHTML='';document.body.classList.remove('locked')
 if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
}
sheet.addEventListener('cancel',event=>{event.preventDefault();closeSheet()})
sheet.addEventListener('click',event=>{if(event.target===sheet){let r=sheet.getBoundingClientRect();if(event.clientX<r.x||event.clientY<r.y||event.clientX>r.right||event.clientY>r.bottom)closeSheet()}})
const logo=()=>btn('go/news','<img class="rakLogo" src="'+asset('icons/logo.svg')+'" alt="" aria-hidden="true"><b>RozKhabar<span>AI</span></b>','brand','RozKhabarAI home')
const flag='<svg width="19" height="13" viewBox="0 0 21 14" aria-hidden="true"><rect width="21" height="14" rx="1" fill="white"/><path d="M0 0h21v4.67H0Z" fill="#ff9026"/><path d="M0 9.33h21V14H0Z" fill="#128344"/><circle cx="10.5" cy="7" r="1.84" fill="none" stroke="#223b83" stroke-width=".65"/><path d="M10.5 5v4m-2-2h4m-3.4-1.4 2.8 2.8m0-2.8-2.8 2.8" stroke="#223b83" stroke-width=".45"/></svg>'
const navs=[['news','newspaper'],['ai','sparkles'],['videos','square-play'],['saved','bookmark'],['profile','user-round']]
function header(){
 let active=page==='article'?(byId(part)?.cat==='AI'?'ai':'news'):['edit','security','mycomments','creator'].includes(page)?'profile':page
 return '<header><div class="wrap mast">'+logo()+'<nav aria-label="Main">'+navs.map(([slug,icon],i)=>btn('go/'+slug,svg(icon,21)+'<span>'+t(i+1)+'</span>','navitem '+(slug===active?'on':''),t(i+1),'id="nav-'+slug+'" '+(slug===active?'aria-current="page"':''))).join('')+'</nav><div class="utilities"><a class="apkPill" href="download.html" aria-label="Download Android App">⬇ <span>App</span></a>'+ib('go/search','search',t(6),22)+ib('themes','palette',t(26),21)+ib('alerts','bell','Notifications',21,state.read?'':'unread')+'</div></div></header>'
}
const news=()=>stories.filter(s=>s.cat!=='AI'&&!state.hide.includes(s.id))
const trends=()=>{const live=news().filter(s=>s.live&&s.india);if(live.length>5)return live.slice().sort((a,b)=>(((Date.now()-a.ts<36e5)?0:1)-((Date.now()-b.ts<36e5)?0:1))||(b.ts-a.ts)||(b.sources.length-a.sources.length)).slice(0,9);return ['in03','in01','in02','in04','in05','in06','in07','in08','nisar'].map(byId).filter(s=>s&&!state.hide.includes(s.id)&&s.sources.length>1)}
const timeToRead=s=>Math.max(1,Math.ceil([s.summary,...s.facts,s.unknown,s.why,s.detail].join(' ').split(' ').length/220))
const category=()=>categories.includes(part)?part:'Top'
function tabs(){
 return '<div class="categoryLine"><div class="wrap catInside"><div class="scroller" role="group" aria-label="News categories">'+categories.map((c,i)=>btn('go/news/'+c,(c==='India'?flag:c==='Trending'?svg('trending-up',17):'')+t(i+9),'cat '+(category()===c?'picked':''),'','aria-pressed="'+(category()===c)+'"')).join('')+'</div>'+btn('refresh','<span class="liveDot"></span><span id="rk-live-at">'+rkLiveLabel()+'</span>','edition','Refresh live news')+'</div></div>'
}
const photo=(s,cls='thumb',eager=false)=>s.imgUrl?'<img class="'+cls+' rkPhoto" alt="'+e(s.alt||s.title)+'" '+(eager?'fetchpriority="high"':'loading="lazy"')+' decoding="async" referrerpolicy="no-referrer" data-cat="'+e(s.cat||'News')+'" data-orig="'+e(s.imgUrl)+'" src="'+e(rkProxy(s.imgUrl,eager?1200:800))+'" onerror="rkImgFail(this)" style="object-position:'+e(s.position||'50% 50%')+'">':(s.live?'<span class="'+cls+' noPhoto" role="img" aria-label="RozKhabarAI"><i class="noPhotoMark">R</i><b>RozKhabar<span>AI</span></b><small>'+e(s.cat||'News')+'</small></span>':'<img class="'+cls+'" alt="'+e(s.alt||s.title)+'" '+(eager?'fetchpriority="high"':'loading="lazy"')+' src="images/'+s.id+'.webp" onerror="rkImgFail(this)" style="object-position:'+e(s.position||'50% 50%')+'">')
const flagBadge=()=>'<span class="india">'+flag+' India news</span>'
const dot='<span class="dot" aria-hidden="true">·</span>'
const topic=s=>'<span class="topic">'+e(categories.includes(s.cat)?t(categories.indexOf(s.cat)+9):'AI News')+'</span>'
function saveButton(s,text=false){
 const yes=state.saved.includes(s.id)
 return btn('save/'+s.id,svg('bookmark',20)+(text?(yes?t(4):t(28)):''),(text?'btn soft ':'ib ')+(yes?'marked':''),yes?'Remove from saved':t(28),'aria-pressed="'+yes+'"')
}
function likeButton(s,text=false){const yes=state.liked.includes(s.id);return btn('like/'+s.id,svg('heart',20)+(text?(yes?'Liked':'Like'):''),(text?'btn soft ':'ib ')+'likeBtn '+(yes?'marked':''),yes?'Remove like':'Like','aria-pressed="'+yes+'"')}
function storyButtons(s){return '<div class="tools">'+likeButton(s)+saveButton(s)+ib('share/'+s.id,'share-2',t(27),19)+'</div>'}
const sourceLine=(s,showYear=false)=>'<div class="byline">'+svg('badge-check',17)+'<strong>'+e(s.sources[0][0])+'</strong>'+dot+'<time datetime="'+s.date+'">'+dateOf(s)+(showYear&&!s.live?' '+s.date.slice(0,4):'')+'</time>'+(s.sources.length>1?btn('sources/'+s.id,'+'+(s.sources.length-1)+' more source'+(s.sources.length===2?'':'s'),'moreSource'):'')+'</div>'
const credit=s=>'<span class="credit">'+(s.live?(s.imgUrl?'Photo · Publisher · ':''):(s.illustrative?'Illustrative · ':'Photo · '))+link(s.imageUrl,e(s.credit))+(s.licenseUrl?' '+link(s.licenseUrl,'Licence'):'')+'</span>'
function trending(omit){
 return '<section class="trendBox"><div class="sectionTitle"><h2>'+svg('trending-up',25)+t(7)+'</h2>'+btn('go/news/Trending',t(30),'textLink')+'</div>'+trends().filter(s=>s.id!==omit).slice(0,5).map((s,i)=>btn(storyLink(s),'<em>0'+(i+1)+'</em><span class="trendCopy"><b>'+e(s.title)+'</b><small>'+e(s.sources[0][0])+dot+dateOf(s)+'</small></span>'+photo(s),'trendRow')).join('')+'</section>'
}
const brandIcon=(tool,c='')=>'<span class="tile '+tool.logo+' '+c+'"><img src="'+asset('icons/'+tool.logo+(tool.logo==='canva'?'.png':'.svg'))+'" alt="'+e(tool.name)+'"></span>'
function aiPromo(){
 return btn('go/ai','<span class="promoContent"><span class="kicker">'+svg('sparkles',16)+' AI SPOTLIGHT</span><strong>Discover AI tools</strong><span class="promoSub">Explore all 12 tools</span></span><span class="floating">'+toolList.slice(0,3).map(a=>brandIcon(a)).join('')+'</span>','promo')
}
const adBox=()=>state.ad||(page==='news'&&part==='ad')?'<aside class="houseAd"><span class="kicker">AD · PREVIEW</span><h3>One story, many sources.</h3>'+btn('adOff','Hide preview','textLink')+'</aside>':''
function row(s,compact=false){
 return '<article class="newsrow '+(compact?'compact':'')+'"><div class="rowMedia">'+btn(storyLink(s),photo(s,'listPic'),'photoBtn','Read '+s.title)+(s.illustrative?btn('sources/'+s.id,'Illustrative','illus','Photo credits'):'')+'</div><div class="rowInfo"><div class="meta">'+(s.india?flag:'')+topic(s)+(s.viral?dot+'Viral':'')+(s.status?'<span class="cardStatus">'+e(s.status)+'</span>':'')+'</div><h3>'+btn(storyLink(s),e(s.title),'storyTitle')+'</h3><p>'+e(s.summary)+'</p><div class="bottomLine">'+sourceLine(s)+storyButtons(s)+'</div></div></article>'
}
function section(title,subtitle=''){return '<div class="sectionTitle bar"><h2>'+title+'</h2>'+subtitle+'</div>'}
function deck(list){return list.map((s,i)=>row(s)+(i===1?adBox():'')).join('')}
function deckPaged(list,limit,action,label){return deck(list.slice(0,limit))+(list.length>limit?'<div style="text-align:center;padding:22px 0 8px">'+btn(action,label+' ('+(list.length-limit)+' aur)','btn soft')+'</div>':'<p class="small" style="text-align:center;padding:18px 0">Saari khabar dikh gayi · '+list.length+' stories</p>')}
function showLead(a){
 let i=leadNo%Math.min(5,a.length),s=a[i],n=Math.min(5,a.length)
 if(!s)return ''
 return '<article class="lead">'+
 '<div class="heroMedia">'+btn(storyLink(s),photo(s,'heroImg',true),'photoBtn','Read '+s.title)+
 '<span class="topStory">'+(category()==='Top'?'Top story':category()==='India'?flag+' India news':e(category()))+'</span>'+
 (n>1?'<div class="pager">'+ib('slide/prev','chevron-left','Previous story',18)+ib('slide/next','chevron-right','Next story',18)+'</div>':'')+
 btn('sources/'+s.id,s.illustrative?'Illustrative':s.id==='nisar'?'Photo: ISRO':'Photo credits','picInfo')+'</div>'+
 '<div class="leadMeta"><div class="meta">'+(s.india?flagBadge():'')+topic(s)+dot+'<span class="readClock">'+svg('clock-3',14)+timeToRead(s)+' min read</span>'+(s.status?'<span class="cardStatus">'+e(s.status)+'</span>':'')+'</div>'+storyButtons(s)+'</div>'+
 '<h1>'+btn(storyLink(s),e(s.title),'storyTitle')+'</h1><p class="standfirst">'+e(s.summary)+'</p>'+
 '<div class="bottomLine">'+sourceLine(s,true)+(n>1?'<div class="dots">'+a.slice(0,n).map((_,j)=>btn('slide/'+j,'<span></span>',i===j?'current':'','Show story '+(j+1))).join('')+'</div>':'')+'</div></article>'
}
function filtered(){
 let v=category(),a=news()
 if(v==='Top')return a
 if(v==='India')return a.filter(s=>s.india)
 if(v==='Trending')return trends()
 return a.filter(s=>v===s.cat)
}
function home(){
 const a=filtered(),c=category(),s=a[leadNo%Math.min(5,a.length)],rest=a.filter(item=>item!==s)
 return tabs()+(updateVisible||part==='update'?updateBanner():'')+'<main class="wrap grid home '+(c==='India'?'nation':'')+'" id="main">'+
 '<div class="left">'+(c==='Trending'?'<div class="note">Trending = latest stories covered by multiple publishers. No fake view counts.</div>':'')+
 (a.length?showLead(a):empty('newspaper','No stories in this edition','Try another category.','go/news','All news'))+'</div>'+
 '<aside class="side">'+(c==='Trending'?aiPromo()+related(lead):trending(s?.id)+aiPromo())+'</aside>'+
 '<section class="stream">'+(rest.length?section(c==='Top'?t(8):'More in '+e(c))+deckPaged(rest,feedLimit,'loadMore','Purani khabar aur dekho'):section('More stories')+deck(news().filter(z=>!a.includes(z)).slice(0,4)))+'</section></main>'
}
function empty(icon,title,desc,a,cta){return '<div class="empty"><span class="iconBlock">'+svg(icon,30)+'</span><h2>'+title+'</h2><p>'+desc+'</p>'+(a?btn(a,cta,'btn'):'')+'</div>'}
const footer=()=>'<footer class="wrap"><div><strong>RozKhabarAI</strong> © Arcturia Studio · Owned & managed by Arcturia Studio</div><div><a href="about.html" class="textLink">About</a><a href="privacy.html" class="textLink">Privacy</a><a href="terms.html" class="textLink">Terms</a><a href="download.html" class="textLink">⬇ Download Android App</a>'+btn('go/welcome/1','First-time tour','textLink')+'</div></footer>'
function panels(items){return '<div class="listRows">'+items.map(([act,ico,title,tip='',tail=''])=>btn(act,svg(ico,21)+'<span><b>'+title+'</b>'+(tip?'<small>'+tip+'</small>':'')+'</span>'+tail+svg('chevron-right',18),'setting')).join('')+'</div>'}
const back=(to='news',label='Back')=>btn('back/'+to,svg('chevron-left',18)+label,'back')
const titleBlock=(title,detail='',ico='')=>'<div class="heading"><div><h1>'+(ico?svg(ico,30):'')+title+'</h1>'+(detail?'<p>'+detail+'</p>':'')+'</div></div>'
const wrap=(html,c='narrow')=>'<main class="wrap '+c+'" id="main">'+html+'</main>'
function related(s){
 let arr=(s.cat==='AI'?stories.filter(z=>z.cat==='AI'&&!state.hide.includes(z.id)):news()).filter(z=>s!==z).sort((a,b)=>Number(b.cat===s.cat)-Number(a.cat===s.cat))
 return '<section class="box related"><h2>More to read</h2>'+arr.slice(0,3).map(z=>btn(storyLink(z),photo(z)+'<span><b>'+e(z.title)+'</b><small>'+z.sources[0][0]+dot+dateOf(z)+'</small></span>','relatedrow')).join('')+'</section>'
}
function sources(s){
 return '<div class="sourceList">'+s.sources.map(([n,u],i)=>link(u,'<span>'+svg(i?'newspaper':'badge-check',20)+'<b>'+e(n)+'</b></span>'+svg('external-link',17))).join('')+'</div><p class="small">Reported on '+dateOf(s,true)+'. This reading edition reflects the information available at the time.</p>'+credit(s)
}
function comments(s){
 const mine=state.comments.filter(x=>x.story===s.id&&!x.hidden)
 return '<section id="comments">'+section(t(24),mine.length?'<small>'+mine.length+' on this device</small>':'')+
 (state.logged?'<form id="commentForm" data-id="'+s.id+'"><textarea aria-label="Add a comment" maxlength="600" rows="3" placeholder="What would you add to this story?" required></textarea><div class="between"><small>Be respectful · No spam</small><button class="btn" type="submit">Post comment</button></div></form>':'<div class="between note"><div><b>Join the discussion</b><p>Guests can read. Sign in to comment.</p></div>'+btn('logincomment/'+s.id,'Sign in','btn')+'</div>')+
 (mine.length?mine.map(c=>'<div class="comment flex">'+avatar()+'<div><b>'+e(state.user?.name)+'</b><small> · @'+e(state.user?.handle)+'</small><p>'+e(c.text)+'</p></div>'+ib('delcomment/'+c.id,'trash-2','Delete comment',17)+'</div>').join(''):'<p class="small">No comments yet. Pehla comment tum karo.</p>')+'</section>'
}
function article(s){
 if(!s||state.hide.includes(s.id))return wrap(empty('file-search','Story unavailable','This story is not in your current edition.','go/news','Return to news'))
 return wrap('<article class="article"><div class="between breadcrumbs">'+back(s.cat==='AI'?'ai/global':'news',s.cat==='AI'?'AI news':'Back')+'<div class="tools">'+ib('fontsize','a-large-small','Reading size')+saveButton(s)+ib('share/'+s.id,'share-2',t(27))+'</div></div>'+
 '<figure>'+photo(s,'articleImage',true)+'<figcaption>'+credit(s)+'</figcaption></figure><div class="meta">'+(s.india?flagBadge():'')+topic(s)+dot+'<time>'+dateOf(s,true)+'</time>'+(s.status?'<span class="cardStatus">'+e(s.status)+'</span>':'')+'</div><h1>'+e(s.title)+'</h1>'+sourceLine(s)+
 '<div class="readBody '+(state.large?'large':'')+'"><h2>'+rkUiLabel('full')+'</h2>'+rkFullHtml(s,e)+'<div class="facts"><section><h3>'+svg('circle-check',21)+t(19)+'</h3><ul>'+s.facts.map(f=>'<li>'+e(f)+'</li>').join('')+'</ul></section><section><h3>'+svg('circle-question-mark',21)+t(20)+'</h3><p>'+e(s.unknown)+'</p></section></div><h2>'+t(21)+'</h2><p>'+e(s.why)+'</p>'+
 '<details id="more" open><summary>'+svg('book-open-text')+t(22)+svg('chevron-down')+'</summary><h3>Reporting & sources</h3>'+sources(s)+'</details></div><section class="quickBox quickLast"><h2>'+rkUiLabel('quick')+'</h2><p>'+e(rkQuick(s))+'</p><small>'+rkUiLabel('note')+'</small></section>'+
 '<div class="actionRow">'+link(s.sources[0][1],t(23)+svg('external-link',17),'btn')+likeButton(s,true)+saveButton(s,true)+btn('share/'+s.id,svg('share-2',18)+t(27),'btn light')+ib('report/'+s.id,'flag','Report a concern',18)+'</div>'+
 adBox()+comments(s)+'</article><aside class="side articleSide"><div class="box verification"><h2>'+svg('shield-check',23)+' Check the story</h2>'+sources(s)+'</div>'+related(s)+'</aside>','grid reading')
}
function shareStory(s){
 activeShare=s
 const url=encodeURIComponent(s.sources[0][1]),head=encodeURIComponent(s.title),text=head+'%20'+url
 const shares=[['WhatsApp','whatsapp','https://wa.me/?text='+text],['Telegram','telegram','https://t.me/share/url?url='+url+'&text='+head],['Facebook','facebook','https://www.facebook.com/sharer/sharer.php?u='+url],['X','x','https://twitter.com/intent/tweet?text='+head+'&url='+url],['Messenger','messenger','fb-messenger://share/?link='+url],['Instagram','instagram',''],['Email','mail','mailto:?subject='+head+'&body='+text],['Copy link','link','']]
 modal('Share story','<div class="shareStory">'+photo(s)+'<b>'+e(s.title)+'</b></div><div class="sharegrid">'+shares.map(([label,icon,href])=>{
 const content='<span>'+(icon==='mail'||icon==='link'?svg(icon,23):'<img src="'+asset('icons/'+icon+'.svg')+'" alt="">')+'</span>'+label
 return href?link(href,content):btn(icon==='instagram'?'sharecard':'copy',content)
 }).join('')+'</div><p class="small">Share the original publisher’s link. Instagram creates a branded Story or Reel cover you can download.</p>'+(navigator.share?btn('nativeShare','More sharing options','btn light full'):''),'smallDialog')
}
async function cardDownload(){
 const s=activeShare,c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=1080;c.height=1920;await document.fonts.ready
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1080,1920);ctx.fillStyle='#8b1431';ctx.fillRect(0,0,1080,32)
 ctx.font='bold 85px News';ctx.fillText('RozKhabarAI',72,210)
 ctx.fillStyle='#151316';ctx.font='bold 36px DM';ctx.fillText('ARCHIVE    /    '+s.cat.toUpperCase()+'    /    '+dateOf(s,true).toUpperCase(),72,332)
 ctx.fillStyle='#8b1431';ctx.fillRect(72,420,936,4)
 function block(str,y,lh){
 let line=''
 for(let w of str.split(' ')){if(ctx.measureText(line+w).width>926){ctx.fillText(line,72,y);y+=lh;line=''}line+=w+' '}
 ctx.fillText(line,72,y);return y+lh
 }
 ctx.font='bold 95px News';let dy=block(s.title,565,106)
 ctx.fillStyle='#29262b';ctx.font='43px DM';block(s.summary,dy+56,60)
 ctx.fillStyle='#8b1431';ctx.font='bold 36px DM';ctx.fillText('Source  ·  '+s.sources[0][0],72,1640)
 ctx.fillRect(0,1712,1080,208);ctx.fillStyle='white';ctx.font='bold 42px DM';ctx.fillText('RozKhabarAI    ©    Arcturia Studio',72,1830)
 modal('Story & Reel cover','<div class="poster"></div><a class="btn full" href="'+c.toDataURL()+'" download="RozKhabarAI-'+s.id+'.png">'+svg('download',19)+' Download 1080 × 1920 PNG</a><p class="small">Choose the saved card in Instagram to post it yourself.</p>','smallDialog')
 $('.poster').append(c)
}
function segmented(a,current){return '<div class="segments scroller">'+a.map(([id,l,ico])=>btn('go/'+id,(ico?svg(ico,18):'')+l,id===current?'sel':'','','aria-pressed="'+(id===current)+'"')).join('')+'</div>'}
function toolRow(z,open=false){
 let follow=state.follow.includes(z.i),alt=typeof z.alt==='number'?[toolList[z.alt].name,toolList[z.alt].url]:z.alt.split('|')
 return '<article class="toolRow" id="tool-'+z.i+'"><div class="toolTop"><span class="rankN">'+String(z.i+1).padStart(2,'0')+'</span>'+brandIcon(z)+'<div class="toolName"><h3>'+z.name+'</h3><p>'+z.use+'</p><small>'+z.cat+'</small></div>'+
 btn('follow/'+z.i,svg(follow?'check':'plus',17)+(follow?'Following':'Follow'),'btn follow '+(follow?'soft':'light'),'','aria-pressed="'+follow+'"')+'</div>'+
 '<details '+(open?'open':'')+'><summary><span class="more">See more</span><span class="less">See less</span>'+svg('chevron-down',17)+'</summary><div class="toolDetail"><p>'+z.desc+'</p><div class="metrics"><div><small>Access</small><strong>'+z.price+'</strong></div><div><small>Free option</small>'+link(alt[1],alt[0]+svg('external-link',14),'textLink')+'</div><div><small>Popularity score</small><strong>Unverified</strong></div></div><h4>'+svg('trophy',18)+' Why this rank?</h4><p>'+z.why+'</p><p class="small">The position follows the editorial shortlist. The product source confirms features and plan information only.</p><div class="actionRow">'+link(z.url,'Official site'+svg('external-link',16),'btn')+link(z.source,'Product source'+svg('external-link',16),'textLink')+'</div></div></details></article>'
}
function ai(){
 const sel=['global','following'].includes(part)?part:'rank'
 const all=stories.filter(s=>s.cat==='AI'&&!state.hide.includes(s.id)),viral=all.find(s=>s.viral)
 const relevant=s=>state.follow.some(n=>toolList[n].name===s.tool)
 let ordered=all.filter(s=>!s.viral).sort((a,b)=>Number(relevant(b))-Number(relevant(a))||Number(b.india)-Number(a.india))
 let list=sel==='following'?toolList.filter(z=>state.follow.includes(z.i)):toolList
 const controls=segmented([['ai/rank','Tool rankings','trophy'],['ai/global','AI global news','globe'],['ai/following',t(29),'bookmark']],'ai/'+sel)
 let main=sel==='global'?((viral?'<div class="viral">'+section('Viral on social media')+row(viral)+'</div>':'')+section('AI global news')+deck(ordered)):
 (sel==='rank'?'<h2 class="rankTitle">Most famous & most used AI tools of India</h2><p class="small">Editorial order from the launch shortlist. No official usage survey or popularity scores are available.</p>':section(t(29)))+
 (list.length?list.map(z=>toolRow(z,Number(extra)===z.i&&extra!=='')).join(''):empty('sparkles','Choose tools to follow','Add a tool to get its related news first in the AI feed.','go/ai','Browse tools'))
 if(sel==='following'&&all.some(relevant))main+=section('From your tools')+deck(all.filter(relevant))
 return wrap(titleBlock(t(2))+controls+'<div class="grid"><section>'+main+'</section><aside class="side">'+(sel==='global'?aiPromo():related({cat:'AI'}))+'<div class="box explain"><h3>How this works</h3><p>Follow a tool to move related news up your AI feed. Your choices stay in this browser.</p><p>Official sites have current prices and availability for India.</p></div></aside></div>','page')
}
function videoMetaOf(key){return state.videoMeta[key]||{title:'Saved video',creator:'',kind:key.startsWith('ig:')?'ig':'yt',id:key.slice(3),code:key.slice(3)}}
function saved(){
 const tab=['liked','videos','tools'].includes(part)?part:'stories'
 const savedList=state.saved.map(byId).filter(v=>v&&!state.hide.includes(v.id))
 const likedList=state.liked.map(byId).filter(v=>v&&!state.hide.includes(v.id))
 const toolListFollowed=toolList.filter(z=>state.follow.includes(z.i))
 const vidKeys=[...new Set([...state.savedVideos,...state.likedVideos])]
 let body=''
 if(tab==='tools')body=toolListFollowed.length?toolListFollowed.map(z=>toolRow(z)).join(''):empty('sparkles','No tools followed yet','Follow a tool to keep it here.','go/ai','Explore tools')
 else if(tab==='liked')body=likedList.length?deck(likedList):empty('heart','No liked stories yet','Tap the heart on any story — woh yahan milegi.','go/news','Browse news')
 else if(tab==='videos')body=vidKeys.length?vidKeys.map(k=>{const v=videoMetaOf(k);const liked=state.likedVideos.includes(k),savedV=state.savedVideos.includes(k);return '<article class="videoCard">'+(v.kind==='yt'?'<img src="https://i.ytimg.com/vi/'+e(v.id)+'/hqdefault.jpg" alt="">':'<img src="'+asset('images/orbit.webp')+'" alt="">')+'<div><small>'+e(v.creator||'')+(liked?' · ❤️ Liked':'')+(savedV?' · 🔖 Saved':'')+'</small><h3>'+e(v.title)+'</h3>'+btn('go/videos','Watch in Videos','textLink')+'</div></article>'}).join(''):empty('square-play','No saved videos yet','Videos mein heart ya bookmark dabao — video yahan aa jayega.','go/videos','Watch videos')
 else body=savedList.length?deck(savedList):empty('bookmark','Your reading list is empty','Use the bookmark on a story to read it later.','go/news','Browse news')
 return wrap(titleBlock(t(4),state.logged?'Tumhari library — saved, liked aur videos sab yahan.':'Saved on this device. Sign in karne par library account se sync hogi.')+
 segmented([['saved','Stories ('+savedList.length+')','newspaper'],['saved/liked','Liked ('+likedList.length+')','heart'],['saved/videos','Videos ('+vidKeys.length+')','square-play'],['saved/tools',t(29)+' ('+toolListFollowed.length+')','sparkles']],tab==='stories'?'saved':'saved/'+tab)+body)
}
function search(){
 if(part==='example'&&!query)query='Indian politics'
 return wrap(titleBlock(t(6))+'<div class="findBox">'+svg('search',22)+'<input id="q" autocomplete="off" maxlength="90" aria-label="Search news and tools" value="'+e(query)+'" placeholder="Search stories, people, places or AI tools">'+ib('clearQ','x','Clear search',18)+'</div><div id="results" aria-live="polite">'+results()+'</div>')
}
function clean(v){return v.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim()}
function results(){
 const q=clean(query),routes={'indian politics':'news/Politics','india politics':'news/Politics','politics':'news/Politics','ai':'ai','ai news':'ai/global','ai tools':'ai/rank','artificial intelligence':'ai','india':'news/India','sports':'news/Sports','science':'news/Science','business':'news/Business','world':'news/World','entertainment':'news/Entertainment','trending':'news/Trending'}
 const suggest=arr=>'<div class="suggest">'+arr.map(v=>btn('query/'+encodeURIComponent(v),e(v),'btn light')).join('')+'</div>'
 if(!q)return (state.hist.length?section('Recent searches',btn('clearHistory','Clear','textLink'))+suggest(state.hist):'')+section('Explore topics')+suggest(['AI','Indian politics','Cricket','ISRO','Business','Bengaluru','Science'])+section(t(7))+deck(trends().slice(0,3))
 const match=str=>q.split(' ').every(w=>clean(str).split(' ').some(v=>v.startsWith(w)))
 let found=stories.filter(s=>!state.hide.includes(s.id)&&(routes[q]==='ai'||q==='ai news'?s.cat==='AI':q==='indian politics'||q==='india politics'?s.cat==='Politics'&&s.india:match([s.title,s.summary,s.cat,s.tags,s.india?'India Indian':'',s.detail,s.tool||'',s.sources[0][0]].join(' '))))
 const tools=toolList.filter(z=>q==='ai'||q==='ai tools'||match(z.name+' '+z.cat+' '+z.use))
 return (Object.hasOwn(routes,q)?panels([['go/'+routes[q],routes[q].startsWith('ai')?'sparkles':'newspaper','Open '+(routes[q].startsWith('ai')?'AI News & Tools':routes[q].split('/')[1])]]):'')+
 (found.length?section('Stories · '+found.length)+deckPaged(found,searchLimit,'loadMoreSearch','Aur results dekho'):'')+(tools.length?section('Tools · '+tools.length)+tools.map(z=>toolRow(z)).join(''):'')+(!found.length&&!tools.length?empty('search','No matches in this edition','Try a shorter phrase, another spelling or a topic.','clearQ','Clear search'):'')
}
function rememberQuery(){
 let val=query.trim()
 if(val){state.hist=[val,...state.hist.filter(v=>v!==val)].slice(0,5);persist()}
}
function videoList(){
 /* Clean RozKhabarAI video feed. External videos stay official embeds (never copied);
    embeds whose chrome cannot be minimised are not shown in the feed. Native creator
    uploads will replace embeds once server storage/moderation is live. */
 const channels={'OpenAI':'https://www.youtube.com/@OpenAI','Google DeepMind':'https://www.youtube.com/@googledeepmind','Google':'https://www.youtube.com/@Google','Microsoft':'https://www.youtube.com/@Microsoft'}
 return RK_SHORTS.map(r=>({kind:'yt',key:'yt:'+r.id,id:r.id,creator:r.creator,title:r.title,url:'https://www.youtube.com/shorts/'+r.id,channelUrl:r.channelUrl||channels[r.creator]||('https://www.youtube.com/results?search_query='+encodeURIComponent(r.creator))}))
}
function videos(){
 const list=videoList()
 return wrap('<div class="videoHead"><b>RozKhabar<span>AI</span> Videos</b>'+btn('go/creator/upload',svg('plus',18)+'Upload','uploadBtn','Upload news or video')+'</div>'+
 '<div class="reels" tabindex="0" aria-label="Videos. Scroll to change video. Double tap to like, tap for sound.">'+list.map((r,i)=>{
  const liked=state.likedVideos.includes(r.key),savedV=state.savedVideos.includes(r.key)
  const cCount=state.comments.filter(c=>c.story==='video:'+r.key&&!c.hidden).length
  return '<section class="reel" data-index="'+i+'"><div class="film" data-key="'+e(r.key)+'">'+
  '<img class="poster" src="https://i.ytimg.com/vi/'+e(r.id)+'/hqdefault.jpg" alt="">'+
  '<div class="playSpace"></div><div class="tapLayer" data-i="'+i+'" aria-hidden="true"></div><div class="heartPop" aria-hidden="true">❤️</div><div class="soundPop" aria-hidden="true"></div>'+
  (!state.sound?'<div class="soundHint">🔇 Sound ke liye tap karo</div>':'')+
  '<div class="reelRail">'+
   btn('vlike/'+i,svg('heart',25),'railBtn '+(liked?'marked':''),liked?'Remove like':'Like video')+'<small>Like</small>'+
   btn('vcomments/'+i,svg('message-circle',25),'railBtn','Comments')+'<small>'+(cCount||'Comments')+'</small>'+
   btn('vsave/'+i,svg('bookmark',25),'railBtn '+(savedV?'marked':''),savedV?'Remove from saved':'Save video')+'<small>Save</small>'+
   btn('vshare/'+i,svg('share-2',25),'railBtn','Share video')+'<small>Share</small></div>'+
  '<div class="reelText"><a class="creatorCredit" target="_blank" rel="noopener noreferrer" href="'+e(r.channelUrl)+'"><b>'+e(r.creator)+'</b><span>Original creator ↗</span></a><h3>'+e(r.title)+'</h3></div></div></section>'}).join('')+'</div>','videoPage')
}
let activeVideo=-1,videoPaused=false
function ytCmd(cmd,args){const f=$$('.film')[activeVideo]?.querySelector('iframe');if(f&&f.contentWindow)f.contentWindow.postMessage(JSON.stringify({event:'command',func:cmd,args:args||[]}),'https://www.youtube-nocookie.com')}
function activateVideo(i){
 const list=videoList(),r=list[i];if(!r)return
 $$('.film').forEach((f,j)=>{if(j!==i){f.querySelector('iframe')?.remove();f.classList.remove('playing')}})
 const film=$$('.film')[i];if(!film)return
 activeVideo=i;videoIndex=i;videoPaused=false
 if(film.querySelector('iframe'))return
 film.classList.add('playing')
 const src='https://www.youtube-nocookie.com/embed/'+r.id+'?autoplay=1&mute='+(state.sound?0:1)+'&playsinline=1&loop=1&playlist='+r.id+'&rel=0&modestbranding=1&controls=0&fs=0&disablekb=1&iv_load_policy=3&enablejsapi=1'
 film.querySelector('.playSpace').innerHTML='<iframe class="yt" src="'+src+'" title="'+e(r.title)+'" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
}
function stopAllReels(){$$('.film iframe').forEach(f=>f.remove());$$('.film').forEach(f=>f.classList.remove('playing'));activeVideo=-1}
function videosInit(){
 const feed=$('.reels');if(!feed)return
 const list=videoList();videoIndex=0
 requestAnimationFrame(()=>activateVideo(0))
 let ticking=false
 feed.onscroll=()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;
  const next=Math.min(list.length-1,Math.max(0,Math.round(feed.scrollTop/feed.clientHeight)))
  if(next!==videoIndex){videoIndex=next;activateVideo(next)}})}
 $$('.tapLayer').forEach(layer=>{
  let timer=null,press=null
  layer.addEventListener('pointerdown',()=>{press=setTimeout(()=>{videoPaused=!videoPaused;ytCmd(videoPaused?'pauseVideo':'playVideo');toast(videoPaused?'Paused':'Playing')},550)})
  layer.addEventListener('pointerup',()=>clearTimeout(press))
  layer.addEventListener('pointerleave',()=>clearTimeout(press))
  layer.addEventListener('click',()=>{
   const i=Number(layer.dataset.i)
   if(timer){clearTimeout(timer);timer=null;
    const r=videoList()[i]
    if(r&&!state.likedVideos.includes(r.key))act('vlike/'+i)
    const heart=layer.parentElement.querySelector('.heartPop');heart.classList.remove('show');void heart.offsetWidth;heart.classList.add('show')
    return}
   timer=setTimeout(()=>{timer=null;
    state.sound=!state.sound;persist()
    ytCmd(state.sound?'unMute':'mute');if(state.sound)ytCmd('setVolume',[100])
    $$('.soundHint').forEach(x=>x.remove())
    const pop=layer.parentElement.querySelector('.soundPop');pop.textContent=state.sound?'🔊':'🔇';pop.classList.remove('show');void pop.offsetWidth;pop.classList.add('show')
   },270)
  })
 })
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='videos')stopAllReels();else if(!document.hidden&&page==='videos')activateVideo(videoIndex)})
function creator(){
 const me=state.logged&&state.user,drafts=state.creatorDrafts||[]
 const head=back('profile')+titleBlock('Creator Studio','News aur video upload karo, apni audience banao, earning ka rasta yahin se shuru hoga.')
 if(part==='upload'){
  return wrap(head+'<form id="creatorUploadForm" class="box creatorForm">'+
  (me?'<p class="note">Creator: <b>'+e(me.name)+'</b> @'+e(me.handle)+'</p>':'<p class="note">Upload ke liye pehle sign in karo. Draft is device par save ho jayega.</p>'+btn('auth','Sign in','btn light'))+
  '<label>Type<select name="kind"><option value="video">Video news</option><option value="news">News post</option></select></label>'+
  '<label>Title<input name="title" required maxlength="120" placeholder="Khabar ka saaf title"></label>'+
  '<label>Category<select name="cat"><option>India</option><option>World</option><option>Politics</option><option>Business</option><option>Sports</option><option>Entertainment</option><option>Science</option><option>AI</option></select></label>'+
  '<label>Language<select name="lang"><option>English</option><option>Hindi</option><option>Hinglish</option><option>Tamil</option><option>Telugu</option><option>Bengali</option><option>Marathi</option><option>Kannada</option><option>Malayalam</option><option>Gujarati</option><option>Punjabi</option></select></label>'+
  '<label>Video / photo file<input name="file" type="file" accept="video/*,image/*"></label>'+
  '<label>Caption / summary<textarea name="caption" rows="4" maxlength="600" placeholder="Kya hua, kahan hua, source kya hai?"></textarea></label>'+
  '<label class="checkRow"><input type="checkbox" name="rights" required><span>Ye mera apna content hai ya mere paas iske rights hain. Kisi aur ka video/photo copy nahi hai.</span></label>'+
  '<button class="btn full" type="submit">Save draft</button>'+
  '<p class="small">Server upload abhi on nahi hai — draft is device par save hoga. Storage + moderation live hote hi yehi form publish karega.</p></form>','formPage')
 }
 if(part==='analytics'){
  return wrap(head+'<div class="statGrid creatorStats">'+
  [['Views','eye'],['Likes','heart'],['Watch time','clock-3'],['Followers','users-round'],['Earnings','badge-indian-rupee']].map(x=>'<div class="box"><b>'+svg(x[1],19)+x[0]+'</b><strong>—</strong><small>Server counting live hone par asal number yahan aayega</small></div>').join('')+
  '<div class="box"><b>'+svg('file-text',19)+'Drafts</b><strong>'+drafts.length+'</strong><small>Is device par saved</small></div></div>'+
  '<h2>Earning kab shuru hogi?</h2><div class="box explain"><p>Creator earning tab on hogi jab: server upload + moderation live ho, ad/sponsor revenue aaye, aur creator ki identity + bank/tax details verify ho jayein. Fake views ya fake earning kabhi nahi dikhayenge.</p></div>','narrow')
 }
 return wrap(head+
 '<section class="box creatorHero"><span class="kicker">GLOBAL NEWS SOCIAL PLATFORM</span><h2>'+(me?e(me.name):'Creator bano')+'</h2><p>'+(me?'@'+e(me.handle)+' · ':'')+'Apni khabar, apna video — duniya bhar ke viewers ke liye. Views, likes aur watch time asal server counting se dikhega.</p>'+
 '<div class="actionRow">'+btn('go/creator/upload',svg('clapperboard',18)+'Upload karo','btn')+btn('go/creator/analytics',svg('chart-no-axes-column',18)+'Analytics','btn light')+'</div></section>'+
 '<h2>Mere drafts ('+drafts.length+')</h2>'+
 (drafts.length?drafts.map((d,i)=>'<article class="box draftRow"><small>'+e(d.kind==='video'?'Video news':'News post')+' · '+e(d.cat)+' · '+e(d.lang)+' · Draft</small><h3>'+e(d.title)+'</h3><p>'+e(d.caption||'')+'</p>'+btn('deldraft/'+i,'Delete draft','textLink')+'</article>').join(''):empty('clapperboard','Abhi koi upload nahi','Pehli khabar ya video ka draft banao.','go/creator/upload','Upload karo'))+
 '<h2>Creator rules</h2><div class="box explain"><p>Sirf apna ya licensed content. Kisi aur ka video, photo ya khabar copy karna mana hai. Har upload moderation aur copyright check se guzrega.</p></div>','narrow')
}
function themePanel(welcome=false){
 return '<p>Pick a palette for every screen. You can change it anytime.</p><div class="swatches">'+themes.map(([id,label,ink,bg,fg])=>
 btn('theme/'+id,'<span class="swatch" style="background:'+bg+';color:'+ink+'"><b>Aa</b><i style="color:'+fg+'"></i><i></i></span><span class="swatchLabel">'+label+(state.theme===id?svg('circle-check',17):'')+'</span>','choice '+(state.theme===id?'selected':''),'','aria-pressed="'+(state.theme===id)+'"')).join('')+'</div>'+(welcome?'':btn('close','Done','btn full'))
}
function langPanel(welcome=false){
 return '<p>Language choose karo — khabar ki headline aur summary bhi usi language mein badlegi. Original source ka link hamesha rahega.</p><div class="languages">'+Object.keys(i18n).map((l,i)=>btn('lang/'+i,'<span><b lang="'+i18n[l][0]+'">'+l+'</b>'+(l!==langNames[i]?'<small>'+langNames[i]+'</small>':'')+'</span>'+(state.lang===l?svg('circle-check',18):''),'choice '+(state.lang===l?'selected':''),'','aria-pressed="'+(state.lang===l)+'"')).join('')+'</div>'+(welcome?'':btn('close','Done','btn full'))
}
function avatar(){return '<span class="avatar">'+(state.logged&&state.user?(state.user.photo?'<img src="'+state.user.photo+'" alt="Profile photo">':e(state.user.name[0]).toUpperCase()):svg('user-round',32))+'</span>'}
function profile(){
 const me=state.logged&&state.user
 return wrap(titleBlock(t(5))+'<div class="profileGrid"><section class="person box">'+avatar()+'<h2>'+e(me?me.name:'Guest reader')+'</h2>'+
 (me?'<small>@'+e(me.handle)+'</small><p>'+e(me.bio||'No bio yet')+'</p>'+btn('go/edit',svg('pencil',17)+'Edit profile','btn light'):'<p>Read without an account. Sign in karne par saved/liked har device par milega.</p>'+btn('auth',svg('log-in',18)+'Sign in or sign up','btn'))+
 '<p class="small">'+(me?'Signed in · library sync on hai':'Guest mode · sab is device par save hota hai')+'</p></section><section><h2>Your library</h2>'+panels([['go/saved','bookmark',t(4),'Stories',state.saved.length],['go/saved/liked','heart','Liked','Stories',state.liked.length],['go/saved/videos','square-play','Saved videos','Like + Save',[...new Set([...state.savedVideos,...state.likedVideos])].length],['go/ai/following','sparkles',t(29),'',state.follow.length],['go/mycomments','message-circle','My comments','',me?state.comments.filter(c=>!c.hidden).length:'']])+
 '<h2>Preferences</h2>'+panels([['language','languages',t(25),e(state.lang)],['themes','palette',t(26),themes.find(th=>th[0]===state.theme)[1]],['fontsize','a-large-small','Reading size',state.large?'Large':'Standard'],['go/security','shield-check','2-step verification',me?(state.two?'On · Preview':'Off'):'Authenticator app']])+
 '<h2>About the app</h2>'+panels([['go/creator','clapperboard','Creator Studio','Upload news/video · Analytics · Earning'],['tour','compass','Take the tour'],['refresh','refresh-cw','Refresh live news',rkLiveLabel()],['edition','info','About RozKhabarAI']])+'<h2>Android app</h2><a class="btn full" href="download.html">⬇ Download Android App (APK)</a><p class="small">Koi bhi download karke install kar sakta hai. Khabar update apne aap aata hai; naya app icon ke liye latest APK install karo.</p>'+
 (me?'<div class="actionRow">'+btn('logout',svg('log-out',18)+'Log out','btn light')+btn('deleteAsk','Delete my account','btn soft')+'</div>':'')+'</section></div>','profile page')
}
function editProfile(setup=false){
 const m=state.logged?state.user:null
 return '<form id="profileForm"><div class="editor">'+avatar()+btn('photo',svg('camera',17)+'Choose photo','btn light')+'<input type="file" hidden id="photo" accept="image/jpeg,image/webp,image/png"></div>'+
 '<label>Display name<input id="display" autocomplete="off" required maxlength="46" value="'+e(m?.name)+'" placeholder="Your name"></label>'+
 '<label>Username<div class="prefix"><span>@</span><input id="handle" autocomplete="off" required maxlength="24" value="'+e(m?.handle)+'" placeholder="yourname"></div></label><small>3–24 letters, numbers or underscores. Unique hai — jo pehle claim karega, usi ka hoga.</small><p id="userError" role="alert"></p>'+
 (!setup?'<label>Bio<textarea id="bio" maxlength="180" rows="3" placeholder="A little about you">'+e(m?.bio)+'</textarea></label>':'')+
 '<button class="btn full" type="submit">'+(setup?'Continue':'Save changes')+'</button>'+(setup?btn('guest','Continue as guest','textLink full'):'')+'</form>'
}
function edit(){return wrap(back('profile')+titleBlock('Edit profile','Username unique hai — pehle claim karne wale ka hoga.')+editProfile(),'formPage')}
function checkName(v){
 if(!/^[a-z0-9_]{3,24}$/.test(v))return 'Use 3–24 letters, numbers or underscores.'
 if(/^(admin|administrator|official|rozkhabar|arcturia|support|owner|moderator|muse)/.test(v))return 'This username is reserved. Choose a different one.'
 if(['reader'].includes(v)&&state.user?.handle!==v)return 'This username is already used by someone else.'
 return ''
}
let newPhoto=''
function cropImage(file){
 if(!file||!['image/jpeg','image/webp','image/png'].includes(file.type))return toast('Choose a PNG, JPEG or WebP photo.')
 const src=URL.createObjectURL(file),im=new Image()
 im.onload=()=>{
  URL.revokeObjectURL(src)
  modal('Crop profile photo','<div class="cropper"><canvas id="crop" aria-label="Drag to reposition profile picture" width="480" height="480" tabindex="0"></canvas></div><label class="zoom">'+svg('zoom-out')+'<input id="zoom" aria-label="Zoom" type="range" min="1" max="4" step="0.01" value="1">'+svg('zoom-in')+'</label><p class="small">Drag or use the arrow keys to centre your photo.</p>'+btn('applycrop','Use photo','btn full'),'smallDialog')
  const can=$('#crop'),ctx=can.getContext('2d');let zoom=1,x=0,y=0,last
  function paint(){
   const scale=Math.max(480/im.naturalWidth,480/im.naturalHeight)*zoom,w=im.naturalWidth*scale,h=im.naturalHeight*scale
   x=Math.max((480-w)/2,Math.min(x,(w-480)/2));y=Math.max((480-h)/2,Math.min(y,(h-480)/2))
   ctx.fillStyle='#fff';ctx.fillRect(0,0,480,480);ctx.drawImage(im,(480-w)/2+x,(480-h)/2+y,w,h)
  }
  paint();can.onpointerdown=ev=>{last=ev;can.setPointerCapture(ev.pointerId)}
  can.onpointermove=ev=>{if(last){x+=(ev.clientX-last.clientX)*480/can.clientWidth;y+=(ev.clientY-last.clientY)*480/can.clientWidth;last=ev;paint()}}
  can.onpointerup=can.onpointercancel=()=>last=null
  can.onkeydown=ev=>{if(ev.key.startsWith('Arrow')){ev.preventDefault();x+=ev.key==='ArrowLeft'?-10:ev.key==='ArrowRight'?10:0;y+=ev.key==='ArrowUp'?-10:ev.key==='ArrowDown'?10:0;paint()}}
  $('#zoom').oninput=ev=>{zoom=Number(ev.target.value);paint()}
 }
 im.onerror=()=>{URL.revokeObjectURL(src);toast('Unable to open that photo.')}
 im.src=src
}
function auth(){
 const reg=part==='signup',otp=part==='email',verify=part==='verify'
 let body=''
 if(verify){
  body='<div class="iconBlock">'+svg('mail-check',29)+'</div><h2>Check your email</h2><p>6-digit code bheja hai. Code yahan daalo.</p><form id="otpVerifyForm"><input class="otp" name="code" aria-label="Six digit code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required><p class="error" role="alert"></p><button type="submit" class="btn full">Verify & sign in</button></form>'+btn('resendOtp','Resend code','textLink')+btn('go/auth','Other sign-in options','textLink')
 }else{
  body='<h1>'+(reg?'Create an account':otp?'Email code':'Welcome back')+'</h1><p>'+(reg?'Saved stories, likes aur videos — sab ek account mein.':'Pick how you’d like to sign in.')+'</p>'+
  btn('google','<img src="'+asset('icons/google.svg')+'" width="22" alt="">Continue with Google','btn light full')+
  '<div class="or">or</div>'+
  (otp
   ?'<form id="otpForm"><label>Email<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label><button class="btn full" type="submit">Send 6-digit code</button></form>'
   :'<form id="authForm" data-signup="'+(reg?'1':'')+'"><label>Email<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label><label>Password<div class="prefix"><input name="password" id="authPassword" type="password" autocomplete="'+(reg?'new-password':'current-password')+'" required minlength="8" placeholder="Kam se kam 8 characters">'+ib('eye','eye','Show password',18)+'</div></label><button class="btn full" type="submit">'+(reg?'Sign up with email':'Sign in')+'</button></form>')+
  btn('go/auth/'+(otp?'login':'email'),svg(otp?'key-round':'mail',18)+(otp?'Use password':'Use email OTP'),'btn light full')+
  btn('go/auth/'+(reg?'login':'signup'),reg?'Already registered? Sign in':'New here? Create an account','textLink')
 }
 return wrap('<div class="authCard box">'+body+btn('guest','Continue as guest','textLink')+'</div>','formPage auth')
}
function confirmLogin(){
 if(!state.user)return go('setup')
 state.logged=true;persist()
 let to=backAuth||'profile';backAuth='';go(to);toast('Signed in to your local preview')
}
function nextLogin(){if(state.two&&state.user)return go('auth/second');confirmLogin()}
function security(){
 let me=(state.logged&&state.user)||part==='sample'
 return wrap(back('profile')+titleBlock('2-step verification','Use an authenticator app for a second sign-in check.')+
 '<div class="box securityCard"><div class="between"><b>Authenticator app</b><span class="chip">'+(me&&state.two?'On · preview':'Off')+'</span></div>'+
 (!me?'<p>Sign in to try the setup screen.</p>'+btn('authForSecurity','Sign in','btn'):state.two?'<p>Next time you use the sample sign-in, you’ll see the six-digit verification screen.</p>'+btn('disableTwo','Turn off preview','btn light'):
 '<ol><li>Open your authenticator and choose Add account.</li><li>Scan the QR code provided by the live app.</li><li>Enter the 6-digit code to finish.</li></ol><img src="icons/demo-qr.svg" width="180" alt="Non-functional sample QR code"><p class="note small">Design sample only. This QR code cannot set up protection. Use <b>123456</b> to preview the next step.</p><form id="twoForm"><input class="otp" placeholder="000000" aria-label="Preview code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required><p class="error" role="alert"></p><button type="submit" class="btn full">Enable preview</button></form>')+'</div>','formPage')
}
function myComments(){
 const mine=state.comments.filter(c=>!c.hidden)
 return wrap(back('profile')+titleBlock('My comments')+(state.logged?mine.length?mine.map(c=>'<div class="box explain"><h3>'+btn('go/article/'+c.story+'/comments',e(byId(c.story)?.title),'storyTitle')+'</h3><p>'+e(c.text)+'</p>'+btn('delcomment/'+c.id,'Delete','textLink')+'</div>').join(''):empty('message-circle','Nothing posted yet','Your comments will appear here.','go/news','Read news'):empty('lock-keyhole','Sign in to view comments','The sign-in preview uses sample details.','auth','Sign in')))
}
function welcome(){
 let i=Number(part)||1;if(i<1||i>5)i=1
 const cards=[['nisar','News you can check','Read the day’s big stories with a short summary and a link to the original report.'],['in06','See what’s confirmed','Fact and Unknown show which details have evidence and which questions are still open.'],['wo03','A space for AI','Follow tools you use and find AI stories in one place, separate from the news feed.']]
 let a=cards[i-1]
 return wrap('<div class="onboard"><div class="between"><span class="kicker">WELCOME · '+i+' / 6</span>'+btn('guest','Skip to news','textLink')+'</div>'+
 (a?'<figure>'+photo(byId(a[0]),'welcomePhoto',true)+credit(byId(a[0]))+'</figure><h1>'+a[1]+'</h1><p>'+a[2]+'</p>':'<h1>'+(i===4?'Choose your language':'Choose your colours')+'</h1>'+(i===4?langPanel(true):themePanel(true)))+
 '<div class="between steps">'+(i>1?btn('go/welcome/'+(i-1),'Back','btn light'):'<span></span>')+'<div class="progress">'+[1,2,3,4,5,6].map(k=>'<i class="'+(i===k?'active':'')+'"></i>').join('')+'</div>'+btn('go/'+(i===5?'setup':'welcome/'+(i+1)),'Continue','btn')+'</div></div>','welcome')
}
function setup(){return wrap('<span class="kicker">PROFILE SETUP</span>'+titleBlock('Choose your name','Create a local reader profile to try the app. You can also continue as a guest.')+editProfile(true),'formPage')}
function coming(){
 return wrap('<section class="coming"><div><span class="kicker">COMING SOON</span><h1>Roz ki khabar.<br>AI ki duniya.</h1><p>RozKhabarAI is getting a new look. Read the story, check the source and see what’s still unknown.</p>'+btn('go/welcome/1','Preview the experience','btn')+'</div><figure>'+photo(lead,'comingPic',true)+credit(lead)+'</figure></section>','page')
}
function updateBanner(){return '<div class="wrap update">'+svg('refresh-cw',20)+'<div><b>App update available hai</b><small>Naya version taiyaar hai. Update na karo to purana version bhi chalta rahega.</small></div><div class="flex">'+btn('install','Update karo','btn')+btn('later','Baad mein','textLink')+'</div></div>'}
function admin(){
 const pick=part||'dashboard'
 let body='',offline='<p class="note">Owner design preview · No connection to production. All changes below affect this browser only.</p>'
 if(pick==='dashboard')body='<div class="statGrid">'+[['Users','users-round'],['Comments','message-circle'],['Reports','flag'],['Saved items','bookmark'],['Devices','monitor-smartphone']].map(([l,ic])=>'<div class="box"><b>'+svg(ic,19)+l+'</b><strong>—</strong><small>Server offline</small></div>').join('')+'</div><h2>New users</h2><p class="note">Waiting for an authorised server connection.</p>'
 if(pick==='comments')body=state.comments.map(c=>'<div class="adminRow"><div><b>'+e(byId(c.story).title)+'</b><p>'+e(c.text)+'</p></div>'+btn('hideComment/'+c.id,c.hidden?'Restore':'Hide','btn soft')+'</div>').join('')||empty('message-circle','No preview comments','Comments from this browser appear here.')
 if(pick==='reports')body=state.reports.map((r,i)=>'<div class="adminRow"><div><b>'+e(byId(r.id).title)+'</b><p>'+e(r.note)+'</p></div>'+(r.status?'<span class="chip">'+r.status+'</span>':'<div class="flex">'+btn('review/'+i+'/Reviewed','Reviewed','btn soft')+btn('review/'+i+'/Dismissed','Dismiss','textLink')+'</div>')+'</div>').join('')||empty('flag','No reports','Use the flag at the end of a story to preview a report.')
 if(pick==='content')body=stories.map(s=>'<div class="adminRow"><div><b>'+e(s.title)+'</b><p class="small">'+s.cat+' · '+dateOf(s,true)+'</p></div>'+btn('hideStory/'+s.id,state.hide.includes(s.id)?'Restore':'Hide','btn soft')+'</div>').join('')
 return wrap(titleBlock('Admin panel','Owner view · Design sample')+offline+segmented(['dashboard','comments','reports','content'].map(a=>['admin/'+a,a[0].toUpperCase()+a.slice(1)]),'admin/'+pick)+body)
}
function preview(){
 return wrap(titleBlock('Design previews','Explore the reader experience with a dated archive. Account and update actions are simulations in this browser.')+
 (window===window.top?'<a class="btn light" href="review.html#news">'+svg('monitor-smartphone')+'Compare 38 views</a>':'')+
 '<h2>First visit</h2>'+panels([['go/coming','newspaper','Coming soon'],['go/welcome/1','panels-top-left','Three welcome screens'],['go/welcome/4','languages','Language'],['go/welcome/5','palette','Colour palette'],['go/setup','circle-user-round','Profile setup'],['tour','compass','Guided tour']])+
 '<h2>Reader</h2>'+panels([['go/news','newspaper','News feed'],['go/news/India','flag','India edition'],['go/article/nisar','book-open','Story and fact check'],['go/article/nisar/detail','list','More detail'],['share/nisar','share-2','Share menu'],['go/article/nisar/comments','message-circle','Comments'],['go/search','search','Search'],['go/ai','trophy','Tool rankings'],['go/ai/rank/0','sparkles','Tool detail'],['go/ai/global','globe','AI global news'],['go/videos','square-play','Creator videos'],['go/videos/ad','clapperboard','Sponsored reel'],['go/saved','bookmark','Saved stories']])+
 '<h2>Account and app</h2>'+panels([['go/profile','user-round','Profile'],['auth','key-round','Sign in and sign up'],['go/auth/email','mail','Email OTP'],['go/security','shield-check','2-step setup','Sign in to the sample profile to continue'],['update','refresh-cw','Update banner'],['toggleAds','panel-top-open',state.ad?'Hide sample ad slots':'Show sample ad slots','Feed and article only']]),'narrow preview')
}
function showTour(){
 if(tour<0)return
 let [slug,ico]=navs[tour],item=$('#nav-'+slug)
 const brief=['Browse categories, then open any story to check its facts and sources.','Compare AI tools, follow your favourites and catch up on AI news.','Swipe up to move through videos from their original creators.','Find your bookmarked stories and followed tools here.','Change your theme, language and reading preferences.']
 document.body.classList.add('inTour')
 $$('.navitem').forEach(z=>z.classList.toggle('tourActive',z===item))
 let place=document.createElement('div');place.id='tour';place.innerHTML='<div class="tourCard" role="dialog" aria-label="Guided tour"><span class="kicker">QUICK TOUR · '+(tour+1)+' / 5</span><h2>'+svg(ico,22)+t(tour+1)+'</h2><p>'+brief[tour]+'</p><div class="between">'+btn('endtour','Skip tour','textLink')+btn('tourstep',tour===4?'Finish':'Next','btn')+'</div></div>'
 document.body.appendChild(place);let r=item.getBoundingClientRect(),box=$('.tourCard')
 box.style.left=Math.max(14,Math.min(innerWidth-box.offsetWidth-14,r.left+(r.width-box.offsetWidth)/2))+'px'
 box.querySelector('.btn').focus({preventScroll:true})
}
function stopTour(){tour=-1;document.body.classList.remove('inTour');$('#tour')?.remove();$$('.tourActive').forEach(z=>z.classList.remove('tourActive'))}
function slide(num){
 let len=Math.min(5,filtered().length)
 leadNo=num==='next'?(leadNo+1)%len:num==='prev'?(leadNo+len-1)%len:Number(num)
 const node=document.createElement('template');node.innerHTML=home()
 $('.home').replaceWith(node.content.querySelector('.home'))
 $('[data-a="slide/'+num+'"]')?.focus({preventScroll:true})
}
// File readers can restrict history in local documents. Keep a route in memory in that case.
let localRoute = window.RK_INITIAL || ''
const localTrail = []
const path=()=>localRoute || location.hash.slice(1) || 'news'
function go(to,replace=false){
 if(page==='search'&&query)rememberQuery()
 closeSheet();stopTour();scrolls[path()]=window.scrollY
 if(to.startsWith('news'))leadNo=0
 if(!to.startsWith('news'))updateVisible=false
 if(to.startsWith('search')&&page!=='search')query=''
 if(to!==path()){
  if(localRoute){if(!replace)localTrail.push(path());localRoute=to}
  else try{history[replace?'replaceState':'pushState']({roz:true},'','#'+to)}
  catch{if(!replace)localTrail.push(path());localRoute=to}
 }
 render()
}
function render(keep=false,y=0){
 theme()
 let oldY=scrollY
 let opened=keep?$$('details[open]').map(x=>x.parentElement.id||x.id):[]
 ;[page,part='',extra='']=path().split('/')
 if(page==='start'){go(state.onboarded?'news':'welcome/1',true);return}
 function videosComingSoon(){return wrap('<section class="box" style="text-align:center;padding:48px 24px;margin-top:24px"><div style="font-size:52px">🎬</div><span class="kicker">ROZKHABARAI VIDEOS</span><h1>Coming Soon</h1><p>Creator videos jald aa rahe hain. Tab tak taaza khabar News mein padho.</p>'+btn('go/news','News padho','btn')+'</section>')} const views={news:home,article:()=>article(byId(part)),ai,videos:videosComingSoon,saved,profile,creator,edit:()=>state.logged?edit():profile(),search,auth,security,setup,welcome,coming,preview,admin,mycomments:myComments}
 if(!Object.keys(views).includes(page))page='news'
 const bare=['welcome','setup','auth','coming'].includes(page)
 document.body.dataset.view=page
 document.title='RozKhabarAI · '+(page==='article'?byId(part)?.title||'Article':page[0].toUpperCase()+page.slice(1))
 if(!keep)newPhoto=''
 root.innerHTML=(bare?'<header class="simple"><div class="mast wrap">'+logo()+ib('go/news','x','Return to news')+'</div></header>':header())+views[page]()+(!bare&&page!=='videos'?footer():'')
 const cat=$('.cat.picked')||$('.segments .sel')
 if(cat)cat.parentElement.scrollLeft=Math.max(0,cat.offsetLeft-cat.parentElement.offsetLeft-80)
 if(keep)$$('details').forEach(x=>{if(opened.includes(x.parentElement.id||x.id))x.open=true})
 if(page==='videos')videosInit()
 if(page==='article'&&extra==='share'&&!keep&&byId(part))shareStory(byId(part))
 if(page==='search')$('#q').focus({preventScroll:true})
 if(page==='edit'||page==='setup')$('#photo')?.addEventListener('change',ev=>{cropImage(ev.target.files[0]);ev.target.value=''})
 window.scrollTo(0,keep?oldY:y)
 if(!keep&&page==='article'&&['comments','detail'].includes(extra))$(extra==='comments'?'#comments':'#more')?.scrollIntoView({block:'start'})
 if(!keep&&page==='news'&&part==='ad')$('.houseAd')?.scrollIntoView({block:'center'})
 if(!keep&&page==='ai'&&extra!=='')$('#tool-'+Number(extra))?.scrollIntoView({block:'start'})
}
window.addEventListener('popstate',()=>{closeSheet();stopTour();render(false,scrolls[path()]||0)})
window.addEventListener('resize',()=>{if(tour>=0){$('#tour')?.remove();showTour()}})
function toggle(a,v){if(a.includes(v))a.splice(a.indexOf(v),1);else a.unshift(v)}
function resetReader(){
 state.logged=false;backAuth='';state.comments=[];state.reports=[];state.follow=[];state.saved=[];state.user=null;state.two=false;state.hist=[];state.onboarded=false;newPhoto='';persist();go('news',true)
}
function act(action){
 let [a,v,w]=action.split('/')
 if(a==='go')return go(action.slice(3))
 if(a==='back'){
  if(localRoute)return go(localTrail.pop()||action.slice(5),true)
  return history.state?.roz?history.back():go(action.slice(5))
 }
 if(a==='close')return closeSheet()
 if(a==='slide')return slide(v)
 if(a==='save'){
  toggle(state.saved,v);persist()
  const s=byId(v);if(s)rkSyncItem('article',v,s.title,s.sources[0][1],state.saved.includes(v))
  if(page==='saved')render(true)
  else $$('[data-a="save/'+v+'"]').forEach(b=>b.outerHTML=saveButton(byId(v),b.classList.contains('btn')))
  return toast(state.saved.includes(v)?'Saved ✓ Saved tab mein milega':'Removed from saved')
 }
 if(a==='like'){
  toggle(state.liked,v);persist()
  const ls=byId(v);if(ls)rkSyncItem('article','like:'+v,ls.title,ls.sources[0][1],state.liked.includes(v))
  if(page==='saved')render(true)
  else $$('[data-a="like/'+v+'"]').forEach(b=>b.outerHTML=likeButton(byId(v),b.classList.contains('btn')))
  return toast(state.liked.includes(v)?'Liked ❤️ Liked tab mein milega':'Like hataya')
 }
 if(a==='loadMore'){feedLimit+=30;return render(true)}
 if(a==='loadMoreSearch'){searchLimit+=30;$('#results').innerHTML=results();return}
 if(a==='refresh'){rkRefresh();return}
 if(a==='vmode'){state.videoMode=v;persist();videoIndex=0;return render()}
 if(a==='sound'){state.sound=!state.sound;persist();ytCmd(state.sound?'unMute':'mute');return toast(state.sound?'Sound on 🔊':'Sound off 🔇')}
 if(a==='vlike'||a==='vsave'){
  const r=videoList()[Number(v)];if(!r)return
  const arr=a==='vlike'?state.likedVideos:state.savedVideos
  toggle(arr,r.key);state.videoMeta[r.key]={title:r.title,creator:r.creator,kind:r.kind,id:r.id,code:r.code};persist()
  rkSyncItem('video',a==='vlike'?'like:'+r.key:r.key,r.title,r.url,arr.includes(r.key))
  const btnEl=document.querySelector('[data-a="'+a+'/'+v+'"]');if(btnEl)btnEl.classList.toggle('marked',arr.includes(r.key))
  return toast(arr.includes(r.key)?(a==='vlike'?'Liked ❤️ Saved tab ke Videos mein milega':'Saved ✓ Saved tab ke Videos mein milega'):'Hataya gaya')
 }
 if(a==='vcomments'){
  const r=videoList()[Number(v)];if(!r)return
  const mine=state.comments.filter(c=>c.story==='video:'+r.key&&!c.hidden)
  return modal('Comments','<p class="small">Original creator: <a target="_blank" rel="noopener noreferrer" href="'+e(r.channelUrl)+'"><b>'+e(r.creator)+' ↗</b></a> · '+e(r.title)+'</p>'+
  (state.logged?'<form id="videoCommentForm" data-id="'+e(r.key)+'"><textarea aria-label="Add a comment" maxlength="600" rows="3" placeholder="Apna comment likho…" required></textarea><button class="btn full" type="submit">Post comment</button></form>':'<p>Comment karne ke liye sign in karo.</p>'+btn('auth','Sign in','btn full'))+
  (mine.length?mine.map(c=>'<div class="comment flex">'+avatar()+'<div><b>'+e(state.user?.name||'Reader')+'</b><p>'+e(c.text)+'</p></div></div>').join(''):'<p class="small">Abhi koi comment nahi. Pehla comment tum karo.</p>'))
 }
 if(a==='deldraft'){state.creatorDrafts.splice(Number(v),1);persist();render(true);return toast('Draft delete ho gaya')}
 if(a==='vshare'){
  const r=videoList()[Number(v)];if(!r)return
  if(navigator.share)return navigator.share({title:r.title,url:r.url}).catch(()=>{})
  return navigator.clipboard?.writeText(r.url).then(()=>toast('Video link copy ho gaya')).catch(()=>toast(r.url))
 }
 if(a==='follow'){
  toggle(state.follow,Number(v));persist();rkSyncItem('ai_tool',String(v),(toolList[Number(v)]||{}).name||'',(toolList[Number(v)]||{}).url||'',state.follow.includes(Number(v)));render(true);return toast(state.follow.includes(Number(v))?'Added to My tools':'Removed from My tools')
 }
 if(a==='themes')return modal(t(26),themePanel())
 if(a==='language')return modal(t(25),langPanel())
 if(a==='theme'||a==='lang'){
  if(a==='lang'){state.lang=Object.keys(i18n)[Number(v)];persist();render(true)}
  else{state.theme=v;theme();persist();if(page==='welcome')render(true)}
  if(sheet.open)act(a==='lang'?'language':'themes')
  return
 }
 if(a==='fontsize')return modal('Reading size','<p>Adjust article summaries, facts and details.</p>'+panels([['size/normal','type','Standard','',!state.large?svg('check'):''],['size/large','a-large-small','Large','',state.large?svg('check'):'']]),'smallDialog')
 if(a==='size'){state.large=v==='large';persist();closeSheet();return render(true)}
 if(a==='sources')return modal('Sources & credits',sources(byId(v)))
 if(a==='share')return shareStory(byId(v))
 if(a==='copy'){
  const href=activeShare.sources[0][1]
  const fallback=()=>{modal('Copy publisher link','<input readonly id="copylink" aria-label="Original link" value="'+e(href)+'">');$('#copylink').select()}
  if(!navigator.clipboard?.writeText)return fallback()
  return navigator.clipboard.writeText(href).then(()=>{closeSheet();toast('Original link copied')}).catch(fallback)
 }
 if(a==='sharecard')return cardDownload()
 if(a==='nativeShare')return navigator.share({title:activeShare.title,url:activeShare.sources[0][1]}).catch(()=>{})
 if(a==='edition')return modal('30 July 2025 · Archive','<p>News mein saari khabar (India highlighted), AI ki khabar sirf AI News & Tools mein. Har story mein summary, Fact | Unknown aur original publisher ka link.</p><p>News auto-update hoti rehti hai — legal publisher sources se, headline + summary + link ke saath. Fake views ya copy kiya content kabhi nahi.</p><p class="small">RozKhabarAI · Owned and managed by Arcturia Studio</p>'+btn('go/preview','Explore design previews','btn full'))
 if(a==='alerts'){
  state.read=true;persist();$('.unread')?.classList.remove('unread')
  return modal('Notifications',panels([['refresh','refresh-cw','Fresh news lao',rkLiveLabel()],['go/ai','sparkles','AI tools ranking','Most famous & most used in India'],['go/videos','square-play','Videos','Scroll karo, video khud chalega']]),'smallDialog')
 }
 if(a==='clearHistory'){state.hist=[];persist();$('#results').innerHTML=results();return}
 if(a==='query'||a==='clearQ'){query=a==='query'?decodeURIComponent(v):'';$('#q').value=query;$('#results').innerHTML=results();$('#q').focus();return}
 if(a==='report')return modal('Report this story','<form id="reportForm" data-id="'+v+'"><label>What needs a review?<select id="issue"><option>Inaccurate information</option><option>Misleading headline</option><option>Broken link</option><option>Photo or credit issue</option></select></label><p class="small">Team is story ko review karegi.</p><button type="submit" class="btn full">Save report</button></form>')
 if(a==='delcomment'){state.comments=state.comments.filter(c=>c.id!==v);persist();render(true);return toast('Comment deleted')}
 if(a==='hideComment'){let c=state.comments.find(c=>c.id===v);c.hidden=!c.hidden;persist();return render(true)}
 if(a==='hideStory'){toggle(state.hide,v);leadNo=0;persist();return render(true)}
 if(a==='review'){state.reports[v].status=w;persist();return render(true)}
 if(a==='play')return activateVideo(Number(v))
 if(a==='nextvideo'||a==='prevvideo')return $('.reels').scrollBy({top:(a==='nextvideo'?1:-1)*$('.reels').clientHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
 if(a==='embedhelp')return modal('Video playback','<p>Video scroll karte hi khud chalta hai. Pehle mute rehta hai — browser ka rule hai, ek tap par sound on. Double tap = like, long press = pause. Har video par original creator ka naam aur unke channel ka link hai.</p><p>Like/Save kiya video Saved tab ke Videos mein milega.</p><p class="small">Koi creator video copy nahi hota — official embed hi chalta hai.</p>')
 if(a==='auth'||a==='logincomment'||a==='authForSecurity'){backAuth=a==='logincomment'?'article/'+v+'/comments':a==='authForSecurity'?'security':'';return go('auth')}
 if(a==='google')return rkGoogle()
 if(a==='resendOtp'){const em=sessionStorage.getItem('rk-otp-email');return em?rkOtpSend(em):go('auth/email')}
 if(a==='eye'){let inp=$('#authPassword');if(inp)inp.type=inp.type==='password'?'text':'password';return}
 if(a==='disableTwo'){state.two=false;persist();return render(true)}
 if(a==='logout')return rkLogout()
 if(a==='deleteAsk')return modal('Delete preview account?','<p>Your local profile, comments, follows and saved stories will be removed. This affects only this browser.</p>'+btn('deleteLocal','Delete local account','btn full')+btn('close','Cancel','btn light full'),'smallDialog')
 if(a==='deleteLocal'){resetReader();return toast('Local account deleted')}
 if(a==='photo')return $('#photo').click()
 if(a==='applycrop'){newPhoto=$('#crop').toDataURL('image/jpeg',.88);closeSheet();$('.editor .avatar').innerHTML='<img src="'+newPhoto+'" alt="Cropped picture">';return}
 if(a==='guest'){state.onboarded=true;if(page==='setup'||page==='auth')state.logged=false;backAuth='';persist();go('news',true);return}
 if(a==='tour'){go('news');tour=0;showTour();return}
 if(a==='tourstep'){let next=tour+1;stopTour();if(next<5){tour=next;showTour()}return}
 if(a==='endtour'){stopTour();return}
 if(a==='update'){go('news');updateVisible=true;return render()}
 if(a==='install'||a==='later'){updateVisible=false;if(part==='update')go('news',true);state.update=a==='later'?Date.now()+604800000:-1;persist();render(true);return toast(a==='install'?'Update ho gaya. Purana version bhi chalta rahega.':'Reminder 7 din ke liye band')}
 if(a==='adOff'&&part==='ad')return go('news',true)
 if(a==='toggleAds'||a==='adOff'){state.ad=a==='toggleAds'?!state.ad:false;persist();return a==='adOff'?render(true):go('news')}
}
document.addEventListener('click',ev=>{if(ev.target.closest('.skip')){ev.preventDefault();let target=$('#main');target.tabIndex=-1;target.focus();target.scrollIntoView();return}const el=ev.target.closest('[data-a]');if(el&&!el.disabled)act(el.dataset.a)})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'&&tour>=0)stopTour()
 if(ev.key==='Tab'&&tour>=0){ev.preventDefault();let buttons=$$('#tour button');(buttons[0]===document.activeElement?buttons[1]:buttons[0]).focus()}
 if(ev.key==='/'&&!sheet.open&&!['TEXTAREA','SELECT','INPUT'].includes(ev.target.tagName)&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();go('search')}
 if(ev.target.id==='q'&&ev.key==='Enter'){
  ev.preventDefault();rememberQuery()
  let first=$('#results .setting');if(first)first.click();else $('#q').blur()
 }
})
document.addEventListener('input',ev=>{
 if(ev.target.id==='q'){query=ev.target.value;$('#results').innerHTML=results()}
 if(ev.target.id==='handle'){$('#userError').textContent=checkName(ev.target.value.trim().toLowerCase())}
})
document.addEventListener('submit',ev=>{
 ev.preventDefault();let f=ev.target
 if(f.id==='authForm'){const em=f.email.value.trim(),pw=f.password.value;if(!em||pw.length<8)return toast('Email aur 8+ character password daalo');return rkEmailAuth(em,pw,f.dataset.signup==='1')}
 if(f.id==='otpForm'){const em=f.email.value.trim();if(!em)return toast('Email daalo');return rkOtpSend(em)}
 if(f.id==='otpVerifyForm'){const code=f.code.value.trim();if(code.length!==6)return toast('6-digit code daalo');return rkOtpVerify(code)}
 if(f.id==='twoForm'){return toast('2-step setup Profile se hoga')}
 if(f.id==='profileForm'){
  const name=$('#display').value.trim(),handle=$('#handle').value.trim().toLowerCase(),message=checkName(handle)
  if(!name||message){$('#userError').textContent=!name?'Enter a display name.':message;return}
  const finish=()=>{state.user=Object.assign({},state.user,{name,handle,bio:$('#bio')?.value.trim()||state.user?.bio||'',photo:newPhoto||state.user?.photo||''});state.logged=true;state.onboarded=true;persist();if(window.rkSyncProfile)rkSyncProfile();
   if(page==='edit')return go('profile',true)
   if(backAuth){let dest=backAuth;backAuth='';return go(dest,true)}
   return act('tour')}
  if(state.user&&state.user.uid&&state.user.handle!==handle){
   $('#userError').textContent='Username claim ho raha hai…'
   rkClaimUsername(handle).then(r=>{if(r.ok){toast('@'+handle+' tumhara ho gaya 🎉');finish()}else{$('#userError').textContent=r.msg}})
   return
  }
  return finish()
 }
 if(f.id==='creatorUploadForm'){
  const fd=new FormData(f)
  state.creatorDrafts=state.creatorDrafts||[]
  state.creatorDrafts.unshift({kind:fd.get('kind'),title:String(fd.get('title')||'').trim(),cat:fd.get('cat'),lang:fd.get('lang'),caption:String(fd.get('caption')||'').trim(),fileName:(f.file.files[0]||{}).name||'',at:Date.now()})
  persist();go('creator',true);return toast('Draft save ho gaya ✓ Server upload on hote hi publish hoga')
 }
 if(f.id==='videoCommentForm'){
  let text=f.querySelector('textarea').value.trim();if(!text||!state.logged)return
  state.comments.unshift({id:String(Date.now()),story:'video:'+f.dataset.id,text});persist()
  if(window.rkPostComment)rkPostComment('video:'+f.dataset.id,text).then(r=>{if(!r.ok)toast(r.msg)})
  closeSheet();render(true);return toast('Comment post ho gaya')
 }
 if(f.id==='commentForm'){
  let text=f.querySelector('textarea').value.trim();if(!text||!state.logged)return
  state.comments.unshift({id:String(Date.now()),story:f.dataset.id,text});persist();if(window.rkPostComment)rkPostComment(f.dataset.id,text).then(r=>{if(!r.ok)toast(r.msg)})
  $('#comments').outerHTML=comments(byId(f.dataset.id));return toast('Comment post ho gaya')
 }
 if(f.id==='reportForm'){state.reports.unshift({id:f.dataset.id,note:$('#issue').value});persist();closeSheet();return toast('Report mil gaya. Dhanyavaad.')}
})
let touch=null
document.addEventListener('touchstart',ev=>{touch=ev.target.closest('.heroMedia')?ev.touches[0]:null},{passive:true})
document.addEventListener('touchend',ev=>{if(!touch)return;let dx=ev.changedTouches[0].clientX-touch.clientX,dy=ev.changedTouches[0].clientY-touch.clientY;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.8)slide(dx<0?'next':'prev');touch=null},{passive:true})
render()
if(window!==window.top){
 const reviewOrigin=window.RK_HOST||location.origin
 const localDocument=['file:','about:'].includes(location.protocol)&&['file://','null'].includes(reviewOrigin)
 const syncReview=()=>window.parent.postMessage({reader:state.theme,path:path()},localDocument?'*':reviewOrigin)
 window.addEventListener('message',ev=>{
  if(ev.source!==window.parent||(!localDocument&&ev.origin!==reviewOrigin)||!themes.some(t=>t[0]===ev.data?.palette))return
  state.theme=ev.data.palette;theme();persist();syncReview()
  if(page==='welcome'&&part==='5')render(true)
  if(sheet.open&&sheet.querySelector('.swatches'))act('themes')
 })
 document.addEventListener('click',syncReview)
 window.addEventListener('popstate',syncReview)
 syncReview()
}
if(page==='news'&&part==='tour'){tour=0;showTour()}
