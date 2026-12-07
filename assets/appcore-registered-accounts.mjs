// Web candidate only: deploy after privacy approval and signed browser acceptance.
import {currentWebVersionCode} from './appcore-pair.mjs';
const settings=Object.freeze({enabled:true,webSiteKey:'6LfOUzwuAAAAADqJ4d1tCW2pRwYUUpc4AXSF-9ag'});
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
  const [app,auth,check]=await Promise.all(['app','auth','app-check'].map(x=>import(sdk+'firebase-'+x+'.js')));
  const instance=app.initializeApp(cfg,'appcore-account-administration');
  const a=auth.initializeAuth(instance,{persistence:auth.inMemoryPersistence});
  const attestation=check.initializeAppCheck(instance,{provider:new check.ReCaptchaEnterpriseProvider(settings.webSiteKey),isTokenAutoRefreshEnabled:false});
  await a.authStateReady();context={auth,a,check,attestation};return context;
 })().finally(()=>pending=null);return pending;
}
export async function executeRegisteredAccountAction({action,credential,sub,email,isCurrent=()=>true}){
 if(!isCurrent())return 'unconfirmed';
 if(!registeredAccountsEnabled())return 'not-enabled';
 if(action!=='app-account-sign-in'||typeof credential!=='string'||!credential||credential.length>16384||typeof sub!=='string'||!sub||sub.length>128||typeof email!=='string'||email.length>320||busy)return 'unconfirmed';
 busy=true;let c;
 try{
  if(globalThis.Capacitor?.isNativePlatform?.()||globalThis.TablohNativeApp===true){
   const native=globalThis.Capacitor?.Plugins?.TablohGoogle;if(!native?.registeredAccountAction)return 'not-enabled';
   const r=await native.registeredAccountAction({confirm:true,action,credential,sub,email});return ['registered','already_registered','not-enabled'].includes(r?.status)?r.status:'unconfirmed';
  }
  c=await webContext();await c.auth.signOut(c.a);
  const attestation=(await c.check.getToken(c.attestation,false)).token;
  const user=(await c.auth.signInWithCredential(c.a,c.auth.GoogleAuthProvider.credential(credential))).user;
  if(!isCurrent()||!isSameGoogleAccount(user,sub,email)||!/^[A-Za-z0-9_-]{1,128}$/.test(user.uid))return 'unconfirmed';
  const authToken=await user.getIdToken();
  if(!isCurrent())return 'unconfirmed';
  const r=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+authToken,'X-Firebase-AppCheck':attestation,'Content-Type':'application/json'},body:JSON.stringify({versionCode:currentWebVersionCode(),registrationAction:'app-account-sign-in'}),redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(r.status===403)return 'not-enabled';if(!r.ok)return 'unconfirmed';const data=await r.json();return ['registered','already_registered'].includes(data?.status)?data.status:'unconfirmed';
 }catch{return 'unconfirmed'}finally{try{if(c)await c.auth.signOut(c.a)}catch{}busy=false}
}
