'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const selection=require('../assets/active-vehicle.js');

function memoryDB(vehicles,initial){
 const values=new Map(initial?[[selection.KEY,{id:selection.KEY,value:initial}]]:[]);
 const db={objectStoreNames:{contains:x=>['vehicles','settings'].includes(x)},transaction(names,mode){
  assert.deepEqual(names,['vehicles','settings']);
  const tx={oncomplete:null,onabort:null,error:null,abort(){queueMicrotask(()=>tx.onabort?.())},objectStore(name){
   return {get(id){
    const request={};queueMicrotask(()=>{request.result=name==='vehicles'?vehicles.find(x=>x.id===id):values.get(id);request.onsuccess?.({target:request});
     queueMicrotask(()=>{if(!tx.aborted)tx.oncomplete?.()});});return request;
   },getAll(){const request={};queueMicrotask(()=>{request.result=vehicles.slice();request.onsuccess?.({target:request});queueMicrotask(()=>{if(!tx.aborted)tx.oncomplete?.()})});return request},
   put(value){assert.equal(mode,'readwrite');if(name==='vehicles')vehicles.splice(vehicles.findIndex(x=>x.id===value.id),1,value);else values.set(value.id,value)}
   }
  }};const oldAbort=tx.abort;tx.abort=()=>{tx.aborted=true;oldAbort()};return tx;
 }};
 return {db,values};
}

test('selection updates the Garage key and active status together without touching other fields',async()=>{
 const vehicles=[{id:'a',make:'A'},{id:'b',make:'B'}],{db,values}=memoryDB(vehicles,'a');
 const selected=await selection.select(db,'b');
 assert.equal(selected.id,'b');assert.equal(values.get('activeVehicleId').value,'b');
 assert.equal(vehicles[0].make,'A');assert.equal(vehicles[1].make,'B');
 assert.equal(vehicles[0].status,'inactive');assert.equal(vehicles[1].status,'active');
});
test('missing vehicle and invalid ids leave the current selection alone',async()=>{
 const {db,values}=memoryDB([{id:'a'}],'a');
 await assert.rejects(selection.select(db,'missing'),/vehicle-missing/);
 await assert.rejects(selection.select(db,''),/invalid-vehicle/);
 assert.equal(values.get('activeVehicleId').value,'a');
});
