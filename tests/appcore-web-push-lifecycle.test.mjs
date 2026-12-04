import test from 'node:test';
import assert from 'node:assert/strict';
import {createPushLifecycle} from '../assets/appcore-web-push-lifecycle.mjs';

const LEGACY='appcore-web-push-enabled', LAST='appcore-web-push-last-v2';
function setup(start='granted'){
 let time=1e7,version=1000804,permission=start,online=true,fail=false,writes=0,removes=0,connects=0,stops=0;
 const data=new Map(),l=createPushLifecycle({storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},permission:()=>permission,code:()=>version,connect:async()=>{connects++;return {uid:'web1'}},write:async()=>{writes++;if(fail)throw Error('uncertain')},remove:async()=>{removes++;if(fail)throw Error('offline')},available:()=>online,clock:()=>time,stopListening:()=>stops++});
 return {l,data,setPermission:x=>permission=x,setOnline:x=>online=x,setVersion:x=>version=x,setFail:x=>fail=x,counts:()=>({writes,removes,connects,stops})};
}
test('granted browser permission enables AppCore even without legacy opt-in',async()=>{
 const t=setup();
 assert.equal(t.l.state(),'enabled');assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().writes,1);
});
test('legacy push off or pending removal does not override current browser permission',async()=>{
 for(const old of ['0','pending-delete']){
  const t=setup();t.data.set(LEGACY,old);assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().removes,0);
 }
});
test('default and denied permission never connect and never prompt on heartbeat',async()=>{
 for(const permission of ['default','denied','unsupported']){
  const t=setup(permission);assert.equal(await t.l.run(true),'permission_required');assert.equal(t.counts().connects,0);await assert.rejects(t.l.enable());
 }
});
test('registration refreshes on version change without duplicate writes',async()=>{
 const t=setup();assert.equal(await t.l.enable(),'registered');assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().writes,1);t.setVersion(1000805);assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().writes,2);
});
test('permission revocation while offline retains cleanup state and stops listening',async()=>{
 const t=setup();await t.l.enable();t.setOnline(false);t.setPermission('denied');assert.equal(await t.l.run(),'offline');assert.equal(t.l.state(),'pending-delete');assert.equal(t.counts().stops,1);t.setOnline(true);assert.equal(await t.l.reconcile(),'removed');assert.equal(t.l.state(),'permission_required');assert.equal(t.counts().removes,1);
});
test('uncertain write retains identity for removal and restored permission re-registers',async()=>{
 const t=setup();t.setFail(true);assert.equal(await t.l.enable(),'pending');assert.match(t.data.get(LAST),/web1/);t.setPermission('default');assert.equal(await t.l.run(),'pending');t.setFail(false);assert.equal(await t.l.reconcile(),'removed');t.setPermission('granted');assert.equal(await t.l.run(),'registered');assert.equal(t.counts().writes,2);
});
