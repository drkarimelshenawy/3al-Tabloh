(function(root){const c=typeof module==='object'&&module.exports?require('./core.js'):root.TablohDesignStudio;const api=(function library(c){
 'use strict';
 const key='3al-tabloh:design-studio:presets:v1';
 const name=x=>typeof x==='string'?x.trim().slice(0,60):'';
 function presets(storage){let rows=[];try{const raw=JSON.parse(storage.getItem(key)||'[]');if(Array.isArray(raw))rows=raw.filter(x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{1,64}$/.test(x.id)&&name(x.name)).slice(0,40).map(x=>({id:x.id,name:name(x.name),appearance:c.normalize(x.appearance)}))}catch{}
 const list=()=>rows.map(x=>({...x}));
 function commit(next){if(!storage)throw Error('storage-unavailable');storage.setItem(key,JSON.stringify(next));rows=next;return list()}
 function put(id,title,appearance){if(!/^[a-z0-9-]{1,64}$/.test(id)||!name(title))throw Error('invalid-preset');const row={id,name:name(title),appearance:c.normalize(appearance)};const index=rows.findIndex(x=>x.id===id);if(index<0&&rows.length>=40)throw Error('preset-limit');return commit(index<0?[...rows,row]:rows.map(x=>x.id===id?row:x))}
 return Object.freeze({list,put,remove:id=>commit(rows.filter(x=>x.id!==id)),get:id=>list().find(x=>x.id===id)});
 }
 const vehicleCatalog=Object.freeze(Object.entries(c.vehicles).map(([id,v])=>Object.freeze({id,type:v.type,bodyType:id,ar:v.ar,en:v.en,manufacturer:null,model:null,generation:null,years:null,views:Object.freeze(v.type==='car'?['side','front','rear','top']:['side','front','rear']),colors:Object.freeze(Object.keys(c.colors)),version:'1.0.0',downloadBytes:0,installedBytes:null,license:'Project-original generic vector geometry',source:'design-studio/render.js',minimumAppVersion:'1.1.7',delivery:'bundled-preview'})));
 const assetManifest=Object.freeze({schema:1,revision:1,assets:Object.freeze([])});
 function assetBridge(manager,options={}){if(!manager||typeof manager.open!=='function')throw Error('asset-manager-unavailable');return manager.open({...options,manifest:options.manifest||assetManifest})}
 function cropRect(width,height,aspect,zoom=1,x=50,y=50){if(![width,height,aspect,zoom,x,y].every(Number.isFinite)||width<=0||height<=0||aspect<=0)throw Error('invalid-crop');zoom=Math.min(3,Math.max(1,zoom));let w=Math.min(width,height*aspect)/zoom,h=w/aspect;return {sx:(width-w)*Math.min(100,Math.max(0,x))/100,sy:(height-h)*Math.min(100,Math.max(0,y))/100,sw:w,sh:h}}
 function validPhoto(x){return typeof x==='string'&&x.length<=850000&&/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x)}
 function photoStore(storage){const prefix='3al-tabloh:design-studio:photo:v1:';const k=type=>{if(!['vehicle','wallpaper'].includes(type))throw Error('invalid-photo-type');return prefix+type};return Object.freeze({get(type){try{const x=storage.getItem(k(type));return validPhoto(x)?x:null}catch{return null}},put(type,data){if(!validPhoto(data))throw Error('invalid-photo');storage.setItem(k(type),data)},remove(type){storage.removeItem(k(type))}})}
 function standbyOffset(minute){const offsets=[[0,0],[3,0],[3,3],[0,3],[-3,3],[-3,0],[-3,-3],[0,-3],[3,-3]];return offsets[((Math.floor(minute)%offsets.length)+offsets.length)%offsets.length]}
 return Object.freeze({presets,vehicleCatalog,assetManifest,assetBridge,cropRect,validPhoto,photoStore,standbyOffset});
})(c);if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohStudioLibrary=api;})(typeof globalThis==='object'?globalThis:this);
