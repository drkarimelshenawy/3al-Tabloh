import {initRegistrationAuth,anonymousUser} from './appcore-web-push.mjs';
import {currentWebVersionCode} from './appcore-pair.mjs';
const STATE='appcore:web-registry:state',LAST='appcore:web-registry:last';
const ROOT='projects/appcore-2026/databases/(default)/documents';
export function registryWrite(uid,code,remove=false){
 if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!Number.isSafeInteger(code)||code<1||code>2100000000)throw Error('Invalid registration identity');
 const name=ROOT+'/registeredDevices/altabloh/items/'+uid;
 return {writes:[remove?{delete:name}:{update:{name,fields:{platform:{stringValue:'web'},versionCode:{integerValue:String(code)}}},updateTransforms:[{fieldPath:'lastSeen',setToServerValue:'REQUEST_TIME'}]}]};
}
export function createWebRegistry({storage,code,ensureUser,existingUser,send,available=()=>true,clock=()=>Date.now(),lock=fn=>fn()}){
 let active=null,next=0,status='idle';
 function state(){try{const s=storage.getItem(STATE);return s===null?'enabled':['enabled','disabled','pending-delete'].includes(s)?s:'blocked'}catch{return 'blocked'}}
 function last(){try{return JSON.parse(storage.getItem(LAST)||'null')}catch{return null}}
 function save(s){storage.setItem(STATE,s)}
 async function attempt(){
  const mode=state();if(mode==='blocked'||mode==='disabled')return mode;
  if(!available())return 'offline';
  const v=code();
  if(mode==='pending-delete'){
   const u=await existingUser(),record=last();
   if(state()!==mode)return 'changed';
   if(!u){if(record?.uid)return 'identity_unavailable';save('disabled');return 'not_registered'}
   if(!u.isAnonymous||(record?.uid&&record.uid!==u.uid))return 'identity_unavailable';
   await send(u,registryWrite(u.uid,v,true));
   storage.removeItem(LAST);
   if(state()===mode)save('disabled');
   return 'removed';
  }
  const u=await ensureUser();
  if(!u?.isAnonymous)throw Error('Anonymous identity required');
  if(state()!==mode)return 'changed';
  const old=last();
  if(old?.uid===u.uid&&Number.isSafeInteger(old.code)){
   if(old.code>v)return 'stale_version';
   if(old.code===v&&Number.isFinite(old.time)&&clock()>=old.time&&clock()-old.time<3660000)return 'accepted';
  }
  await send(u,registryWrite(u.uid,v));
  storage.setItem(LAST,JSON.stringify({uid:u.uid,code:v,time:clock()}));
  return 'accepted';
 }
 function run(force=false){
  if(active)return active;
  if(state()==='blocked'||state()==='disabled')return Promise.resolve(state());
  if(!available())return Promise.resolve('offline');
  if(!force&&clock()<next)return Promise.resolve(status);
  active=Promise.resolve().then(()=>lock(attempt)).then(s=>status=s||'busy',()=>status='retry').finally(()=>{next=clock()+60000;active=null});
  return active;
 }
 async function reconcile(){if(active)await active;return run(true)}
 async function setEnabled(enable){
  if(typeof enable!=='boolean')throw Error('Invalid registration choice');
  save(enable?'enabled':'pending-delete');
  return reconcile();
 }
 return Object.freeze({run,reconcile,setEnabled,state,status:()=>status});
}
async function commit(u,body){
 const token=await u.getIdToken();
 const r=await fetch('https://firestore.googleapis.com/v1/'+ROOT+':commit',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Registration request rejected');
}
export const registry=typeof document!=='undefined'&&location.origin==='https://al-tabloh.web.app'&&!globalThis.Capacitor?.isNativePlatform?.()?createWebRegistry({
 storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},
 code:currentWebVersionCode,ensureUser:async()=>anonymousUser(await initRegistrationAuth()),existingUser:async()=>(await initRegistrationAuth()).a.currentUser,send:commit,
 available:()=>document.visibilityState==='visible'&&navigator.onLine!==false,
 lock:fn=>navigator.locks?.request?navigator.locks.request('appcore-altabloh-registry',{mode:'exclusive',ifAvailable:true},l=>l?fn():null):fn()
}):null;
if(registry){
 const run=()=>void registry.run();
 document.addEventListener('visibilitychange',run);globalThis.addEventListener('online',run);
 globalThis.addEventListener('storage',e=>{if(e.key===STATE)void registry.reconcile()});
 globalThis.setInterval(run,300000);run();
}
