(function(root){'use strict';
 async function current(){const api=root.TablohActiveVehicle;if(!api)throw Error('garage-unavailable');const db=await api.open();try{const result=await api.list(db);if(!result.active)throw Error('vehicle-required');return result.active.id}finally{db.close()}}
 async function read(vehicleId){const db=await root.TablohActiveVehicle.open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(['vehicles','settings'],'readonly');const car=tx.objectStore('vehicles').get(vehicleId),row=tx.objectStore('settings').get('obdAdapter:'+vehicleId);tx.oncomplete=()=>car.result?resolve(row.result?.value||null):reject(Error('vehicle-missing'));tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
 async function write(vehicleId,value){if(!value||!['wifi','classic','ble','usb'].includes(value.kind))throw Error('invalid-adapter');const safe={kind:value.kind,host:String(value.host||'').slice(0,32),port:Number(value.port),id:String(value.id||'').slice(0,40),baud:Number(value.baud),label:String(value.label||'').slice(0,250),reconnect:value.reconnect===true};const db=await root.TablohActiveVehicle.open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(['vehicles','settings'],'readwrite');tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{if(!e.target.result){tx.abort();return}tx.objectStore('settings').put({id:'obdAdapter:'+vehicleId,value:safe,updatedAt:new Date().toISOString()})};tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('vehicle-missing'))})}finally{db.close()}}
 const HISTORY_KEY='obdInspection:',MAX_INSPECTIONS=20;
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const PIDS=/^[0-9A-F]{2}$/;
 const freezeUnits={'05':'°C','0C':'rpm','0D':'km/h'};
 const modeKeys=['storedDtc','pendingDtc','permanentDtc'];
 const codes=value=>{
  if(!Array.isArray(value))return null;
  const out=[...new Set(value.slice(0,256).filter(v=>typeof v==='string'&&DTC.test(v)))].sort();
  return out.length||!value.length?out:null;
 };
 function normalizeInspection(value){
  if(!value||!/^[-a-zA-Z0-9]{10,64}$/.test(value.id||'')||!Number.isSafeInteger(value.at)||value.at<=0||value.at>8640000000000000||
    !['wifi','classic','ble','usb'].includes(value.transport))return null;
  const stored={id:value.id,at:value.at,transport:value.transport};
  for(const key of modeKeys)stored[key]=codes(value[key]);
  stored.supportedPids=Array.isArray(value.supportedPids)?[...new Set(value.supportedPids.slice(0,256).filter(v=>typeof v==='string'&&PIDS.test(v)))].sort():[];
  const r=value.readiness;
  stored.readiness=typeof r?.mil==='boolean'?{mil:r.mil,dtcCount:Number.isInteger(r.dtcCount)&&r.dtcCount>=0&&r.dtcCount<=127?r.dtcCount:null,
   monitors:(Array.isArray(r.monitors)?r.monitors:[]).slice(0,32).filter(m=>m?.supported===true&&typeof m.complete==='boolean'&&typeof m.name==='string'&&/^[A-Za-z0-9 /&-]{1,48}$/.test(m.name)).map(m=>({name:m.name,supported:true,complete:m.complete}))}:null;
  stored.freezeFrame={};
  const frame=value.freezeFrame;
  const trigger=codes(frame?.['02']?.dtc);if(trigger!==null)stored.freezeFrame['02']={dtc:trigger};
  for(const [pid,unit] of Object.entries(freezeUnits)){
   const f=frame?.[pid];if(Number.isFinite(f?.value)&&Math.abs(f.value)<20000&&f.unit===unit)stored.freezeFrame[pid]={value:f.value,unit};
  }
  return stored.readiness||modeKeys.some(k=>stored[k]!==null)||Object.keys(stored.freezeFrame).length?stored:null;
 }
 function compareInspections(newer,older){
  if(!Array.isArray(newer?.storedDtc)||!Array.isArray(older?.storedDtc))return null;
  return {added:newer.storedDtc.filter(c=>!older.storedDtc.includes(c)),notSeen:older.storedDtc.filter(c=>!newer.storedDtc.includes(c))};
 }
 const historyRows=value=>Array.isArray(value)?value.slice(0,MAX_INSPECTIONS).map(normalizeInspection).filter(Boolean).sort((a,b)=>b.at-a.at):[];
 async function historyTransaction(vehicleId,mutate){
  if(typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96)throw Error('vehicle-required');
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],mutate?'readwrite':'readonly'),settings=tx.objectStore('settings');
   const car=tx.objectStore('vehicles').get(vehicleId),row=settings.get(HISTORY_KEY+vehicleId);
   let out=[],failure=null;
   row.onsuccess=()=>{
    if(!car.result){failure=Error('vehicle-missing');tx.abort();return}
    out=historyRows(row.result?.value);
    if(!mutate)return;
    out=mutate(out).slice(0,MAX_INSPECTIONS);
    if(out.length)settings.put({id:HISTORY_KEY+vehicleId,value:out,updatedAt:new Date().toISOString()});
    else settings.delete(HISTORY_KEY+vehicleId);
   };
   tx.oncomplete=()=>resolve(out);tx.onabort=()=>reject(failure||tx.error||Error('history-transaction-aborted'));
  })}finally{db.close()}
 }
 async function saveInspection(vehicleId,report){
  const safe=normalizeInspection(report);if(!safe)throw Error('inspection-unavailable');
  return historyTransaction(vehicleId,rows=>[safe,...rows.filter(x=>x.id!==safe.id)].sort((a,b)=>b.at-a.at));
 }
 const listInspections=vehicleId=>historyTransaction(vehicleId);
 const deleteInspection=(vehicleId,id)=>historyTransaction(vehicleId,rows=>rows.filter(x=>x.id!==id));
 const api=Object.freeze({current,read,write,normalizeInspection,compareInspections,saveInspection,listInspections,deleteInspection});
 root.TablohObdProfiles=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
