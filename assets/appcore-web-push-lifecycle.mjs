// Consent and deletion are durable independently of device registration.
const STATE='appcore-web-push-enabled',LAST='appcore-web-push-last-v2';
export function createPushLifecycle({storage,permission,code,connect,write,remove,available=()=>true,clock=()=>Date.now(),lock=fn=>fn(),stopListening=()=>{}}){
 let active=null,next=0;
 function state(){try{const x=storage.getItem(STATE);return x==='1'?'enabled':x==='pending-delete'?'pending-delete':x===null?'disabled':'blocked'}catch{return 'blocked'}}
 function last(){try{return JSON.parse(storage.getItem(LAST)||'null')}catch{return null}}
 function pendingDelete(){storage.setItem(STATE,'pending-delete');stopListening()}
 async function attempt(){
  let mode=state();
  if(mode==='enabled'&&permission()==='denied'){pendingDelete();mode=state()}
  if(mode==='disabled'||mode==='blocked')return mode;
  if(!available())return 'offline';
  if(mode==='pending-delete'){
   await remove(last());storage.removeItem(LAST);
   if(state()===mode)storage.removeItem(STATE);
   return 'removed';
  }
  if(permission()!=='granted')return 'permission_required';
  const version=code();
  if(!Number.isSafeInteger(version)||version<1||version>2100000000)throw Error('Invalid version');
  const c=await connect();
  if(state()!==mode||permission()!=='granted')return 'changed';
  const old=last();
  if(old?.uid===c.uid&&old.code>version)return 'stale_version';
  if(old?.uid===c.uid&&old.code===version&&Number.isFinite(old.time)&&old.time>0&&clock()>=old.time&&clock()-old.time<3660000)return 'registered';
  storage.setItem(LAST,JSON.stringify({uid:c.uid,code:version,time:0}));
  await write(c,version);
  storage.setItem(LAST,JSON.stringify({uid:c.uid,code:version,time:clock()}));
  return state()===mode?'registered':'changed';
 }
 function run(force=false){
  if(active)return active;
  if(!force&&clock()<next)return Promise.resolve('deferred');
  active=Promise.resolve().then(()=>lock(attempt)).then(v=>v||'busy',()=> 'pending').finally(()=>{next=clock()+60000;active=null});
  return active;
 }
 async function reconcile(){if(active)await active;return run(true)}
 async function enable(){if(permission()!=='granted')throw Error('Permission required');storage.setItem(STATE,'1');return reconcile()}
 async function disable(){pendingDelete();return reconcile()}
 return Object.freeze({state,run,reconcile,enable,disable});
}
