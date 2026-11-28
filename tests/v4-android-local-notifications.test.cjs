'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');

test('notification integration pins native Capacitor plugin and retains browser-only notification path',()=>{
 const pkg=JSON.parse(read('package.json'));
 assert.equal(pkg.dependencies['@capacitor/local-notifications'],'8.2.1');
 const source=read('src/app/01-foundation-routing.part');
 assert.match(source,/!window\.TablohNativeApp&&'Notification'in window/);
 assert.match(source,/TablohPlatform\.localNotifications\.permission\(\)/);
 assert.match(source,/TablohPlatform\.localNotifications\.request\(\)/);
 assert.match(source,/async function syncNativeReminders\(v\)/);
 assert.match(source,/getSetting\('nativeScheduledIds'\)/);
 assert.match(source,/webNotificationsEnabled/);
 const ui=read('src/app/02-alerts-and-drawer.part');
 assert.match(ui,/Android local reminders/);
 assert.match(ui,/توقيت الوصول قد يتأخر/);
});

test('native notification support stays disabled without a real installed plugin',()=>{
 const sandbox={window:{Capacitor:{isNativePlatform:()=>true,Plugins:{}}},document:{querySelector:()=>null,addEventListener(){}},setTimeout:()=>0,console};
 vm.runInNewContext(read('src/native/native-platform.js'),sandbox);
 assert.equal(sandbox.window.TablohPlatform.supports('nativeNotifications'),false);
});

test('Android plugin requests permission, posts alerts and schedules dated notifications',async()=>{
 let permission='prompt',requested=0;
 const sent=[],cancelled=[];
 const plugin={
  checkPermissions:async()=>({display:permission}),
  requestPermissions:async()=>{requested++;permission='granted';return {display:permission}},
  schedule:async x=>{sent.push(...x.notifications);return {notifications:x.notifications}},
  cancel:async x=>{cancelled.push(...x.notifications);return {}},
  getPending:async()=>({notifications:[]}),
  addListener:async()=>({remove:async()=>{}})
 };
 const sandbox=vm.createContext({window:{Capacitor:{isNativePlatform:()=>true,Plugins:{LocalNotifications:plugin}}},document:{querySelector:()=>null,addEventListener(){}},setTimeout:()=>0,console});
 vm.runInContext(read('src/native/native-platform.js'),sandbox);
 const platform=sandbox.window.TablohPlatform;
 assert.equal(platform.supports('nativeNotifications'),true);
 assert.equal(await platform.localNotifications.permission(),'prompt');
 assert.equal(await platform.localNotifications.request(),'granted');
 assert.equal(requested,1);
 const posted=await platform.localNotifications.notify({key:'maint:42',title:'صيانة',body:'مراجعة الموعد',route:'#/maintenance'});
 assert.equal(posted,true);
 assert.equal(sent.length,1);
 assert.equal(sent[0].extra.route,'#/maintenance');
 assert.ok(Number.isSafeInteger(sent[0].id));
 const future=vm.runInContext('new Date(Date.now()+2*86400000)',sandbox);
 const ids=await platform.localNotifications.replaceScheduled([
  {key:'doc:a',when:future,title:'تجديد',body:'الترخيص',route:'#/cars/car1?tab=docs'}
 ],[123]);
 assert.equal(ids.length,1);
 assert.equal(ids[0],sent[1].id);
 assert.ok(Number.isFinite(sent[1].schedule.at.getTime()));
 assert.equal(sent[1].schedule.allowWhileIdle,false);
 assert.equal(cancelled[0].id,123);
 const cleared=await platform.localNotifications.replaceScheduled([],ids);
 assert.equal(cleared.length,0);
 assert.equal(cancelled[1].id,ids[0]);
});

test('Android reminder date parser rejects invalid or nonexistent dates',()=>{
 const code=read('src/app/01-foundation-routing.part');
 assert.match(code,/function reminderDate\(value,daysBefore=0\)/);
 assert.match(code,/check\.getFullYear\(\)!==y/);
 assert.match(code,/getSetting\('reminderLeadDays'\)/);
 assert.match(code,/\[30,15,7,3,1,0\]\.includes\(Number\(x\)\)/);
 assert.match(code,/:\[7,1,0\],reminders=\[\]/);
 assert.match(code,/for\(const lead of leadDays\)/);
 const start=code.indexOf('function reminderDate('),end=code.indexOf('let gproReminderQueue=',start);
 const parse=vm.runInNewContext(code.slice(start,end)+';reminderDate');
 for(const invalid of ['2026-02-29','2026-04-31','2026-00-10','2026-13-01','2026-11-00','2026-1-01','garbage'])assert.equal(parse(invalid),null,invalid);
 const leap=parse('2028-02-29');assert.equal(leap.getDate(),29);assert.equal(leap.getMonth(),1);assert.equal(leap.getHours(),9);
 const lead=parse('2026-12-01',7);assert.equal(lead.getMonth(),10);assert.equal(lead.getDate(),24);
 assert.match(code,/plans=await list\('maintenanceEntries',v\.id\)/);
 assert.match(code,/docs=await list\('documents',v\.id\)/);
});
