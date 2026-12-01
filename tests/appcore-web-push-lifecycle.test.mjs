import test from 'node:test';
import assert from 'node:assert/strict';
import {createPushLifecycle} from '../assets/appcore-web-push-lifecycle.mjs';
function setup(){
 let time=1e7,version=1000502,permission='granted',online=true,fail=false,writes=0,removes=0,connects=0;
 const data=new Map(),l=createPushLifecycle({storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},permission:()=>permission,code:()=>version,connect:async()=>{connects++;return {uid:'web1'}},write:async()=>{writes++;if(fail)throw Error('uncertain')},remove:async()=>{removes++;if(fail)throw Error('offline')},available:()=>online,clock:()=>time});
 return {l,data,setPermission:x=>permission=x,setOnline:x=>online=x,setVersion:x=>version=x,setFail:x=>fail=x,counts:()=>({writes,removes,connects})};
}
test('no opt-in means no connection',async()=>{const t=setup();assert.equal(await t.l.run(true),'disabled');assert.equal(t.counts().connects,0)});
test('registration refreshes on version changes but not duplicate calls',async()=>{const t=setup();assert.equal(await t.l.enable(),'registered');assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().writes,1);t.setVersion(1000503);assert.equal(await t.l.run(true),'registered');assert.equal(t.counts().writes,2)});
test('offline opt-out persists and later removes',async()=>{const t=setup();await t.l.enable();t.setOnline(false);assert.equal(await t.l.disable(),'offline');assert.equal(t.l.state(),'pending-delete');t.setOnline(true);assert.equal(await t.l.reconcile(),'removed');assert.equal(t.l.state(),'disabled')});
test('uncertain writes retain identity for deletion',async()=>{const t=setup();t.setFail(true);assert.equal(await t.l.enable(),'pending');assert.match(t.data.get('appcore-web-push-last-v2'),/web1/);assert.equal(await t.l.disable(),'pending');t.setFail(false);assert.equal(await t.l.reconcile(),'removed')});
test('revoked permission deletes subscription',async()=>{const t=setup();await t.l.enable();t.setPermission('denied');assert.equal(await t.l.run(true),'removed');assert.equal(t.counts().removes,1)});
test('denied permission blocks activation',async()=>{const t=setup();t.setPermission('denied');await assert.rejects(t.l.enable());assert.equal(t.counts().writes,0)});
