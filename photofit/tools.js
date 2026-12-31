// PhotoFit naye tools — sab browser mein, photo server par nahi jati.
'use strict';
const $t=s=>document.querySelector(s);
function fmtKB(n){return n>=1024?(n/1024).toFixed(2)+' MB':n.toFixed(1)+' KB';}
function canvasOf(img,maxSide){
  let w=img.naturalWidth,h=img.naturalHeight;
  if(maxSide&&Math.max(w,h)>maxSide){const s=maxSide/Math.max(w,h);w=Math.round(w*s);h=Math.round(h*s);}
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);return c;
}
function whiteCanvas(img,maxSide){const c=canvasOf(img,maxSide);const x=c.getContext('2d');
  x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);return c;}
const blobOf=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));

// Generic single-tool shell: upload -> controls -> result + alag download button
function toolShell(rootId){
  const root=$t('#'+rootId);if(!root)return null;
  root.innerHTML=`
  <div class="drop" tabindex="0"><div class="ic">🖼️</div><h4>Photo Choose Karo</h4>
  <small>ya photo yahan kheench kar chhod do (drag &amp; drop)</small>
  <input type="file" accept="image/*" hidden>
  <button class="btn small" type="button">Photo Choose Karo</button></div>
  <div class="tool-body" hidden>
    <div class="prev-row"><figure><img class="prev-orig" alt="Original photo"><figcaption class="orig-info"></figcaption></figure>
    <figure class="fig-out" hidden><div class="checker"><img class="prev-out" alt="Ready photo"></div><figcaption class="out-info"></figcaption></figure></div>
    <div class="controls"></div>
    <div class="st tool-st"></div>
    <button class="btn dl-main" type="button" disabled>⬇️ Download Karo</button>
    <div class="dl-hint">📱 Mobile par yehi button dabao — ZIP kholne ki zaroorat nahi</div>
  </div>`;
  const drop=root.querySelector('.drop'),input=root.querySelector('input[type=file]'),
    body=root.querySelector('.tool-body'),orig=root.querySelector('.prev-orig'),
    origInfo=root.querySelector('.orig-info'),figOut=root.querySelector('.fig-out'),
    out=root.querySelector('.prev-out'),outInfo=root.querySelector('.out-info'),
    controls=root.querySelector('.controls'),st=root.querySelector('.tool-st'),
    dl=root.querySelector('.dl-main');
  const api={root,controls,img:null,file:null,result:null,
    status(msg,cls){st.textContent=msg;st.className='st tool-st '+(cls||'');},
    setResult(blob,name,info){
      api.result={blob,name};
      out.src=URL.createObjectURL(blob);figOut.hidden=false;
      outInfo.textContent=info||(name+' — '+fmtKB(blob.size/1024));
      dl.disabled=false;dl.textContent='⬇️ '+name+' Download Karo ('+fmtKB(blob.size/1024)+')';
    },
    clearResult(){api.result=null;figOut.hidden=true;dl.disabled=true;dl.textContent='⬇️ Download Karo';},
    onImage:null};
  dl.addEventListener('click',()=>{if(api.result)download(api.result.blob,api.result.name);});
  const pick=()=>input.click();
  drop.querySelector('button').addEventListener('click',e=>{e.stopPropagation();pick();});
  drop.addEventListener('click',pick);
  drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over');});
  drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
  drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');
    if(e.dataTransfer.files[0])handle(e.dataTransfer.files[0]);});
  input.addEventListener('change',()=>{const f=input.files[0];input.value='';if(f)handle(f);});
  async function handle(file){
    api.clearResult();api.status('Photo khul rahi hai…');
    try{
      api.img=await loadImage(file);api.file=file;
      orig.src=URL.createObjectURL(file);
      origInfo.textContent=file.name+' — '+fmtKB(file.size/1024)+' • '+api.img.naturalWidth+'×'+api.img.naturalHeight+' px';
      body.hidden=false;api.status('');
      if(api.onImage)api.onImage(api.img,file);
    }catch(e){api.status('❌ Photo khul nahi payi — JPG ya PNG photo try karo (iPhone ki HEIC photo pehle JPG banao)','bad');}
  }
  return api;
}
function ctlBtn(label,cls){const b=document.createElement('button');b.type='button';
  b.className='btn '+(cls||'');b.textContent=label;return b;}

