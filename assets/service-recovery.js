/* Shared recovery policy: service owners retain consent, retry limits and I/O.
 * Network restoration never starts a disabled service or issues a playback/ECU write. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TablohServiceRecovery=Object.freeze({...api,online:api.createOnline(root)});
})(globalThis,function(){
 'use strict';
 function allows({active,hidden,busy,stopped=false,unsafe=false}={}){
  return active===true&&hidden===false&&busy===false&&stopped===false&&unsafe===false;
 }
 function createOnline(win,clock=Date.now){
  const entries=new Map();
  const trigger=()=>{
   if(win.document?.hidden||win.navigator?.onLine===false)return;
   for(const e of entries.values()){
    const now=clock();
    if(e.busy||now-e.last<e.cooldown)continue;
    let permitted=false;try{permitted=e.allowed()===true}catch{}
    if(!permitted)continue;
    e.busy=true;e.last=now;
    Promise.resolve().then(()=>entries.get(e.id)===e&&e.allowed()===true&&!win.document?.hidden&&win.navigator?.onLine!==false?e.run():undefined).catch(()=>{}).finally(()=>{e.busy=false});
   }
  };
  win.addEventListener('online',trigger);
  win.addEventListener('pagehide',()=>{entries.clear()},{once:true});
  return Object.freeze({register(id,{allowed,run,cooldown=30000}){
   if(typeof allowed!=='function'||typeof run!=='function'||entries.has(id))throw Error('recovery-registration');
   const e={id,allowed,run,cooldown,busy:false,last:-Infinity};entries.set(id,e);
   return ()=>{if(entries.get(id)===e)entries.delete(id)};
  }});
 }
 async function retryRead(run,{allowed,eligible=e=>e instanceof TypeError,wait=()=>new Promise(r=>setTimeout(r,800))}={}){
  try{return await run()}catch(error){
   if(!eligible(error)||allowed?.()!==true)throw error;
   await wait();if(allowed()!==true)throw error;return run();
  }
 }
 return Object.freeze({allows,createOnline,retryRead});
});
