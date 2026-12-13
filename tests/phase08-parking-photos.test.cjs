'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createPhotoVault,createEngine,photoAllowed}=require('../assets/parking-log.js');
const id='12345678-1234-4123-8123-123456789abc';
const blob={type:'image/jpeg',size:4,arrayBuffer:async()=>Uint8Array.from([255,216,255,217]).buffer};
test('local photo vault rejects invalid blobs and changed account/vehicle scope',async()=>{
 let key='a',enabled=true;const rows=new Map();
 const vault=createPhotoVault({scope:async()=>key,store:async(k,a,b,allowed)=>{assert.equal(allowed(),true);if(a==='put')rows.set(k,b);if(a==='delete')rows.delete(k);return rows.get(k)||null}});
 assert.equal(photoAllowed(blob),true);assert.equal(photoAllowed({...blob,size:262145}),false);
 await vault.put(id,'car',blob,()=>enabled);assert.equal(await vault.get(id,'car',()=>enabled),blob);
 key='b';assert.equal(await vault.get(id,'car',()=>enabled),null);key='a';
 await assert.rejects(()=>vault.put(id,'car',{...blob,type:'image/png'},()=>enabled),/parking-photo-invalid/);
 await assert.rejects(()=>vault.put(id,'car',{...blob,arrayBuffer:async()=>{key='b';return Uint8Array.from([255,216,255,217]).buffer}},()=>enabled),/parking-photo-unavailable/);
 key='a';enabled=false;await assert.rejects(()=>vault.get(id,'car',()=>enabled),/parking-photo-unavailable/);
 enabled=true;await vault.remove(id,'car',()=>enabled);assert.equal(await vault.get(id,'car',()=>enabled),null);
});
test('photo scope checks the journal account and selected vehicle in the journal transaction',async()=>{
 let owner='owner',selected='car';const state={rows:[{id,vehicleId:'car',owner:'owner',syncStatus:'local'}]};
 const engine=createEngine({store:async fn=>fn(state,{email:'x@example.com',sub:owner},selected),sessionFactory:()=>({})});
 assert.equal(await engine.photoScope(id,'car'),JSON.stringify(['owner','car',id]));
 owner='other';assert.equal(await engine.photoScope(id,'car'),null);owner='owner';selected='other';assert.equal(await engine.photoScope(id,'car'),null);
});