// ============ COMPRESS IMAGE (+ Photo 20KB / 50KB pages) ============
function initCompress(){
  const root=$t('#compress-tool');if(!root)return;
  const preset=+root.dataset.preset||0;
  const api=toolShell('compress-tool');if(!api)return;
  api.controls.innerHTML=`
    <label class="fl">Photo kitne KB ke andar chahiye?</label>
    <div class="preset-row" role="group">
      ${[20,50,100,200].map(k=>`<button type="button" class="preset${k===preset?' on':''}" data-kb="${k}">${k} KB</button>`).join('')}
      <button type="button" class="preset${preset?'':' on'}" data-kb="custom">Custom</button>
    </div>
    <div class="custom-row" ${preset?'hidden':''}><label class="fl">Custom size (KB)</label>
    <input type="number" class="custom-kb" min="5" max="5000" value="50"></div>`;
  let target=preset||50;
  const go=ctlBtn('🗜️ Compress Karo');api.controls.appendChild(go);
  api.controls.querySelectorAll('.preset').forEach(b=>b.addEventListener('click',()=>{
    api.controls.querySelectorAll('.preset').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    const custom=b.dataset.kb==='custom';
    api.controls.querySelector('.custom-row').hidden=!custom;
    target=custom?+api.controls.querySelector('.custom-kb').value:+b.dataset.kb;
  }));
  api.controls.querySelector('.custom-kb').addEventListener('input',e=>{target=+e.target.value||50;});
  go.addEventListener('click',async()=>{
    if(!api.img)return;
    if(!(target>=5)){api.status('⚠️ Kam se kam 5 KB rakho.','bad');return;}
    go.disabled=true;api.status('Compress ho raha hai…');
    try{
      const canvas=whiteCanvas(api.img,2400);
      const blob=await fitKB(canvas,Math.max(2,target*0.7),target);
      const kb=blob.size/1024;
      api.setResult(blob,'photofit-'+target+'kb.jpg',
        'Ready — '+fmtKB(kb)+' ('+canvas.width+'×'+canvas.height+' px)');
      api.status(kb<=target?'✅ Ho gaya — photo '+target+' KB ke andar hai.':'⚠️ Size dekho — '+fmtKB(kb),'ok');
    }catch(e){api.status('❌ Kuch gadbad ho gayi, dusri photo try karo.','bad');}
    go.disabled=false;
  });
  api.onImage=()=>go.click();
}

