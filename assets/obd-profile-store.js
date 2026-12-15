(function(root){'use strict';
 async function current(){const api=root.TablohActiveVehicle;if(!api)throw Error('garage-unavailable');const db=await api.open();try{const result=await api.list(db);if(!result.active)throw Error('vehicle-required');return result.active.id}finally{db.close()}}
 async function read(vehicleId){const db=await root.TablohActiveVehicle.open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(['vehicles','settings'],'readonly');const car=tx.objectStore('vehicles').get(vehicleId),row=tx.objectStore('settings').get('obdAdapter:'+vehicleId);tx.oncomplete=()=>car.result?resolve(row.result?.value||null):reject(Error('vehicle-missing'));tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
 async function write(vehicleId,value){if(!value||!['wifi','classic','ble','usb'].includes(value.kind))throw Error('invalid-adapter');const safe={kind:value.kind,host:String(value.host||'').slice(0,32),port:Number(value.port),id:String(value.id||'').slice(0,40),baud:Number(value.baud),label:String(value.label||'').slice(0,250),reconnect:value.reconnect===true};const db=await root.TablohActiveVehicle.open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(['vehicles','settings'],'readwrite');tx.objectStore('vehicles').get(vehicleId).onsuccess=e=>{if(!e.target.result){tx.abort();return}tx.objectStore('settings').put({id:'obdAdapter:'+vehicleId,value:safe,updatedAt:new Date().toISOString()})};tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('vehicle-missing'))})}finally{db.close()}}
 const HISTORY_KEY='obdInspection:',MAX_INSPECTIONS=20;
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const CAPABILITY_KEYS=['mode01','readiness','storedCodes','pendingCodes','permanentCodes','freezeFrame','mode05','mode06','mode09','clearCodes'];
 const CAPABILITY_STATES=['supported','unsupported','unknown','disabled','temporarilyUnavailable','hardwareLimited','vehicleLimited'];
 const TRANSPORTS=['wifi','classic','ble','usb'];
 const PIDS=/^[0-9A-F]{2}$/;
 const freezeUnits={'05':'°C','0C':'rpm','0D':'km/h'};
 const modeKeys=['storedDtc','pendingDtc','permanentDtc'];
 const codes=value=>{
  if(!Array.isArray(value))return null;
  const out=[...new Set(value.slice(0,256).filter(v=>typeof v==='string'&&DTC.test(v)))].sort();
  return out.length||!value.length?out:null;
 };
 function normalizeCoverage(value){
  if(!value||!TRANSPORTS.includes(value.transport)||!value.states||typeof value.states!=='object')return null;
  const states=Object.fromEntries(CAPABILITY_KEYS.map(k=>[k,CAPABILITY_STATES.includes(value.states[k])?value.states[k]:'unknown']));
  states.clearCodes='disabled'; // Connection measurements never establish permission to change ECU state.
  const pids=rows=>Array.isArray(rows)?[...new Set(rows.slice(0,256).filter(v=>typeof v==='string'&&PIDS.test(v)))].sort():[];
  return {transport:value.transport,at:[value.at,value.observedAt].find(v=>Number.isSafeInteger(v)&&v>0&&v<=8640000000000000)||0,
   protocol:typeof value.protocol==='string'&&/^(ISO 15765-4|ISO 14230-4|ISO 9141-2|SAE J1850)(?: [A-Za-z0-9 /-]{1,36})?$/.test(value.protocol)?value.protocol:null,
   adapterKey:typeof value.adapterKey==='string'&&/^[a-f0-9]{32,64}$/.test(value.adapterKey)?value.adapterKey:null,
   states,supportedPids:pids(value.supportedPids),observedPids:pids(value.observedPids),
   pidDiscoveryComplete:value.pidDiscoveryComplete===true};
 }
 // Retain only validated ECU addresses and codes already present in the decoded report.
 function normalizeDtcEvidence(value,field){
  if(!value||typeof value!=='object')return null;
  const decoded=codes(field),present=new Set(decoded||[]),partial=value.partial===true,controllers=[],seen=new Set(),emptySeen=new Set();
  for(const row of Array.isArray(value.controllers)?value.controllers.slice(0,32):[]){
   const address=row?.source;
   if(address!==null&&(typeof address!=='string'||!/^(?:7E[89A-F]|18DAF1[0-9A-F]{2})$/.test(address)))continue;
   const confirmed=(codes(row?.codes)||[]).filter(code=>{
    const pair=(address??'')+':'+code;
    if(!present.has(code)||seen.has(pair)||seen.size>=128)return false;
    seen.add(pair);return true;
   });
   if(confirmed.length)controllers.push({source:address,codes:confirmed});
   // An explicit empty response still proves a responding address, not a healthy vehicle.
   else if(address!==null&&value.partial===false&&decoded!==null&&Array.isArray(row.codes)&&row.codes.length===0&&!emptySeen.has(address)){
    emptySeen.add(address);
    controllers.push({source:address,codes:[]});
   }
  }
  return partial||controllers.length?{partial,controllers}:null;
 }
 function diagnosticCodeLines(report,key,t){
  if(!modeKeys.includes(key))return [];
  const e=normalizeDtcEvidence(report?.dtcEvidence?.[key],report?.[key]);
  if(!e)return [];
  return [
   ...(e.partial?[{text:t('الفحص غير مكتمل: جزء من الرد لم يُقرأ بشكل موثوق.','Scan incomplete: part of the response could not be verified.'),dir:'auto'}]:[]),
   ...e.controllers.flatMap(({source,codes})=>Array.from({length:Math.ceil(codes.length/6)},(_,index)=>({
    text:(source?t('عنوان وحدة التحكم ','ECU address ')+source:t('مصدر غير محدد','Source not identified'))+
     ': '+codes.slice(index*6,index*6+6).join(', '),dir:'auto'})))
  ];
 }
 const freezePids=['02',...Object.keys(freezeUnits)];
 function normalizeFreezeEvidence(input){
  const result={};
  for(const pid of freezePids){const state=input?.[pid];if(['partial','conflicting','unavailable'].includes(state))result[pid]=state}
  return result;
 }
 function freezeFrameNotices(report,t){
  const translations={partial:t('رد ناقص','Partial reply'),conflicting:t('ردود متعارضة','Conflicting replies'),unavailable:t('لا يوجد رد مؤكد','No verified reply')};
  return Object.entries(normalizeFreezeEvidence(report?.freezeFrameEvidence)).map(([pid,state])=>({pid,state,text:translations[state]}));
 }
 function normalizeInspection(value){
  if(!value||!/^[-a-zA-Z0-9]{10,64}$/.test(value.id||'')||!Number.isSafeInteger(value.at)||value.at<=0||value.at>8640000000000000||
    !['wifi','classic','ble','usb'].includes(value.transport))return null;
  const stored={id:value.id,at:value.at,transport:value.transport};
  const dtcEvidence={};
  for(const key of modeKeys){
   stored[key]=codes(value[key]);
   const evidence=normalizeDtcEvidence(value.dtcEvidence?.[key],stored[key]);
   if(!evidence)continue;
   if(evidence.partial&&!stored[key]?.length)stored[key]=null;
   dtcEvidence[key]=evidence;
  }
  if(Object.keys(dtcEvidence).length)stored.dtcEvidence=dtcEvidence;
  stored.supportedPids=Array.isArray(value.supportedPids)?[...new Set(value.supportedPids.slice(0,256).filter(v=>typeof v==='string'&&PIDS.test(v)))].sort():[];
  const r=value.readiness;
  stored.readiness=typeof r?.mil==='boolean'?{mil:r.mil,...(r.partial===true?{partial:true}:{}),dtcCount:Number.isInteger(r.dtcCount)&&r.dtcCount>=0&&r.dtcCount<=127?r.dtcCount:null,
   monitors:(Array.isArray(r.monitors)?r.monitors:[]).slice(0,32).filter(m=>m?.supported===true&&typeof m.complete==='boolean'&&typeof m.name==='string'&&/^[A-Za-z0-9 /&-]{1,48}$/.test(m.name)).map(m=>({name:m.name,supported:true,complete:m.complete}))}:null;
  stored.freezeFrame={};
  const frame=value.freezeFrame,evidence=normalizeFreezeEvidence(value.freezeFrameEvidence);
  if(Object.keys(evidence).length)stored.freezeFrameEvidence=evidence;
  const trigger=codes(frame?.['02']?.dtc);if(trigger!==null&&!evidence['02'])stored.freezeFrame['02']={dtc:trigger};
  for(const [pid,unit] of Object.entries(freezeUnits)){
   const f=frame?.[pid];if(!evidence[pid]&&Number.isFinite(f?.value)&&Math.abs(f.value)<20000&&f.unit===unit)stored.freezeFrame[pid]={value:f.value,unit};
  }
  const coverage=normalizeCoverage(value.coverage);
  if(coverage&&coverage.transport===stored.transport)stored.coverage=coverage;
  return stored.readiness||modeKeys.some(k=>stored[k]!==null)||Object.keys(stored.freezeFrame).length||Object.keys(dtcEvidence).length||Object.values(evidence).some(x=>x==='partial'||x==='conflicting')?stored:null;
 }
 function compareInspections(newer,older){
  if(!Array.isArray(newer?.storedDtc)||!Array.isArray(older?.storedDtc))return null;
  return {added:older.dtcEvidence?.storedDtc?.partial===true?null:newer.storedDtc.filter(c=>!older.storedDtc.includes(c)),notSeen:newer.dtcEvidence?.storedDtc?.partial===true?null:older.storedDtc.filter(c=>!newer.storedDtc.includes(c))};
 }
 const historyRows=value=>Array.isArray(value)?value.slice(0,MAX_INSPECTIONS).map(normalizeInspection).filter(Boolean).sort((a,b)=>b.at-a.at):[];
 async function historyTransaction(vehicleId,mutate,requireActive=false){
  if(typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96)throw Error('vehicle-required');
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],mutate?'readwrite':'readonly'),settings=tx.objectStore('settings');
   const car=tx.objectStore('vehicles').get(vehicleId),all=requireActive?tx.objectStore('vehicles').getAll():null,active=requireActive?settings.get('activeVehicleId'):null,row=settings.get(HISTORY_KEY+vehicleId);
   let out=[],failure=null;
   row.onsuccess=()=>{
    if(!car.result){failure=Error('vehicle-missing');tx.abort();return}
    if(requireActive){const rows=all.result||[],selected=rows.find(v=>v.id===active.result?.value)||rows.find(v=>v.status==='active')||rows[0];if(selected?.id!==vehicleId){failure=Error('active-vehicle-changed');tx.abort();return}}
    out=historyRows(row.result?.value);
    if(!mutate)return;
    out=mutate(out).slice(0,MAX_INSPECTIONS);
    if(out.length)settings.put({id:HISTORY_KEY+vehicleId,value:out,updatedAt:new Date().toISOString()});
    else settings.delete(HISTORY_KEY+vehicleId);
   };
   tx.oncomplete=()=>resolve(out);tx.onabort=()=>reject(failure||tx.error||Error('history-transaction-aborted'));
  })}finally{db.close()}
 }
 // Keep archived evidence distinct from current vehicle condition.
 function summarizeInspection(report){
  const modes=['storedDtc','pendingDtc','permanentDtc'];
  const observed=[...new Set(modes.flatMap(key=>Array.isArray(report?.[key])?report[key]:[]).filter(code=>typeof code==='string'&&DTC.test(code)))].sort();
  const modeVerified=key=>Array.isArray(report?.[key])&&report.dtcEvidence?.[key]?.partial!==true&&report[key].every(code=>typeof code==='string'&&DTC.test(code));
  const mil=report?.readiness?.mil===true?true:report?.readiness?.mil===false&&report.readiness.partial!==true?false:null;
  const complete=modes.every(modeVerified)&&mil!==null;
  return {codes:observed,mil,complete,state:!report?'empty':observed.length||mil===true?'attention':complete?'verified':'incomplete'};
 }
 function createInspectionReader(store,apply,{alerts=false}={}){
  let generation=0;
  const invalidate=()=>{generation++;apply({vehicleId:null,report:null,alerts:[]})};
  async function refresh(){
   const ticket=++generation;
   let snapshot={vehicleId:null,report:null,alerts:[]};
   try{
    const vehicleId=await store.current();
    if(ticket!==generation)return;
    if(typeof vehicleId!=='string'||!vehicleId)throw Error('vehicle-required');
    const noticesTask=alerts&&typeof store.listAlerts==='function'?Promise.resolve().then(()=>store.listAlerts(vehicleId)).catch(()=>[]):[];
    const [reports,notices]=await Promise.all([store.listInspections(vehicleId),noticesTask]);
    if(ticket!==generation)return;
    if(await store.current()!==vehicleId)return;
    snapshot={vehicleId,report:Array.isArray(reports)?reports[0]||null:null,alerts:Array.isArray(notices)?notices:[]};
   }catch{/* No verified per-vehicle history is available. */}
   if(ticket===generation)apply(snapshot);
  }
  return {refresh,invalidate,cancel(){generation++}};
 }
 const voltageMaxAgeMs=5000;
 function verifiedLiveVoltage(event,vehicleId,now=Date.now()){
  if(!vehicleId||event?.vehicleId!==vehicleId||event.connected!==true||event.live!==true||!Array.isArray(event.rows))return null;
  const row=event.rows.find(r=>r?.pid==='42');
  const reading=row?.reading;
  return reading?.pid==='42'&&reading.unit==='V'&&reading.source==='obd-mode01-response'&&Number.isFinite(reading.value)&&reading.value>=0&&reading.value<=65.535&&Number.isFinite(row.timestamp)&&row.timestamp<=now&&now-row.timestamp<=voltageMaxAgeMs?{value:reading.value,at:row.timestamp}:null;
 }
 async function changeInspection(vehicleId,mutate){
  const result=await historyTransaction(vehicleId,mutate);
  if(typeof root.CustomEvent==='function')root.dispatchEvent?.(new root.CustomEvent('tabloh-obd-inspection-changed',{detail:{vehicleId}}));
  return result;
 }
 async function saveInspection(vehicleId,report){
  const safe=normalizeInspection(report);if(!safe)throw Error('inspection-unavailable');
  return changeInspection(vehicleId,rows=>[safe,...rows.filter(x=>x.id!==safe.id)].sort((a,b)=>b.at-a.at));
 }
 const listInspections=vehicleId=>historyTransaction(vehicleId);
 const deleteInspection=(vehicleId,id)=>changeInspection(vehicleId,rows=>rows.filter(x=>x.id!==id));
 function mergeInspections(current,incoming){
  const kept=historyRows(current),seen=new Set(kept.map(r=>r.id));
  return [...kept,...historyRows(incoming).filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true})].sort((a,b)=>b.at-a.at).slice(0,MAX_INSPECTIONS);
 }
 function inspectionsBackup(vehicleId,reports){
  if(typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96)throw Error('vehicle-required');
  return {format:'3al-tabloh-obd-reports',version:1,vehicleId,reports:historyRows(reports)};
 }
 function verifyInspectionBackup(payload,vehicleId){
  if(payload?.format!=='3al-tabloh-obd-reports'||payload.version!==1||payload.vehicleId!==vehicleId||
     !Array.isArray(payload.reports)||payload.reports.length>MAX_INSPECTIONS||!payload.reports.length)throw Error('invalid-or-other-vehicle-backup');
  const rows=historyRows(payload.reports);
  if(rows.length!==payload.reports.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('invalid-or-other-vehicle-backup');
  return rows;
 }
 const restoreInspections=(vehicleId,payload)=>historyTransaction(vehicleId,rows=>mergeInspections(rows,verifyInspectionBackup(payload,vehicleId)),true);
 async function coverageTransaction(vehicleId,value){
  if(typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96)throw Error('vehicle-required');
  const safe=value===undefined?null:normalizeCoverage(value);
  if(value!==undefined&&!safe)throw Error('invalid-coverage');
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],safe?'readwrite':'readonly'),settings=tx.objectStore('settings'),key='obdCoverage:'+vehicleId;
   const car=tx.objectStore('vehicles').get(vehicleId),read=settings.get(key);let rows=[],failure;
   read.onsuccess=()=>{
    if(!car.result){failure=Error('vehicle-missing');tx.abort();return}
    rows=(Array.isArray(read.result?.value)?read.result.value:[]).slice(0,8).map(normalizeCoverage).filter(Boolean);
    if(safe){safe.at=safe.at||Date.now();rows=[safe,...rows.filter(x=>x.transport!==safe.transport||x.adapterKey!==safe.adapterKey)].sort((a,b)=>b.at-a.at).slice(0,8);
     settings.put({id:key,value:rows,updatedAt:new Date().toISOString()});}
   };
   tx.oncomplete=()=>resolve(rows);tx.onabort=()=>reject(failure||tx.error||Error('coverage-transaction-aborted'));
  })}finally{db.close()}
 }
 async function adapterFingerprint(kind,opts){
  if(!TRANSPORTS.includes(kind)||!opts||!root.crypto?.subtle||!root.localStorage)return null;
  const identifier=kind==='wifi'?String(opts.host||'')+':'+String(opts.port||''):String(opts.id||'').toLowerCase();
  if(!identifier||identifier.length>80)return null;
  const saltKey='3al-tabloh:obd-local-profile:v1',toHex=bytes=>[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
  let salt=root.localStorage.getItem(saltKey);
  if(!/^[a-f0-9]{32}$/.test(salt||'')){salt=toHex(root.crypto.getRandomValues(new Uint8Array(16)));root.localStorage.setItem(saltKey,salt)}
  return toHex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+'|'+kind+'|'+identifier))));
 }
 const saveCoverage=(vehicleId,snapshot)=>coverageTransaction(vehicleId,snapshot);
 const listCoverage=vehicleId=>coverageTransaction(vehicleId);

 // User-saved telemetry stays in a private local store, outside Garage sync/backup.
 // Technical alerts the app actually raised, kept per vehicle next to the rest of
 // the OBD records. Nothing is inferred here; only what was already shown.
 const ALERT_KEY='obdAlertLog:',MAX_ALERTS=50,ALERT_TYPES=['mil','new-codes','disconnect','threshold'],ALERT_SEVERITIES=['warning','notice','info'];
 function normalizeAlert(value){
  if(!value||typeof value!=='object')return null;
  const id=typeof value.id==='string'&&/^[a-z-]+:\d{10,16}$/.test(value.id)?value.id:null;
  const at=Number.isSafeInteger(value.at)&&value.at>0&&value.at<=8640000000000000?value.at:null;
  const type=ALERT_TYPES.includes(value.type)?value.type:null;
  const severity=ALERT_SEVERITIES.includes(value.severity)?value.severity:null;
  const source=typeof value.source==='string'&&/^[a-z]{2,24}$/.test(value.source)?value.source:null;
  const codes=Array.isArray(value.codes)?[...new Set(value.codes.slice(0,32).filter(code=>typeof code==='string'&&DTC.test(code)))].sort():[];
  if(!id||!at||!type||!severity||!source)return null;
  return {id,at,type,severity,source,codes};
 }
 const alertRows=value=>Array.isArray(value)?value.slice(0,MAX_ALERTS).map(normalizeAlert).filter(Boolean).sort((a,b)=>b.at-a.at):[];
 async function alertTransaction(vehicleId,mutate){
  if(typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96)throw Error('vehicle-required');
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],mutate?'readwrite':'readonly'),settings=tx.objectStore('settings'),key=ALERT_KEY+vehicleId;
   const car=tx.objectStore('vehicles').get(vehicleId),read=settings.get(key);let rows=[],failure=null;
   read.onsuccess=()=>{
    if(!car.result){failure=Error('vehicle-missing');tx.abort();return}
    rows=alertRows(read.result?.value);
    if(!mutate)return;
    const next=alertRows(mutate(rows)).slice(0,MAX_ALERTS);
    if(next.length)settings.put({id:key,value:next,updatedAt:new Date().toISOString()});
    else settings.delete(key);
    rows=next;
   };
   tx.oncomplete=()=>resolve(rows);tx.onabort=()=>reject(failure||tx.error||Error('alert-transaction-aborted'));
  })}finally{db.close()}
 }
 async function saveAlert(vehicleId,alert){
  const safe=normalizeAlert(alert);if(!safe)throw Error('invalid-alert');
  return alertTransaction(vehicleId,rows=>[safe,...rows.filter(row=>row.id!==safe.id)].sort((a,b)=>b.at-a.at));
 }
 const listAlerts=vehicleId=>alertTransaction(vehicleId);
 const clearAlerts=vehicleId=>alertTransaction(vehicleId,()=>[]);

 const liveLimits=Object.freeze({perVehicle:5,total:25,samples:1000});
 const liveTime=a=>Number.isSafeInteger(a)&&a>=0&&a<=8640000000000000;
 const liveVehicle=value=>typeof value==='string'&&value.length>0&&value.length<=96;
 const pidCatalog=()=>root.TablohObdReadOnly?.PIDS||(typeof module==='object'&&module.exports?require('../diagnostics/obd-pid-core.js').PIDS:null);
 function normalizeLiveCapture(value){
  const catalog=pidCatalog();
  if(!catalog||!liveTime(value?.startedAt)||!Array.isArray(value?.rows)||!value.rows.length||value.rows.length>liveLimits.samples)return null;
  const rows=[],last=new Map();
  for(const row of value.rows){
   const spec=typeof row?.pid==='string'&&Object.hasOwn(catalog,row.pid)?catalog[row.pid]:null;
   if(!spec||!liveTime(row.at)||row.at<value.startedAt||row.at<=(last.get(row.pid)??-1)||!Number.isFinite(row.value)||Math.abs(row.value)>100000||row.unit!==spec.unit)return null;
   rows.push({at:row.at,pid:row.pid,value:row.value,unit:row.unit});last.set(row.pid,row.at);
  }
  return {startedAt:value.startedAt,rows};
 }
 function liveCaptureCsv(input){
  const record=normalizeLiveCapture(input);
  if(!record)throw Error('invalid-live-capture');
  return '\uFEFFtime_utc,pid,value,unit\r\n'+record.rows.map(row=>[new Date(row.at).toISOString(),row.pid,String(row.value),row.unit].join(',')).join('\r\n')+'\r\n';
 }
 function openLiveCaptureDb(){
  return new Promise((resolve,reject)=>{
   if(!root.indexedDB){reject(Error('capture-storage-unavailable'));return}
   const req=root.indexedDB.open('3al-tabloh-obd-live-local',1);let blocked=false;
   req.onupgradeneeded=()=>req.result.createObjectStore('captures',{keyPath:['vehicleId','startedAt']}).createIndex('byVehicle','vehicleId');
   req.onsuccess=()=>{if(blocked){req.result.close();return}resolve(req.result)};
   req.onerror=()=>reject(req.error||Error('capture-storage-unavailable'));
   req.onblocked=()=>{blocked=true;reject(Error('capture-storage-unavailable'))};
  });
 }
 async function liveCaptureTransaction(vehicleId,mode,operation,allowed=()=>true){
  if(!liveVehicle(vehicleId)||!allowed()||await current()!==vehicleId)throw Error('active-vehicle-changed');
  const db=await openLiveCaptureDb();
  try{
   if(!allowed()||await current()!==vehicleId||!allowed())throw Error('active-vehicle-changed');
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('captures',mode);let output=null,failure=null;
    tx.oncomplete=()=>resolve(output);
    tx.onabort=()=>reject(failure||tx.error||Error('capture-storage-unavailable'));
    operation(tx.objectStore('captures'),next=>{output=next},reason=>{failure=Error(reason);tx.abort()},allowed);
   });
  }finally{db.close()}
 }
 async function saveLiveCapture(vehicleId,input,allowed){
  const capture=normalizeLiveCapture(input);if(!capture)throw Error('invalid-live-capture');
  return liveCaptureTransaction(vehicleId,'readwrite',(set,result,abort,valid)=>{
   const existing=set.get([vehicleId,capture.startedAt]),local=set.index('byVehicle').count(vehicleId),all=set.count();
   all.onsuccess=()=>{
    if(!valid()){abort('active-vehicle-changed');return}
    if(existing.result){result(false);return}
    if(local.result>=liveLimits.perVehicle||all.result>=liveLimits.total){abort('capture-storage-full');return}
    set.add({vehicleId,...capture});result(true);
   };
  },allowed);
 }
 function listLiveCaptures(vehicleId,allowed){
  return liveCaptureTransaction(vehicleId,'readonly',(set,result)=>{
   const req=set.index('byVehicle').getAll(vehicleId,liveLimits.perVehicle);
   req.onsuccess=()=>result(req.result.map(normalizeLiveCapture).filter(Boolean).map(r=>({startedAt:r.startedAt,count:r.rows.length})).sort((a,b)=>b.startedAt-a.startedAt));
  },allowed);
 }
 function loadLiveCapture(vehicleId,startedAt,allowed){
  if(!liveTime(startedAt))return Promise.reject(Error('invalid-live-capture'));
  return liveCaptureTransaction(vehicleId,'readonly',(set,result)=>{
   const req=set.get([vehicleId,startedAt]);req.onsuccess=()=>result(normalizeLiveCapture(req.result));
  },allowed);
 }
 function deleteLiveCapture(vehicleId,startedAt,allowed){
  if(!liveTime(startedAt))return Promise.reject(Error('invalid-live-capture'));
  return liveCaptureTransaction(vehicleId,'readwrite',(set,result,abort,valid)=>{
   if(!valid()){abort('active-vehicle-changed');return}
   const req=set.delete([vehicleId,startedAt]);req.onsuccess=()=>result(true);
  },allowed);
 }
 // Read existing adapter bindings from one consistent, read-only Garage transaction.
 async function adapterBindings(){
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],'readonly'),cars=tx.objectStore('vehicles').getAll(undefined,1001),settings=tx.objectStore('settings');
   const rows=[];let failure=null;
   cars.onsuccess=()=>{
    if(cars.result.length>1000){failure=Error('too-many-vehicles');tx.abort();return}
    for(const car of cars.result){
     if(typeof car?.id!=='string'||!car.id)continue;
     const req=settings.get('obdAdapter:'+car.id);
     req.onsuccess=()=>{const p=req.result?.value;if(['classic','ble'].includes(p?.kind)&&typeof p.id==='string')rows.push({vehicleId:car.id,adapter:{kind:p.kind,id:p.id}})};
    }
   };
   tx.oncomplete=()=>resolve(rows);tx.onabort=()=>reject(failure||tx.error||Error('adapter-bindings-unavailable'));
  })}finally{db.close()}
 }
 const api=Object.freeze({summarizeInspection,createInspectionReader,verifiedLiveVoltage,voltageMaxAgeMs,current,read,write,adapterBindings,normalizeInspection,normalizeDtcEvidence,normalizeFreezeEvidence,freezeFrameNotices,diagnosticCodeLines,compareInspections,saveInspection,listInspections,deleteInspection,normalizeCoverage,saveCoverage,listCoverage,mergeInspections,inspectionsBackup,verifyInspectionBackup,restoreInspections,adapterFingerprint,normalizeAlert,saveAlert,listAlerts,clearAlerts,normalizeLiveCapture,liveCaptureCsv,saveLiveCapture,listLiveCaptures,loadLiveCapture,deleteLiveCapture});
 root.TablohObdProfiles=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
