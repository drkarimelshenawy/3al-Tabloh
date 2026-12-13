'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession,additionalTemplates}=require('../cockpit/automation-center.js');
const {journeyAdvice}=require('../intelligence/cockpit-health.js');
const {networkPolicy}=require('../assets/offline-region-download.js');
test('additional automation templates remain opt-in and consume only current event evidence',async()=>{
 let now=100000;const session=createSession({clock:()=>now});
 const templates=additionalTemplates();assert.equal(templates.length,4);assert.ok(templates.every(x=>!x.enabled));
 session.configure({version:1,enabled:true,rules:templates.map((r,i)=>({...r,id:'r'+(i+1),enabled:true}))});
 await session.observe('network',false);
 assert.deepEqual(await session.observe('navigation',{phase:'preview'}),[]);
 assert.equal((await session.observe('navigation',{phase:'guidance',destination:'PRIVATE'}))[0].result,'executed');
 assert.deepEqual(await session.observe('navigation',{phase:'rerouting'}),[]);
 assert.equal((await session.observe('navigation',{phase:'arrived'}))[0].result,'executed');
 assert.equal((await session.observe('power',{low:true,at:now}))[0].result,'executed');
 assert.deepEqual(await session.observe('power',{low:true,at:now}),[]);
 assert.deepEqual(await session.observe('power',{low:true,at:now-20000}),[]);
 assert.equal((await session.observe('vehicle-alert',{kind:'mil',at:now}))[0].result,'executed');
 assert.deepEqual(await session.observe('vehicle-alert',{kind:'mil',at:now}),[]);
 assert.doesNotMatch(JSON.stringify(session.history()),/PRIVATE/);
});
test('journey readiness distinguishes reported source, offline hints and expiry',()=>{
 const now=100000;
 assert.deepEqual(journeyAdvice(null,false,now),['unverified']);
 assert.deepEqual(journeyAdvice({phase:'guidance',source:'online',at:now},false,now),['online-route','offline-review']);
 assert.deepEqual(journeyAdvice({phase:'waiting',source:'downloaded',at:now},false,now),['saved-route','route-waiting']);
 assert.deepEqual(journeyAdvice({phase:'arrived',at:now},true,now),['arrived']);
 assert.deepEqual(journeyAdvice({phase:'guidance',source:'online',at:now-30001},false,now),['unverified']);
});
test('browser download policy does not infer Wi-Fi from link speed or online hint',()=>{
 assert.equal(networkPolicy({onLine:false,connection:{type:'wifi'}},true),'offline');
 assert.equal(networkPolicy({onLine:true,connection:{effectiveType:'4g'}},true),'wifi-unverified');
 assert.equal(networkPolicy({onLine:true,connection:{type:'cellular'}},true),'wifi-unverified');
 assert.equal(networkPolicy({onLine:true,connection:{type:'wifi'}},true),'allowed');
 assert.equal(networkPolicy({},false),'allowed');
});
