// Staged only. Enable after privacy approval, provider setup, and signed device/browser acceptance.
import {currentWebVersionCode} from './appcore-pair.mjs';
const settings=Object.freeze({enabled:false,webSiteKey:''});
const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
const expectedApp='1:316863421809:web:a202bfa2f3c2d36d4f2ad0';
const endpoint='https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/registered-account';
let context,pending,busy=false;
export const registeredAccountsEnabled=()=>settings.enabled===true;
export function isSameGoogleAccount(user,sub,email){return !!user&&!user.isAnonymous&&user.emailVerified===true&&typeof email==='string'&&user.email?.toLowerCase()===email.toLowerCase()&&user.providerData?.some(p=>p.providerId==='google.com'&&p.uid===sub)}
async function webContext(){
 if(location.origin!=='https://al-tabloh.web.app'||!settings.webSiteKey)throw Error('Account App Check not configured');
 if(context)return context;
 if(!pending)pending=(async()=>{
  await import('./appcore-push/config.js');const cfg=globalThis.APPCORE_WEB_PUSH?.firebase;
  if(cfg?.projectId!=='appcore-2026'||cfg.appId!==expectedApp)throw Error('Wrong Firebase app');
  const [app,auth,check,db]=await Promise.all(['app','auth','app-check','firestore'].map(x=>import(sdk+'firebase-'+x+'.js')));
  const instance=app.initializeApp(cfg,'appcore-account-administration');
  const a=auth.initializeAuth(instance,{persistence:auth.inMemoryPersistence});
  const attestation=check.initializeAppCheck(instance,{provider:new check.ReCaptchaEnterpriseProvider(settings.webSiteKey),isTokenAutoRefreshEnabled:false});
  await a.authStateReady();context={auth,a,check,attestation,db,store:db.getFirestore(instance)};return context;
 })().finally(()=>pending=null);return pending;
}
export async function executeRegisteredAccountAction({action,credential,sub,email}){
 if(!registeredAccountsEnabled())return 'not-enabled';
 if(!['share','delete'].includes(action)||typeof credential!=='string'||!credential||credential.length>16384||typeof sub!=='string'||!sub||sub.length>128||typeof email!=='string'||email.length>320||busy)return 'unconfirmed';
 busy=true;let c;
 try{
  if(globalThis.Capacitor?.isNativePlatform?.()||globalThis.TablohNativeApp===true){
   const native=globalThis.Capacitor?.Plugins?.TablohGoogle;if(!native?.registeredAccountAction)return 'not-enabled';
   const r=await native.registeredAccountAction({confirm:true,action,credential,sub,email});return ['registered','already_registered','deleted','not-enabled'].includes(r?.status)?r.status:'unconfirmed';
  }
  c=await webContext();await c.auth.signOut(c.a);
  const attestation=(await c.check.getToken(c.attestation,false)).token;
  const user=(await c.auth.signInWithCredential(c.a,c.auth.GoogleAuthProvider.credential(credential))).user;
  if(!isSameGoogleAccount(user,sub,email)||!/^[A-Za-z0-9_-]{1,128}$/.test(user.uid))return 'unconfirmed';
  if(action==='delete'){
   const record=c.db.doc(c.store,'registeredAccounts','altabloh','items',user.uid),marker=c.db.doc(c.store,'registeredAccountDeletionMarkers','altabloh','items',user.uid);
   const batch=c.db.writeBatch(c.store);batch.set(marker,{deletedAt:c.db.serverTimestamp()});batch.delete(record);await batch.commit();
   const [r,m]=await Promise.all([c.db.getDocFromServer(record),c.db.getDocFromServer(marker)]);return !r.exists()&&m.exists()?'deleted':'unconfirmed';
  }
  const r=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'X-Firebase-AppCheck':attestation,'Content-Type':'application/json'},body:JSON.stringify({versionCode:currentWebVersionCode(),consent:true}),redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(r.status===403||r.status===503)return 'not-enabled';if(!r.ok)return 'unconfirmed';const data=await r.json();return ['registered','already_registered'].includes(data?.status)?data.status:'unconfirmed';
 }catch{return 'unconfirmed'}finally{try{if(c)await c.auth.signOut(c.a)}catch{}busy=false}
}
