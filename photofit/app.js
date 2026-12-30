// PhotoFit — sab kuch browser mein. Photo server par kabhi nahi jati.
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];

function loadImage(file){return new Promise((res,rej)=>{const img=new Image();const url=URL.createObjectURL(file);
  img.onload=()=>{URL.revokeObjectURL(url);res(img)};img.onerror=rej;img.src=url;});}

// Center-crop karke exact pixel size ka canvas, safed background par
function drawSized(img,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,w,h);
  const ta=w/h, ia=img.naturalWidth/img.naturalHeight;
  let sw,sh,sx,sy;
  if(ia>ta){sh=img.naturalHeight;sw=sh*ta;sx=(img.naturalWidth-sw)/2;sy=0;}
  else{sw=img.naturalWidth;sh=sw/ta;sx=0;sy=(img.naturalHeight-sh)/2;}
  x.imageSmoothingQuality='high';x.drawImage(img,sx,sy,sw,sh,0,0,w,h);
  return c;
}
const toBlob=(c,q)=>new Promise(r=>c.toBlob(r,'image/jpeg',q));

// JPEG quality ghata-badha kar exact KB range mein lao (min se kam bhi reject hota hai!)
async function fitKB(canvas,minKB,maxKB){
  const min=minKB*1024,max=maxKB*1024;
  let c=canvas,best=null;
  for(let scale=0;scale<6;scale++){
    let lo=0.05,hi=1;best=null;
    for(let i=0;i<14;i++){
      const q=(lo+hi)/2,b=await toBlob(c,q);
      // Range ke andar sabse achhi quality dhundho, pehle milte hi mat ruko
      if(b.size>max){hi=q;}else{if(!best||b.size>best.size)best=b;lo=q;}
    }
    if(best)break;
    // Sabse kam quality par bhi bada hai (bahut noisy photo) — size thoda ghatao
    const nc=document.createElement('canvas');
    nc.width=Math.max(60,Math.round(c.width*0.8));nc.height=Math.max(30,Math.round(c.height*0.8));
    const x=nc.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,nc.width,nc.height);
    x.drawImage(c,0,0,nc.width,nc.height);c=nc;
  }
  if(!best)best=await toBlob(c,0.05);
  if(best.size<min){
    const b=await toBlob(c,1);
    if(b.size>best.size&&b.size<=max)best=b;
  }
  if(best.size<min)best=await padJPEG(best,min+512);
  return best;
}
// File minimum KB se chhoti reh jaye to JPEG comment jodkar range mein lao (photo waisi ki waisi rehti hai)
async function padJPEG(blob,target){
  const buf=new Uint8Array(await blob.arrayBuffer());
  let need=target-buf.length;if(need<=0)return blob;
  const parts=[buf.slice(0,2)]; // SOI
  while(need>0){
    let seg=Math.min(need,65533);
    if(need-seg>0&&need-seg<4)seg-=4-(need-seg); // aakhri tukda 4 se chhota na bache, warna JPEG kharab hoga
    if(seg<4){ // 1-3 byte hi chahiye — comment segment kam se kam 4 ka hota hai, thoda zyada pad karo
      const head=new Uint8Array(4);head[0]=0xFF;head[1]=0xFE;head[2]=0;head[3]=2;
      parts.push(head);break;
    }
    const head=new Uint8Array(4);head[0]=0xFF;head[1]=0xFE;
    head[2]=((seg-2)>>8)&0xFF;head[3]=(seg-2)&0xFF;
    parts.push(head,new Uint8Array(seg-4).fill(0x20));need-=seg;
  }
  parts.push(buf.slice(2));
  return new Blob(parts,{type:'image/jpeg'});
}
async function process(file,spec){
  const img=await loadImage(file);
  const canvas=drawSized(img,spec.w,spec.h);
  const blob=await fitKB(canvas,spec.minKB,spec.maxKB);
  return{blob,canvas,kb:blob.size/1024};
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);}

// ---- Chhota ZIP banane wala (store method, bina library) ----
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}
  return buf=>{let c=0xFFFFFFFF;for(const b of buf)c=t[(c^b)&0xFF]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};})();
