/* Parking-only Drive journal. Coordinates stay local unless Drive sync was explicitly enabled. */
(function(root){'use strict';
 const KEY='parkingLogV1',DB='3alTablohDB',SCOPE='https://www.googleapis.com/auth/drive.file';
 const BASE='https://www.googleapis.com/drive/v3/files',UPLOAD='https://www.googleapis.com/upload/drive/v3/files';
 const TAG='tablohParking',MAX=1000,MAX_BODY=4096,DRIVE_ID=/^[A-Za-z0-9_-]{1,120}$/;
 const ID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
 const SUBJECT=/^[A-Za-z0-9_-]{1,255}$/;
 const states=['local','pending','synced'];
 const code=e=>e instanceof Error?e.message:'';
 function cleanNote(value){
  if(value===undefined||value===null)return '';
  if(typeof value!=='string'||value.length>200||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw Error('parking-invalid-note');
  return value.trim();
 }
 function cleanEntry(x){
  const at=typeof x?.parkedAt==='string'?Date.parse(x.parkedAt):NaN;
  if(!ID.test(x?.id||'')||!Number.isFinite(x.latitude)||Math.abs(x.latitude)>90||!Number.isFinite(x.longitude)||Math.abs(x.longitude)>180||
     (x.accuracy!=null&&(!Number.isFinite(x.accuracy)||x.accuracy<0||x.accuracy>10000))||typeof x.vehicleId!=='string'||x.vehicleId.length>150||
     typeof x.vehicleLabel!=='string'||x.vehicleLabel.length>180||!Number.isFinite(at))throw Error('parking-invalid-record');
  const note=cleanNote(x.note);
  return {id:x.id,latitude:x.latitude,longitude:x.longitude,accuracy:x.accuracy??null,vehicleId:x.vehicleId,vehicleLabel:x.vehicleLabel,parkedAt:new Date(at).toISOString(),...(note?{note}:{})};
 }
 const equal=(a,b)=>JSON.stringify(cleanEntry(a))===JSON.stringify(cleanEntry(b));
 const publicRow=x=>({...cleanEntry(x),syncStatus:x.syncStatus});
 const context=profile=>profile&&typeof profile.email==='string'&&profile.email.includes('@')&&profile.email.length<=254&&SUBJECT.test(profile.sub||'')?{subject:profile.sub,email:profile.email}:null;
 const normalize=s=>({version:1,enabledOwner:SUBJECT.test(s?.enabledOwner||'')?s.enabledOwner:null,rows:Array.isArray(s?.rows)?s.rows:[]});
 function createEngine({store,getGrant,fetchImpl,emit=()=>{},online=()=>true,id=()=>root.crypto.randomUUID(),now=()=>new Date().toISOString(),sessionFactory}){
  let active=null,pendingAgain=false,interactiveTicket=false,queuedInteractive=null;
  const notify=(data)=>{try{emit(data)}catch{}};
  const session=sessionFactory({
   getSubject:()=>store((state,profile)=>context(profile)?.subject||null),
   authorize:async owner=>{
    const current=await store((state,profile)=>({ctx:context(profile),enabledOwner:state.enabledOwner}));
    if(current.ctx?.subject!==owner||current.enabledOwner!==owner)throw Error('parking-account');
    return getGrant(current.ctx,interactiveTicket);
   },fetchImpl
  });
  const status=()=>store((state,profile)=>{
   const owner=context(profile)?.subject||null;
   return {enabled:!!owner&&state.enabledOwner===owner,linked:!!owner,pending:state.rows.filter(r=>r.owner===owner&&r.syncStatus==='pending').length};
  });
  const list=({vehicleId}={})=>store((state,profile)=>{
   const owner=context(profile)?.subject||null;
   return state.rows.filter(r=>(!r.owner||r.owner===owner)&&(!vehicleId||r.vehicleId===vehicleId)&&states.includes(r.syncStatus))
    .map(publicRow).sort((a,b)=>b.parkedAt.localeCompare(a.parkedAt)||a.id.localeCompare(b.id));
  });
  async function setEnabled(enabled){
   if(typeof enabled!=='boolean')throw Error('parking-invalid-setting');
   await store((state,profile)=>{
    const owner=context(profile)?.subject||null;
    if(enabled&&!owner)throw Error('parking-link-google');
    state.enabledOwner=enabled?owner:null;
   },true);
   session.reset();
   const state=await status();notify({reason:'settings',...state});return state;
  }
  async function save(value){
   const record=cleanEntry({...value,id:id(),vehicleId:value?.vehicleId??'',vehicleLabel:value?.vehicleLabel??'',parkedAt:value?.parkedAt??now()});
   const row=await store((state,profile)=>{
    if(state.rows.length>=MAX)throw Error('parking-history-limit');
    const owner=context(profile)?.subject||null;
    const entry={...record,owner,driveId:null,syncStatus:owner&&state.enabledOwner===owner?'pending':'local'};
    state.rows.push(entry);return publicRow(entry);
   },true);
   notify({row,status:row.syncStatus,...(row.syncStatus==='pending'&&!online()?{reason:'offline'}:{})});
   if(row.syncStatus==='pending'){if(active)pendingAgain=true;else void sync()}
   return row;
  }
  // Local-only automatic entries are idempotent per finished trip and require
  // the selected Garage vehicle to still match inside the same transaction.
  async function saveAfterTrip(value,tripId,allowed){
   if(!ID.test(tripId||'')||typeof allowed!=='function'||!allowed()||typeof value?.vehicleId!=='string'||!value.vehicleId)throw Error('parking-auto-invalid');
   const record=cleanEntry({...value,id:id(),vehicleLabel:value.vehicleLabel??''});
   const row=await store((state,profile,selected)=>{
    if(!allowed()||selected!==record.vehicleId)throw Error('parking-vehicle-changed');
    const owner=context(profile)?.subject||null;
    const duplicate=state.rows.find(r=>r.autoTripId===tripId&&r.vehicleId===record.vehicleId&&r.owner===owner);
    if(duplicate)return publicRow(duplicate);
    if(state.rows.length>=MAX)throw Error('parking-history-limit');
    const entry={...record,owner,driveId:null,syncStatus:'local',autoTripId:tripId};
    state.rows.push(entry);return publicRow(entry);
   },true,true);
   notify({row,status:'local'});return row;
  }
  // Photos are separate local blobs; they never enter the Drive JSON record.
  function photoScope(parkingId,vehicleId){
   if(!ID.test(parkingId||'')||typeof vehicleId!=='string'||!vehicleId)return Promise.resolve(null);
   return store((state,profile,selected)=>{
    if(selected!==vehicleId)return null;
    const owner=context(profile)?.subject||null;
    const row=state.rows.find(r=>r.id===parkingId&&r.vehicleId===vehicleId&&(!r.owner||r.owner===owner)&&states.includes(r.syncStatus));
    return row?JSON.stringify([owner,vehicleId,parkingId]):null;
   },false,true);
  }
  async function requireActive(owner){
   await store((state,profile)=>{if(state.enabledOwner!==owner||context(profile)?.subject!==owner)throw Error('parking-account')});
  }
  async function request(url,owner,opts={}){
   await requireActive(owner);
   let grant=await session.token();
   if(grant.owner!==owner)throw Error('parking-account');
   const send=async()=>{
    await requireActive(owner);await session.assertOwner(owner,grant.epoch);
    const headers=new Headers(opts.headers||{});headers.set('Authorization','Bearer '+grant.token);
    return fetchImpl(url,{...opts,headers,credentials:'omit',redirect:'error',cache:'no-store',signal:root.AbortSignal?.timeout?.(12000)});
   };
   let r=await send();
   if(r.status===401){
    session.invalidate(grant.token);grant=await session.token();
    if(grant.owner!==owner)throw Error('parking-account');
    r=await send();
   }
   await requireActive(owner);await session.assertOwner(owner,grant.epoch);
   return r;
  }
  const ok=async r=>{if(!r.ok)throw Error('parking-drive-'+r.status);return r};
  async function fetchRecord(file,owner){
   if(file?.ownedByMe!==true||!DRIVE_ID.test(file?.id||'')||!ID.test(file.appProperties?.parkingId||'')||file.appProperties?.[TAG]!=='1'||file.mimeType!=='application/json'||!/^\d+$/.test(file.size||'')||Number(file.size)>MAX_BODY)throw Error('parking-invalid-file');
   const body=await (await ok(await request(BASE+'/'+encodeURIComponent(file.id)+'?alt=media',owner))).text();
   if(body.length>MAX_BODY)throw Error('parking-invalid-file');
   const parsed=JSON.parse(body);
   if(parsed?.format!=='3al-tabloh-parking'||parsed.version!==1)throw Error('parking-invalid-file');
   const entry=cleanEntry(parsed.record);
   if(entry.id!==file.appProperties.parkingId)throw Error('parking-invalid-file');
   return entry;
  }
  async function reserve(row,owner){
   if(DRIVE_ID.test(row.driveId||''))return row.driveId;
   const data=await (await ok(await request(BASE+'/generateIds?count=1&space=drive&type=files',owner))).json();
   if(!Array.isArray(data.ids)||data.ids.length!==1||!DRIVE_ID.test(data.ids[0]))throw Error('parking-drive-id');
   return store((state,profile)=>{
    if(state.enabledOwner!==owner||context(profile)?.subject!==owner)throw Error('parking-account');
    const live=state.rows.find(x=>x.id===row.id&&x.owner===owner);
    if(!live||live.syncStatus!=='pending')return null;
    if(!live.driveId)live.driveId=data.ids[0];
    return live.driveId;
   },true);
  }
  async function push(row,owner){
   const fileId=await reserve(row,owner);
   if(!fileId)return;
   const boundary='tabloh-parking-'+row.id;
   const content=JSON.stringify({format:'3al-tabloh-parking',version:1,record:cleanEntry(row)});
   const meta={id:fileId,name:'3al-Tabloh Parking '+row.id+'.json',mimeType:'application/json',appProperties:{[TAG]:'1',parkingId:row.id}};
   const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+content+'\r\n--'+boundary+'--';
   const fields='id,mimeType,size,ownedByMe,appProperties';
   const r=await request(UPLOAD+'?uploadType=multipart&fields='+fields,owner,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
   let file;
   if(r.status===409){
    file=await (await ok(await request(BASE+'/'+encodeURIComponent(fileId)+'?fields='+fields,owner))).json();
    if(!equal(row,await fetchRecord(file,owner)))throw Error('parking-remote-conflict');
   }else file=await (await ok(r)).json();
   if(file.id!==fileId||file.ownedByMe!==true||file.appProperties?.[TAG]!=='1'||file.appProperties?.parkingId!==row.id)throw Error('parking-unconfirmed-write');
   const updated=await store((state,profile)=>{
    if(state.enabledOwner!==owner||context(profile)?.subject!==owner)throw Error('parking-account');
    const item=state.rows.find(x=>x.id===row.id&&x.owner===owner&&x.driveId===fileId);
    if(!item||!equal(item,row))return null;
    item.syncStatus='synced';return publicRow(item);
   },true);
   if(updated)notify({row:updated,status:'synced'});
  }
  async function pull(owner){
   const files=[],seen=new Set();
   const query=encodeURIComponent("trashed = false and 'me' in owners and appProperties has { key='tablohParking' and value='1' }");
   let cursor='';
   do{
    const page=await (await ok(await request(BASE+'?spaces=drive&pageSize=100&orderBy=createdTime%20desc&fields=nextPageToken,files(id,mimeType,size,ownedByMe,appProperties)&q='+query+(cursor?'&pageToken='+encodeURIComponent(cursor):''),owner))).json();
    if(!Array.isArray(page.files)||page.files.length>100)throw Error('parking-invalid-list');
    files.push(...page.files);cursor=page.nextPageToken||'';
    if(typeof cursor!=='string'||cursor.length>2000||seen.has(cursor)||files.length>MAX||seen.size>=20)throw Error('parking-history-limit');
    seen.add(cursor);
   }while(cursor);
   const known=await store(state=>new Map(state.rows.filter(x=>x.owner===owner&&x.syncStatus==='synced').map(x=>[x.id,x])));
   const missing=files.filter(f=>f?.ownedByMe===true&&f.appProperties?.parkingId&&!known.has(f.appProperties.parkingId));
   for(let i=0;i<missing.length;i+=6){
    const batch=await Promise.allSettled(missing.slice(i,i+6).map(async file=>({entry:await fetchRecord(file,owner),file})));
    const successes=batch.filter(x=>x.status==='fulfilled').map(x=>x.value);
    if(!successes.length)continue;
    const fresh=await store((state,profile)=>{
     if(state.enabledOwner!==owner||context(profile)?.subject!==owner)throw Error('parking-account');
     const inserted=[];
     for(const {entry,file} of successes){
      const existing=state.rows.find(x=>x.id===entry.id&&x.owner===owner);
      // Never overwrite a differing local record or claim it was accepted for another payload.
      if(existing){if(equal(existing,entry)&&existing.syncStatus==='pending'){existing.syncStatus='synced';existing.driveId=file.id;inserted.push(publicRow(existing))}continue}
      if(state.rows.length>=MAX)break;
      const row={...entry,owner,driveId:file.id,syncStatus:'synced'};
      state.rows.push(row);inserted.push(publicRow(row));
     }
     return inserted;
    },true);
    for(const row of fresh)notify({row,status:'synced',reason:'pull'});
   }
  }
  async function run(interactive){
   let owner=null;
   try{
    owner=await store((state,profile)=>{const owner=context(profile)?.subject;return owner&&owner===state.enabledOwner?owner:null});
    if(!owner)return {status:'local',reason:'disabled'};
    if(!online()){notify({status:'pending',reason:'offline'});return {status:'pending',reason:'offline'}}
    interactiveTicket=interactive;
    const grant=await session.token();interactiveTicket=false;
    if(grant.owner!==owner)throw Error('parking-account');
    const queued=await store(state=>state.rows.filter(q=>q.owner===owner&&q.syncStatus==='pending').sort((a,b)=>b.parkedAt.localeCompare(a.parkedAt)));
    let incomplete=false;
    for(const row of queued){try{await push(row,owner)}catch{incomplete=true;await requireActive(owner)}}
    try{await pull(owner)}catch{incomplete=true;await requireActive(owner)}
    if(incomplete){notify({status:'pending',reason:'network'});return {status:'pending',reason:'network'}}
    return {status:'synced'};
   }catch(e){
    const reason=/account/.test(code(e))?'account':/auth|grant|credential/i.test(code(e))?'authorization':'network';
    if(owner)notify({status:'pending',reason});
    return {status:'pending',reason};
   }finally{interactiveTicket=false}
  }
  function sync({interactive=false}={}){
   if(active){
    if(!interactive)return active;
    if(!queuedInteractive){
     queuedInteractive=active.then(()=>{
      queuedInteractive=null;pendingAgain=false;return sync({interactive:true});
     });
    }
    return queuedInteractive;
   }
   active=run(interactive===true).finally(()=>{
    active=null;
    if(pendingAgain&&!queuedInteractive){pendingAgain=false;void sync()}
   });
   return active;
  }
  return Object.freeze({save,saveAfterTrip,list,status,setEnabled,sync,photoScope});
 }
 function idbStore(root){
  function open(){return new Promise((resolve,reject)=>{
   const req=root.indexedDB.open(DB);
   req.onupgradeneeded=()=>req.transaction.abort();
   req.onerror=()=>reject(Error('parking-storage-unavailable'));
   req.onblocked=()=>reject(Error('parking-storage-blocked'));
   req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('settings')){db.close();reject(Error('parking-storage-unavailable'));return}resolve(db)};
  })}
  return async (change,write=false,checkVehicle=false)=>{
   const db=await open();
   try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('settings',write?'readwrite':'readonly'),table=tx.objectStore('settings');
    const stored=table.get(KEY),profile=table.get('googleProfile'),selected=checkVehicle?table.get('activeVehicleId'):null;
    let result;
    (selected||profile).onsuccess=()=>{
     try{const state=normalize(stored.result?.value);result=change(state,profile.result?.value,selected?.result?.value);if(write)table.put({id:KEY,value:state,updatedAt:new Date().toISOString()})}
     catch(e){reject(e);try{tx.abort()}catch{}}
    };
    tx.oncomplete=()=>resolve(result);
    tx.onabort=tx.onerror=()=>reject(tx.error||Error('parking-storage-failed'));
   })}finally{db.close()}
  };
 }
 // Separate local-only database, never part of Garage settings or Drive journal.
 const PHOTO_LIMIT=50,PHOTO_BYTES=256*1024;
 function photoAllowed(blob){return blob?.type==='image/jpeg'&&Number.isSafeInteger(blob.size)&&blob.size>0&&blob.size<=PHOTO_BYTES&&typeof blob.arrayBuffer==='function'}
 async function jpegBlob(blob){
  if(!photoAllowed(blob))return false;
  const bytes=new Uint8Array(await blob.arrayBuffer());
  return bytes.length===blob.size&&bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
 }
 function createPhotoVault({scope,store}){
  async function operate(parkingId,vehicleId,allowed,action,blob){
   if(typeof allowed!=='function'||!allowed())throw Error('parking-photo-unavailable');
   const key=await scope(parkingId,vehicleId);
   if(!key||!allowed())throw Error('parking-photo-unavailable');
   if(action==='put'&&!await jpegBlob(blob))throw Error('parking-photo-invalid');
   if(!allowed()||await scope(parkingId,vehicleId)!==key||!allowed())throw Error('parking-photo-unavailable');
   const result=await store(key,action,blob,allowed);
   if(!allowed()||await scope(parkingId,vehicleId)!==key||!allowed())throw Error('parking-photo-unavailable');
   if(action==='get'&&result&&!await jpegBlob(result))throw Error('parking-photo-invalid');
   if(!allowed())throw Error('parking-photo-unavailable');
   return result;
  }
  return Object.freeze({
   get:(id,vehicle,allowed)=>operate(id,vehicle,allowed,'get'),
   put:(id,vehicle,blob,allowed)=>operate(id,vehicle,allowed,'put',blob),
   remove:(id,vehicle,allowed)=>operate(id,vehicle,allowed,'delete')
  });
 }
 function localPhotoStore(win){
  return async (key,action,blob,allowed)=>{
   if(!win.indexedDB||!allowed())throw Error('parking-photo-unavailable');
   const db=await new Promise((resolve,reject)=>{
    const req=win.indexedDB.open('3al-tabloh-parking-photos-local',1);let blocked=false;
    req.onupgradeneeded=()=>req.result.createObjectStore('photos',{keyPath:'key'});
    req.onblocked=()=>{blocked=true;reject(Error('parking-photo-unavailable'))};
    req.onerror=()=>reject(Error('parking-photo-unavailable'));
    req.onsuccess=()=>{if(blocked)req.result.close();else resolve(req.result)};
   });
   try{
    if(!allowed())throw Error('parking-photo-unavailable');
    return await new Promise((resolve,reject)=>{
     const tx=db.transaction('photos',action==='get'?'readonly':'readwrite'),table=tx.objectStore('photos');let result=null,error=null;
     const abort=reason=>{error=Error(reason);tx.abort()};
     tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(error||tx.error||Error('parking-photo-unavailable'));
     if(action==='get'){const req=table.get(key);req.onsuccess=()=>{if(!allowed())abort('parking-photo-unavailable');else result=req.result?.blob||null}}
     else if(action==='delete'){if(!allowed())abort('parking-photo-unavailable');else table.delete(key)}
     else if(action==='put'){
      const existing=table.getKey(key),count=table.count();
      count.onsuccess=()=>{if(!allowed())abort('parking-photo-unavailable');else if(existing.result===undefined&&count.result>=PHOTO_LIMIT)abort('parking-photo-limit');else table.put({key,blob})};
     }else abort('parking-photo-invalid');
    });
   }finally{db.close()}
  };
 }
 function browserApp(root){
  const channel=typeof root.BroadcastChannel==='function'?new root.BroadcastChannel('tabloh-parking-log-v1'):null;
  const event=detail=>root.dispatchEvent(new root.CustomEvent('tabloh-parking-changed',{detail}));
  const app=createEngine({
   store:idbStore(root),sessionFactory:args=>root.TablohDriveSession.createSession(args),
   online:()=>root.navigator?.onLine!==false,fetchImpl:(...args)=>root.fetch(...args),
   emit:detail=>{event(detail);channel?.postMessage({reason:'external-change'})},
   getGrant:async (owner,interactive)=>{
    if(root.Capacitor?.isNativePlatform?.()){
     const plugin=root.Capacitor?.Plugins?.TablohGoogle;
     if(!plugin?.authorizeDrive)throw Error('parking-authorization-unavailable');
     return plugin.authorizeDrive({email:owner.email,confirm:true,interactive});
    }
    if(!interactive||!root.google?.accounts?.oauth2)throw Error('parking-authorization-required');
    return new Promise((resolve,reject)=>{
     const timer=root.setTimeout(()=>reject(Error('parking-authorization-timeout')),120000);
     const end=(fn,v)=>{root.clearTimeout(timer);fn(v)};
     try{root.google.accounts.oauth2.initTokenClient({client_id:'868625090522-pgdbdolfr6p9gnvjd45tb36smb5t3lvj.apps.googleusercontent.com',scope:'openid '+SCOPE,include_granted_scopes:false,login_hint:owner.subject,callback:r=>r.error?end(reject,Error('parking-authorization-denied')):end(resolve,r),error_callback:()=>end(reject,Error('parking-authorization-denied'))}).requestAccessToken({prompt:''})}
     catch(e){end(reject,e)}
    });
   }
  });
  if(channel)channel.onmessage=e=>event(e.data);
  const refresh=()=>{if(root.document.visibilityState!=='hidden')void app.sync()};
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',refresh,{once:true});
  else root.setTimeout(refresh,0);
  root.addEventListener('pageshow',refresh);root.addEventListener('online',refresh);root.addEventListener('focus',refresh);
  root.document.addEventListener('visibilitychange',refresh);
  root.setInterval(refresh,120000);
  const photos=createPhotoVault({scope:app.photoScope,store:localPhotoStore(root)});
  return Object.freeze({...app,photos});
 }
 if(typeof module==='object'&&module.exports)module.exports={createEngine,cleanEntry,cleanNote,idbStore,normalize,photoAllowed,createPhotoVault};
 else if(root.document&&root.TablohDriveSession)root.TablohParkingLog=browserApp(root);
})(globalThis);
