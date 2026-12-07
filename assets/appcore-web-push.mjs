import {currentWebVersionCode} from './appcore-pair.mjs';
import {createPushLifecycle} from './appcore-web-push-lifecycle.mjs';
const origin='https://al-tabloh.web.app',scope='/assets/appcore-push/';
const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
let context,listener,authContext,authPending,userPending;
export function validFirebaseConfig(c){return c?.firebase?.projectId==='appcore-2026'&&c.firebase.messagingSenderId==='316863421809'&&/^1:316863421809:web:[a-f0-9]+$/.test(c.firebase.appId??'')&&/^AIza[\w-]{30,50}$/.test(c.firebase.apiKey??'');}
export function validConfig(c){return validFirebaseConfig(c)&&/^[A-Za-z0-9_-]{87}$/.test(c.vapidKey??'');}
export async function initRegistrationAuth(){
 if(location.origin!==origin||globalThis.Capacitor?.isNativePlatform?.())throw Error('Unsupported Web origin');
 if(authContext)return authContext;
 if(!authPending)authPending=(async()=>{
  await import('./appcore-push/config.js');const cfg=globalThis.APPCORE_WEB_PUSH;if(!validFirebaseConfig(cfg))throw Error('AppCore Web auth not configured');
  const [app,auth,db]=await Promise.all(['app','auth','firestore'].map(x=>import(sdk+'firebase-'+x+'.js')));
  const instance=app.getApps().find(a=>a.name==='appcore-web-push')||app.initializeApp(cfg.firebase,'appcore-web-push');
  const a=auth.getAuth(instance);await a.authStateReady();authContext={instance,a,auth,db,store:db.getFirestore(instance),cfg};return authContext;
 })().finally(()=>authPending=null);
 return authPending;
}
export async function anonymousUser(c){
 if(c.a.currentUser){if(!c.a.currentUser.isAnonymous)throw Error('Unexpected auth');return c.a.currentUser;}
 if(!userPending)userPending=c.auth.signInAnonymously(c.a).then(r=>{if(!r.user?.isAnonymous)throw Error('Unexpected auth');return r.user}).finally(()=>userPending=null);
 return userPending;
}
async function init(){
 if(location.origin!==origin||!navigator.serviceWorker||!globalThis.Notification||globalThis.Capacitor?.isNativePlatform?.())throw Error('Unsupported Web origin or browser');
 if(context)return context;
 const c=await initRegistrationAuth();if(!validConfig(c.cfg))throw Error('Web Push not configured');
 const msg=await import(sdk+'firebase-messaging.js');if(!await msg.isSupported())throw Error('Messaging unavailable');
 context={...c,msg,messaging:msg.getMessaging(c.instance)};return context;
}
async function activeWorker(){
 const r=await navigator.serviceWorker.register(scope+'sw.js',{scope});
 if(r.active)return r;
 await new Promise((resolve,reject)=>{const w=r.installing||r.waiting;if(!w)return reject(Error('Worker unavailable'));const timer=setTimeout(()=>reject(Error('Worker timeout')),15000);const f=()=>{if(w.state==='activated'){clearTimeout(timer);resolve()}else if(w.state==='redundant'){clearTimeout(timer);reject(Error('Worker failed'))}};w.addEventListener('statechange',f);f()});return r;
}
const permissionGranted=()=>globalThis.Notification?.permission==='granted';
const notificationId=payload=>{
 const value=payload?.data?.appcoreNotificationId;
 return payload?.data?.projectId==='altabloh'&&typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)?value.toLowerCase():null;
};
const seenKey='appcore-altabloh-web-seen-v2',seenLifetime=7*86400000,seenLimit=128,pendingNotices=new Set();
function savedNotices(storage,now){
 try{
  const raw=JSON.parse(storage?.getItem(seenKey)||'[]');
  return Array.isArray(raw)?raw.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isSafeInteger(x[1])&&now-x[1]<=seenLifetime).slice(-seenLimit):[];
 }catch{return []}
}
const noticeStorage=()=>{try{return globalThis.localStorage}catch{return null}};
export async function showForegroundNotice(registration,payload,{permission=permissionGranted,clock=()=>Date.now(),storage=noticeStorage(),locks=globalThis.navigator?.locks}={}){
 const n=payload?.notification,id=notificationId(payload);
 if(typeof n?.title!=='string'||typeof n?.body!=='string'||!permission())return false;
 const options={body:n.body.slice(0,1000),icon:'/assets/logo-round.png',badge:'/assets/notification-icon-192.png',data:{tablohLocalPush:true}};
 const post=async()=>{
  if(!permission())return false;
  const now=clock(),seen=savedNotices(storage,now);
  if(id&&seen.some(e=>e[0]===id))return false;
  await registration.showNotification(n.title.slice(0,100),id?{...options,tag:id,renotify:false}:options);
  if(id){try{storage?.setItem(seenKey,JSON.stringify([...savedNotices(storage,now),[id,now]].slice(-seenLimit)))}catch{}}
  return true;
 };
 if(!id)return post();
 if(pendingNotices.has(id))return false;
 pendingNotices.add(id);
 try{
  if(!locks?.request)return await post();
  let started=false;
  try{return await locks.request('appcore-altabloh-web-notice-v2',{mode:'exclusive'},()=>{started=true;return post()})}
  catch(error){if(started)throw error;return await post()}
 }finally{pendingNotices.delete(id)}
}
function stopListening(){if(listener){try{listener()}catch{}listener=null}}
async function connect(){
 if(!permissionGranted())throw Error('Permission required');
 const c=await init();if(!permissionGranted())throw Error('Permission changed');
 const user=await anonymousUser(c),registration=await activeWorker();
 if(!permissionGranted())throw Error('Permission changed');
 if(!listener)listener=c.msg.onMessage(c.messaging,p=>{showForegroundNotice(registration,p).catch(()=>{})});
 return {c,uid:user.uid,registration};
}
async function write({c,uid,registration},versionCode){
 if(!permissionGranted())throw Error('Permission required');
 const token=await c.msg.getToken(c.messaging,{vapidKey:c.cfg.vapidKey,serviceWorkerRegistration:registration});
 if(!permissionGranted()||typeof token!=='string'||token.length<20||token.length>4096)throw Error('Permission or token unavailable');
 await c.db.setDoc(c.db.doc(c.store,'webPushSubscriptions',uid),{token,versionCode,updatedAt:c.db.serverTimestamp()});
}
async function remove(last){
 stopListening();const c=await initRegistrationAuth(),u=c.a.currentUser;
 if(last?.uid&&(!u||u.uid!==last.uid))throw Error('Subscription identity unavailable');
 if(u){if(!u.isAnonymous)throw Error('Unexpected auth');await c.db.deleteDoc(c.db.doc(c.store,'webPushSubscriptions',u.uid))}
 if(globalThis.Notification&&navigator.serviceWorker){const msg=await init();await msg.msg.deleteToken(msg.messaging)}
}
const supported=typeof window!=='undefined'&&location.origin===origin&&!globalThis.Capacitor?.isNativePlatform?.();
const lifecycle=supported?createPushLifecycle({
 storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},
 permission:()=>globalThis.Notification?.permission||'unsupported',code:currentWebVersionCode,connect,write,remove,stopListening,
 available:()=>document.visibilityState==='visible'&&navigator.onLine!==false,
 lock:fn=>navigator.locks?.request?navigator.locks.request('appcore-altabloh-web-push',{mode:'exclusive',ifAvailable:true},l=>l?fn():null):fn()
}):null;
export async function enable(){if(!lifecycle)throw Error('Unsupported browser');return lifecycle.enable()}
if(lifecycle){
 const refresh=()=>void lifecycle.run();
 document.addEventListener('visibilitychange',refresh);globalThis.addEventListener('online',refresh);
 globalThis.addEventListener('focus',refresh);
 navigator.permissions?.query({name:'notifications'}).then(p=>p.addEventListener('change',()=>{if(!permissionGranted())stopListening();void lifecycle.reconcile()})).catch(()=>{});
 globalThis.setInterval(refresh,300000);refresh();
}