async function makeZip(files){ // [{name,blob}]
  const enc=new TextEncoder();let offset=0;const parts=[],central=[];
  for(const f of files){
    const data=new Uint8Array(await f.blob.arrayBuffer()),name=enc.encode(f.name),crc=CRC(data);
    const head=new DataView(new ArrayBuffer(30));
    head.setUint32(0,0x04034b50,true);head.setUint16(4,20,true);head.setUint32(14,crc,true);
    head.setUint32(18,data.length,true);head.setUint32(22,data.length,true);head.setUint16(26,name.length,true);
    parts.push(new Uint8Array(head.buffer),name,data);
    const cen=new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true);cen.setUint16(4,20,true);cen.setUint16(6,20,true);
    cen.setUint32(16,crc,true);cen.setUint32(20,data.length,true);cen.setUint32(24,data.length,true);
    cen.setUint16(28,name.length,true);cen.setUint32(42,offset,true);
    central.push(new Uint8Array(cen.buffer),name);
    offset+=30+name.length+data.length;
  }
  const cenSize=central.reduce((s,p)=>s+p.length,0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
  end.setUint32(12,cenSize,true);end.setUint32(16,offset,true);
  return new Blob([...parts,...central,new Uint8Array(end.buffer)],{type:'application/zip'});
}

// ---- Slot UI: file choose -> turant process -> status ----
function setupSlot(el,spec,onDone){
  const input=el.querySelector('input[type=file]'),img=el.querySelector('img'),
        st=el.querySelector('.st'),btn=el.querySelector('.pick'),dlOne=el.querySelector('.dl-one');
  btn.addEventListener('click',()=>input.click());
  // Har file ka alag download — mobile par ZIP kholna nahi padega
  if(dlOne)dlOne.addEventListener('click',()=>{if(el._result)download(el._result.blob,el._result.name);});
  input.addEventListener('change',async()=>{
    const file=input.files[0];input.value=''; // wahi file dobara choose karne par bhi chalega
    if(!file)return;
    // Purana result saaf karo — galti ho to purani photo download na ho jaye
    el._result=null;el.classList.remove('filled');
    if(dlOne){dlOne.disabled=true;dlOne.textContent='⬇️ Ye File Download Karo';}
    if(onDone)onDone();
    st.textContent='Ban raha hai…';st.className='st';
    try{
      const r=await process(file,spec);
      img.src=URL.createObjectURL(r.blob);img.style.display='block';
      el.classList.add('filled');
      const inRange=r.kb>=spec.minKB&&r.kb<=spec.maxKB;
      st.textContent=(inRange?'✅ Ready — ':'⚠️ Size dekho — ')+r.kb.toFixed(1)+' KB ('+spec.w+'×'+spec.h+' px)';
      st.className='st '+(inRange?'ok':'bad');
      el._result={name:spec.file,blob:r.blob,canvas:r.canvas};
      if(dlOne){dlOne.disabled=false;dlOne.textContent='⬇️ '+spec.file+' Download Karo';}
      if(onDone)onDone();
    }catch(e){st.textContent='❌ Photo khul nahi payi — JPG ya PNG photo try karo (iPhone ki HEIC photo pehle JPG banao)';st.className='st bad';}
  });
}
function slotHTML(icon,title,desc,accept='image/*'){
  return `<div class="slot"><div class="ic">${icon}</div><h4>${title}</h4><small>${desc}</small>
  <img alt=""><input type="file" accept="${accept}" hidden>
  <button class="btn small ghost pick" type="button">Photo Choose Karo</button><div class="st"></div>
  <button class="btn small dl-one" type="button" disabled>⬇️ Ye File Download Karo</button>
  <div class="dl-hint">📱 Mobile par yehi button dabao — ZIP kholne ki zaroorat nahi</div></div>`;
}

