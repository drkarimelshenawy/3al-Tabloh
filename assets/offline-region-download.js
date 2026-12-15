/* Same-origin, checksummed region packages. Partial bytes are cached for HTTP Range resume. */
(function(root){'use strict';
 const CACHE='tabloh-offline-downloads-v1',LIMIT=20*1048576;
 function metadata(row,origin=root.location.origin){
  if(!row||row.expandedBytes!==undefined&&(!Number.isSafeInteger(row.expandedBytes)||row.expandedBytes<=0||row.expandedBytes>LIMIT)||typeof row.id!=='string'||!/^[a-z0-9_-]{1,64}$/.test(row.id)||typeof row.name!=='string'||row.name.length>160||!Number.isSafeInteger(row.bytes)||row.bytes<=0||row.bytes>LIMIT||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('invalid-region-manifest');
  const url=new URL(row.url,origin);if(url.origin!==origin||!/^\/assets\/offline-regions\/[a-zA-Z0-9._/-]+\.(?:json|roads)$/.test(url.pathname))throw Error('region-download-origin-not-allowed');return {...row,url:url.href};
 }
 const downloadKey=meta=>new URL('/__tabloh_download/'+meta.id,root.location.origin).href;
 async function resumableBytes(row){
  const meta=metadata(row);
  const existing=await (await root.caches.open(CACHE)).match(downloadKey(meta));
  if(!existing||existing.headers.get('X-Region-SHA256')!==meta.sha256||!existing.headers.get('ETag'))return 0;
  const bytes=Number(existing.headers.get('X-Region-Bytes'));
  return Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=meta.bytes?bytes:0;
 }
 function networkPolicy(navigator,requireWifi=false){
  if(navigator?.onLine===false)return 'offline';
  // Browser APIs sometimes omit the network type. Do not assume Wi-Fi from
  // effectiveType (which describes speed, not the underlying transport).
  if(requireWifi&&navigator?.connection?.type!=='wifi')return 'wifi-unverified';
  return 'allowed';
 }
 async function transfer(row,validate,{signal,onProgress=()=>{},requireWifi=false}={}){
  signal?.throwIfAborted?.();
  const meta=metadata(row),cache=await root.caches.open(CACHE),key=downloadKey(meta);
  const saved=await cache.match(key);let bytes=new Uint8Array(),etag='';
  if(saved&&saved.headers.get('X-Region-SHA256')===meta.sha256){bytes=new Uint8Array(await saved.arrayBuffer());etag=saved.headers.get('ETag')||'';if(bytes.length>meta.bytes)bytes=new Uint8Array()}
  const estimate=await root.navigator.storage?.estimate?.();if(estimate&&estimate.quota-estimate.usage<Math.max(meta.bytes,meta.expandedBytes||meta.bytes)*2)throw Error('insufficient-storage');
  async function checkpoint(){await cache.put(key,new Response(bytes,{headers:{'X-Region-SHA256':meta.sha256,'X-Region-Bytes':String(bytes.length),'ETag':etag}}))}
  if(bytes.length<meta.bytes){
   const checkNetwork=()=>{signal?.throwIfAborted?.();const state=networkPolicy(root.navigator,requireWifi);if(state!=='allowed')throw Error('region-download-'+state)};
   checkNetwork();
   const headers={};if(bytes.length&&etag){headers.Range='bytes='+bytes.length+'-';headers['If-Range']=etag}else bytes=new Uint8Array();
   const response=await fetch(meta.url,{headers,signal,credentials:'omit'});
   if(response.status===206){const match=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')||'');if(!match||Number(match[1])!==bytes.length||Number(match[2])!==meta.bytes-1||Number(match[3])!==meta.bytes)throw Error('invalid-resume-range')}
   else if(response.status===200)bytes=new Uint8Array();else throw Error('region-download-http-'+response.status);
   etag=response.headers.get('ETag')||'';
   const buffer=new Uint8Array(meta.bytes);buffer.set(bytes);
   const reader=response.body.getReader();let checkpointAt=bytes.length;
   try{while(true){checkNetwork();const chunk=await reader.read();if(chunk.done)break;if(bytes.length+chunk.value.length>meta.bytes)throw Error('region-size-mismatch');buffer.set(chunk.value,bytes.length);bytes=buffer.subarray(0,bytes.length+chunk.value.length);onProgress({received:bytes.length,total:meta.bytes});if(bytes.length-checkpointAt>=1048576){await checkpoint();checkpointAt=bytes.length}}await checkpoint()}
   catch(error){await reader.cancel().catch(()=>{});await checkpoint();throw error}
  }
  if(bytes.length!==meta.bytes)throw Error('incomplete-region-download');
  return {pack:await verify(meta,bytes,validate),bytes:bytes.length,raw:bytes,async complete(){await cache.delete(key)}};
 }
 async function verify(meta,bytes,validate){
  if(bytes.length!==meta.bytes)throw Error('region-size-mismatch');
  const digest=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==meta.sha256){await (await root.caches.open(CACHE)).delete(downloadKey(meta));throw Error('region-checksum-mismatch')}
  const pack=await decode(bytes,meta.compression||'none');validate(pack);if(pack.id!==meta.id)throw Error('region-id-mismatch');
  return pack;
 }
 async function decode(bytes,compression='none'){
  if(compression==='gzip'){
   if(typeof root.DecompressionStream!=='function')throw Error('gzip-requires-modern-webview-or-json-import');
   const reader=new Response(bytes).body.pipeThrough(new root.DecompressionStream('gzip')).getReader(),chunks=[];let length=0;
   while(true){const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>LIMIT){await reader.cancel();throw Error('expanded-region-size-limit')}chunks.push(part.value)}
   const all=new Uint8Array(length);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length}bytes=all;
  }else if(compression!=='none')throw Error('unsupported-region-compression');
  return JSON.parse(new TextDecoder().decode(bytes));
 }
 const api={metadata,download:(row,options)=>transfer(row,p=>root.TablohOfflineRouting.validate(p),options),transfer,verify,decode,resumableBytes,networkPolicy};root.TablohRegionDownload=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