// ============ RESIZE IMAGE ============
function initResize(){
  const api=toolShell('resize-tool');if(!api)return;
  api.controls.innerHTML=`
    <div class="row2"><div><label class="fl">Width (px)</label><input type="number" class="rw" min="1"></div>
    <div><label class="fl">Height (px)</label><input type="number" class="rh" min="1"></div></div>
    <label class="check"><input type="checkbox" class="lock" checked> Ratio band rakho (photo kheenchegi nahi)</label>
    <label class="fl">Percentage se chhota karo</label>
    <div class="preset-row">${[25,50,75].map(p=>`<button type="button" class="preset" data-p="${p}">${p}%</button>`).join('')}</div>
    <label class="fl">Format</label>
    <select class="rfmt"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select>`;
  const rw=api.controls.querySelector('.rw'),rh=api.controls.querySelector('.rh'),
    lock=api.controls.querySelector('.lock'),rfmt=api.controls.querySelector('.rfmt');
  const go=ctlBtn('📐 Resize Karo');api.controls.appendChild(go);
  let ratio=1;
  api.onImage=img=>{rw.value=img.naturalWidth;rh.value=img.naturalHeight;ratio=img.naturalWidth/img.naturalHeight;};
  rw.addEventListener('input',()=>{if(lock.checked&&+rw.value)rh.value=Math.max(1,Math.round(+rw.value/ratio));});
  rh.addEventListener('input',()=>{if(lock.checked&&+rh.value)rw.value=Math.max(1,Math.round(+rh.value*ratio));});
  api.controls.querySelectorAll('[data-p]').forEach(b=>b.addEventListener('click',()=>{
    if(!api.img)return;const p=+b.dataset.p/100;
    rw.value=Math.max(1,Math.round(api.img.naturalWidth*p));
    rh.value=Math.max(1,Math.round(api.img.naturalHeight*p));go.click();
  }));
  go.addEventListener('click',async()=>{
    if(!api.img)return;
    const w=Math.min(8000,Math.max(1,+rw.value||0)),h=Math.min(8000,Math.max(1,+rh.value||0));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const x=c.getContext('2d');x.imageSmoothingQuality='high';
    if(rfmt.value==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,w,h);}
    x.drawImage(api.img,0,0,w,h);
    const blob=await blobOf(c,rfmt.value,0.92);
    api.setResult(blob,'photofit-resized.'+(rfmt.value==='image/png'?'png':'jpg'),
      'Ready — '+w+'×'+h+' px • '+fmtKB(blob.size/1024));
    api.status('✅ Resize ho gaya.','ok');
  });
}

// ============ CONVERTERS ============
function initConvert(){
  const root=$t('#convert-tool');if(!root)return;
  const to=root.dataset.to; // 'png' ya 'jpg'
  const api=toolShell('convert-tool');if(!api)return;
  const go=ctlBtn(to==='png'?'🔄 PNG Banao':'🔄 JPG Banao');api.controls.appendChild(go);
  go.addEventListener('click',async()=>{
    if(!api.img)return;go.disabled=true;api.status('Convert ho raha hai…');
    const canvas=to==='jpg'?whiteCanvas(api.img,4000):canvasOf(api.img,4000);
    const blob=await blobOf(canvas,to==='png'?'image/png':'image/jpeg',0.94);
    const base=(api.file.name||'photo').replace(/\.[^.]+$/,'');
    api.setResult(blob,base+'.'+to,'Ready — '+canvas.width+'×'+canvas.height+' px • '+fmtKB(blob.size/1024));
    api.status('✅ Convert ho gaya.','ok');go.disabled=false;
  });
  api.onImage=()=>go.click();
}

