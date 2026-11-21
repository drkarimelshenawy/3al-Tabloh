/* Transactional settings journal: preserves IndexedDB v6, all legacy stores and backups. */
(function(root){
 'use strict';
 const KEY='roadReportJournal:',DB='3alTablohDB';
 const domain=()=>root.TablohRoadCore;
 function open(){return new Promise((resolve,reject)=>{
  if(!root.indexedDB)return reject(Error('storage-unavailable'));
  const req=root.indexedDB.open(DB);let missing=false;
  req.onupgradeneeded=()=>{missing=true;req.transaction.abort()};
  req.onerror=()=>reject(Error(missing?'initialize-main-app':'storage-failed'));
  req.onblocked=()=>reject(Error('storage-blocked'));
  req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('settings')||!db.objectStoreNames.contains('vehicles')){
   db.close();reject(Error('schema-unavailable'));return}resolve(db)};
 })}
 function vehicles(db){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['vehicles','settings'],'readonly');let cars=[],active=null;
  tx.objectStore('vehicles').getAll().onsuccess=e=>{cars=e.target.result};
  tx.objectStore('settings').get('activeVehicleId').onsuccess=e=>{active=e.target.result?.value};
  tx.oncomplete=()=>resolve({cars,active});tx.onabort=()=>reject(tx.error||Error('read-aborted'));
 })}
 function read(db,vehicleId){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['vehicles','settings'],'readonly');let found=false,value=null;
  tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{found=!!e.target.result};
  tx.objectStore('settings').get(KEY+vehicleId).onsuccess=e=>{value=e.target.result?.value};
  tx.oncomplete=()=>found?resolve(domain().journal(value,vehicleId)):reject(Error('vehicle-missing'));
  tx.onabort=()=>reject(tx.error||Error('read-aborted'));
 })}
 function mutate(db,vehicleId,revision,action){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['vehicles','settings'],'readwrite');let reason=null,result=null;
  const abort=msg=>{reason=Error(msg);tx.abort()};
  tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{
   if(!e.target.result)return abort('vehicle-missing');
   const settings=tx.objectStore('settings');settings.get(KEY+vehicleId).onsuccess=e=>{
    const current=domain().journal(e.target.result?.value,vehicleId);
    if(current.invalidCount)return abort('journal-corrupt');
    if(current.revision!==revision)return abort('edit-conflict');
    try{result=domain().change(current,action,vehicleId);
     settings.put({id:KEY+vehicleId,value:result,updatedAt:new Date().toISOString()});}
    catch(error){abort(error.message||'write-failed')}
   }
  };
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(reason||tx.error||Error('write-aborted'));
 })}
 const api=Object.freeze({KEY,open,vehicles,read,mutate});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.TablohRoadStore=api;
})(typeof globalThis!=='undefined'?globalThis:this);