// ================= PAGE: Form Pack (home) =================
const IBPS={photo:{w:200,h:230,minKB:20,maxKB:50,file:'photo.jpg'},
  signature:{w:140,h:60,minKB:10,maxKB:20,file:'signature.jpg'},
  thumb:{w:240,h:240,minKB:20,maxKB:50,file:'thumb-impression.jpg'},
  declaration:{w:800,h:400,minKB:50,maxKB:100,file:'declaration.jpg'}};
function initPack(){
  const box=$('#pack-slots');if(!box)return;
  box.innerHTML=slotHTML('🧑','Photo','20–50 KB • 200×230 px')
    +slotHTML('✍️','Signature','10–20 KB • 140×60 px')
    +slotHTML('👍','Angootha (Thumb)','20–50 KB • 240×240 px')
    +slotHTML('📝','Declaration','50–100 KB • 800×400 px');
  const specs=[IBPS.photo,IBPS.signature,IBPS.thumb,IBPS.declaration];
  const slots=$$('#pack-slots .slot'),zipBtn=$('#zip-btn');
  const refresh=()=>{const done=slots.filter(s=>s._result).length;
    zipBtn.disabled=done===0;zipBtn.textContent=done?`📦 Sab Ek Saath ZIP — PC ke liye (${done} file)`:'📦 Sab Ek Saath ZIP — PC ke liye';};
  slots.forEach((el,i)=>setupSlot(el,specs[i],refresh));
  zipBtn.addEventListener('click',async()=>{
    const files=slots.filter(s=>s._result).map(s=>s._result);
    download(await makeZip(files),'photofit-pack.zip');
  });
}

// ================= PAGE: Signature Resize =================
const SIG_SPECS={ssc:{w:709,h:236,minKB:10,maxKB:20,file:'ssc-signature.jpg',label:'SSC Signature 10–20 KB'},
  ibps:{w:140,h:60,minKB:10,maxKB:20,file:'ibps-signature.jpg',label:'IBPS Signature 10–20 KB'},
  railway:{w:280,h:120,minKB:30,maxKB:49,file:'railway-signature.jpg',label:'Railway Signature 30–49 KB'},
  neet:{w:400,h:160,minKB:10,maxKB:100,file:'neet-signature.jpg',label:'NEET Signature 10–100 KB'},
  pan:{w:354,h:157,minKB:2,maxKB:10,file:'pan-signature.jpg',label:'PAN Signature max 10 KB'}};
function initSignature(){
  const box=$('#sig-slot');if(!box)return;
  const sel=$('#exam-sel');
  const render=()=>{box.innerHTML=slotHTML('✍️',SIG_SPECS[sel.value].label,'Safed kagaz par kaale pen wala signature best rahega');
    setupSlot(box.firstElementChild,SIG_SPECS[sel.value]);};
  sel.addEventListener('change',render);render();
}

// ================= PAGE: PAN =================
function initPAN(){
  const box=$('#pan-slots');if(!box)return;
  box.innerHTML=slotHTML('🧑','PAN Photo','Max 20 KB • 197×276 px')
    +slotHTML('✍️','PAN Signature','Max 10 KB • 354×157 px');
  const specs=[{w:197,h:276,minKB:5,maxKB:20,file:'pan-photo.jpg'},
               {w:354,h:157,minKB:2,maxKB:10,file:'pan-signature.jpg'}];
  const slots=$$('#pan-slots .slot'),btn=$('#pan-zip');
  const refresh=()=>{btn.disabled=!slots.some(s=>s._result);};
  slots.forEach((el,i)=>setupSlot(el,specs[i],refresh));
  btn.addEventListener('click',async()=>{
    download(await makeZip(slots.filter(s=>s._result).map(s=>s._result)),'pan-photofit.zip');});
}

