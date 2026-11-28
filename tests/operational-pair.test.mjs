import test from 'node:test';
import assert from 'node:assert/strict';
import {createPilotHeartbeat,versionCode,heartbeatRequest} from '../assets/appcore-pair.mjs';
test('web identity uses real versionCode rather than constant one',()=>{
 assert.equal(versionCode('1.0.3.1'),1000301);
 assert.equal(versionCode('1.0.3.2'),1000302);
 assert.equal(versionCode('1.0.4.0'),1000400);
 assert.throws(()=>versionCode('1.0.3'));assert.throws(()=>versionCode('0.0.0.0'));
});
test('failed request retries after a minute; success waits over an hour',async()=>{
 let now=0,calls=0;
 const pilot=createPilotHeartbeat({getToken:()=> 'a'.repeat(64),getCode:()=>81,clock:()=>now,send:async body=>{assert.equal(body.writes[0].update.fields.versionCode.integerValue,'81');return ++calls>1}});
 assert.equal(await pilot.run(),false);assert.equal(pilot.status(),'retry');
 now=59999;assert.equal(await pilot.run(),false);assert.equal(calls,1);
 now=60000;assert.equal(await pilot.run(),true);assert.equal(pilot.status(),'accepted');
 now+=3600000;assert.equal(await pilot.run(),false);assert.equal(calls,2);
 now+=60000;assert.equal(await pilot.run(),true);assert.equal(calls,3);
});
test('unpaired and invisible clients send nothing',async()=>{
 let calls=0,token=null,visible=true;const pilot=createPilotHeartbeat({getToken:()=>token,getCode:()=>1,visible:()=>visible,send:async()=>{calls++;return true}});
 await pilot.run();token='a'.repeat(64);visible=false;await pilot.run();assert.equal(calls,0);
});
test('existing device only, isolated target, no user data',()=>{
 const w=heartbeatRequest('b'.repeat(64),1000301).writes[0];assert.equal(w.currentDocument.exists,true);assert.match(w.update.name,/\/altabloh\/items\//);assert.deepEqual(Object.keys(w.update.fields),['versionCode']);assert.equal(w.updateTransforms[0].setToServerValue,'REQUEST_TIME');
});
