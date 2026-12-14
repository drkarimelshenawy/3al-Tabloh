/* Curated local registry. Only reviewed self-contained GLB or embedded glTF. */
(function(root){
 'use strict';
 const base=new URL('../cockpit/',document.currentScript.src);
 const sedan=Object.freeze({id:'mint-sedan-v1',kind:'car',make:null,model:null,
  source:'https://mint.gg/free-3d-models/realistic-modern-car',license:'CC0-1.0',
  file:'mint-sedan.glb',bytes:1881256,sha256:'f9ff19ad40c8a066aa0575dc37795ea4697f9d066098d2f56a6afaedd918542a'});
 const models=Object.freeze([sedan]);
 const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
 const kind=v=>v?.vehicleKind||'car';
 const key=v=>'tabloh:garage:3d:'+JSON.stringify([v?.id||'',kind(v),norm(v?.make),norm(v?.model)]);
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
   button.onclick=async e=>{
    e.stopPropagation();button.disabled=true;
    try{
     const v=await active();
     if(v?.id!==id||kind(v)!=='car'){button.textContent=ar?'اختار سيارة نشطة أولًا':'Select an active car first';return}
     const remove=!!selected(v);
     const prompt=remove?(ar?'إلغاء ربط المجسم التوضيحي؟':'Unlink illustrative model?'):(ar?'تنزيل سيدان توضيحية من Mint · 1.9 MB؟ ليست مطابقة للموديل.':'Download illustrative Mint sedan · 1.9 MB? Not an exact match.');
     if(!confirm([v.make,v.model].filter(Boolean).join(' ')+' — '+prompt))return;
     await choose(v,remove?null:sedan);
     button.textContent=remove?'3D · AutoHome':(ar?'سيدان توضيحية · إلغاء الربط':'Illustrative sedan · unlink')
    }catch{button.textContent=ar?'تعذّر الحفظ · أعد المحاولة':'Save failed · retry'}finally{button.disabled=false}
   };
   card.append(button)
  }
 }
 root.TablohModels=Object.freeze({models,active,selected,choose,bytes,decorate})
})(window);