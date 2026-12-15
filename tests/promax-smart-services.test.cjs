'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../cockpit/automation-center.js'),H=require('../intelligence/cockpit-health.js');
test('direct automation requires live stationary evidence and simulation has no side effects',async()=>{
 let now=100000,actions=[];const s=A.createSession({clock:()=>now,onAction:x=>{actions.push(x);return true}});
 s.configure({version:1,enabled:true,rules:[{id:'r1',when:'internet.lost',action:'review.maps',condition:'always',enabled:true}]});
 await s.observe('network',true);assert.equal((await s.observe('network',false))[0].result,'unknown-condition');assert.deepEqual(actions,[]);
 s.reset();now+=61000;await s.observe('motion',{source:'obd',kmh:0,timestamp:now});await s.observe('network',true);
 assert.equal((await s.simulate('r1'))[0].result,'would-run');assert.deepEqual(actions,[]);
 assert.equal((await s.observe('network',false))[0].result,'executed');assert.deepEqual(actions,['review.maps']);
 s.reset();now+=61000;await s.observe('motion',{source:'gps',kmh:20,timestamp:now});await s.observe('network',true);
 assert.equal((await s.observe('network',false))[0].result,'condition-false');assert.equal(actions.length,1);
 s.reset();now+=61000;await s.observe('motion',{source:'gps',kmh:0,timestamp:now});now+=5001;await s.observe('network',true);
 assert.equal((await s.observe('network',false))[0].result,'unknown-condition');assert.equal(actions.length,1);
});
test('assistant only opens allowlisted existing review surfaces with consent gate',()=>{
 const child={tagName:'DETAILS',isConnected:true,hidden:false,open:false,parentElement:null,querySelector:()=>null};
 const doc={getElementById:()=>child};assert.equal(H.assistantCommand('افتح الملاحة'),'maps');
 assert.equal(H.assistantCommand('افتح التنبيهات'),'notices');assert.equal(H.assistantCommand('افتح موقع'),null);
 assert.equal(H.openAssistantTarget(doc,'maps',()=>false),false);assert.equal(child.open,false);
 assert.equal(H.openAssistantTarget(doc,'maps',()=>true),true);assert.equal(child.open,true);
});
test('trip notices never become persistent device-level notices',()=>{
 const inbox=A.createNoticeInbox(()=>100000);assert.equal(inbox.add('trip.ended'),true);assert.deepEqual(inbox.deviceSnapshot(),[]);
});
