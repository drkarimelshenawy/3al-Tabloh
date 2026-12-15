/* Same-origin IndexedDB v6, existing settings store. No schema migration. */
(function(root){
 'use strict';
 const core=()=>root.TablohTripsCore;
 const DB='3alTablohDB',KEY='tripJournal:';
 function open(){return new Promise((resolve,reject)=>{
   if(!root.indexedDB){reject(Error('storage-unavailable'));return}
   const req=indexedDB.open(DB);let fresh=false;
   req.onupgradeneeded=()=>{fresh=true;req.transaction.abort()};
   req.onerror=()=>reject(Error(fresh?'initialize-main-app':'storage-failed'));
   req.onblocked=()=>reject(Error('storage-blocked'));
   req.onsuccess=()=>{const db=req.result;
     if(!db.objectStoreNames.contains('settings')||!db.objectStoreNames.contains('vehicles')){db.close();reject(Error('schema-unavailable'));return}
     resolve(db)};
 })}
 function readVehicles(db){return new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],'readonly');let vehicles,active;
   tx.objectStore('vehicles').getAll().onsuccess=e=>{vehicles=e.target.result};
   tx.objectStore('settings').get('activeVehicleId').onsuccess=e=>{active=e.target.result?.value};
   tx.oncomplete=()=>resolve({vehicles:vehicles||[],active});
   tx.onabort=()=>reject(tx.error||Error('read-aborted'));
   tx.onerror=()=>{};
 })}
 function readJournal(db,vehicleId){return new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],'readonly');let value=null,found=false;
   tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{found=!!e.target.result};
   tx.objectStore('settings').get(KEY+vehicleId).onsuccess=e=>{value=e.target.result?.value};
   tx.oncomplete=()=>found?resolve(core().validateJournal(value,vehicleId)):reject(Error('vehicle-missing'));
   tx.onabort=()=>reject(tx.error||Error('read-aborted'));
   tx.onerror=()=>{};
 })}
 function change(db,vehicleId,revision,action){return new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],'readwrite');let failure=null,result=null;
   const stop=(reason)=>{failure=Error(reason);tx.abort()};
   tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{
     if(!e.target.result)return stop('vehicle-missing');
     const ss=tx.objectStore('settings');ss.get(KEY+vehicleId).onsuccess=e=>{
       const previous=e.target.result?.value;
       const old=core().validateJournal(previous,vehicleId);
       if(old.invalidCount>0)return stop('journal-corrupt');
       if(old.revision!==revision)return stop('edit-conflict');
       try{result=core().nextJournal(previous,action,vehicleId);ss.put({id:KEY+vehicleId,value:result,updatedAt:new Date().toISOString()})}
       catch(error){stop(error.message||'save-failed')}
     };
   };
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure||tx.error||Error('transaction-aborted'));
   tx.onerror=()=>{};
 })}
 const api=Object.freeze({open,readVehicles,readJournal,change,KEY});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.TablohTripStore=api;
})(typeof globalThis!=='undefined'?globalThis:this);