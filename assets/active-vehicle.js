/* Shared Garage selection for the app's same-origin standalone pages.
 * Uses the existing settings key and Garage's status convention; leaves trip records untouched. */
(function(root){'use strict';
 const DB='3alTablohDB', KEY='activeVehicleId';
 function open(){return new Promise((resolve,reject)=>{
  if(!root.indexedDB)return reject(Error('storage-unavailable'));
  const request=root.indexedDB.open(DB);
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onerror=()=>reject(Error('storage-unavailable'));
  request.onblocked=()=>reject(Error('storage-blocked'));
  request.onsuccess=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains('vehicles')||!db.objectStoreNames.contains('settings')){
    db.close();reject(Error('schema-unavailable'));return;
   }
   resolve(db);
  };
 })}
 function list(db){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['vehicles','settings'],'readonly');
  const vehicles=tx.objectStore('vehicles').getAll();
  const selected=tx.objectStore('settings').get(KEY);
  tx.oncomplete=()=>{
   const rows=vehicles.result||[];
   const active=rows.find(row=>row.id===selected.result?.value)||rows.find(row=>row.status==='active')||rows[0]||null;
   resolve({vehicles:rows,active});
  };
  tx.onabort=()=>reject(tx.error||Error('read-aborted'));
 })}
 function select(db,id){return new Promise((resolve,reject)=>{
  if(typeof id!=='string'||!id||id.length>96)return reject(Error('invalid-vehicle'));
  const tx=db.transaction(['vehicles','settings'],'readwrite');
  let failure=null,record=null;
  const vs=tx.objectStore('vehicles');
  vs.getAll().onsuccess=event=>{
   const rows=event.target.result||[];
   record=rows.find(row=>row.id===id);
   if(!record){failure=Error('vehicle-missing');tx.abort();return}
   for(const row of rows)vs.put({...row,status:row.id===id?'active':'inactive'});
   tx.objectStore('settings').put({id:KEY,value:id,updatedAt:new Date().toISOString()});
  };
  tx.oncomplete=()=>{
   try{root.dispatchEvent?.(new root.CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:id}}))}catch{}
   resolve(record);
  };
  tx.onabort=()=>reject(failure||tx.error||Error('transaction-aborted'));
 })}
 const api=Object.freeze({KEY,open,list,select});
 root.TablohActiveVehicle=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
