import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkNativeNotice} from '../assets/appcore-release.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const int=n=>({integerValue:String(n)}),str=s=>({stringValue:s});
const fields={schemaVersion:int(2),projectId:str('altabloh'),platform:str('android'),channel:str('production'),state:str('published'),mode:str('optional'),stopped:{booleanValue:false},revision:int(1),versionCode:int(1000804),minimumVersion:int(0),availableAt:int(0),mandatoryAt:int(0),size:int(100),versionName:str('1.0.8.4'),sha256:str('a'.repeat(64)),signerSha256:str('b'.repeat(64)),url:str('https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1.0.8.4/app.apk')};
test('notice checks exact current V2 release with no legacy fallback',async()=>{
 const prior=globalThis.Capacitor;
 globalThis.Capacitor={isNativePlatform:()=>true,Plugins:{App:{getInfo:async()=>({build:'1000803'})}}};
 let calls=0;
 const opts=(f=fields,status=200)=>({fetchImpl:async url=>{calls++;assert.match(url,/simpleReleases\/altabloh_android_production$/);return {status,ok:status===200,json:async()=>({fields:f})}}});
 try{
  assert.equal((await checkNativeNotice(1000804,opts())).code,1000804);
  assert.equal(await checkNativeNotice(1000805,opts()),null);
  assert.equal(await checkNativeNotice(1000804,opts({...fields,stopped:{booleanValue:true}})),null);
  assert.equal(await checkNativeNotice(1000804,opts(fields,404)),null);
  assert.equal(calls,4);
 }finally{globalThis.Capacitor=prior}
});
test('Android wiring retains OS permission and the existing verified update flow',()=>{
 const topics=read('src/native/android/AppCoreNotificationTopics.java'),service=read('src/native/android/AppCoreUpdateNotice.java'),plugin=read('src/native/android/TablohAppCorePlugin.java'),configure=read('scripts/configure-android.cjs'),settings=read('src/app/06-install-and-settings.part'),boot=read('src/app/09-reports-and-boot.part');
 assert.match(topics,/UPDATES=PREFIX\+"updates"/);
 assert.match(service,/Source\.SERVER/);assert.match(service,/FLAG_IMMUTABLE/);assert.match(service,/if\(inApp\)\{\s*if\(!record.commit\(\)\)return false;[\s\S]*?signal\(\);return true;/);
 assert.match(service,/nm.notify\(TAG,ID,notification.build\(\)\);\s*if\(!record.commit\(\)\)return false/);
 assert.match(service,/return AppCoreManagedNotifications\.allowed\(c\)/);
 const managed=read('src/native/android/AppCoreManagedNotifications.java'),direct=read('src/native/android/AppCoreDirectPush.java');
 assert.match(managed,/POST_NOTIFICATIONS/);assert.match(managed,/areNotificationsEnabled\(\)/);
 assert.doesNotMatch(managed+direct+service,/(?:getBoolean|putBoolean)\("enabled"|AppCoreManagedNotifications\.enabled/);
 assert.match(direct,/!AppCoreManagedNotifications\.allowed\(c\)/);
 assert.match(service,/getImportance\(\)==NotificationManager\.IMPORTANCE_NONE/);
 assert.match(plugin,/handleOnResume/);assert.match(plugin,/handleOnNewIntent/);
 assert.match(configure,/com\.google\.firebase\.MESSAGING_EVENT/);
 assert.match(settings,/const code=noticeCode;noticeCode=0;/);assert.match(settings,/code\?await update\.checkNotice\(code\):await update\.check\(\)/);assert.match(settings,/if\(noticeCode\|\|fromAbout\)void check\(\)/);
 assert.match(boot,/routePath\('#\/settings\/install'\)/);
});

test('foreground lookup is independent of notification permission and never falls back to legacy',async()=>{
 const prior=globalThis.Capacitor;
 const {checkNativeForegroundRelease}=await import('../assets/appcore-release.mjs');
 try{
  const opts=(f=fields,status=200)=>({fetchImpl:async url=>{
   assert.match(url,/simpleReleases\/altabloh_android_production$/);
   return {status,ok:status===200,json:async()=>({fields:f})};
  }});
  globalThis.Capacitor={isNativePlatform:()=>true,Plugins:{App:{getInfo:async()=>({build:'1000803'})}}};
  assert.equal((await checkNativeForegroundRelease(opts())).code,1000804);
  assert.equal(await checkNativeForegroundRelease(opts({...fields,stopped:{booleanValue:true}})),null);
  assert.equal(await checkNativeForegroundRelease(opts(fields,404)),null);
  await assert.rejects(()=>checkNativeForegroundRelease(opts(fields,503)),/unavailable/);
  globalThis.Capacitor.Plugins.App.getInfo=async()=>({build:'1000804'});
  assert.equal(await checkNativeForegroundRelease(opts()),null);
 }finally{globalThis.Capacitor=prior}
});

test('foreground optional offer waits for a safe screen, does not need a push, and opens verified install only by choice',async()=>{
 const {runInNewContext}=await import('node:vm');
 const script=read('src/app/09-reports-and-boot.part').split('function mountAppCoreUpdateNotices(){')[1].split('function isCurrentDocument')[0];
 const events={},fields={appCoreUpdateOpen:{},appCoreUpdateLater:{}},location={hash:''};
 const offers=[],routes=[];let checks=0,editing=true,closed=0;
 const window={TablohNativeApp:true,TablohAppCoreUpdate:{checkForeground:async()=>{checks++;return {code:1000804,version:'1.0.8.4'}}},addEventListener:(name,fn)=>{events[name]=fn}};
 window.top=window;
 const document={visibilityState:'visible',querySelector:()=>editing?{}:null,getElementById:id=>fields[id],addEventListener:(name,fn)=>{events[name]=fn}};
 const context={window,document,location,currentLang:'en',T:(ar,en)=>en,esc:String,drawerIcon:()=>'',bottomSheet:(...args)=>offers.push(args),routePath:route=>routes.push(route),closeSheet:()=>{closed++},appCoreNoticeCode:0};
 runInNewContext('function mountAppCoreUpdateNotices(){'+script+'\nmountAppCoreUpdateNotices()',context);
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 await flush();assert.equal(checks,0);
 editing=false;events.hashchange();await flush();
 assert.equal(checks,1);assert.match(offers[0][1],/1\.0\.8\.4/);assert.deepEqual(routes,[]);
 fields.appCoreUpdateLater.onclick();assert.equal(closed,1);
 events.online();await flush();assert.equal(offers.length,1);
 fields.appCoreUpdateOpen.onclick();assert.equal(context.appCoreNoticeCode,1000804);
 assert.deepEqual(routes,['#/settings/install']);
});

test('transient validation failures schedule one bounded native check, not a periodic or unverified alert',()=>{
 const src=read('src/native/android/AppCoreUpdateNotice.java');
 assert.match(src,/if\(!deliver\(c,code,receivedAt\)\)scheduleRetry/);
 assert.match(src,/ExistingWorkPolicy\.KEEP/);assert.match(src,/setRequiredNetworkType\(NetworkType\.CONNECTED\)/);
 assert.match(src,/age>RETRY_TTL_MS/);assert.match(src,/if\(!available\)/);
 assert.match(src,/onNewToken[\s\S]*?AppCoreManagedNotifications\.request/);
 assert.doesNotMatch(src,/PeriodicWorkRequest|Result\.retry\(/);
});

test('open Home discovers a later publication without FCM; startup blocker and hidden state do not cause lost or repeated prompts',async()=>{
 const {runInNewContext}=await import('node:vm');
 const script=read('src/app/09-reports-and-boot.part').split('function mountAppCoreUpdateNotices(){')[1].split('function isCurrentDocument')[0];
 const events={},jobs=new Map(),fields={appCoreUpdateOpen:{},appCoreUpdateLater:{}};
 let blocked=true,observe,latest=null,checks=0,offers=0,now=100000,nextId=0;
 const document={visibilityState:'visible',body:{},querySelector:()=>blocked?{}:null,getElementById:id=>fields[id],addEventListener:(n,f)=>events[n]=f};
 const window={TablohNativeApp:true,TablohAppCoreUpdate:{checkForeground:async()=>{checks++;return latest}},addEventListener:(n,f)=>events[n]=f,setTimeout:(f,ms)=>{assert.equal(ms,60000);jobs.set(++nextId,f);return nextId},clearTimeout:id=>jobs.delete(id)};
 window.top=window;
 const context={window,document,location:{hash:'#/home'},Date:{now:()=>now},MutationObserver:class{constructor(fn){observe=fn}observe(){}disconnect(){}},currentLang:'en',T:(_,x)=>x,drawerIcon:()=>'',esc:String,bottomSheet:()=>offers++,closeSheet(){},routePath(){},appCoreNoticeCode:0};
 runInNewContext('function mountAppCoreUpdateNotices(){'+script+'\nmountAppCoreUpdateNotices()',context);
 const flush=()=>new Promise(r=>setImmediate(r));
 const tick=async()=>{const [id,fn]=jobs.entries().next().value;jobs.delete(id);now+=60000;fn();await flush()};
 await flush();assert.equal(checks,0);
 blocked=false;observe();await flush();assert.equal(checks,1);assert.equal(offers,0);
 latest={code:1000808,version:'1.0.8.8'};await tick();assert.equal(checks,2);assert.equal(offers,1);
 await tick();assert.equal(offers,1);
 document.visibilityState='hidden';events.visibilitychange();assert.equal(jobs.size,0);
});
