/* Candidate for local receipt OCR. Requires bundled Tesseract.js browser assets.
 * Returns text only; never saves receipts or sends images over the network. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohReceiptImageOcr=api})(globalThis,function(){
'use strict';
const MAX_BYTES=12*1024*1024,MAX_PIXELS=24_000_000,MAX_TEXT=12000;
function create({createWorker,baseURL,decode,timeoutMs=60000}){
 if(typeof createWorker!=='function'||typeof decode!=='function')throw Error('ocr-unavailable');
 const base=new URL(baseURL);if(!['https:','http:'].includes(base.protocol))throw Error('ocr-origin');
 const url=p=>new URL(p,base).href;
 let busy=false;
 async function recognize(file){
  if(busy)throw Error('ocr-busy');
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!Number.isSafeInteger(file.size)||file.size<1||file.size>MAX_BYTES)throw Error('ocr-image-invalid');
  busy=true;let worker=null,bitmap=null,timer=null,expired=false;
  const terminate=w=>Promise.resolve().then(()=>w?.terminate()).catch(()=>{});
  try{
   const operation=(async()=>{
    bitmap=await decode(file);
    if(expired){bitmap?.close?.();bitmap=null;throw Error('ocr-timeout')}
    if(!Number.isSafeInteger(bitmap.width)||!Number.isSafeInteger(bitmap.height)||bitmap.width<1||bitmap.height<1||bitmap.width*bitmap.height>MAX_PIXELS)throw Error('ocr-image-size');
    const w=await createWorker(['ara','eng'],1,{workerPath:url('worker.min.js'),corePath:url('core/tesseract-core-lstm.wasm.js'),langPath:url('lang/'),gzip:true,workerBlobURL:false,cacheMethod:'none'});
    if(expired){await terminate(w);throw Error('ocr-timeout')}
    worker=w;
    const result=await worker.recognize(file);
    const value=result?.data?.text;
    if(typeof value!=='string'||value.length>MAX_TEXT)throw Error('ocr-text-invalid');
    return value.trim();
   })();
   return await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('ocr-timeout'))},timeoutMs)})]);
  }finally{clearTimeout(timer);bitmap?.close?.();bitmap=null;await terminate(worker);busy=false}
 }
 return Object.freeze({recognize});
}
return Object.freeze({create,MAX_BYTES,MAX_PIXELS});
});
