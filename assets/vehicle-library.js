/* Curated local registry. Only reviewed self-contained GLB or embedded glTF. */
(function(root){
 'use strict';
 const base=new URL('../cockpit/',document.currentScript.src);
 const sedan=Object.freeze({id:'mint-sedan-v1',kind:'car',make:null,model:null,
  source:'https://mint.gg/free-3d-models/realistic-modern-car',license:'CC0-1.0',
  file:'mint-sedan.glb',bytes:1881256,sha256:'f9ff19ad40c8a066aa0575dc37795ea4697f9d066098d2f56a6afaedd918542a'});
 const {art,packs}=root.TablohIntake||{shapes:[],art:[],packs:[]};
 const models=Object.freeze([sedan]);
 const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
 const kind=v=>v?.vehicleKind||'car';
 const key=v=>'tabloh:garage:3d:'+JSON.stringify([v?.id||'',kind(v),norm(v?.make),norm(v?.model)]);
 const clean=s=>norm(s).replace(/[\s_.–-]/g,'').replace(/[أإآ]/g,'ا');
 function artwork(v){
  if(!v||kind(v)!=='car')return null;
  const make=clean(v.make),model=clean(v.model);
  if(!make||!model)return null;
  return art.filter(a=>a.makes?.some(n=>clean(n)===make)&&a.names.some(n=>clean(n)===model)&&
   (!a.year||a.year===Number(v.year))).sort((a,b)=>Number(!!b.year)-Number(!!a.year))[0]
 }
 function selected(v){
  const exact=models.find(m=>m.kind===kind(v)&&m.make&&m.model&&norm(m.make)===norm(v?.make)&&norm(m.model)===norm(v?.model));
  try{return exact||models.find(m=>m.kind===kind(v)&&localStorage.getItem(key(v))===m.id)}catch{return exact}
 }
 async function active(){
  const api=root.TablohActiveVehicle,db=await api.open();
  try{return (await api.list(db)).active}finally{db.close()}
 }
 async function bytes(m,allowDownload=false){
  if(!models.includes(m))throw Error('unknown model');
  if(m.sizes)return slices(m,allowDownload);
  return fetchPack(m,allowDownload)
 }
 async function fetchPack(m,allowDownload){
  const url=new URL(m.file,base).href,store=await caches.open('garage-models-v1');
  const cached=await store.match(url);
  if(!cached&&!allowDownload)throw Error('not installed');
  const r=cached||await fetch(url,{cache:'no-store',redirect:'error'});
  if(!r.ok)throw Error('download');
  const data=await r.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
  if(data.byteLength!==m.bytes||digest!==m.sha256){await store.delete(url);throw Error('model integrity')}
  if(!cached)await store.put(url,new Response(data));
  return data
 }
 async function slices(entry,download){
  const data=await fetchPack(packs[entry.pack],download);
  let offset=entry.offset;
  return entry.sizes.map(size=>{const start=offset;offset+=size;return data.slice(start,offset)})
 }
 async function picture(v,shape,{exactOnly=false,allowDownload=true}={}){
  if(!v||kind(v)!=="car")return null;
  shape=({hatchback:"hatch",microbus:"van"})[shape]||shape;
  const item=artwork(v)||(!exactOnly&&art.find(a=>a.id==='body-'+(shape==='sports'?'coupe':shape)));
  if(!item)return null;
  const images=await Promise.all((await slices(item,allowDownload)).map(data=>createImageBitmap(new Blob([data],{type:'image/webp'}))));
  const [base,second,third]=images;
  const aligned=img=>img&&img.width===w&&img.height===h;
  const mask=(!item.my||item.mask)?second:null,black=third||(!mask&&second);
  const canvas=document.createElement('canvas'),w=canvas.width=base.width,h=canvas.height=base.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const read=img=>{ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);return ctx.getImageData(0,0,w,h)};
  const pixels=read(base),paint=aligned(mask)&&read(mask).data,dark=aligned(black)&&read(black).data;
  images.forEach(img=>img.close());
  let last;
  ctx.putImageData(pixels,0,0);
  return {item,tintable:!!paint||!!dark,draw(color){
   if(!/^#[0-9a-f]{6}$/i.test(color||'')){if(last)ctx.putImageData(pixels,0,0);last=null;return canvas}
   if(color===last)return canvas;
   const out=ctx.createImageData(w,h);out.data.set(pixels.data);
   const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
   if(paint||dark)for(let i=0;i<out.data.length;i+=4){
    // MyCar Pro classes3.dex VehiclePaint.decode/apply/blend. The bundled
    // same-size masked originals use the 216 luminance reference.
    if(item.my&&paint){
     const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
     const y=(54*r+183*g+19*b)/256;
     const unit=n=>Math.min(1,Math.max(0,n));
     const weight=paint[i+2]/255*unit((73-Math.max(r,g,b)+Math.min(r,g,b))/43)*unit((y-22)/32);
     for(let c=0;c<3;c++){
      const value=pixels.data[i+c];
      const target=Math.min(255,rgb[c]*255*y/216+Math.max(0,y-225)*.55);
      out.data[i+c]=Math.round(value+(target-value)*weight)
     }
     continue
    }
    const a=paint?paint[i+3]/255:1;
    for(let c=0;c<3;c++){
     const x=pixels.data[i+c],low=dark?dark[i+c]:x*.09;
     out.data[i+c]=x*(1-a)+a*(low+(x-low)*rgb[c])
    }
   }
   ctx.putImageData(out,0,0);last=color;return canvas
  }}
 }
 // Shared original-art preview for read-only Garage, cockpit and diagnostics surfaces.
 // Personal photos always win. No body-style or illustrative 3D substitution.
 function personal(v){return typeof v?.photoData==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(v.photoData)?v.photoData:null}
 function description(v,item,ar=false){
  const name=[v?.make,v?.model].filter(Boolean).join(' ');
  if(!item)return name+(ar?' · صورة الجراج':' · Garage photo');
  const source=item.my?'MyCar Pro':'CarMate';
  return name+' · '+source+(item.year?' · '+item.year:(ar?' · سنة غير محددة':' · year unspecified'))
 }
 const paintKey=v=>'tabloh:original-paint:v1:'+JSON.stringify([v.id,kind(v),clean(v.make),clean(v.model),String(v.year||'')]);
 function paintColor(v){try{const value=v?.id&&root.localStorage.getItem(paintKey(v));return /^#[0-9a-f]{6}$/i.test(value||'')?value:null}catch{return null}}
 function setPaint(v,color){
  if(!v?.id||!artwork(v))return false;
  if(color!==null&&!/^#[0-9a-f]{6}$/i.test(color))return false;
  try{if(color===null)root.localStorage.removeItem(paintKey(v));else root.localStorage.setItem(paintKey(v),color);
   root.dispatchEvent(new CustomEvent('tabloh-vehicle-paint',{detail:{vehicleId:v.id}}));return true
  }catch{return false}
 }
 async function preview(v,{allowDownload=true,ar=false}={}){
  if(!v?.id)return null;
  const src=personal(v);
  if(src)return {src,label:description(v,null,ar),source:'personal',item:null};
  const item=artwork(v);if(!item)return null;
  const image=await picture(v,null,{exactOnly:true,allowDownload});
  if(!image)return null;
  return {src:image.draw(paintColor(v)).toDataURL('image/png'),label:description(v,item,ar),source:'original',item:item.id}
 }
 async function choose(v,m){
  if(!m){localStorage.removeItem(key(v));return}
  if(kind(v)!==m.kind)throw Error('wrong vehicle kind');
  const data=await bytes(m,true);localStorage.setItem(key(v),m.id);return data
 }
 function decorate(host){
  const ar=document.documentElement.lang.startsWith('ar');
  for(const card of host.querySelectorAll('.tabloh-garage-bay')){
   const id=card.querySelector('button[data-view]')?.dataset.view;
   if(!id||card.querySelector('[data-garage-model]'))continue;
   const button=document.createElement('button');button.type='button';button.dataset.garageModel=id;
   
   const preview=document.createElement('button');preview.type='button';
   preview.textContent=ar?'الصورة الأصلية':'Original image';
   preview.onclick=async e=>{
    e.stopPropagation();preview.disabled=true;
    try{
     const v=await active();
     if(v?.id!==id){preview.textContent=ar?'فعّل المركبة أولًا':'Select this vehicle first';return}
     const image=await picture(v,v.garajShape);
     if(!image){preview.textContent=ar?'لا توجد صورة مطابقة':'No matching artwork';return}
     if(!card.isConnected||card.querySelector('button[data-view]')?.dataset.view!==id)return;
     const canvas=image.draw(null);canvas.style.cssText='display:block;max-width:100%;height:auto;margin:auto';
     card.querySelector('[data-original-art]')?.remove();
     canvas.dataset.originalArt=image.item.id;card.append(canvas);
     preview.textContent=image.item.my?'MyCar Pro':'CarMate'
    }catch{preview.textContent=ar?'أعد المحاولة':'Retry'}finally{preview.disabled=false}
   };
   button.textContent=ar?'Mint · مجسم منفصل':'Mint · separate demo';
   button.onclick=async e=>{
    e.stopPropagation();button.disabled=true;
    try{
     const v=await active();
     if(v?.id!==id||kind(v)!=='car'){button.textContent=ar?'اختار سيارة نشطة أولًا':'Select an active car first';return}
     const target=sedan,remove=selected(v)===target;
     const prompt=remove?(ar?'إلغاء ربط المجسم التوضيحي؟':'Unlink illustrative model?'):(ar?'ربط هيكل توضيحي وتنزيله للاستخدام دون إنترنت؟':'Link and download illustrative body?');
     if(!confirm([v.make,v.model].filter(Boolean).join(' ')+' — '+prompt))return;
     await choose(v,remove?null:target);
     
     button.textContent=remove?'3D · AutoHome':(ar?'تم الربط · ':'Linked · ')+ 'Mint'
    }catch{button.textContent=ar?'تعذّر الحفظ · أعد المحاولة':'Save failed · retry'}finally{button.disabled=false}
   };
   card.append(preview,button)
  }
 }
 // Design Studio keeps its hypothetical design settings independent of Garage.
 // A separate active-vehicle preview is read-only and never changes a preset.
 function bindStudio(){
  const panel=document.getElementById('studio-active-art');if(!panel)return;
  const img=panel.querySelector('img'),caption=panel.querySelector('figcaption');let generation=0;
  async function refresh(){
   const token=++generation;panel.hidden=true;img.removeAttribute('src');
   try{
    const v=await active(),p=await preview(v,{ar:document.documentElement.lang==='ar'});
    if(token!==generation||!p)return;
    const probe=new Image();probe.src=p.src;await probe.decode();
    if(token!==generation)return;
    img.src=p.src;img.alt=p.label;caption.textContent=p.label;panel.hidden=false
   }catch{}
  }
  root.addEventListener('tabloh-active-vehicle',refresh);
  root.addEventListener('tabloh-vehicle-paint',refresh);
  root.addEventListener('storage',e=>{if(e.key?.startsWith('tabloh:original-paint:v1:')||e.key===null)void refresh()});
  root.addEventListener('pageshow',refresh);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  void refresh()
 }
 if(document.addEventListener)document.addEventListener('DOMContentLoaded',bindStudio);
 root.TablohModels=Object.freeze({models,active,selected,choose,bytes,decorate,picture,artwork,personal,description,preview,paintColor,setPaint})
})(window);
