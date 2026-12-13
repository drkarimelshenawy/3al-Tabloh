/* Manual parking and opt-in parking after a confirmed trip finish; never changes trip state. */
(function(root){'use strict';
 const prefKey='3al-tabloh:autohome:parking-card:v1';
 const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 function parkingFixFresh(fix,now=Date.now()){return Number.isFinite(now)&&within(fix?.timestamp,now-15000,now+3000)}
 function readFix(position,now=Date.now()){
  const c=position?.coords,t=position?.timestamp;
  if(!within(c?.latitude,-90,90)||!within(c?.longitude,-180,180)||!within(c?.accuracy,0.1,5000)||!parkingFixFresh({timestamp:t},now))return null;
  return {latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy,speed:Number.isFinite(c.speed)?c.speed:null,timestamp:t};
 }
 function distance(a,b){
  const rad=Math.PI/180,dl=(b.longitude-a.longitude)*rad,dp=(b.latitude-a.latitude)*rad;
  const p=Math.sin(dp/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dl/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,p))));
 }
 function canSaveFix(previous,fix){
  if(!fix||!Number.isFinite(fix.timestamp)||!within(fix.accuracy,0.1,25)||fix.speed>1.2)return false;
  if(previous&&(!Number.isFinite(previous.timestamp)||fix.timestamp<=previous.timestamp))return false;
  return fix.accuracy<=10||!!previous&&Number.isFinite(previous.timestamp)&&Number.isFinite(fix.timestamp)&&fix.timestamp>previous.timestamp&&fix.timestamp-previous.timestamp<=15000&&previous.accuracy<=25&&!(previous.speed>1.2)&&distance(previous,fix)<=Math.min(25,previous.accuracy+fix.accuracy);
 }
 function nextParkingCandidate(previous,fix){
  if(!fix||!Number.isFinite(fix.timestamp)||!within(fix.accuracy,0.1,25)||fix.speed>1.2)return previous;
  return !previous||fix.timestamp>previous.timestamp?fix:previous;
 }
 function parkingMotion(sample,now=Date.now()){
  const age=sample?.source==='obd'?5000:sample?.source==='gps'?15000:0;
  if(!age||!Number.isFinite(sample?.kmh)||sample.kmh<0||sample.kmh>360||!Number.isSafeInteger(sample.timestamp)||sample.timestamp>now||now-sample.timestamp>age)return null;
  return {at:sample.timestamp,kmh:sample.kmh};
 }
 // No separate location watch or inferred parking from traffic stops.
 function createFinishParkingEvidence(clock=Date.now){
  let speed=null,first=null,last=null;
  const reset=()=>{speed=first=last=null};
  function observeSpeed(sample){
   const v=parkingMotion(sample,clock());
   if(!v||v.kmh>2||speed&&v.at<speed.at){reset();return}
   speed=v;
  }
  function observeGps(detail){
   const now=clock(),f=detail?.fix;
   if(detail?.phase!=='tracking'||!within(detail.kmh,0,2)||f?.approximatePermission===true||f?.approximate===true||!Number.isSafeInteger(f?.timestamp)||f.timestamp>now||now-f.timestamp>5000){first=last=null;return}
   const fix=readFix({timestamp:f.timestamp,coords:{latitude:f.lat,longitude:f.lon,accuracy:f.accuracy,speed:detail.kmh/3.6}},now);
   if(!fix||fix.accuracy>25){first=last=null;return}
   if(last&&fix.timestamp<last.timestamp){first=last=null;return}
   if(last&&fix.timestamp===last.timestamp)return;
   if(!first||fix.timestamp-first.timestamp>12000||distance(first,fix)>Math.min(25,first.accuracy+fix.accuracy)){first=last=fix;return}
   last=fix;
  }
  function read(endedAt){
   const now=clock();
   if(!Number.isSafeInteger(endedAt)||endedAt>now||now-endedAt>15000||!speed||now<speed.at||now-speed.at>5000||speed.kmh>2||!first||!last||last.timestamp-first.timestamp<3000||now<last.timestamp||now-last.timestamp>5000||Math.abs(last.timestamp-endedAt)>5000)return null;
   return {...last};
  }
  return Object.freeze({observeSpeed,observeGps,read,reset});
 }
 function sameVehicle(before,after){
  return typeof before?.vehicleId==='string'&&!!before.vehicleId&&before.vehicleId===after?.vehicleId;
 }
 async function latestForVehicle(getVehicle,log){
  const before=await getVehicle();
  if(typeof before?.vehicleId!=='string'||!before.vehicleId||typeof log?.list!=='function')return null;
  const rows=await log.list({vehicleId:before.vehicleId});
  const after=await getVehicle();
  if(!sameVehicle(before,after))return null;
  return (Array.isArray(rows)?rows:[]).filter(row=>row?.vehicleId===before.vehicleId&&Number.isFinite(Date.parse(row.parkedAt))).sort((a,b)=>Date.parse(b.parkedAt)-Date.parse(a.parkedAt))[0]||null;
 }
 function directions(row){
  if(!within(row?.latitude,-90,90)||!within(row?.longitude,-180,180))return '';
  const url=new URL('https://www.google.com/maps/dir/');
  url.search=new URLSearchParams({api:'1',destination:row.latitude+','+row.longitude,travelmode:'walking'}).toString();
  return url.href;
 }
 if(typeof module==='object'&&module.exports)module.exports={readFix,canSaveFix,directions,parkingMotion,sameVehicle,latestForVehicle,parkingFixFresh,nextParkingCandidate,createFinishParkingEvidence};
 const doc=root.document;if(!doc)return;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar',say=(a,b)=>lang()==='en'?b:a;
 const el=(name,text='',cls='')=>{const node=doc.createElement(name);if(text)node.textContent=text;if(cls)node.className=cls;return node};
 const btn=(text,cls)=>{const b=el('button',text,cls);b.type='button';return b};
 function stageText(key){
  return ({
   checking:say('جاري تدقيق الموقع…','Checking location…'),
   confirming:say('جاري تأكيد الموقع…','Confirming location…'),
   pending:say('تم حفظ الركنة على الجهاز. المزامنة لسه معلّقة.','Parking saved on this device. Sync is pending.'),
   synced:say('تم حفظ الركنة ومزامنتها ✅','Parking saved and synced ✅'),
   saved:say('تم حفظ الركنة على الجهاز ✅','Parking saved on this device ✅'),
   moving:say('سجّل الركنة بعد ما العربية تقف.','Stop the vehicle before saving parking.'),
   inaccurate:say('الموقع مش دقيق كفاية. قرّب من مكان مفتوح واضغط للتدقيق تاني.','Location isn’t accurate enough. Move to a clearer spot and try again.'),
   permission:say('اسمح بالموقع الدقيق لتسجيل الركنة.','Allow precise location to save parking.'),
   unavailable:say('تعذّر تحديد الموقع دلوقتي. جرّب تاني.','Location unavailable. Try again.'),
   'vehicle-changed':say('اختار المركبة وتأكد إنها لسه المختارة قبل حفظ الركنة.','Select the vehicle and confirm it is still selected before saving parking.'),
   'parking-invalid-note':say('الملاحظات بحد أقصى 200 حرف وبدون رموز تحكم.','Notes must be at most 200 characters without control characters.'),
   failed:say('تعذّر حفظ الركنة. جرّب تاني.','Could not save parking. Try again.')
  })[key]||'';
 }
 let motion={at:0,kmh:0},running=false,recentId='',reportTo=null;
 root.addEventListener('tabloh-speed',e=>{const sample=parkingMotion(e.detail);if(sample&&sample.at>=motion.at)motion=sample;});
 const moving=()=>Date.now()-motion.at<15000&&motion.kmh>4;
 const geoPlugin=()=>root.Capacitor?.isNativePlatform?.()&&(root.TablohDriveNative?.plugin('Geolocation')||root.Capacitor?.Plugins?.Geolocation);
 async function locate(onConfirming){
  const api=geoPlugin();
  if(api?.requestPermissions){
   let grants;try{grants=await api.requestPermissions({permissions:['location']})}catch{throw Error('permission')}
   if(grants?.location!=='granted')throw Error('permission');
  }
  if(!api?.watchPosition&&!root.navigator?.geolocation)throw Error('unavailable');
  return new Promise((resolve,reject)=>{
   let watch,ended=false,best=null,previous=null;
   const options={enableHighAccuracy:true,maximumAge:0,timeout:10500};
   const clear=id=>{if(id==null)return;try{if(api?.watchPosition)void Promise.resolve(api.clearWatch({id})).catch(()=>{});else root.navigator.geolocation.clearWatch(id)}catch{}};
   const finish=(error,fix)=>{
    if(ended)return;ended=true;root.clearTimeout(timer);clear(watch);
    if(error)reject(Error(error));else resolve(fix);
   };
   const timer=root.setTimeout(()=>finish(best?'inaccurate':'unavailable'),12000);
   const accept=pos=>{
    if(ended)return;
    if(moving()||doc.hidden||doc.body?.dataset.drivingSafety==='active')return finish(moving()||doc.body?.dataset.drivingSafety==='active'?'moving':'unavailable');
    const fix=readFix(pos);if(!fix)return;if(fix.speed>1.2)return finish('moving');
    if(canSaveFix(previous,fix)){onConfirming();finish(null,fix);return}
    if(!best||fix.accuracy<best.accuracy)best=fix;
    previous=nextParkingCandidate(previous,fix);
    if(fix.accuracy<=25)onConfirming();
   };
   const fail=e=>finish(e?.code===1?'permission':best?'inaccurate':'unavailable');
   try{
    if(api?.watchPosition)Promise.resolve(api.watchPosition(options,(pos,error)=>error?fail(error):accept(pos))).then(id=>{watch=id;if(ended)clear(id)},fail);
    else {watch=root.navigator.geolocation.watchPosition(accept,fail,options);if(ended)clear(watch)}
   }catch(error){fail(error)}
  });
 }
 async function vehicle(){
  const api=root.TablohActiveVehicle;if(!api)return {};
  let db;try{db=await api.open();const row=(await api.list(db)).active;return row?{vehicleId:String(row.id||''),vehicleLabel:[row.make,row.model].filter(Boolean).join(' ')||row.name||''}:{}}catch{return {}}finally{db?.close()}
 }
 const kind=row=>row.syncStatus==='synced'?'synced':row.syncStatus==='pending'?'pending':'saved';
 async function capture(selected,target,note=''){
  if(running)return false;
  const set=key=>{target.textContent=stageText(key)};
  if(moving()||doc.body?.dataset.drivingSafety==='active'){set('moving');return false}
  running=true;recentId='';reportTo=target;set('checking');
  try{
   if(typeof note!=='string'||note.length>200||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(note))throw Error('parking-invalid-note');
   const car=selected?selected():await vehicle();
   if(!car?.vehicleId)throw Error('vehicle-changed');
   const place=await locate(()=>set('confirming'));
   if(doc.hidden||moving()||doc.body?.dataset.drivingSafety==='active')throw Error(moving()||doc.body?.dataset.drivingSafety==='active'?'moving':'unavailable');
   const verified=selected?selected():await vehicle(),log=root.TablohParkingLog;
   if(!sameVehicle(car,verified))throw Error('vehicle-changed');
   if(!log?.save)throw Error('failed');
   if(doc.hidden||moving()||doc.body?.dataset.drivingSafety==='active')throw Error(moving()||doc.body?.dataset.drivingSafety==='active'?'moving':'unavailable');
   if(!parkingFixFresh(place))throw Error('inaccurate');
   const saved=await log.save({latitude:place.latitude,longitude:place.longitude,accuracy:place.accuracy,vehicleId:car.vehicleId||'',vehicleLabel:car.vehicleLabel||'',parkedAt:new Date(place.timestamp).toISOString(),note});
   if(!saved?.id)throw Error('failed');
   recentId=saved.id;set(kind(saved));
   // Re-read in case the upload acknowledgement arrived within the local save turn.
   try{const current=(await log.list()).find(row=>row.id===recentId);if(current)set(kind(current))}catch{}
   return true;
  }catch(error){set(stageText(error?.message)?error.message:'failed');return false}
  finally{running=false}
 }
 const listen=fn=>root.addEventListener('tabloh-parking-changed',fn);
 listen(ev=>{if(ev.detail?.row?.id===recentId&&reportTo)reportTo.textContent=stageText(kind(ev.detail.row))});
 function journalLink(relative){
  const a=el('a',say('سجل الركنات','Parking history'),'parking-link');a.href=relative;return a;
 }
 function accuracyText(row){
  return Number.isFinite(row?.accuracy)&&row.accuracy>=0?say('دقة الموقع التقريبية: ','Approximate location accuracy: ')+new Intl.NumberFormat(lang(),{maximumFractionDigits:1}).format(row.accuracy)+say(' متر',' m'):say('دقة الموقع غير معروفة','Location accuracy unknown');
 }
 function navLink(row,text=say('الاتجاهات للعربية','Directions to the car')){
  const a=el('a',text,'parking-link');a.href=directions(row);a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 const when=row=>new Intl.DateTimeFormat(lang(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(row.parkedAt));
 if(root.TablohAutoHomeCardLayout?.enabled){
  root.TablohAutoHomeCards.parking=card=>{
   const body=el('div','','autohome-cards-parking');card.append(body);
   let disposed=false,version=0;
   async function draw(){
    const rev=++version;body.replaceChildren(el('strong',say('آخر ركنة للمركبة المختارة','Last parking for selected vehicle')));let row;try{row=await latestForVehicle(vehicle,root.TablohParkingLog)}catch{}
    if(disposed||rev!==version)return;
    body.replaceChildren(el('strong',say('آخر ركنة للمركبة المختارة','Last parking for selected vehicle')));
    if(row&&directions(row)){body.append(el('span',[row.vehicleLabel,when(row)].filter(Boolean).join(' · ')),el('span',accuracyText(row)),navLink(row))}
    else body.append(el('span',say('لسه مفيش ركنة محفوظة.','No saved parking yet.')));
    body.append(journalLink('../trips/parking.html'));
   }
   listen(draw);root.addEventListener('tabloh-active-vehicle',draw);void draw();
   return ()=>{disposed=true;root.removeEventListener('tabloh-parking-changed',draw);root.removeEventListener('tabloh-active-vehicle',draw)};
  };
 }

 function attachCapture(parent,selected,compact=false,getNote=()=>'',onSaved=()=>{}){
  const label=say('حفظ الركنة','Save parking');
  const b=btn('',compact?'portrait-parking-action parking-shift':'parking-save parking-shift');
  b.title=label;b.setAttribute('aria-label',label);b.dataset.parkingState='idle';
  b.innerHTML='<svg class="parking-shifter" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path class="parking-shift-track" d="M26 27V17H15V9"/><circle class="parking-shift-start" cx="26" cy="27" r="2"/><path class="parking-shift-p" d="M3.5 12V5h3a2 2 0 0 1 0 4h-3"/><circle class="parking-shift-knob" cx="26" cy="27" r="4"/></svg>';
  if(!compact)b.append(el('span',label));
  const p=el('span','','parking-status');p.setAttribute('role','status');
  b.onclick=async()=>{
   if(b.disabled)return;
   b.disabled=true;b.setAttribute('aria-busy','true');b.dataset.parkingState='working';
   try{const saved=await capture(selected,p,getNote());b.dataset.parkingState=saved?'saved':'idle';if(saved)onSaved()}
   finally{b.removeAttribute('aria-busy');b.disabled=false}
  };
  root.addEventListener('tabloh-speed',e=>{if((e.detail?.kmh||0)>4&&b.dataset.parkingState==='saved')b.dataset.parkingState='idle'});
  parent.append(b,p);return b;
 }
 root.TablohParkingUI={attachCapture};
 const autoKey='3al-tabloh:parking-after-finish:v1',autoEvidence=createFinishParkingEvidence();
 let autoStatus=null,autoChoice=null,autoGeneration=0;
 const autoEnabled=()=>{try{return root.localStorage.getItem(autoKey)==='yes'}catch{return false}};
 const autoVisible=()=>autoEnabled()&&!doc.hidden&&doc.body?.dataset.runtime==='drive'&&doc.body?.dataset.drivingSafety!=='active'&&!doc.documentElement.dataset.managedCockpitBlocked;
 const resetAuto=()=>{autoGeneration++;autoEvidence.reset()};
 root.addEventListener('tabloh-speed',e=>{if(autoVisible())autoEvidence.observeSpeed(e.detail);else resetAuto()});
 root.addEventListener('tabloh-gps-fix',e=>{if(autoVisible())autoEvidence.observeGps(e.detail);else resetAuto()});
 root.addEventListener('tabloh-active-vehicle',resetAuto);
 root.addEventListener('pagehide',resetAuto);
 doc.addEventListener('visibilitychange',resetAuto);
 doc.addEventListener('tabloh-cockpit-blocked',resetAuto);
 root.addEventListener('storage',e=>{if(e.key===autoKey){resetAuto();if(autoChoice)autoChoice.checked=autoEnabled()}});
 root.addEventListener('tabloh-trip-finished-confirmed',async e=>{
  if(!autoVisible()||running)return;
  const trip=e.detail,stamp=autoGeneration,place=autoEvidence.read(trip?.endedAt);
  const report=message=>{if(autoStatus&&stamp===autoGeneration&&!doc.hidden)autoStatus.textContent=message};
  if(!place){report(say('لم تُحفظ الركنة تلقائيًا: أدلة التوقف أو الموقع غير كافية.','Automatic parking skipped: insufficient stationary or location evidence.'));return}
  running=true;
  const allowed=()=>{const latest=autoEvidence.read(trip.endedAt),now=Date.now();return stamp===autoGeneration&&autoVisible()&&!!latest&&place.timestamp<=now&&now-place.timestamp<=5000&&distance(place,latest)<=Math.min(25,place.accuracy+latest.accuracy)};
  try{
   const car=await vehicle(),log=root.TablohParkingLog;
   if(!allowed()||car.vehicleId!==trip.vehicleId||typeof log?.saveAfterTrip!=='function')throw Error('parking-unavailable');
   await log.saveAfterTrip({...place,vehicleId:car.vehicleId,vehicleLabel:car.vehicleLabel,parkedAt:new Date(place.timestamp).toISOString()},trip.id,allowed);
   report(say('تم حفظ الركنة تلقائيًا على الجهاز.','Parking saved automatically on this device.'));
  }catch{report(say('لم يتأكد حفظ الركنة تلقائيًا؛ يمكنك حفظها يدويًا.','Automatic parking not confirmed; you can save manually.'))}
  finally{running=false}
 });
 function cockpit(){
  const mode=doc.body.dataset.runtime,panel=doc.getElementById('tripTrackingPanel'),stage=doc.querySelector('.auto-stage'),settings=doc.getElementById('driveLauncherPanel');
  if(!stage||!settings||!['drive','autohome'].includes(mode))return;
  if(mode==='drive'&&panel){
   const section=el('div','','parking-cockpit-actions');
   attachCapture(section);section.append(journalLink('../trips/parking.html'));panel.append(section);
   if(!autoChoice){
    const label=el('label',say('حفظ الركنة على الجهاز بعد إنهاء الرحلة يدويًا عند توفر أدلة توقف وموقع دقيق (اختياري، دون مزامنة تلقائية)','Save parking locally after manually finishing a trip when stationary and precise location evidence is available (optional, no automatic sync)'));
    autoChoice=el('input');autoChoice.type='checkbox';autoChoice.checked=autoEnabled();label.prepend(autoChoice);autoStatus=el('p');autoStatus.setAttribute('role','status');
    autoChoice.onchange=()=>{if(doc.hidden||doc.body.dataset.drivingSafety==='active'){autoChoice.checked=autoEnabled();return}try{root.localStorage.setItem(autoKey,autoChoice.checked?'yes':'no')}catch{autoChoice.checked=autoEnabled()}resetAuto()};
    section.append(label,autoStatus);
   }
  }
  if(mode==='autohome'&&!root.TablohAutoHomeCardLayout?.enabled){
   const current=stage.querySelector('.auto-vehicle');if(!current)return;
   const label=el('label',say('عرض كارت آخر ركنة بدل كارت المركبة','Show last parking instead of the vehicle card'),'parking-card-setting');
   const choice=el('input');choice.type='checkbox';label.prepend(choice);settings.append(label);
   try{choice.checked=root.localStorage.getItem(prefKey)==='yes'}catch{}
   const card=el('article','','auto-parking-card auto-surface');stage.append(card);
   let version=0;
   async function draw(){
    const rev=++version;card.hidden=!choice.checked;current.classList.toggle('parking-replaced',choice.checked);
    if(!choice.checked)return;
    card.replaceChildren(el('strong',say('آخر ركنة للمركبة المختارة','Last parking for selected vehicle')));
    let row;try{row=await latestForVehicle(vehicle,root.TablohParkingLog)}catch{}
    if(!choice.checked||rev!==version)return;
    if(row&&directions(row)){card.append(el('span',[row.vehicleLabel,when(row)].filter(Boolean).join(' · ')),el('span',accuracyText(row)),navLink(row))}
    else card.append(el('span',say('لسه مفيش ركنة محفوظة.','No saved parking yet.')));
    card.append(journalLink('../trips/parking.html'));
   }
   choice.onchange=()=>{if(doc.body.dataset.drivingSafety==='active'){choice.checked=!choice.checked;return}try{root.localStorage.setItem(prefKey,choice.checked?'yes':'no')}catch{}void draw()};
   listen(draw);root.addEventListener('tabloh-active-vehicle',draw);void draw();
  }
 }
 doc.addEventListener('tabloh-cockpit-ready',cockpit);
 doc.addEventListener('DOMContentLoaded',()=>{
  const app=doc.getElementById('app');
  if(app){
   const linkInDrawer=()=>{
    const trips=app.querySelector('.navigation-drawer [data-short="trips"]');
    if(!trips||trips.parentElement.querySelector('.parking-shortcut'))return;
    const entry=btn('','parking-shortcut'),symbol=el('span','P','drawer-icon');
    symbol.setAttribute('aria-hidden','true');
    entry.append(symbol,el('b',say('سجل الركنات','Parking history')));
    entry.onclick=()=>root.location.assign('./trips/parking.html');
    trips.after(entry);
   };
   new MutationObserver(linkInDrawer).observe(app,{childList:true,subtree:true});
   linkInDrawer();
  }
  const list=doc.getElementById('parkingEntries'),syncButton=doc.getElementById('parkingSync'),refresh=doc.getElementById('parkingRefresh'),notice=doc.getElementById('parkingSyncStatus');
  if(!list||!syncButton||!notice||!refresh)return;
  const log=root.TablohParkingLog;
  if(!log){notice.textContent=say('السجل مش متاح حاليًا.','Parking history is unavailable.');return}
  const captureArea=doc.getElementById('parkingCapture'),note=doc.getElementById('parkingNote');
  if(captureArea&&note)attachCapture(captureArea,null,false,()=>note.value,()=>{note.value=''});
  let renderVersion=0;
  const photoUrls=new Set();
  function revokePhotos(){for(const url of photoUrls)root.URL.revokeObjectURL(url);photoUrls.clear()}
  async function resizedPhoto(file,allowed){
   if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!Number.isFinite(file.size)||file.size<=0||file.size>10*1024*1024||!allowed())throw Error('parking-photo-invalid');
   if(typeof root.createImageBitmap!=='function')throw Error('parking-photo-unavailable');
   const image=await root.createImageBitmap(file,{imageOrientation:'from-image'});
   try{
    if(!allowed()||!image.width||!image.height||image.width*image.height>40000000)throw Error('parking-photo-invalid');
    const scale=Math.min(1,1024/Math.max(image.width,image.height)),canvas=doc.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('parking-photo-unavailable');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    // Canvas re-encoding drops original EXIF/location metadata.
    for(const quality of [.8,.6,.4]){
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
     if(!allowed())throw Error('parking-photo-unavailable');
     if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=256*1024)return blob;
    }
    throw Error('parking-photo-invalid');
   }finally{image.close()}
  }
  function photoControls(block,row,mark){
   if(!log.photos)return;
   const box=el('div','','parking-photo-controls'),help=el('p',say('صورة اختيارية محلية فقط؛ لا تدخل مزامنة Drive أو النسخة الاحتياطية.','Optional local-only photo; not included in Drive sync or backup.')),picker=el('input'),show=btn(say('عرض الصورة','Show photo')),remove=btn(say('حذف الصورة','Delete photo')),status=el('p'),preview=el('div');
   picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.setAttribute('aria-label',say('اختيار صورة الركنة أو استبدالها','Choose or replace parking photo'));status.setAttribute('role','status');
   box.append(help,picker,show,remove,status,preview);block.append(box);
   let busy=false,url=null;
   const allowed=()=>mark===renderVersion&&block.isConnected&&!doc.hidden&&!moving()&&doc.body?.dataset.drivingSafety!=='active';
   const setBusy=value=>{busy=value;picker.disabled=show.disabled=remove.disabled=value};
   function hide(){preview.replaceChildren();if(url){root.URL.revokeObjectURL(url);photoUrls.delete(url);url=null}}
   async function run(fn){if(busy||!allowed())return;setBusy(true);try{await fn()}catch{if(allowed())status.textContent=say('تعذرت العملية. تأكد من اختيار المركبة وتوفر المساحة؛ الحد 50 صورة على الجهاز.','Operation failed. Check selected vehicle and available space; limit 50 photos per device.')}finally{picker.value='';setBusy(false)}}
   picker.onchange=()=>{const file=picker.files?.[0];if(!file)return;void run(async()=>{const blob=await resizedPhoto(file,allowed);await log.photos.put(row.id,row.vehicleId,blob,allowed);if(allowed()){hide();status.textContent=say('تم حفظ الصورة على الجهاز فقط.','Photo saved locally only.')}})};
   show.onclick=()=>void run(async()=>{const blob=await log.photos.get(row.id,row.vehicleId,allowed);if(!allowed())return;hide();if(!blob){status.textContent=say('لا توجد صورة محلية.','No local photo.');return}url=root.URL.createObjectURL(blob);photoUrls.add(url);const image=el('img');image.alt=say('صورة مكان الركن','Parking location photo');image.src=url;preview.append(image);status.textContent=''});
   remove.onclick=()=>{if(!allowed()||!root.confirm(say('حذف الصورة المحلية فقط؟','Delete the local photo only?')))return;void run(async()=>{await log.photos.remove(row.id,row.vehicleId,allowed);if(allowed()){hide();status.textContent=say('تم حذف الصورة المحلية.','Local photo deleted.')}})};
  }
  function hideJournal(){renderVersion++;revokePhotos();list.replaceChildren()}
  async function render(){
   const mark=++renderVersion;revokePhotos();list.replaceChildren();if(doc.hidden)return;
   try{
    const car=await vehicle(),rows=await log.list();if(mark!==renderVersion||doc.hidden)return;
    for(const row of rows){
     if(!directions(row))continue;
     const block=el('article','','parking-entry');
     block.append(el('strong',row.vehicleLabel||say('ركنة محفوظة','Saved parking')),el('span',when(row)),el('span',accuracyText(row)),el('span',stageText(kind(row)),'parking-sync-state'),navLink(row));if(row.note)block.append(el('p',row.note));if(car.vehicleId===row.vehicleId)photoControls(block,row,mark);list.append(block)
    }
    if(!list.children.length)list.append(el('p',say('لسه مفيش ركنات محفوظة.','No parking spots saved yet.')));
    const state=await log.status();if(mark!==renderVersion)return;
    syncButton.disabled=!state.linked;syncButton.dataset.enabled=String(state.enabled);
    syncButton.textContent=state.enabled?say('إيقاف مزامنة الركنات','Turn off parking sync'):say('تفعيل مزامنة الركنات','Turn on parking sync');
    refresh.hidden=!state.enabled||!state.linked;
    notice.textContent=!state.linked?say('اربط حساب Google للمزامنة بين الجهازين.','Connect your Google account to sync between devices.'):state.enabled?say('المزامنة مفعّلة على الجهاز ده.','Sync is enabled on this device.'):say('الركنات هتفضل على الجهاز لحد ما تفعّل المزامنة.','Parking stays on this device until you enable sync.');
   }catch{notice.textContent=say('تعذّر تحميل سجل الركنات.','Could not load parking history.')}
  }
  async function run(change){
   syncButton.disabled=true;refresh.disabled=true;
   try{if(change)await log.setEnabled(syncButton.dataset.enabled!=='true');if(!change||syncButton.dataset.enabled!=='true')await log.sync({interactive:true})}
   catch{}finally{refresh.disabled=false;void render()}
  }
  syncButton.onclick=()=>void run(true);refresh.onclick=()=>void run(false);
  listen(render);root.addEventListener('tabloh-active-vehicle',()=>{hideJournal();void render()});root.addEventListener('pagehide',hideJournal);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)hideJournal();else void render()});root.addEventListener('tabloh-speed',()=>{if(moving())hideJournal()});void render();
 });
})(globalThis);
