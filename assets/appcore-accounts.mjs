// Optional account reporting. Separate in-memory Firebase Google auth; no ID/access token persistence.
import {currentWebVersionCode} from './appcore-pair.mjs';
const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
const appName='altabloh-account-reporting-v1',key='appcore:account-installation:v1',prefix='appcore:account-consent:v1:';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const subjectPattern=/^[A-Za-z0-9_-]{1,255}$/;
export function linkIdentity(user,claims,expected){
 if(!subjectPattern.test(expected||'')||!user?.uid||!user.providerData?.some(p=>p.providerId==='google.com'&&p.uid===expected)||claims?.firebase?.sign_in_provider!=='google.com'||claims.email_verified!==true||typeof claims.email!=='string'||!claims.email||claims.email.length>254)throw Error('Account identity not verified');
 const name=claims.name??'';if(typeof name!=='string'||name.length>200)throw Error('Invalid verified name');
 return {uid:user.uid,email:claims.email,name};
}
export function buildLink(identity,installationId,platform,versionCode,old,stamp,action='report'){
 if(!uuid.test(installationId)||!['android','web'].includes(platform)||!Number.isSafeInteger(versionCode)||versionCode<1||versionCode>2100000000||!['report','disconnect'].includes(action))throw Error('Invalid account link');
 if(old&&(old.uid!==identity.uid||old.installationId!==installationId||old.platform!==platform||old.versionCode>versionCode||!old.firstLogin||!old.lastLogin))throw Error('Stale account link');
 if(action==='disconnect'&&!old)return null;
 return {schemaVersion:1,...identity,installationId,projectId:'altabloh',platform,versionCode,status:action==='report'?'linked':'disconnected',firstLogin:old?.firstLogin??stamp,lastLogin:action==='report'?stamp:old.lastLogin,updatedAt:stamp};
}
let pendingInit,context,session,queue=Promise.resolve();
function serial(fn){const next=queue.then(fn,fn);queue=next.catch(()=>{});return next}
function choiceKey(sub){if(!subjectPattern.test(sub||''))throw Error('Invalid account');return prefix+sub}
export function consent(sub){try{const x=localStorage.getItem(choiceKey(sub));return ['yes','no'].includes(x)?x:null}catch{return null}}
export function setConsent(sub,on){localStorage.setItem(choiceKey(sub),on?'yes':'no')}
function installation(create){
 let id=localStorage.getItem(key);if(uuid.test(id||''))return id;
 if(!create)return null;id=crypto.randomUUID();localStorage.setItem(key,id);return id;
}
async function initialize(){
 if(context)return context;
 if(!pendingInit)pendingInit=(async()=>{
  await import('./appcore-push/config.js');const cfg=globalThis.APPCORE_WEB_PUSH?.firebase;
  if(cfg?.projectId!=='appcore-2026'||!cfg.apiKey)throw Error('Account reporting not configured');
  const [app,auth,db]=await Promise.all(['app','auth','firestore'].map(x=>import(sdk+'firebase-'+x+'.js')));
  const instance=app.getApps().find(a=>a.name===appName)||app.initializeApp(cfg,appName);
  const a=auth.getAuth(instance);await auth.setPersistence(a,auth.inMemoryPersistence);
  context={auth,a,db,store:db.getFirestore(instance)};return context;
 })().finally(()=>pendingInit=null);
 return pendingInit;
}
async function platformVersion(){
 const cap=globalThis.Capacitor,platform=cap?.isNativePlatform?.()?'android':'web';
 if(platform==='web'&&location.origin!=='https://al-tabloh.web.app')throw Error('Unsupported origin');
 const code=platform==='android'?Number((await cap.Plugins.App.getInfo()).build):currentWebVersionCode();
 return {platform,code};
}
async function fresh(c,credential,sub){
 if(typeof credential!=='string'||credential.length>16384)throw Error('Invalid Google credential');
 session=null;await c.auth.signOut(c.a);
 const r=await c.auth.signInWithCredential(c.a,c.auth.GoogleAuthProvider.credential(credential));
 try{const token=await r.user.getIdTokenResult();return linkIdentity(r.user,token.claims,sub)}
 catch(e){await c.auth.signOut(c.a).catch(()=>{});throw e}
}
export function submit({credential,sub,action='report',stillLinked=async()=>true}){
 return serial(async()=>{
  if(!['report','remove'].includes(action)||!await stillLinked())throw Error('Account changed');
  if(action==='report'&&consent(sub)!=='yes')throw Error('Consent required');
  const id=installation(action==='report');if(!id)return 'nothing_to_remove';
  const c=await initialize(),identity=await fresh(c,credential,sub),ref=c.db.doc(c.store,'altablohAccountLinks',identity.uid+'_'+id);
  try{
   if(!await stillLinked())throw Error('Account changed');
   if(action==='remove'){await c.db.deleteDoc(ref);return 'removed'}
   const {platform,code}=await platformVersion();
   await c.db.runTransaction(c.store,async tx=>{
    const snap=await tx.get(ref);
    if(consent(sub)!=='yes'||!await stillLinked())throw Error('Consent or account changed');
    tx.set(ref,buildLink(identity,id,platform,code,snap.exists()?snap.data():null,c.db.serverTimestamp()));
   });
   session={sub,identity,id,platform,code};return 'reported';
  }finally{if(!session)await c.auth.signOut(c.a).catch(()=>{})}
 });
}
export function disconnect(sub){
 return serial(async()=>{
  if(!context||session?.sub!==sub)return 'unconfirmed';
  const c=context,s=session;session=null;
  try{
   if(consent(sub)!=='yes'||c.a.currentUser?.uid!==s.identity.uid)return 'unconfirmed';
   const ref=c.db.doc(c.store,'altablohAccountLinks',s.identity.uid+'_'+s.id);
   await c.db.runTransaction(c.store,async tx=>{
    const snap=await tx.get(ref);if(!snap.exists())return;
    const row=buildLink(s.identity,s.id,s.platform,s.code,snap.data(),c.db.serverTimestamp(),'disconnect');if(row)tx.set(ref,row);
   });return 'reported';
  }finally{await c.auth.signOut(c.a).catch(()=>{})}
 });
}
