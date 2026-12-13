'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,defaults,createSession}=require('../cockpit/automation-center.js');
const settings=(rules,enabled=true)=>({version:1,enabled,rules});
const rule=(id,when,action='suggest.health',condition='always')=>({id,when,action,condition,enabled:true});
test('automation preferences fail closed on unsafe or duplicate rules and start disabled',()=>{
 const d=defaults();assert.equal(d.enabled,false);assert.equal(d.rules.length,4);assert.ok(d.rules.every(r=>!r.enabled));
 assert.throws(()=>normalize(settings([rule('r1','obd.lost','ecu.clear')])),/invalid-automation-rule/);
 assert.throws(()=>normalize(settings([rule('r1','obd.lost'),rule('r1','gps.lost')])),/invalid-automation-rule/);
 assert.throws(()=>normalize(settings([rule('r1','app.start')])),/invalid-automation-rule/);
 assert.throws(()=>normalize({version:2,enabled:true,rules:[]}),/invalid-automation-settings/);
 assert.equal(normalize(settings([{...rule('r1','obd.lost'),secret:'raw'}])).rules[0].secret,undefined);
});
test('live adapter transitions use existing events and not repeated observations or initial state',async()=>{
 let now=100000,calls=[];const s=createSession({clock:()=>now,onSuggestion:a=>calls.push(a)});
 s.configure(settings([rule('r1','obd.lost')]));
 assert.deepEqual(await s.observe('obd',{connected:false}),[]);
 assert.deepEqual(await s.observe('obd',{connected:true,raw:'private'}),[]);
 const result=await s.observe('obd',{connected:false});
 assert.equal(result[0].result,'executed');assert.deepEqual(calls,['suggest.health']);
 assert.deepEqual(await s.observe('obd',{connected:false}),[]);
 assert.equal(s.history().length,1);assert.doesNotMatch(JSON.stringify(s.history()),/private/);
 s.reset();assert.deepEqual(await s.observe('obd',{connected:false}),[]);
 s.configure(settings([rule('r1','obd.lost')],false));await s.observe('obd',{connected:true});await s.observe('obd',{connected:false});
 assert.equal(calls.length,1);
});
test('offline condition requires explicit evidence; simulation has no effects on live history',async()=>{
 let now=100000,count=0;const s=createSession({clock:()=>now,onSuggestion:()=>count++});
 s.configure(settings([rule('r1','internet.lost','suggest.maps','offline'),rule('r2','trip.ended','suggest.parking','obd-disconnected')]));
 assert.equal((await s.simulate('r1'))[0].result,'unknown-condition');
 assert.deepEqual(await s.observe('network',undefined),[]);
 assert.deepEqual(await s.observe('network',false),[]);
 assert.equal((await s.simulate('r1'))[0].result,'would-run');assert.equal(count,0);assert.equal(s.history().length,0);
 await s.observe('network',true);assert.equal((await s.observe('network',false))[0].result,'executed');
 await s.observe('obd',{connected:false});now+=15001;
 await s.observe('trip',{phase:'running'});
 assert.equal((await s.observe('trip',{phase:'finished'}))[0].result,'unknown-condition');
 assert.equal(count,1);
});
test('GPS explicit loss needs an observed recent usable fix; stopping a watch is not a failure',async()=>{
 let now=100000;const s=createSession({clock:()=>now});s.configure(settings([rule('r1','gps.lost')]));
 const fix=()=>({phase:'tracking',fix:{timestamp:now,accuracy:12}});
 assert.deepEqual(await s.observe('gps',{phase:'denied'}),[]);
 await s.observe('gps',fix());await s.observe('gps',{phase:'stopped'});
 assert.deepEqual(await s.observe('gps',{phase:'unavailable'}),[]);
 await s.observe('gps',fix());
 assert.equal((await s.observe('gps',{phase:'unavailable'}))[0].result,'executed');
});
test('production wiring and no automatic native or network actions',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const html=read('cockpit/index.html'),src=read('cockpit/automation-center.js');
 assert.ok(html.indexOf('../intelligence/core.js')<html.indexOf('automation-center.js'));
 assert.ok(src.includes('stationary&&doc.body.dataset.drivingSafety'));
 assert.ok(src.includes('maxHistory:50'));
 assert.doesNotMatch(src,/\.requestPermissions\(|\.control\(|\.fetch\(|\.save\(/);
 for(const p of ['./intelligence/core.js','./cockpit/automation-center.js'])assert.ok(read('sw.js').includes(p));
});
