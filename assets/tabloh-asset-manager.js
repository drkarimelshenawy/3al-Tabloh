/* Tabloh Asset Manager — verified optional media, never executable code. */
(function(root,factory){
 'use strict';
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TablohAssetManager=api;
})(typeof globalThis==='object'?globalThis:this,function(root){
 'use strict';
 const LIMIT=8*1024*1024, MAX_PIXELS=16*1024*1024;
 const TYPES=new Set(['image/png','image/jpeg','image/webp']);
 const CATEGORIES=new Set(['vehicles','motorcycles','themes','gauges','backgrounds','standby']);
 const idOK=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(s);
 const verOK=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,4})(\.(0|[1-9][0-9]{0,4})){2,3}$/.test(s);
 const hashOK=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
 const safeText=(s,n)=>typeof s==='string'&&s.length<=n&&s.trim()&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
 const localized=(value,max)=>value&&safeText(value.ar,max)&&safeText(value.en,max);
 const e=code=>Object.assign(new Error(code),{code});
 const EMPTY_MANIFEST=Object.freeze({schema:1,revision:1,assets:Object.freeze([])});
 function cmp(a,b){
  const av=a.split('.').map(Number),bv=b.split('.').map(Number);
  for(let i=0;i<4;i++){const diff=(av[i]||0)-(bv[i]||0);if(diff)return Math.sign(diff);}
  return 0;
 }
 function checkedUrl(value,origins){
  let u;
  try{u=new URL(value);}catch{throw e('unapproved-url');}
  if(u.protocol!=='https:'||!origins.has(u.origin)||u.username||u.password||u.search||u.hash||!u.pathname.startsWith('/'))throw e('unapproved-url');
  return u.href;
 }
 function validateManifest(manifest,approvedOrigins=[]){
  const origins=new Set(approvedOrigins.map(raw=>{
   let u;try{u=new URL(raw);}catch{throw e('bad-origin');}
   if(u.protocol!=='https:'||u.origin!==raw)throw e('bad-origin');
   return u.origin;
  }));
  if(manifest?.schema!==1||!Number.isSafeInteger(manifest.revision)||manifest.revision<1||
     !Array.isArray(manifest.assets)||manifest.assets.length>1000)throw e('bad-manifest');
  const assets=new Map();
  for(const a of manifest.assets){
   if(!a||!idOK(a.id)||!idOK(a.packageId)||assets.has(a.id)||!CATEGORIES.has(a.category)||
      !verOK(a.version)||!verOK(a.minimumAppVersion)||!localized(a.name,100)||!localized(a.description,350)||
      !TYPES.has(a.mime)||!hashOK(a.sha256)||!safeText(a.license,140)||!safeText(a.source,200)||
      typeof a.updated!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.updated)||
      !Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>LIMIT||
      !Number.isSafeInteger(a.width)||!Number.isSafeInteger(a.height)||a.width<1||a.height<1||
      a.width>4096||a.height>4096||a.width*a.height>MAX_PIXELS||
      a.required!==false||a.delivery!=='downloadable'||!Array.isArray(a.dependencies)||
      a.dependencies.length>8||a.dependencies.some(x=>!idOK(x)||x===a.id)||new Set(a.dependencies).size!==a.dependencies.length)throw e('bad-asset');
   const url=checkedUrl(a.url,origins);
   const {id,packageId,category,version,minimumAppVersion,bytes,mime,sha256,license,source,updated,width,height}=a;
   assets.set(id,Object.freeze({id,packageId,category,version,minimumAppVersion,bytes,installedBytes:bytes,
    mime,sha256,license,source,updated,width,height,url,required:false,delivery:'downloadable',
    name:Object.freeze({ar:a.name.ar,en:a.name.en}),description:Object.freeze({ar:a.description.ar,en:a.description.en}),
    dependencies:Object.freeze([...a.dependencies])}));
  }
  const checked=new Set(),visiting=new Set();
  function visit(id){
   if(checked.has(id))return;
   if(visiting.has(id)||!assets.has(id))throw e('bad-dependency');
   visiting.add(id);for(const dep of assets.get(id).dependencies)visit(dep);
   visiting.delete(id);checked.add(id);
  }
  for(const id of assets.keys())visit(id);
  return assets;
 }
 function dimensions(buffer,mime){
  const b=new Uint8Array(buffer),v=new DataView(buffer),len=b.length;
  const chars=(offset,s)=>offset>=0&&offset+s.length<=len&&[...s].every((c,i)=>b[offset+i]===c.charCodeAt(0));
  if(mime==='image/png'&&len>=33&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n)&&v.getUint32(8)===13&&chars(12,'IHDR')){
   const size=[v.getUint32(16),v.getUint32(20)];
   let data=false;
   for(let i=8;i<=len-12;){
    const count=v.getUint32(i);
    if(count>len-i-12||chars(i+4,'acTL'))return null;
    if(chars(i+4,'IDAT'))data=true;
    if(chars(i+4,'IEND'))return data&&count===0&&i+12===len?size:null;
    i+=12+count;
   }
   return null;
  }
  if(mime==='image/jpeg'&&len>=12&&b[0]===255&&b[1]===216&&b[len-2]===255&&b[len-1]===217){
   let i=2;
   while(i+4<len&&b[i++]===255){
    while(i<len&&b[i]===255)i++;
    const marker=b[i++];
    if(i+2>len)break;
    const size=v.getUint16(i);
    if(size<2||i+size>len||marker===218)break;
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&size>=8){
     return [v.getUint16(i+5),v.getUint16(i+3)];
    }
    i+=size;
   }
  }
  if(mime==='image/webp'&&len>=30&&chars(0,'RIFF')&&chars(8,'WEBP')&&v.getUint32(4,true)+8===len){
   if(chars(12,'VP8X')&&v.getUint32(16,true)===10){
    // Support static art only; animated images have separate frame/memory risks.
    if((b[20]&2)!==0)return null;
    const le24=i=>b[i]+256*b[i+1]+65536*b[i+2];
    return [1+le24(24),1+le24(27)];
   }
   if(chars(12,'VP8 ')&&b[23]===157&&b[24]===1&&b[25]===42)return [v.getUint16(26,true)&0x3fff,v.getUint16(28,true)&0x3fff];
   if(chars(12,'VP8L')&&b[20]===47){
    const d=v.getUint32(21,true);return [1+(d&0x3fff),1+((d>>>14)&0x3fff)];
   }
  }
  return null;
 }
 function indexedStore(indexedDB=root.indexedDB){
  let opening;
  function db(){
   if(!indexedDB)return Promise.reject(e('storage-unavailable'));
   if(!opening)opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open('tabloh-owned-optional-assets-v1',1);
    request.onupgradeneeded=()=>{request.result.createObjectStore('assets');};
    request.onerror=()=>reject(request.error||e('storage-unavailable'));
    request.onblocked=()=>reject(e('storage-unavailable'));
    request.onsuccess=()=>{
     request.result.onversionchange=()=>{request.result.close();opening=null;};
     resolve(request.result);
    };
   }).catch(error=>{opening=null;throw error;});
   return opening;
  }
  async function operation(mode,fn){
   const database=await db();
   return new Promise((resolve,reject)=>{
    const tx=database.transaction('assets',mode);
    const request=fn(tx.objectStore('assets'));
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||request.error||e('storage-unavailable'));
   });
  }
  return Object.freeze({
   get:id=>operation('readonly',s=>s.get(id)),
   put:(id,row)=>operation('readwrite',s=>s.put(row,id)),
   delete:id=>operation('readwrite',s=>s.delete(id))
  });
 }
 function normalizeError(error){
  if(error?.name==='QuotaExceededError')return e('storage-full');
  if(typeof error?.code==='string'&&/^[a-z-]+$/.test(error.code))return error;
  return e('download-failed');
 }
 function open({manifest=EMPTY_MANIFEST,approvedOrigins=[],appVersion='0.0.0',fetcher=root.fetch?.bind(root),
   store=indexedStore(),wifiStatus,availableBytes=()=>root.navigator?.storage?.estimate?.().then(x=>x.quota-x.usage).catch(()=>null),subtle=root.crypto?.subtle,
   decoder=root.createImageBitmap?.bind(root),protectedIds=()=>[]}={}){
  if(!verOK(appVersion))throw e('bad-app-version');
  const catalog=validateManifest(manifest,approvedOrigins);
  let active=null,editing=false;
  const rowFor=id=>catalog.get(id);
  function requireEntry(id){const a=rowFor(id);if(!a)throw e('unknown-asset');return a;}
  async function info(id){
   const asset=requireEntry(id),row=await store.get(id),ok=cmp(appVersion,asset.minimumAppVersion)>=0;
   const previous=row?.verified;
   const installed=previous?.blob instanceof Blob&&previous.blob.size===previous.bytes&&
    verOK(previous.version)&&TYPES.has(previous.mime);
   const current=installed&&previous.version===asset.version&&previous.sha256===asset.sha256&&previous.bytes===asset.bytes;
   const partial=row?.partial?.sha256===asset.sha256&&row.partial.version===asset.version&&
     row.partial.blob instanceof Blob&&row.partial.blob.size<asset.bytes?row.partial.blob.size:0;
   const older=installed&&cmp(previous.version,asset.version)>0;
   const conflict=installed&&previous.version===asset.version&&previous.sha256!==asset.sha256;
   const received=active?.id===id?active.received:current?asset.bytes:partial;
   return {...asset, status:active?.id===id?'downloading':!ok?'incompatible':current?'installed':older?'newer-installed':conflict?'version-conflict':partial?'paused':installed?'update-available':'available',
    installedVersion:installed?previous.version:null,installedBytes:installed?previous.bytes:0,received,
    remainingBytes:Math.max(0,asset.bytes-received),compatible:ok};
  }
  async function read(id){
   requireEntry(id);
   const v=(await store.get(id))?.verified;
   if(!v||!(v.blob instanceof Blob)||v.blob.size!==v.bytes||!TYPES.has(v.mime))return null;
   return v.blob;
  }
  function strongTag(v){return typeof v==='string'&&/^"[^"\r\n]{1,190}"$/.test(v)?v:null;}
  function requireActive(t){
   if(t.controller.signal.aborted)throw e(t.stop||'download-cancelled');
  }
  function withAbort(t,job){
   requireActive(t);
   const signal=t.controller.signal;
   return new Promise((resolve,reject)=>{
    const abort=()=>reject(e(t.stop||'download-cancelled'));
    signal.addEventListener('abort',abort,{once:true});
    Promise.resolve().then(()=>{requireActive(t);return job();}).then(resolve,reject)
     .finally(()=>signal.removeEventListener('abort',abort));
   });
  }
  async function download(id,{wifiOnly=false,onProgress=()=>{}}={}){
   const a=requireEntry(id);
   if(active||editing)throw e('download-busy');
   if(cmp(appVersion,a.minimumAppVersion)<0)throw e('incompatible');
   if(typeof fetcher!=='function'||!subtle||typeof decoder!=='function')throw e('verification-unavailable');
   const controller=new AbortController(), t={id,controller,received:0,stop:null};
   active=t;
   const deadline=setTimeout(()=>{t.stop='download-timeout';controller.abort();},120000);
   let reader,loaded=false,previous=null,parts=[],etag=null,received=0,lastSaved=0,canResume=false;
   const started=Date.now();
   async function checkpoint(){
    const partial=canResume&&received>0&&received<a.bytes?
     {sha256:a.sha256,version:a.version,etag,blob:new Blob(parts,{type:a.mime})}:null;
    await store.put(id,{verified:previous,partial});lastSaved=received;
   }
   function progress(){
    const seconds=Math.max(.001,(Date.now()-started)/1000);
    const bytesPerSecond=Math.round((received-t.startOffset)/seconds);
    const remainingBytes=Math.max(0,a.bytes-received);
    try{onProgress({received,total:a.bytes,remainingBytes,percent:Math.floor(received*100/a.bytes),
     bytesPerSecond,etaSec:bytesPerSecond>0?Math.ceil(remainingBytes/bytesPerSecond):null});}catch{}
   }
   try{
    for(const dependency of a.dependencies){
     if((await info(dependency)).status!=='installed')throw e('dependency-not-installed');
    }
    const row=await store.get(id);previous=row?.verified??null;loaded=true;
    if(previous?.version&&verOK(previous.version)&&cmp(previous.version,a.version)>0)throw e('newer-installed');
    if(previous?.version===a.version&&previous.sha256!==a.sha256)throw e('version-conflict');
    if(previous?.sha256===a.sha256&&previous.version===a.version&&previous.blob?.size===a.bytes){
     active=null;return await info(id);
    }
    if(wifiOnly&&typeof wifiStatus!=='function')throw e('wifi-status-unavailable');
    if(wifiOnly&&(await withAbort(t,wifiStatus))!==true)throw e('wifi-required');
    // Replacing an installed asset keeps the earlier bytes intact until the
    // single-record commit succeeds, so approximate free space conservatively.
    const free=availableBytes?await withAbort(t,availableBytes):null;
    if(Number.isFinite(free)&&free<a.bytes)throw e('storage-full');
    const partial=row?.partial;
    if(partial?.sha256===a.sha256&&partial.version===a.version&&partial.blob instanceof Blob&&
       partial.blob.size>0&&partial.blob.size<a.bytes&&strongTag(partial.etag)){
     received=partial.blob.size;parts=[partial.blob];etag=partial.etag;lastSaved=received;canResume=true;
    }
    t.startOffset=t.received=received;
    requireActive(t);
    const headers=received?{Range:'bytes='+received+'-','If-Range':etag}:{};
    const res=await withAbort(t,()=>fetcher(a.url,{headers,signal:controller.signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}));
    requireActive(t);
    if(res.redirected||res.url!==a.url)throw e('unapproved-response');
    const rawType=res.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if(rawType!==a.mime)throw e('wrong-content-type');
    const contentLength=res.headers.get('content-length');
    const currentTag=strongTag(res.headers.get('etag'));
    if(received&&res.status===206){
     if(res.headers.get('content-range')!=='bytes '+received+'-'+(a.bytes-1)+'/'+a.bytes||currentTag!==etag)throw e('invalid-range');
    }else if(res.status===200){
     received=lastSaved=t.startOffset=t.received=0;parts=[];etag=currentTag;canResume=!!etag;
    }else throw e('service-error');
    if(contentLength!==null&&(!/^[0-9]+$/.test(contentLength)||Number(contentLength)!==a.bytes-received))throw e('wrong-size');
    if(!res.body?.getReader)throw e('stream-unavailable');
    reader=res.body.getReader();
    for(;;){
     requireActive(t);
     if(wifiOnly&&(await withAbort(t,wifiStatus))!==true){t.stop='wifi-required';controller.abort();requireActive(t);}
     const {value,done}=await withAbort(t,()=>reader.read());
     requireActive(t);
     if(done)break;
     if(!(value instanceof Uint8Array)||value.byteLength> a.bytes-received)throw e('wrong-size');
     if(!value.byteLength)continue;
     received+=value.byteLength;t.received=received;parts.push(value);
     if(canResume&&received<a.bytes&&received-lastSaved>=512*1024)await checkpoint();
     progress();
    }
    if(received!==a.bytes)throw e('incomplete-download');
    const blob=new Blob(parts,{type:a.mime});
    const bytes=await blob.arrayBuffer();
    const size=dimensions(bytes,a.mime);
    if(!size||size[0]!==a.width||size[1]!==a.height)throw e('wrong-image-type');
    const digest=Array.from(new Uint8Array(await subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!==a.sha256)throw e('hash-mismatch');
    if(decoder){
     let image;try{image=await withAbort(t,()=>decoder(blob));if(image.width!==a.width||image.height!==a.height)throw e('invalid-image');}
     catch{requireActive(t);throw e('invalid-image');}finally{image?.close?.();}
    }
    requireActive(t);t.committing=true;clearTimeout(deadline);
    await store.put(id,{verified:{blob,version:a.version,sha256:a.sha256,mime:a.mime,bytes:a.bytes},partial:null});
    active=null;
    return await info(id);
   }catch(error){
    const failure=normalizeError(t.stop?e(t.stop):error);
    if(t.stop==='download-cancelled'||['hash-mismatch','wrong-image-type','invalid-image','invalid-range','wrong-size','unapproved-response','wrong-content-type'].includes(failure.code)){
     if(loaded&&(parts.length||reader||failure.code==='download-cancelled'))await store.put(id,{verified:previous,partial:null}).catch(()=>{});
    }else if(received&&received<a.bytes&&canResume)await checkpoint().catch(()=>{});
    throw failure;
   }finally{
    clearTimeout(deadline);
    if(reader){try{void Promise.resolve(reader.cancel()).catch(()=>{});}catch{}try{reader.releaseLock();}catch{}}
    if(active===t)active=null;
   }
  }
  function stop(id,reason){
   if(active?.id!==id||active.committing)return false;
   active.stop=reason;active.controller.abort();return true;
  }
  async function cancel(id){
   requireEntry(id);
   if(stop(id,'download-cancelled'))return true;
   if(active||editing)throw e('download-busy');
   editing=true;
   try{
    const row=await store.get(id);
    if(row?.partial)await store.put(id,{verified:row.verified??null,partial:null});
    return !!row?.partial;
   }finally{editing=false;}
  }
  async function remove(id,{protectedIds:extra=[]}={}){
   requireEntry(id);
   if(active||editing)throw e('download-busy');
   editing=true;
   try{
    if(protectedIds().includes(id)||extra.includes(id))throw e('asset-in-use');
    for(const a of catalog.values())if(a.dependencies.includes(id)&&await read(a.id))throw e('asset-in-use');
    await store.delete(id);
   }finally{editing=false;}
  }
  return Object.freeze({revision:manifest.revision,list:()=>Promise.all([...catalog.keys()].map(info)),info,read,download,
    pause:id=>stop(id,'download-paused'),cancel,remove});
 }
 async function verifyBundled(entry,blob,{subtle=root.crypto?.subtle,decoder=root.createImageBitmap?.bind(root)}={}){
  if(!entry||typeof entry.path!=='string'||!/^(vehicles|paint|gauge-frames|clock-faces|materials|trims|icons|wallpapers)\/[a-z0-9-]+\.webp$/.test(entry.path)||!hashOK(entry.sha256)||!Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>LIMIT||!Number.isSafeInteger(entry.width)||!Number.isSafeInteger(entry.height)||entry.width<1||entry.height<1||entry.width*entry.height>MAX_PIXELS)throw e('bad-bundled-asset');
  if(!(blob instanceof Blob)||blob.size!==entry.bytes||!subtle)throw e('wrong-size');
  const bytes=await blob.arrayBuffer(),size=dimensions(bytes,'image/webp');
  if(!size||size[0]!==entry.width||size[1]!==entry.height)throw e('wrong-image-type');
  const hash=Array.from(new Uint8Array(await subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw e('hash-mismatch');
  if(decoder){let image;try{image=await decoder(blob);if(image.width!==entry.width||image.height!==entry.height)throw e('invalid-image')}finally{image?.close?.()}}
  return Object.freeze({path:entry.path,bytes:entry.bytes,verified:true});
 }
 return Object.freeze({EMPTY_MANIFEST,indexedStore,validateManifest,open,verifyBundled});
});
