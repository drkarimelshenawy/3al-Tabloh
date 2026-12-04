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
 assert.match(service,/Source\.SERVER/);assert.match(service,/FLAG_IMMUTABLE/);assert.match(service,/if\(inApp\)\{signal\(\);return;\}/);
 assert.match(service,/return AppCoreManagedNotifications\.allowed\(c\)/);
 const managed=read('src/native/android/AppCoreManagedNotifications.java'),direct=read('src/native/android/AppCoreDirectPush.java');
 assert.match(managed,/POST_NOTIFICATIONS/);assert.match(managed,/areNotificationsEnabled\(\)/);
 assert.doesNotMatch(managed+direct+service,/(?:getBoolean|putBoolean)\("enabled"|AppCoreManagedNotifications\.enabled/);
 assert.match(direct,/!AppCoreManagedNotifications\.allowed\(c\)/);
 assert.match(service,/getImportance\(\)==NotificationManager\.IMPORTANCE_NONE/);
 assert.match(plugin,/handleOnResume/);assert.match(plugin,/handleOnNewIntent/);
 assert.match(configure,/com\.google\.firebase\.MESSAGING_EVENT/);
 assert.match(settings,/checkNotice\(requestedCode\)/);assert.match(settings,/if\(noticeCode\)updateButton\.click\(\)/);
 assert.match(boot,/routePath\('#\/settings\/install'\)/);
});
