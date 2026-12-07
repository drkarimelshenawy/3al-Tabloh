'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const native=name=>fs.readFileSync('src/native/android/'+name,'utf8');
test('general Android display is data-only, permission/channel-bound, and keyed by the canonical AppCore ID',()=>{
 const service=native('AppCoreUpdateNotice.java'),notice=native('AppCoreGeneralNotice.java');
 assert.match(service,/if\(AppCoreGeneralNoticePolicy\.TYPE[\s\S]*?if\(message\.getNotification\(\)==null\)AppCoreGeneralNotice\.receive/);
 assert.match(notice,/static synchronized void receive/);
 assert.match(notice,/AppCoreManagedNotifications\.allowed\(c\)/);
 assert.match(notice,/CHANNEL="tabloh-alerts-v1"/);
 assert.match(notice,/NotificationManager\.IMPORTANCE_NONE/);
 assert.match(notice,/seen\(\(Long\)previous,now\)\)return/);
 assert.match(notice,/nm\.notify\(TAG_PREFIX\+notice\.id,ID,[\s\S]+ledger\.edit\(\)\.putLong\(notice\.id,now\)/);
 assert.match(notice,/setOnlyAlertOnce\(true\)/);
 assert.match(notice,/setData\(Uri\.parse\("appcore-notice:\/\/altabloh\/"\+notice\.id\)\)/);
 assert.match(notice,/PendingIntent\.FLAG_UPDATE_CURRENT\|PendingIntent\.FLAG_IMMUTABLE/);
});
test('native notification cards reuse official color artwork and a transparent monochrome status glyph',()=>{
 const artwork=native('AppCoreNotificationArtwork.java'),glyph=native('tabloh_notification_small.xml');
 assert.match(artwork,/getApplicationIcon\(c\.getPackageName\(\)\)[\s\S]*if\(logo==null\)logo=ContextCompat\.getDrawable\(c,R\.drawable\.brand_splash_logo\)/);
 assert.match(artwork,/builder\.setLargeIcon\(bitmap\)/);
 assert.match(glyph,/viewportWidth="24"[\s\S]*android:fillColor="#00000000"[\s\S]*android:strokeColor="#FFFFFFFF"/);
 assert.equal(glyph.match(/#[0-9A-F]{8}/g).some(c=>c!=='#00000000'&&c!=='#FFFFFFFF'),false);
 for(const f of ['AppCoreGeneralNotice.java','AppCoreUpdateNotice.java','AppCoreFuelPriceNotice.java']){
  const source=native(f);
  assert.match(source,/setSmallIcon\(R\.drawable\.tabloh_notification_small\)/);
  assert.match(source,/AppCoreNotificationArtwork\.apply/);
 }
 const setup=fs.readFileSync('scripts/configure-android.cjs','utf8');
 for(const f of ['AppCoreGeneralNotice.java','AppCoreGeneralNoticePolicy.java','AppCoreNotificationArtwork.java'])assert.ok(setup.includes(f));
});
test('foreground web uses the canonical tag and one persisted claim per ID, not per message text',async()=>{
 const {showForegroundNotice}=await import('../assets/appcore-web-push.mjs');
 const first='00000000-1234-4567-8899-0000000000ab',second='00000000-1234-4567-8899-0000000000ac';
 const items=[],cache=new Map(),jobs=[];
 const registration={showNotification:async(title,options)=>{items.push([title,options]);}};
 const storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
 const locks={request:(name,options,fn)=>{jobs.push([name,options]);return fn()}};
 const payload=(id)=>({notification:{title:'Same',body:'Copy'},data:{projectId:'altabloh',appcoreNotificationId:id}});
 const opts={storage,locks,permission:()=>true,clock:()=>1000};
 assert.deepEqual(await Promise.all([showForegroundNotice(registration,payload(first),opts),showForegroundNotice(registration,payload(first),opts)]),[true,false]);
 assert.equal(await showForegroundNotice(registration,payload(first),opts),false);
 assert.equal(await showForegroundNotice(registration,payload(second),opts),true);
 assert.equal(await showForegroundNotice(registration,payload(second),{...opts,permission:()=>false}),false);
 assert.equal(jobs.length,3);assert.equal(items.length,2);
 assert.equal(items[0][1].tag,first);assert.equal(items[0][1].icon,'/assets/logo-round.png');assert.equal(items[0][1].renotify,false);
});
test('failed foreground web posts are retryable and legacy payloads still render',async()=>{
 const {showForegroundNotice}=await import('../assets/appcore-web-push.mjs');
 const id='00000000-1234-4567-8899-0000000000bd',payload={notification:{title:'T',body:'B'},data:{projectId:'altabloh',appcoreNotificationId:id}};
 const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
 const opts={storage,permission:()=>true,clock:()=>1,locks:null};
 await assert.rejects(showForegroundNotice({showNotification:async()=>{throw Error('post rejected')}},payload,opts),/post rejected/);
 const records=[],reg={showNotification:async(...args)=>records.push(args)};
 assert.equal(await showForegroundNotice(reg,payload,opts),true);
 assert.equal(await showForegroundNotice(reg,{notification:payload.notification},opts),true);
 assert.deepEqual(records.map(x=>x[1].tag),[id,undefined]);
});
