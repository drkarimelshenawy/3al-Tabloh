(function(root){
 'use strict';
 const W=600,H=336,L=W*H,F=/^(?:sedan|hatchback|suv|crossover|pickup|microbus|motorcycle|scooter)-[a-f0-9]{6}\.webp$/;
 const hex=(hash)=>Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
 async function loadRGB(base,name,entry,height){
  if(!Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>W*height*4)throw Error('Invalid local preview size');
  const url=new URL(name,base);
  if(url.origin!==location.origin)throw Error('Invalid local preview origin');
  const res=await fetch(url,{redirect:'error'});if(!res.ok||!res.body)throw Error('Local preview not readable');
  const bytes=new Uint8Array(entry.bytes),reader=res.body.getReader();let n=0;
  try{
   while(true){
    const {value,done}=await reader.read();if(done)break;
    if(n+value.length>bytes.length)throw Error('Local preview exceeds declared size');
    bytes.set(value,n);n+=value.length;
   }
  }catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  if(n!==bytes.length)throw Error('Local preview length mismatch');
  const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
  try{
   if(bitmap.width!==W||bitmap.height!==height)throw Error('Local preview dimensions mismatch');
   const canvas=document.createElement('canvas');canvas.width=W;canvas.height=height;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);
   return ctx.getImageData(0,0,W,height).data;
  }finally{bitmap.close();}
 }
 async function decodePreview(base,manifest,name,anchors=new Map()){
  if(!F.test(name)||!Object.hasOwn(manifest,name))throw Error('Invalid local preview name');
  const entry=manifest[name], isAnchor=entry.op==='anchor';
  if(!['anchor','sub','xor'].includes(entry.op)||!(/^[a-f0-9]{64}$/).test(entry.sha))throw Error('Invalid local preview entry');
  if(isAnchor?entry.anchor!==null:(!F.test(entry.anchor)||!Object.hasOwn(manifest,entry.anchor)||manifest[entry.anchor]?.op!=='anchor'||entry.anchor.split('-')[0]!==name.split('-')[0]))throw Error('Invalid local preview anchor');
  const rgba=new Uint8Array(L*4);
  if(isAnchor){
   const payload=await loadRGB(base,name,entry,H+H/3);
   for(let i=0;i<L;i++){
    const p=i*4;
    rgba[p]=payload[p];rgba[p+1]=payload[p+1];rgba[p+2]=payload[p+2];
    rgba[p+3]=payload[L*4+Math.floor(i/3)*4+i%3];
   }
  }else{
   const hold=anchors.get(entry.anchor)||decodePreview(base,manifest,entry.anchor,anchors);
   anchors.set(entry.anchor,hold);
   hold.catch(()=>{if(anchors.get(entry.anchor)===hold)anchors.delete(entry.anchor);});
   const [payload,anchor]=await Promise.all([loadRGB(base,name,entry,H),hold]);
   for(let i=0;i<L*4;i+=4){
    for(let c=0;c<3;c++) rgba[i+c]=entry.op==='xor'?payload[i+c]^anchor[i+c]:payload[i+c]+anchor[i+c];
    rgba[i+3]=anchor[i+3];
   }
  }
  if(hex(await crypto.subtle.digest('SHA-256',rgba))!==entry.sha)throw Error('Local preview checksum failed');
  return rgba;
 }
 root.previewPoC=Object.freeze({decodePreview});
})(globalThis);
(function(){
"use strict";
const root=new URL('preview-data/',document.currentScript.src);
const MODULE=globalThis.previewPoC;delete globalThis.previewPoC;
const cache=new Map(), anchors=new Map();
let registry;
const requested=new WeakMap();
function localManifest(){
 if(!registry){
  registry=fetch(new URL('manifest.json',root),{redirect:'error'}).then(r=>{
   if(!r.ok) throw Error('Local Garage preview manifest not readable');return r.json();
  });
  registry.catch(()=>{registry=null;});
 }
 return registry;
}
function url(file){
 const name=/^(?:\.\.\/)?assets\/garaj\/previews\/([a-z-]+[a-f0-9]{6}\.webp)$/.exec(file)?.[1];
 if(!name) return Promise.reject(Error('Invalid Garage preview path'));
 if(cache.has(name)){const entry=cache.get(name);cache.delete(name);cache.set(name,entry);return entry;}
 const entry=localManifest().then(manifest=>MODULE.decodePreview(root,manifest,name,anchors)).then(px=>{
  const c=document.createElement('canvas');c.width=600;c.height=336;
  const ctx=c.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer),600,336),0,0);
  return c.toDataURL('image/png');
 });
 cache.set(name,entry);
 entry.catch(()=>{if(cache.get(name)===entry)cache.delete(name);});
 while(cache.size>8) cache.delete(cache.keys().next().value);
 return entry;
}
function bind(img,file){
 const token={};requested.set(img,token);
 if(!file){img.removeAttribute('src');return;}
 return url(file).then(src=>{if(requested.get(img)===token&&!img.hasAttribute('data-original-artwork'))img.src=src;},()=>{
  if(requested.get(img)===token&&!img.hasAttribute('data-original-artwork')){img.removeAttribute('src');img.dispatchEvent(new Event('error'));}
 });
}
function include(node){
 if(node.nodeType!==1)return;
 const all=node.matches('img[data-gj-compact]')?[node]:node.querySelectorAll('img[data-gj-compact]');
 for(const img of all){const path=img.getAttribute('data-gj-compact');img.removeAttribute('data-gj-compact');bind(img,path);}
}
new MutationObserver(records=>{for(const e of records) for(const n of e.addedNodes)include(n);}).observe(document.documentElement,{childList:true,subtree:true});
globalThis.TablohCompactGaraj=Object.freeze({url,bind});
})();
