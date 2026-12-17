/* Phase 02 pilot: one first-party generic illustration; never replaces a personal photo. */
(function(root){'use strict';
 const KEY='tabloh:garage-content:pilot:v1',ID='garage-sedan-blue';
 const ownScript=root.document.currentScript.src;
 const url=new URL('../content/downloads/garage-sedan-blue-v1.png',ownScript);
 const sameSecureOrigin=url.protocol==='https:'&&url.origin===root.location.origin;
 const asset=Object.freeze({
  id:ID,packageId:'garage-illustrations-pilot',category:'vehicles',version:'1.0.0',minimumAppVersion:'0.0.0',
  name:{ar:'رسم سيارة سيدان أزرق',en:'Blue sedan illustration'},
  description:{ar:'رسم تجريبي عام للجراج، مش صورة لموديل محدد.',en:'An optional generic Garage illustration, not a model photograph.'},
  width:384,height:192,bytes:1859,sha256:'36658273c831d3e6e970054e5b0b5b34c2fedf8b5d450563a3472832b6b579c1',
  mime:'image/png',license:'Original Tabloh artwork; use in this project permitted',
  source:'Original illustration created for the Tabloh Garage pilot',updated:'2026-12-12',
  required:false,delivery:'downloadable',dependencies:[],url:url.href
 });
 const validId=id=>typeof id==='string'&&id.length>0&&id.length<=96;
 const ar=()=>root.document.documentElement.lang!=='en';
 function selection(){
  try{const value=JSON.parse(root.localStorage.getItem(KEY)||'null');return value?.id===ID&&validId(value.vehicleId)?value:null}
  catch{return null}
 }
 function open(appVersion='0.0.0'){
  const api=root.TablohAssetManager;
  return api.open({manifest:sameSecureOrigin?{schema:1,revision:1,assets:[asset]}:api.EMPTY_MANIFEST,
   approvedOrigins:sameSecureOrigin?[url.origin]:[],appVersion,protectedIds:()=>selection()?[ID]:[]});
 }
 async function activeCar(){
  const api=root.TablohActiveVehicle;if(!api)return null;
  const db=await api.open();
  try{
   const {active}=await api.list(db);
   return validId(active?.id)&&(!active.vehicleKind||active.vehicleKind==='car')&&
    !active.photoData&&!(active.garajShape&&active.garajColor)?active.id:null;
  }finally{db.close()}
 }
 async function select(manager,vehicleId){
  if(!sameSecureOrigin||!validId(vehicleId)||!(await manager.read(ID) instanceof Blob))throw Error('garage-content-unavailable');
  if(await activeCar()!==vehicleId)throw Error('garage-vehicle-changed');
  root.localStorage.setItem(KEY,JSON.stringify({id:ID,vehicleId}));
 }
 function clear(){root.localStorage.removeItem(KEY)}
 const displayed=new Map();
 // Save the element's own fallback; a photo-less Garage slot starts with no src.
 const restoreSrc=(img,value)=>value==null?img.removeAttribute('src'):img.setAttribute('src',value);
 const inlineSelector='.vehicle-card-media > .vehicle-photo:is(.default-car,.gj-vehicle-render) > img';
 function restore(img){
  const entry=displayed.get(img);if(!entry)return;
  displayed.delete(img);
  if(entry.blobUrl&&img.getAttribute('src')===entry.blobUrl){
   restoreSrc(img,entry.src);img.alt=entry.alt;delete img.dataset.optionalGarageImage;
  }
  if(entry.blobUrl)root.URL.revokeObjectURL(entry.blobUrl);
 }
 function validTarget(img,entry){
  return img.isConnected&&displayed.get(img)===entry&&selection()?.vehicleId===entry.vehicleId;
 }
 async function applyTo(img,vehicleId){
  if(displayed.has(img))return;
  const entry={src:img.getAttribute('src'),alt:img.alt,vehicleId,blobUrl:null};
  displayed.set(img,entry);
  try{
   const blob=await open().read(ID);
   if(!(blob instanceof Blob)||!validTarget(img,entry)){if(displayed.get(img)===entry)restore(img);return}
   entry.blobUrl=root.URL.createObjectURL(blob);
   const probe=new root.Image();probe.src=entry.blobUrl;await probe.decode();
   if(!validTarget(img,entry)){if(displayed.get(img)===entry)restore(img);return}
   img.src=entry.blobUrl;img.alt=ar()?'رسم توضيحي عام لسيارة سيدان':'Generic sedan illustration';
   img.dataset.optionalGarageImage=ID;
  }catch{if(displayed.get(img)===entry)restore(img)}
 }
 // The explicit pilot selection stays separate. Original matched art takes
 // precedence over generated placeholders, never over a personal photo.
 const originals=new WeakMap();
 let originalGeneration=0;
 async function renderOriginals(host){
  const library=root.TablohModels,api=root.TablohActiveVehicle;
  if(!library?.preview||!api)return new Set();
  const generation=++originalGeneration;
  let db,vehicles;
  try{db=await api.open();({vehicles}=await api.list(db))}catch{return new Set()}finally{db?.close()}
  if(generation!==originalGeneration)return null;
  const matchingIds=new Set();
  if(!Array.isArray(vehicles))return matchingIds;
  for(const card of host.querySelectorAll('.tabloh-garage-bay')){
   const id=card.querySelector('button[data-view]')?.dataset.view;
   const v=vehicles.find(row=>row.id===id);
   const img=card.querySelector(inlineSelector);
   if(!img)continue;
   const match=v&&!v.photoData&&library.artwork(v);
   if(match){matchingIds.add(id);restore(img);}
   const prior=originals.get(img);
   const key=match?JSON.stringify([id,v.make,v.model,v.year,library.paintColor(v),ar()]):null;
   if(prior&&prior.key===key)continue;
   if(prior){if(prior.applied&&img.src===prior.applied){restoreSrc(img,prior.src);img.alt=prior.alt;img.title=prior.title;delete img.dataset.originalArtwork}originals.delete(img)}
   if(!key)continue;
   const entry={key,src:img.getAttribute('src'),alt:img.alt,title:img.title,applied:null};
   originals.set(img,entry);
   void (async()=>{
    try{
     const p=await library.preview(v,{ar:ar()});
     if(!p||p.source!=='original'){if(originals.get(img)===entry)originals.delete(img);return}
     const probe=new root.Image();probe.src=p.src;await probe.decode();
     if(!img.isConnected||originals.get(img)!==entry||card.querySelector('button[data-view]')?.dataset.view!==id||card.querySelector(inlineSelector)!==img)return;
     const label=[v.make,v.model,v.year].filter(Boolean).join(' ');
     entry.applied=p.src;img.src=p.src;img.alt=label;img.title=label;img.dataset.originalArtwork=p.item;
    }catch{if(originals.get(img)===entry)originals.delete(img)}
   })()
  }
  return matchingIds;
 }
 async function renderGarage(host=root.document){
  // The production card has only its own View/Edit/Set current actions.
  const selected=selection();
  for(const [img,e] of displayed)if(!img.isConnected||e.vehicleId!==selected?.vehicleId)restore(img);
  const matchingIds=await renderOriginals(host);
  if(!sameSecureOrigin||!selected||!matchingIds||matchingIds.has(selected.vehicleId)||selection()?.vehicleId!==selected.vehicleId)return;
  for(const card of host.querySelectorAll('.tabloh-garage-bay')){
   const img=card.querySelector('.vehicle-card-media > .vehicle-photo.default-car > img');
   if(img&&card.querySelector('button[data-view]')?.dataset.view===selected.vehicleId)void applyTo(img,selected.vehicleId);
  }
 }
 root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null||e.key?.startsWith('tabloh:original-paint:v1:'))renderGarage()});
 root.addEventListener('tabloh-vehicle-paint',()=>renderGarage());
 root.addEventListener('pagehide',()=>{for(const img of displayed.keys())restore(img)});
 root.addEventListener('pageshow',()=>renderGarage());
 root.TablohGarageContent=Object.freeze({ID,open,activeCar,selection,select,clear,renderGarage});
})(window);