// ================= PAGE: Passport =================
function initPassport(){
  const box=$('#pass-slot');if(!box)return;
  box.innerHTML=slotHTML('🪪','Passport Photo','35×45 mm • 630×810 px');
  const sheetBtn=$('#sheet-dl'),sheet=$('#sheet');
  setupSlot(box.firstElementChild,{w:630,h:810,minKB:20,maxKB:200,file:'passport-photo.jpg'},()=>{
    sheetBtn.disabled=!box.firstElementChild._result;});
  sheetBtn.addEventListener('click',async()=>{
    const r=box.firstElementChild._result;if(!r||!r.canvas)return;
    // Wahi photo jo ready hui hai — purani photo ki sheet kabhi nahi banegi
    const lastCanvas=document.createElement('canvas');lastCanvas.width=413;lastCanvas.height=531; // 35x45mm @300dpi
    lastCanvas.getContext('2d').drawImage(r.canvas,0,0,413,531);
    const W=2480,H=3508,c=document.createElement('canvas');c.width=W;c.height=H; // A4 @300dpi
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
    const pw=413,ph=531,gap=40,cols=4,rows=2;
    const ox=(W-(cols*pw+(cols-1)*gap))/2,oy=180;
    for(let r=0;r<rows;r++)for(let col=0;col<cols;col++)
      x.drawImage(lastCanvas,ox+col*(pw+gap),oy+r*(ph+gap));
    sheet.width=W/3;sheet.height=H/3;sheet.getContext('2d').drawImage(c,0,0,sheet.width,sheet.height);
    sheet.style.display='block';
    download(await toBlob(c,0.92),'passport-print-sheet-8.jpg');
  });
}

// ================= PAGE: Age Calculator =================
function initAge(){
  const btn=$('#age-btn');if(!btn)return;
  btn.addEventListener('click',()=>{
    const dob=new Date($('#dob').value),cut=new Date($('#cutoff').value||Date.now());
    const out=$('#age-out');
    if(isNaN(dob)){out.className='result show';out.innerHTML='⚠️ Pehle janm tareekh daalo.';return;}
    if(isNaN(cut)){out.className='result show';out.innerHTML='⚠️ Cut-off date sahi daalo.';return;}
    if(cut<dob){out.className='result show';out.innerHTML='⚠️ Cut-off date janm tareekh se pehle ki hai — dono date check karo.';return;}
    let y=cut.getFullYear()-dob.getFullYear(),m=cut.getMonth()-dob.getMonth(),d=cut.getDate()-dob.getDate();
    if(d<0){m--;d+=new Date(cut.getFullYear(),cut.getMonth(),0).getDate();}
    if(m<0){y--;m+=12;}
    const min=+($('#min-age').value||0),max=+($('#max-age').value||0);
    let verdict='';
    if(min||max){const ok=(!min||y>=min)&&(!max||y<=max);
      verdict=`<br>${ok?'✅ <b>Eligible ho</b> is age limit ke hisaab se.':'❌ <b>Eligible nahi</b> is age limit ke hisaab se.'} <small>(Form ka notice pakka check karo — category relaxation alag hota hai.)</small>`;}
    out.className='result show';
    out.innerHTML=`Cut-off date par umar: <b class="big">${y} saal ${m} mahine ${d} din</b>${verdict}`;
  });
}
document.addEventListener('DOMContentLoaded',()=>{initPack();initSignature();initPAN();initPassport();initAge();});

// ================= HOME: Tool search + category filter =================
function initToolSearch(){
  const input=$('#tool-search'),grid=$('#tool-grid');if(!input||!grid)return;
  const cards=$$('#tool-grid .tcard'),chips=$$('#cat-chips .chip'),none=$('#no-result');
  let cat='all';
  const apply=()=>{
    const q=input.value.trim().toLowerCase();let shown=0;
    cards.forEach(c=>{
      const okCat=cat==='all'||(c.dataset.cat||'').split(' ').includes(cat);
      const okQ=!q||((c.dataset.search||'')+' '+c.textContent.toLowerCase()).includes(q);
      const show=okCat&&okQ;c.style.display=show?'':'none';if(show)shown++;
    });
    if(none)none.hidden=shown>0;
  };
  input.addEventListener('input',apply);
  chips.forEach(ch=>ch.addEventListener('click',()=>{
    chips.forEach(x=>x.classList.remove('on'));ch.classList.add('on');cat=ch.dataset.cat;apply();
    document.getElementById('tools').scrollIntoView({behavior:'smooth',block:'start'});
  }));
}
document.addEventListener('DOMContentLoaded',initToolSearch);
