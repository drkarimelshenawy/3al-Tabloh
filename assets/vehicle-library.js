/* Curated local registry. Only reviewed self-contained GLB or embedded glTF. */
(function(root){
 'use strict';
 const base=new URL('../cockpit/',document.currentScript.src);
 const sedan=Object.freeze({id:'mint-sedan-v1',kind:'car',make:null,model:null,
  source:'https://mint.gg/free-3d-models/realistic-modern-car',license:'CC0-1.0',
  file:'mint-sedan.glb',bytes:1881256,sha256:'f9ff19ad40c8a066aa0575dc37795ea4697f9d066098d2f56a6afaedd918542a'});
 const {shapes,art,packs}=root.TablohIntake||{shapes:[],art:[],packs:[]};
 const models=Object.freeze([sedan,...shapes]);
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
 async function picture(v,shape){
  const item=artwork(v)||art.find(a=>a.id==='body-'+(shape==='sports'?'coupe':shape));
  if(!item)return null;
  const images=await Promise.all((await slices(item,true)).map(data=>createImageBitmap(new Blob([data],{type:'image/webp'}))));
  const [base,second,third]=images;
  const mask=(!item.my||item.mask)?second:null,black=third||(!mask&&second);
  const canvas=document.createElement('canvas'),w=canvas.width=base.width,h=canvas.height=base.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const read=img=>{ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);return ctx.getImageData(0,0,w,h)};
  const pixels=read(base),paint=mask&&read(mask).data,dark=black&&read(black).data;
  images.forEach(img=>img.close());
  let last=null;
  return {item,tintable:!!paint||!!dark,draw(color){
   if(color===last)return canvas;
   const out=ctx.createImageData(w,h);out.data.set(pixels.data);
   const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
   if(paint||dark)for(let i=0;i<out.data.length;i+=4){
    const a=paint?(item.my?paint[i]:paint[i+3])/255:1;
    for(let c=0;c<3;c++){
     const x=pixels.data[i+c],low=dark?dark[i+c]:x*.09;
     out.data[i+c]=x*(1-a)+a*(low+(x-low)*rgb[c])
    }
   }
   ctx.putImageData(out,0,0);last=color;return canvas
  }}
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
   button.textContent=ar?'مكتبة 3D · السيارة النشطة':'3D library · active car';
   const select=document.createElement('select');
   select.setAttribute('aria-label',ar?'هيكل توضيحي':'Illustrative body');
   const labels=['سيدان Mint','سيدان','ستيشن','هاتشباك','بيك أب','رياضية','SUV','فان'];
   models.forEach((m,i)=>select.add(new Option(ar?labels[i]:m.shape||'Mint sedan',m.id)));
   select.onclick=e=>e.stopPropagation();
   button.onclick=async e=>{
    e.stopPropagation();button.disabled=true;
    try{
     const v=await active();
     if(v?.id!==id||kind(v)!=='car'){button.textContent=ar?'اختار سيارة نشطة أولًا':'Select an active car first';return}
     const target=models[select.selectedIndex],remove=selected(v)===target;
     const prompt=remove?(ar?'إلغاء ربط المجسم التوضيحي؟':'Unlink illustrative model?'):(ar?'ربط هيكل توضيحي وتنزيله للاستخدام دون إنترنت؟':'Link and download illustrative body?');
     if(!confirm([v.make,v.model].filter(Boolean).join(' ')+' — '+prompt))return;
     await choose(v,remove?null:target);
     if(!remove)await picture(v,target.shape||'sedan').catch(()=>null);
     button.textContent=remove?'3D · AutoHome':(ar?'تم الربط · ':'Linked · ')+select.selectedOptions[0].text
    }catch{button.textContent=ar?'تعذّر الحفظ · أعد المحاولة':'Save failed · retry'}finally{button.disabled=false}
   };
   card.append(select,button)
  }
 }
 root.TablohModels=Object.freeze({models,active,selected,choose,bytes,decorate,picture,artwork})
})(window);