// ============ CROP IMAGE ============
function initCrop(){
  const api=toolShell('crop-tool');if(!api)return;
  api.controls.innerHTML=`
    <label class="fl">Crop ka shape chuno, phir photo par box kheecho</label>
    <div class="preset-row">
      <button type="button" class="preset on" data-r="0">Free</button>
      <button type="button" class="preset" data-r="1">Square 1:1</button>
      <button type="button" class="preset" data-r="1.7778">16:9</button>
      <button type="button" class="preset" data-r="1.3333">4:3</button>
      <button type="button" class="preset" data-r="0.75">3:4</button>
    </div>
    <div class="crop-stage"><img class="crop-img" alt="Crop karne wali photo"><div class="crop-box"><span class="crop-handle"></span></div></div>
    <label class="fl">Format</label>
    <select class="cfmt"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select>`;
  const stage=api.controls.querySelector('.crop-stage'),cimg=api.controls.querySelector('.crop-img'),
    box=api.controls.querySelector('.crop-box'),cfmt=api.controls.querySelector('.cfmt');
  const go=ctlBtn('✂️ Crop Karo');api.controls.appendChild(go);
  let ratio=0,rect={x:.1,y:.1,w:.8,h:.8}; // stage ke hisaab se 0-1
  function paint(){
    const W=stage.clientWidth,H=stage.clientHeight;if(!W||!H)return;
    box.style.left=rect.x*W+'px';box.style.top=rect.y*H+'px';
    box.style.width=rect.w*W+'px';box.style.height=rect.h*H+'px';
  }
  function fitRatio(){
    if(!ratio||!stage.clientWidth)return;
    const W=stage.clientWidth,H=stage.clientHeight;
    let w=rect.w*W,h=w/ratio;
    if(h>H*0.95){h=H*0.95;w=h*ratio;}
    rect.w=w/W;rect.h=h/H;
    rect.x=Math.min(Math.max(0,rect.x),1-rect.w);rect.y=Math.min(Math.max(0,rect.y),1-rect.h);
    paint();
  }
  api.controls.querySelectorAll('[data-r]').forEach(b=>b.addEventListener('click',()=>{
    api.controls.querySelectorAll('[data-r]').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    ratio=+b.dataset.r;fitRatio();
  }));
  api.onImage=(img,file)=>{
    cimg.src=URL.createObjectURL(file);
    cimg.onload=()=>{rect={x:.1,y:.1,w:.8,h:.8};fitRatio();paint();};
  };
  let drag=null;
  box.addEventListener('pointerdown',e=>{
    e.preventDefault();box.setPointerCapture(e.pointerId);
    drag={mode:e.target.classList.contains('crop-handle')?'resize':'move',
      sx:e.clientX,sy:e.clientY,r:{...rect}};
  });
  box.addEventListener('pointermove',e=>{
    if(!drag)return;
    const W=stage.clientWidth,H=stage.clientHeight;
    const dx=(e.clientX-drag.sx)/W,dy=(e.clientY-drag.sy)/H;
    if(drag.mode==='move'){
      rect.x=Math.min(Math.max(0,drag.r.x+dx),1-rect.w);
      rect.y=Math.min(Math.max(0,drag.r.y+dy),1-rect.h);
    }else{
      rect.w=Math.min(Math.max(.05,drag.r.w+dx),1-rect.x);
      rect.h=ratio?rect.w*W/ratio/H:Math.min(Math.max(.05,drag.r.h+dy),1-rect.y);
      if(rect.y+rect.h>1){rect.h=1-rect.y;if(ratio)rect.w=rect.h*H*ratio/W;}
    }
    paint();
  });
  box.addEventListener('pointerup',()=>drag=null);
  window.addEventListener('resize',paint);
  go.addEventListener('click',async()=>{
    if(!api.img)return;
    const iw=api.img.naturalWidth,ih=api.img.naturalHeight;
    const sx=Math.round(rect.x*iw),sy=Math.round(rect.y*ih),
      sw=Math.max(1,Math.round(rect.w*iw)),sh=Math.max(1,Math.round(rect.h*ih));
    const c=document.createElement('canvas');c.width=sw;c.height=sh;
    const x=c.getContext('2d');x.imageSmoothingQuality='high';
    if(cfmt.value==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,sw,sh);}
    x.drawImage(api.img,sx,sy,sw,sh,0,0,sw,sh);
    const blob=await blobOf(c,cfmt.value,0.94);
    api.setResult(blob,'photofit-crop.'+(cfmt.value==='image/png'?'png':'jpg'),
      'Ready — '+sw+'×'+sh+' px • '+fmtKB(blob.size/1024));
    api.status('✅ Crop ho gaya.','ok');
  });
}

