'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../assets/garaj-pro-core.js');
test('background planning includes dates beyond one year and due today',()=>{
 const now=new Date(2026,10,28,10).getTime(),base={id:'d',vehicleId:'driver',expiryDate:'2028-01-01',reminderLeadDays:[0],reminderEnabled:true};
 assert.equal(core.future(base,'2026-11-28',now).length,0);
 assert.equal(core.future(base,'2026-11-28',now,{background:true}).length,1);
 assert.equal(core.future({...base,expiryDate:'2026-11-28'},'2026-11-28',now,{background:true}).length,1);
 assert.equal(core.future({...base,reminderEnabled:false},'2026-11-28',now,{background:true}).length,0)
});
test('native queue transports 60 jobs without private title or truncation',async()=>{
 let payload;const plugin={replace:async x=>{payload=x;return {accepted:true,pending:x.jobs.length}},clear:async()=>({cleared:true}),status:async()=>({pending:60})};
 const ctx={Date,window:{Capacitor:{isNativePlatform:()=>true,Plugins:{TablohReminderQueue:plugin}}},document:{querySelector:()=>null,addEventListener(){}},setTimeout:()=>0,console};
 vm.runInNewContext(fs.readFileSync('src/native/native-platform.js','utf8'),ctx);
 const q=ctx.window.TablohPlatform.reminderQueue;
 const jobs=Array.from({length:60},(_,i)=>({key:'doc:'+i,when:new Date(2027,1,2,9),title:'private title',route:'#/settings/drivers'}));
 assert.equal(q.available(),true);assert.equal((await q.replace(jobs,'en')).pending,60);assert.equal(payload.jobs.length,60);assert.equal(Object.keys(payload.jobs[0]).join(','),'key,day,kind');assert.equal(payload.jobs[0].kind,'driver');assert.equal(payload.jobs[0].day,'2027-02-02');
});
test('background scheduler opt-in, bounded and without exact alarms',()=>{
 const s=fs.readFileSync('src/app/01-foundation-routing.part','utf8'),j=fs.readFileSync('src/native/android/TablohReminderQueuePlugin.java','utf8'),w=fs.readFileSync('src/native/android/TablohReminderWorker.java','utf8');
 assert.match(s,/getSetting\('driverBackgroundReminders'\)/);assert.match(s,/replaceScheduled\(\[\],/);assert.match(j,/15,TimeUnit.MINUTES/);assert.match(j,/supplied.length\(\)>10000/);assert.doesNotMatch(j+w,/SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|https?:\/\//);
});
