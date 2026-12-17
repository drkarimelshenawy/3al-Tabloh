/* Local-only theme photos. Draft bytes are never persisted by preview or cancel. */
(function(root){
 'use strict';
 const library=root.TablohStudioLibrary;
 const modulePrefix='3al-tabloh:appearance-image:v1:',maxCount=12;
 const draft=new Map();
 function key(id){return typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)?modulePrefix+id:''}
 function read(id){
  if(!key(id))return null;
  if(draft.has(id))return draft.get(id);
  try{const value=root.localStorage.getItem(key(id));return library?.validPhoto(value)?value:null}catch{return null}
 }
 function stage(data){
  if(!library?.validPhoto(data))throw Error('invalid-image');
  const id=root.crypto.randomUUID();
  draft.set(id,data);return id;
 }
 function keep(raw){
  const ids=[...new Set([raw?.wallpaperRef,raw?.vehiclePhotoRef])].filter(id=>draft.has(id));
  const store=root.localStorage,added=[];
  try{
   const count=Array.from({length:store.length},(_,i)=>store.key(i)).filter(k=>k?.startsWith(modulePrefix)).length;
   if(ids.length&&count+ids.length>maxCount)throw Error('photo-capacity');
   for(const id of ids){const k=key(id);store.setItem(k,draft.get(id));added.push(k)}
   return {undo(){for(const k of added)store.removeItem(k)},done(){for(const id of ids)draft.delete(id)}};
  }catch(error){for(const k of added)store.removeItem(k);throw error}
 }
 async function prepare(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('invalid-file');
  const url=URL.createObjectURL(file);
  try{
   const image=new Image();image.src=url;await image.decode();
   const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h||w*h>24000000)throw Error('invalid-size');
   const scale=Math.min(1,960/Math.max(w,h));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const context=canvas.getContext('2d');context.fillStyle='#15202c';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.76);
   if(!library?.validPhoto(data))throw Error('invalid-image');
   return data;
  }finally{URL.revokeObjectURL(url)}
 }
 root.TablohAppearanceImages=Object.freeze({read,stage,keep,prepare,clear:()=>draft.clear()});
})(globalThis);