// ============ BG REMOVER ============
// Plain/safed background hatana: kinare ke rang ko background maan kar milte-julte pixel transparent karo.
function removePlainBG(img,tolerance,feather){
  const c=canvasOf(img,1600),x=c.getContext('2d');
  const W=c.width,H=c.height,data=x.getImageData(0,0,W,H),px=data.data;
  // Chaaro kone ka average rang = background
  const corners=[[2,2],[W-3,2],[2,H-3],[W-3,H-3]];
  let br=0,bg=0,bb=0;
  corners.forEach(([cx,cy])=>{const i=(cy*W+cx)*4;br+=px[i];bg+=px[i+1];bb+=px[i+2];});
  br/=4;bg/=4;bb/=4;
  const tol=tolerance*2.55; // 0-100 slider -> 0-255
  for(let i=0;i<px.length;i+=4){
    const d=Math.sqrt((px[i]-br)**2+(px[i+1]-bg)**2+(px[i+2]-bb)**2)/1.732;
    if(d<tol)px[i+3]=0;
    else if(feather&&d<tol+30)px[i+3]=Math.round(255*(d-tol)/30);
  }
  x.putImageData(data,0,0);return c;
}
function initBG(){
  const api=toolShell('bg-tool');if(!api)return;
  api.controls.innerHTML=`
    <div class="note">💡 <b>Sach baat:</b> AI wala tareeka photo ke andar chalta hai, pehli baar model download hone mein time aur data lagega (lagbhag 40 MB). Plain/safed background wali photo ke liye neeche wala halka tareeka turant kaam karta hai, bina download ke.</div>
    <label class="fl">Plain background ki safai (tolerance)</label>
    <input type="range" class="tol" min="5" max="80" value="32">
    <div class="preset-row"></div>`;
  const tol=api.controls.querySelector('.tol'),row=api.controls.querySelector('.preset-row');
  const aiBtn=ctlBtn('✨ AI se Background Hatao');row.appendChild(aiBtn);
  const plainBtn=ctlBtn('🧹 Plain Background Hatao','ghost');row.appendChild(plainBtn);
  const whiteBtn=ctlBtn('⬜ Safed Background JPG','ghost');whiteBtn.disabled=true;row.appendChild(whiteBtn);
  let lastCanvas=null;
  function show(canvas,msg){
    lastCanvas=canvas;whiteBtn.disabled=false;
    canvas.toBlob(b=>{
      api.setResult(b,'photofit-no-bg.png','Ready — transparent PNG • '+fmtKB(b.size/1024));
      api.status(msg,'ok');
    },'image/png');
  }
  plainBtn.addEventListener('click',()=>{
    if(!api.img)return;
    show(removePlainBG(api.img,+tol.value,true),
      '✅ Background hat gaya. Kinare par rang bacha ho to tolerance badha kar phir dabao.');
  });
  tol.addEventListener('change',()=>{if(api.img&&lastCanvas)plainBtn.click();});
  whiteBtn.addEventListener('click',async()=>{
    if(!lastCanvas)return;
    const c=document.createElement('canvas');c.width=lastCanvas.width;c.height=lastCanvas.height;
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    x.drawImage(lastCanvas,0,0);
    download(await blobOf(c,'image/jpeg',0.94),'photofit-white-bg.jpg');
  });
  aiBtn.addEventListener('click',async()=>{
    if(!api.img||!api.file)return;
    aiBtn.disabled=true;plainBtn.disabled=true;
    api.status('✨ AI model load ho raha hai… pehli baar 1-2 minute lag sakta hai, page band mat karo.');
    try{
      const mod=await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm');
      const blob=await mod.removeBackground(api.file,{
        progress:(key,cur,tot)=>{if(tot)api.status('✨ AI taiyaar ho raha hai… '+Math.round(cur/tot*100)+'%');}});
      const img=await loadImage(new File([blob],'bg.png',{type:'image/png'}));
      show(canvasOf(img,0),'✅ AI se background hat gaya — transparent PNG ready hai.');
    }catch(e){
      api.status('⚠️ AI wala tareeka is phone/browser par nahi chala. Neeche "Plain Background Hatao" dabao — safed/plain background par woh turant kaam karega.','bad');
    }
    aiBtn.disabled=false;plainBtn.disabled=false;
  });
}

document.addEventListener('DOMContentLoaded',()=>{
  initCompress();initResize();initConvert();initCrop();initBG();
});
