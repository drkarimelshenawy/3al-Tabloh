const origin='https://al-tabloh.web.app',scope='/assets/appcore-push/';
const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
let context,listener,busy=false,authContext,authPending,userPending;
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
export async function enable(){
 if(busy)throw Error('Busy');busy=true;
 try{
  // Must run on the user's button click, before awaited network operations.
  if(location.origin!==origin||!globalThis.Notification)throw Error('Unsupported browser');
  if(Notification.permission!=='granted')throw Error('Permission denied');
  const c=await init();const user=await anonymousUser(c);
  const registration=await activeWorker();const token=await c.msg.getToken(c.messaging,{vapidKey:c.cfg.vapidKey,serviceWorkerRegistration:registration});
  if(typeof token!=='string'||token.length<20||token.length>4096)throw Error('Invalid token');
  await c.db.setDoc(c.db.doc(c.store,'webPushSubscriptions',user.uid),{token,updatedAt:c.db.serverTimestamp()});
  try{localStorage.setItem('appcore-web-push-enabled','1')}catch{}
  if(!listener)listener=c.msg.onMessage(c.messaging,p=>{const n=p.notification;if(Notification.permission==='granted'&&typeof n?.title==='string'&&typeof n?.body==='string')registration.showNotification(n.title.slice(0,100),{body:n.body.slice(0,1000),icon:'/assets/notification-icon-192.png',badge:'/assets/notification-icon-192.png',data:{tablohLocalPush:true}}).catch(()=>{});});
  return 'registered';
 }finally{busy=false}
}
export async function disable(){
 if(busy)throw Error('Busy');busy=true;try{localStorage.removeItem('appcore-web-push-enabled')}catch{}
 try{const c=await init(),u=c.a.currentUser;if(u){if(!u.isAnonymous)throw Error('Unexpected auth');await c.db.deleteDoc(c.db.doc(c.store,'webPushSubscriptions',u.uid));}await c.msg.deleteToken(c.messaging);if(listener){listener();listener=null;}/* Keep anonymous registry identity; push consent is independent. */return 'removed';}finally{busy=false}
}

// Restore only the foreground listener for previously consenting browsers. No automatic writes.
if(typeof window!=='undefined'&&location.origin===origin){try{if(localStorage.getItem('appcore-web-push-enabled')==='1'&&Notification.permission==='granted'){void init().then(async c=>{const registration=await activeWorker();if(!listener)listener=c.msg.onMessage(c.messaging,p=>{const n=p.notification;if(Notification.permission==='granted'&&typeof n?.title==='string'&&typeof n?.body==='string')registration.showNotification(n.title.slice(0,100),{body:n.body.slice(0,1000),icon:'/assets/notification-icon-192.png',badge:'/assets/notification-icon-192.png',data:{tablohLocalPush:true}}).catch(()=>{});});}).catch(()=>{})}}catch{}}
