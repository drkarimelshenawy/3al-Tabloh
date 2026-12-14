/* All promises resolve on transaction completion, never on request success. */
globalThis.createTablohDataServices=({database,stores,uid,now})=>{
 const complete=tx=>new Promise((r,j)=>{tx.addEventListener('complete',()=>r());tx.addEventListener('abort',()=>j(tx.failure||tx.error||Error('transaction-aborted')));tx.addEventListener('error',()=>{})}),fail=(tx,msg)=>{tx.failure=Error(msg);tx.abort()},guard=(tx,id,then)=>{tx.objectStore('vehicles').get(id).onsuccess=e=>{if(!e.target.result)return fail(tx,'vehicle-missing');then(e.target.result)}};
 // One-way data retirement for the user-removed road observations module. No operational module is retained.
 const isRetiredSetting=id=>typeof id==='string'&&id.startsWith('roadReportJournal:');
 const obdLocalPrefix=id=>typeof id==='string'&&['obdInspection:','obdCoverage:'].find(prefix=>id.startsWith(prefix));
 const isInspection=id=>Boolean(obdLocalPrefix(id));
 const isParkingSetting=id=>id==='parkingLogV1';
 const isOfflineRoadSetting=id=>typeof id==='string'&&id.startsWith('offlineRoads:');
 const isLocalSetting=id=>isParkingSetting(id)||isOfflineRoadSetting(id)||isInspection(id)||(typeof id==='string'&&id.startsWith('chatReceipt:'));
 async function purgeRetiredSettings(){const tx=database().transaction('settings','readwrite'),done=complete(tx),req=tx.objectStore('settings').openCursor();
  req.onsuccess=e=>{const c=e.target.result;if(!c)return;if(isRetiredSetting(c.key))c.delete();c.continue()};
  await done;
 }
 const odometerStores=Object.freeze(stores.filter(n=>n!=='settings'));
 // Same-version stores from an older incomplete upgrade can lack the index.
 // Keep reads inside the existing transaction and only retain rows for this vehicle.
 function rowsForVehicle(store,id,done){
  if(store.indexNames.contains('vehicleId')){
   store.index('vehicleId').getAll(id).onsuccess=e=>done(e.target.result);
   return;
  }
  const rows=[];
  store.openCursor().onsuccess=e=>{
   const cursor=e.target.result;if(!cursor){done(rows);return;}
   if(cursor.value?.vehicleId===id)rows.push(cursor.value);
   cursor.continue();
  };
 }
 function odometerRows(tx,id,then){let sets={},names=odometerStores.filter(n=>n!=='vehicles'),pending=names.length;
  for(const name of names)rowsForVehicle(tx.objectStore(name),id,rows=>{sets[name]=rows;if(!--pending)then(sets)});
 }
 function recordOdometer(tx,id,reading,source,time,fields=null){guard(tx,id,vehicle=>{if(!Number.isSafeInteger(reading)||reading<0||reading>9999999||(source==='manual'&&reading<=Number(vehicle.currentOdometer)))return fail(tx,'invalid-odometer');odometerRows(tx,id,sets=>{try{let points=TablohCore.odometerPoints(sets,id),t=Date.parse(time);if(!TablohCore.validDate(time)||!Number.isFinite(t))throw Error('inconsistent-odometer');let latest=Math.max(-Infinity,...points.filter(p=>p.time!==null).map(p=>p.time)),current=t>=latest?Math.max(Number(vehicle.currentOdometer),reading):Number(vehicle.currentOdometer);TablohCore.validateOdometerTimeline({...vehicle,currentOdometer:current},[...points,{time:t,value:reading}]);tx.objectStore('odometerReadings').add({id:uid(),vehicleId:id,reading,recordedAt:time,source,createdAt:time});if(fields||current!==Number(vehicle.currentOdometer))tx.objectStore('vehicles').put({...vehicle,...fields,currentOdometer:current,updatedAt:time})}catch(error){fail(tx,error.message)}})})}
 const hasOdometer=row=>row.odometer!==null&&row.odometer!==undefined&&row.odometer!=='';
 function odometerWrite(tx,name,row,then){guard(tx,row.vehicleId,v=>odometerRows(tx,row.vehicleId,sets=>{try{sets[name]=sets[name].filter(x=>x.id!==row.id).concat(row);TablohCore.validateOdometerTimeline(v,TablohCore.odometerPoints(sets,row.vehicleId));then()}catch(error){fail(tx,error.message)}}))}
 async function put(name,row){TablohCore.validateRow(name,row);let check=!['vehicles','settings'].includes(name)&&hasOdometer(row),names=check?odometerStores:['vehicles','settings'].includes(name)?[name]:[name,'vehicles'],tx=database().transaction(names,'readwrite'),done=complete(tx);if(names.length===1){if(name==='vehicles'){tx.objectStore(name).get(row.id).onsuccess=e=>{let old=e.target.result;if(!old)return fail(tx,'vehicle-missing');if(Number(row.currentOdometer)<Number(old.currentOdometer))return fail(tx,'odometer-decreased');tx.objectStore(name).put(row)}}else tx.objectStore(name).put(row)}else if(check)odometerWrite(tx,name,row,()=>tx.objectStore(name).put(row));else guard(tx,row.vehicleId,()=>tx.objectStore(name).put(row));await done;return row.id}
 async function list(name,id){let tx=database().transaction(name),s=tx.objectStore(name),done=complete(tx),r=s.indexNames.contains('vehicleId')?s.index('vehicleId').getAll(id):s.getAll();let values=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});await done;return values.filter(x=>x.vehicleId===id).sort((a,b)=>String(b.recordedAt||b.createdAt||'').localeCompare(String(a.recordedAt||a.createdAt||'')))}
 async function snapshot(){
  const tx=database().transaction(stores),done=complete(tx),out={};
  try{
   await Promise.all(stores.map(name=>new Promise((resolve,reject)=>{
    if(name==='settings'){
     out.settings=[];const request=tx.objectStore(name).openCursor();
     request.onsuccess=event=>{const cursor=event.target.result;if(!cursor){resolve();return}if(!isRetiredSetting(cursor.key)&&!isLocalSetting(cursor.key))out.settings.push(cursor.value);cursor.continue()};request.onerror=()=>reject(request.error);
    }else{const request=tx.objectStore(name).getAll();request.onsuccess=()=>{out[name]=request.result;resolve()};request.onerror=()=>reject(request.error)}
   })));
   await done;return out;
  }catch(error){await done.catch(()=>{});throw error}
 }

 async function vehicleRows(id,names){let tx=database().transaction(names),done=complete(tx),out={};await Promise.all(names.map(name=>new Promise((r,j)=>{let st=tx.objectStore(name),q=st.indexNames.contains('vehicleId')?st.index('vehicleId').getAll(id):st.getAll();q.onsuccess=()=>{out[name]=q.result.filter(x=>x.vehicleId===id).sort((a,b)=>String(b.recordedAt||b.createdAt||'').localeCompare(String(a.recordedAt||a.createdAt||'')));r()};q.onerror=()=>j(q.error)})));await done;return names.map(name=>out[name])}
 async function active(id){if(globalThis.TablohTripSession)await globalThis.TablohTripSession.assertVehicle(id);if(globalThis.TablohActiveVehicle)await globalThis.TablohActiveVehicle.assertConnection(database(),id);let tx=database().transaction(['vehicles','settings'],'readwrite'),done=complete(tx);tx.objectStore('vehicles').getAll().onsuccess=e=>{if(!e.target.result.some(v=>v.id===id))return fail(tx,'vehicle-missing');for(let v of e.target.result)tx.objectStore('vehicles').put({...v,status:v.id===id?'active':'inactive'});tx.objectStore('settings').put({id:'activeVehicleId',value:id,updatedAt:now()})};await done;globalThis.TablohActiveVehicle?.publish(id)}
 async function document(row,previousId=null,expected=null){TablohCore.validateRow('documents',row);let check=hasOdometer(row),tx=database().transaction(check?odometerStores:['documents','vehicles'],'readwrite'),done=complete(tx),s=tx.objectStore('documents'),write=()=>{s.get(previousId||row.id).onsuccess=e=>{let old=e.target.result;if(previousId){if(!old||old.vehicleId!==row.vehicleId||!TablohCore.isCurrentDocument(old))return fail(tx,'document-already-renewed');let group=old.renewalGroupId||old.id;s.put({...old,status:'previous',superseded:true,renewedAt:now(),renewedBy:row.id,renewalGroupId:group});s.add({...row,status:'current',superseded:false,renewalGroupId:group,previousDocumentId:old.id})}else{if(expected&&(!old||old.updatedAt!==expected.updatedAt||old.recordedAt!==expected.recordedAt))return fail(tx,'stale-document');if(old&&!TablohCore.isCurrentDocument(old))return fail(tx,'document-already-renewed');s.put(row)}}};if(check)odometerWrite(tx,'documents',row,write);else guard(tx,row.vehicleId,write);await done;return row}
 async function deleteVehicle(id){if(globalThis.TablohActiveVehicle)await globalThis.TablohActiveVehicle.assertConnection(database(),'__delete__');if(globalThis.TablohTripSession){const trip=await globalThis.TablohTripSession.status();if(trip.error)throw Error(trip.error);if(['running','paused'].includes(trip.phase)&&trip.vehicleId===id)throw Error('active-trip-vehicle-locked');}let tx=database().transaction(stores,'readwrite'),done=complete(tx),left=[],vs=tx.objectStore('vehicles'),ss=tx.objectStore('settings');vs.getAll().onsuccess=e=>{left=e.target.result.filter(v=>v.id!==id);ss.get('activeVehicleId').onsuccess=e=>{let chosen=left.find(v=>v.id===e.target.result?.value)||left.find(v=>v.status==='active')||left[0];for(let v of left)vs.put({...v,status:v.id===chosen?.id?'active':'inactive'});if(chosen)ss.put({id:'activeVehicleId',value:chosen.id,updatedAt:now()});else ss.delete('activeVehicleId')}};vs.delete(id);for(let name of stores.filter(n=>!['vehicles','settings'].includes(n))){let s=tx.objectStore(name);s.openCursor().onsuccess=e=>{let c=e.target.result;if(!c)return;if(c.value.vehicleId===id)c.delete();c.continue()}}ss.openCursor().onsuccess=e=>{let c=e.target.result;if(!c)return;if(['notificationRead:','webNotificationSent:','smartMaintenance:','tripJournal:','obdInspection:','obdCoverage:'].some(p=>c.key===p+id))c.delete();else if(c.key==='notificationSnooze'){let map={...c.value.value};for(let key of Object.keys(map))if(map[key]?.vehicleId===id)delete map[key];c.update({...c.value,value:map})}c.continue()};await done;return left}
 async function removeAttachment(x){let tx=database().transaction([x.storeName,'vehicles'],'readwrite'),done=complete(tx),s=tx.objectStore(x.storeName);s.get(x.rowId).onsuccess=e=>{let row=e.target.result;if(!row)return;guard(tx,row.vehicleId,()=>{if(x.legacy){if(row.receiptData===x.data)row.receiptData=null}else{let i=(row.attachments||[]).findIndex(a=>x.attachmentId?a.id===x.attachmentId:a.data===x.data&&(a.name||x.kind)===x.name);if(i<0)return;row.attachments.splice(i,1);if(row.receiptData===x.data)row.receiptData=null}row.updatedAt=now();s.put(row)})};await done}
 async function restore(clean,linkedGoogle,version,expected=null){if(globalThis.TablohTripSession)await globalThis.TablohTripSession.assertIdle();if(globalThis.TablohActiveVehicle)await globalThis.TablohActiveVehicle.assertConnection(database(),'__restore__');for(const name of stores)if(!Array.isArray(clean?.[name]))throw Error('missing-store-'+name);clean={...clean,vehicles:clean.vehicles.map(v=>({...v})),settings:clean.settings.map(v=>({...v}))};let tx=database().transaction(stores,'readwrite'),done=complete(tx);clean.settings=clean.settings.filter(x=>!isRetiredSetting(x.id)&&!isLocalSetting(x.id)&&!['googleProfile','lastDriveBackup','lastDriveRestore','lastDriveSyncV1','uiIntroVersion','activeVehicleId'].includes(x.id));let first=clean.vehicles.find(v=>v.status==='active')||clean.vehicles[0];clean.vehicles=clean.vehicles.map(v=>({...v,status:v.id===first?.id?'active':'inactive'}));if(first)clean.settings.push({id:'activeVehicleId',value:first.id});if(linkedGoogle)clean.settings.push({id:'googleProfile',value:linkedGoogle});let lp=clean.settings.find(x=>x.id==='localProfile');if(linkedGoogle||!lp){clean.settings=clean.settings.filter(x=>x.id!=='localProfile');clean.settings.push({id:'localProfile',value:linkedGoogle?{name:linkedGoogle.name||linkedGoogle.email,mode:'google'}:{name:'Local user',mode:'local',restored:true}})}clean.settings.push({id:'uiIntroVersion',value:version});const write=()=>{
   const settings=tx.objectStore('settings'),ids=new Set(clean.vehicles.map(v=>v.id));
   // These device-owned records are not in a backup. Leave them in place, without rewriting downloaded map data.
   const cursor=settings.openCursor();
   cursor.onsuccess=e=>{
    const entry=e.target.result;
    if(entry){
     const key=entry.key,keep=isParkingSetting(key)||isOfflineRoadSetting(key)||(isInspection(key)&&ids.has(key.slice(obdLocalPrefix(key).length)));
     if(!keep)entry.delete();
     entry.continue();return;
    }
    for(const name of stores)if(name!=='settings'){const store=tx.objectStore(name);store.clear();for(const row of clean[name])store.put(row)}
    for(const row of clean.settings)settings.put(row);
   };
  };if(expected){let actual={},left=stores.length;for(const name of stores){let req=tx.objectStore(name).getAll();req.onsuccess=()=>{actual[name]=name==='settings'?req.result.filter(r=>!isRetiredSetting(r.id)&&!isLocalSetting(r.id)):req.result;if(--left===0){try{if(!TablohDriveSession.sameSnapshot(actual,expected,stores))return fail(tx,'restore-local-data-changed');write()}catch(e){fail(tx,e.message||'restore-guard-failed')}}}}}else write();await done}
 async function commitDriveSync(clean,expected,state){
  if(globalThis.TablohTripSession)await globalThis.TablohTripSession.assertIdle();
  if(globalThis.TablohActiveVehicle)await globalThis.TablohActiveVehicle.assertConnection(database(),'__restore__');
  if(!state||typeof state.owner!=='string'||typeof state.headId!=='string')throw Error('sync-invalid-state');
  const tx=database().transaction(stores,'readwrite'),done=complete(tx),actual={};let left=stores.length;
  for(const name of stores){
   const req=tx.objectStore(name).getAll();req.onsuccess=()=>{
    actual[name]=name==='settings'?req.result.filter(r=>!isRetiredSetting(r.id)&&!isLocalSetting(r.id)):req.result;
    if(--left)return;
    try{
     if(!TablohDriveSession.sameSnapshot(actual,expected,stores))return fail(tx,'restore-local-data-changed');
     if(actual.settings.find(r=>r.id==='googleProfile')?.value?.sub!==state.owner)return fail(tx,'drive-account-changed');
     for(const name of stores.filter(n=>n!=='settings')){const s=tx.objectStore(name);s.clear();for(const row of clean[name])s.put(row)}
     const ss=tx.objectStore('settings');
     const ids=new Set(clean.vehicles.map(v=>v.id));
     ss.openCursor().onsuccess=e=>{const c=e.target.result;if(!c)return;if(isInspection(c.key)&&!ids.has(c.key.slice(obdLocalPrefix(c.key).length)))c.delete();c.continue()};
     for(const row of actual.settings)if(TablohDriveSync.portable(row.id)||row.id==='activeVehicleId')ss.delete(row.id);
     for(const row of clean.settings)if(!isInspection(row.id)&&(TablohDriveSync.portable(row.id)||row.id==='activeVehicleId'))ss.put(row);
     ss.put({id:'lastDriveSyncV1',value:state,updatedAt:now()});
    }catch(e){fail(tx,e.message||'sync-commit-failed')}
   }
  }
  await done;
  const active=clean.settings.find(r=>r.id==='activeVehicleId')?.value;
  if(active)globalThis.TablohActiveVehicle?.publish(active);
 }
 async function expense(row,expected,remove=false){if(!remove)TablohCore.validateRow('expenseEntries',row);let check=!remove&&hasOdometer(row),tx=database().transaction(check?odometerStores:['expenseEntries','vehicles'],'readwrite'),done=complete(tx),s=tx.objectStore('expenseEntries');guard(tx,row.vehicleId,()=>{s.get(row.id).onsuccess=e=>{let old=e.target.result;if(!old||old.vehicleId!==row.vehicleId||old.auto||['fuel','maintenance'].includes(old.source))return fail(tx,'linked-expense');if(JSON.stringify(old)!==JSON.stringify(expected))return fail(tx,'stale-expense');if(remove)s.delete(row.id);else if(check)odometerWrite(tx,'expenseEntries',row,()=>s.put(row));else s.put(row)}});await done}
 async function editOdometer(row,expected){TablohCore.validateRow('odometerReadings',row);let tx=database().transaction(odometerStores,'readwrite'),done=complete(tx);guard(tx,row.vehicleId,v=>odometerRows(tx,row.vehicleId,sets=>{let readings=sets.odometerReadings,old=readings.find(x=>x.id===row.id);if(!old||JSON.stringify(old)!==JSON.stringify(expected))return fail(tx,'stale-odometer');try{let anchors=TablohCore.odometerPoints(Object.fromEntries(Object.entries(sets).filter(([name])=>name!=='odometerReadings')),row.vehicleId);if(anchors.some(p=>p.time===Date.parse(old.recordedAt)&&p.value===Number(old.reading))||!['manual','vehicle_create','vehicle_edit'].includes(old.source))return fail(tx,'linked-odometer');sets.odometerReadings=readings.filter(x=>x.id!==row.id);let points=TablohCore.odometerPoints(sets,row.vehicleId),wasLatest=Number(old.reading)===Number(v.currentOdometer)&&points.every(p=>p.time===null||p.time<=Date.parse(old.recordedAt)),current=wasLatest?Math.max(Number(row.reading),...points.map(p=>p.value)):Number(v.currentOdometer);sets.odometerReadings.push(row);TablohCore.validateOdometerTimeline({...v,currentOdometer:current},TablohCore.odometerPoints(sets,row.vehicleId));tx.objectStore('odometerReadings').put(row);if(current!==Number(v.currentOdometer))tx.objectStore('vehicles').put({...v,currentOdometer:current,updatedAt:now()})}catch(error){fail(tx,error.message)}}));await done}
 async function deleteDocument(id,vehicleId){let tx=database().transaction(['documents','vehicles','settings'],'readwrite'),done=complete(tx),s=tx.objectStore('documents');guard(tx,vehicleId,()=>{s.get(id).onsuccess=e=>{let old=e.target.result;if(!old||old.vehicleId!==vehicleId)return fail(tx,'document-missing');s.delete(id);rowsForVehicle(s,vehicleId,rows=>{for(let d of rows){let changed=false;if(d.previousDocumentId===id){delete d.previousDocumentId;changed=true}if(d.renewedBy===id){delete d.renewedBy;d.status='previous';d.superseded=true;changed=true}if(changed)s.put(d)}});let ss=tx.objectStore('settings');for(let key of ['notificationRead:'+vehicleId,'webNotificationSent:'+vehicleId,'notificationSnooze'])ss.get(key).onsuccess=e=>{let r=e.target.result;if(r&&r.value&&Object.prototype.hasOwnProperty.call(r.value,'doc:'+id)){let map={...r.value};delete map['doc:'+id];ss.put({...r,value:map})}}}});await done}
 function applyChatExpense(row,intentId){
 if(!/^[A-Za-z0-9_-]{32}$/.test(intentId)||row?.id!=="chat-"+intentId||row.source!=="manual"||row.auto!==false||row.odometer!=null)throw Error("invalid-chat-expense");
 TablohCore.validateRow("expenseEntries",row);
 const tx=database().transaction(["vehicles","expenseEntries","settings"],"readwrite"),done=complete(tx),ss=tx.objectStore("settings"),es=tx.objectStore("expenseEntries"),key="chatReceipt:"+intentId;
 guard(tx,row.vehicleId,()=>{ss.get(key).onsuccess=e=>{const old=e.target.result;if(old){if(old.value?.rowId!==row.id||old.value?.vehicleId!==row.vehicleId)return fail(tx,"chat-receipt-conflict");return;}es.get(row.id).onsuccess=q=>{if(q.target.result)return fail(tx,"chat-row-conflict");es.add(row);ss.add({id:key,value:{rowId:row.id,vehicleId:row.vehicleId},updatedAt:now()});};};});
 return done.then(()=>row.id);
}
 async function applyChatService(item){
  const kind=item?.kind,id=item?.id,vehicleId=item?.vehicleId,odo=item?.odometer,t=item?.createdAt;
  if(!["refuel","repair"].includes(kind)||!/^[A-Za-z0-9_-]{32}$/.test(id||"")||typeof vehicleId!=="string"||!Number.isSafeInteger(odo)||odo<0||odo>9999999||!TablohCore.validDate(t)||Date.parse(t)>Date.now()+30000)throw Error("invalid-chat-service");
  const money=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=9999999.99&&Math.abs(n*100-Math.round(n*100))<1e-5;
  const round=n=>Math.round(n*100)/100,base="chat-"+id,expenseId=base+"-cost";
  let row,expense,name,source;
  if(kind==="refuel"){
   const types={80:"بنزين 80",92:"بنزين 92",95:"بنزين 95",diesel:"سولار",cng:"غاز طبيعي",ev:"كهرباء"};
   const q=item.quantity,p=item.price,code=item.fuelCode;
   if(!Object.hasOwn(types,code)||!Number.isFinite(q)||q<=0||q>100000||!money(p)||(!p&&code!=="ev")||!money(round(q*p))||round(q*p)!==item.amount||(item.amount===0&&!(code==="ev"&&p===0)))throw Error("invalid-chat-fuel");
   const unit=code==="cng"?"m3":code==="ev"?"kWh":"L",type=types[code];
   row={id:base,vehicleId,recordedAt:t,odometer:odo,fuelType:type,entryMode:unit==="L"?"liters":"quantity",...(unit==="L"?{liters:q,pricePerLiter:p}:{quantity:q,quantityUnit:unit,pricePerUnit:p}),total:item.amount,isFull:false,station:"",notes:""};
   name="fuelEntries";source="fuel";expense={id:expenseId,vehicleId,recordedAt:t,category:"وقود",amount:item.amount,odometer:odo,description:type+" • "+q+" "+unit,source,sourceRef:base,auto:true};
  }else{
   if(!money(item.partsCost)||!money(item.laborCost)||!money(item.amount)||round(item.partsCost+item.laborCost)!==item.amount||typeof item.description!=="string"||!item.description.trim()||item.description.length>100)throw Error("invalid-chat-repair");
   row={id:base,visitId:base,vehicleId,recordedAt:t,odometer:odo,type:item.description.trim(),maintenanceKind:"repair",status:"completed",partsCost:item.partsCost,laborCost:item.laborCost,total:item.amount,place:"",notes:"",attachments:[],receiptData:null,recurrenceMode:"none",nextKm:null,nextDueOdometer:null,nextMonths:null,nextDueDate:null};
   name="maintenanceEntries";source="maintenance";expense={id:expenseId,vehicleId,recordedAt:t,category:"صيانة",amount:item.amount,odometer:odo,description:row.type,source,sourceRef:base,auto:true};
  }
  TablohCore.validateRow(name,row);if(item.amount>0)TablohCore.validateRow("expenseEntries",expense);
  const tx=database().transaction([...odometerStores,"settings"],"readwrite"),done=complete(tx),ss=tx.objectStore("settings"),key="chatReceipt:"+id;
  guard(tx,vehicleId,vehicle=>{ss.get(key).onsuccess=e=>{const existing=e.target.result;if(existing){if(existing.value?.rowId!==base||existing.value?.vehicleId!==vehicleId||existing.value?.kind!==kind)return fail(tx,"chat-receipt-conflict");return;}
   if(odo<Number(vehicle.currentOdometer)||(kind==="refuel"&&vehicle.vehicleKind==="scooter_electric"&&item.fuelCode!=="ev"))return fail(tx,"chat-vehicle-conflict");
   const target=tx.objectStore(name);target.get(base).onsuccess=q=>{if(q.target.result)return fail(tx,"chat-row-conflict");target.add(row);if(item.amount>0)tx.objectStore("expenseEntries").add(expense);recordOdometer(tx,vehicleId,odo,source,t);ss.add({id:key,value:{rowId:base,vehicleId,kind},updatedAt:now()});};
  };});await done;return base;
 }
 return Object.freeze({applyChatService,applyChatExpense,complete,fail,guard,purgeRetiredSettings,odometerStores,recordOdometer,put,list,snapshot,vehicleRows,active,document,deleteVehicle,removeAttachment,restore,commitDriveSync,expense,editOdometer,deleteDocument});
};
