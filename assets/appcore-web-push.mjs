const origin='https://al-tabloh.web.app',scope='/assets/appcore-push/';
const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
let context,listener,busy=false;
export function validConfig(c){return c?.firebase?.projectId==='appcore-2026'&&c.firebase.messagingSenderId==='316863421809'&&/^1:316863421809:web:[a-f0-9]+$/.test(c.firebase.appId??'')&&/^AIza[\w-]{30,50}$/.test(c.firebase.apiKey??'')&&/^[A-Za-z0-9_-]{87}$/.test(c.vapidKey??'');}
async function init(){
 if(location.origin!==origin||!navigator.serviceWorker||!globalThis.Notification||globalThis.Capacitor?.isNativePlatform?.())throw Error('Unsupported Web origin or browser');
 if(context)return context;
 await import('./appcore-push/config.js');const cfg=globalThis.APPCORE_WEB_PUSH;if(!validConfig(cfg))throw Error('Web Push not configured');
 const [app,auth,db,msg]=await Promise.all(['app','auth','firestore','messaging'].map(x=>import(sdk+'firebase-'+x+'.js')));
 if(!await msg.isSupported())throw Error('Messaging unavailable');
 const instance=app.getApps().find(a=>a.name==='appcore-web-push')||app.initializeApp(cfg.firebase,'appcore-web-push');
 const a=auth.getAuth(instance);await a.authStateReady();
 context={a,auth,db,store:db.getFirestore(instance),msg,messaging:msg.getMessaging(instance),cfg};return context;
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
  const c=await init();const user=c.a.currentUser||(await c.auth.signInAnonymously(c.a)).user;if(!user.isAnonymous)throw Error('Unexpected auth');
  const registration=await activeWorker();const token=await c.msg.getToken(c.messaging,{vapidKey:c.cfg.vapidKey,serviceWorkerRegistration:registration});
  if(typeof token!=='string'||token.length<20||token.length>4096)throw Error('Invalid token');
  await c.db.setDoc(c.db.doc(c.store,'webPushSubscriptions',user.uid),{token,updatedAt:c.db.serverTimestamp()});
  try{localStorage.setItem('appcore-web-push-enabled','1')}catch{}
  if(!listener)listener=c.msg.onMessage(c.messaging,p=>{const n=p.notification;if(Notification.permission==='granted'&&typeof n?.title==='string'&&typeof n?.body==='string')registration.showNotification(n.title.slice(0,100),{body:n.body.slice(0,1000),icon:'/assets/notification-icon-192.png',badge:'/assets/notification-icon-192.png',data:{url:origin+'/#/settings/notifications'}}).catch(()=>{});});
  return 'registered';
 }finally{busy=false}
}
export async function disable(){
 if(busy)throw Error('Busy');busy=true;try{localStorage.removeItem('appcore-web-push-enabled')}catch{}
 try{const c=await init(),u=c.a.currentUser;if(u){if(!u.isAnonymous)throw Error('Unexpected auth');await c.db.deleteDoc(c.db.doc(c.store,'webPushSubscriptions',u.uid));}await c.msg.deleteToken(c.messaging);if(listener){listener();listener=null;}if(u)await c.auth.signOut(c.a);return 'removed';}finally{busy=false}
}

// Restore only the foreground listener for previously consenting browsers. No automatic writes.
if(typeof window!=='undefined'&&location.origin===origin){try{if(localStorage.getItem('appcore-web-push-enabled')==='1'&&Notification.permission==='granted'){void init().then(async c=>{const registration=await activeWorker();if(!listener)listener=c.msg.onMessage(c.messaging,p=>{const n=p.notification;if(Notification.permission==='granted'&&typeof n?.title==='string'&&typeof n?.body==='string')registration.showNotification(n.title.slice(0,100),{body:n.body.slice(0,1000),icon:'/assets/notification-icon-192.png',badge:'/assets/notification-icon-192.png',data:{url:origin+'/#/settings/notifications'}}).catch(()=>{});});}).catch(()=>{})}}catch{}}
