// AppCore push follows browser permission, never the local-reminders preference.
const LEGACY='appcore-web-push-enabled',LAST='appcore-web-push-last-v2';
export function createPushLifecycle({storage,permission,code,connect,write,remove,available=()=>true,clock=()=>Date.now(),lock=fn=>fn(),stopListening=()=>{}}){
 let active=null,next=0,lastPermission;
 function state(){
  try{
   const old=storage.getItem(LEGACY),record=storage.getItem(LAST),grant=permission();
   if(grant==='granted')return 'enabled';
   return record!==null||old==='1'||old==='pending-delete'?'pending-delete':'permission_required';
  }catch{return 'blocked'}
 }
 function last(){try{return JSON.parse(storage.getItem(LAST)||'null')}catch{return null}}
 async function attempt(){
  const mode=state();
  if(mode!=='enabled')stopListening();
  if(mode==='permission_required'||mode==='blocked')return mode;
  if(!available())return 'offline';
  if(mode==='pending-delete'){
   storage.setItem(LEGACY,'pending-delete');
   await remove(last());storage.removeItem(LAST);storage.removeItem(LEGACY);
   return 'removed';
  }
  const version=code();
  if(!Number.isSafeInteger(version)||version<1||version>2100000000)throw Error('Invalid version');
  const c=await connect();
  if(state()!=='enabled')return 'changed';
  const old=last();
  if(old?.uid===c.uid&&old.code>version)return 'stale_version';
  if(old?.uid===c.uid&&old.code===version&&Number.isFinite(old.time)&&old.time>0&&clock()>=old.time&&clock()-old.time<3660000)return 'registered';
  // Track even an uncertain write for cleanup if browser permission is revoked.
  storage.setItem(LAST,JSON.stringify({uid:c.uid,code:version,time:0}));
  await write(c,version);
  if(state()!=='enabled')return 'changed';
  storage.setItem(LAST,JSON.stringify({uid:c.uid,code:version,time:clock()}));
  storage.removeItem(LEGACY);
  return 'registered';
 }
 function run(force=false){
  if(active)return active;
  const current=permission();
  if(current!==lastPermission){force=true;lastPermission=current;}
  if(!force&&clock()<next)return Promise.resolve('deferred');
  active=Promise.resolve().then(()=>lock(attempt)).then(v=>v||'busy',()=> 'pending').finally(()=>{next=clock()+60000;active=null});
  return active;
 }
 async function reconcile(){if(active)await active;return run(true)}
 async function enable(){if(permission()!=='granted')throw Error('Permission required');return reconcile()}
 return Object.freeze({state,run,reconcile,enable});
}
