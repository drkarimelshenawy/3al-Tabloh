/* Opt-in Android foreground speed display. No logging, tracking history or uploads. */
(function(root){
 'use strict';
 const MAX_AGE_MS=15000,MAX_ACCURACY_M=50,MAX_SPEED_MPS=100;
 function speedKmh(position,now=Date.now()){
  if(!position||!position.coords||!Number.isFinite(position.timestamp)||
     !Number.isFinite(now)||position.timestamp>now+2000||
     now-position.timestamp>MAX_AGE_MS)return null;
  const {speed,accuracy}=position.coords;
  if(typeof speed!=='number'||!Number.isFinite(speed)||speed<0||speed>MAX_SPEED_MPS||
     typeof accuracy!=='number'||!Number.isFinite(accuracy)||accuracy<0||accuracy>MAX_ACCURACY_M)
    return null;
  return Math.round(speed*3.6);
 }
 // A valid position can exist even when the device cannot report speed.
 function locationFix(position,now=Date.now()){
  const c=position?.coords,t=position?.timestamp;
  if(!c||!Number.isFinite(t)||!Number.isFinite(now)||t>now+2000||now-t>MAX_AGE_MS||
   !Number.isFinite(c.latitude)||Math.abs(c.latitude)>85.05112878||
   !Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||
   !Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>MAX_ACCURACY_M)return null;
  const heading=Number.isFinite(c.heading)&&c.heading>=0&&c.heading<360&&Number.isFinite(c.speed)&&c.speed>=1?c.heading:null;
  return {lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,heading,timestamp:t};
 }
 function createSession(plugin,notify,clock=()=>Date.now()){
  let generation=0,watchId=null,pending=false;
  const report=(phase,kmh=null)=>notify({phase,kmh});
  async function start(prompt=true){
   if(pending||watchId!==null)return false;
   if(!plugin||typeof plugin.checkPermissions!=='function'||
      typeof plugin.requestPermissions!=='function'||
      typeof plugin.watchPosition!=='function'||typeof plugin.clearWatch!=='function'){
    report('unsupported');return false;
   }
   const token=++generation;pending=true;report('request');
   try{
    let permission=await plugin.checkPermissions();
    if(token!==generation)return false;
    if(permission?.location!=='granted'&&prompt){
     permission=await plugin.requestPermissions({permissions:['location']});
    }
    if(token!==generation)return false;
    // Precise location is required for credible speed; coarse alone is insufficient.
    if(permission?.location!=='granted'){report('denied');return false;}
    report('waiting');
    const proposedId=await plugin.watchPosition({
     enableHighAccuracy:true,timeout:20000,maximumAge:0,
     minimumUpdateInterval:1000,interval:2000,enableLocationFallback:true
    },(position,error)=>{
     if(token!==generation)return;
     if(error){report('error-active');return;}
     const kmh=speedKmh(position,clock());
     notify({phase:kmh===null?'weak':'tracking',kmh,timestamp:position?.timestamp,fix:locationFix(position,clock())});
    });
    if(token!==generation){
     await Promise.resolve(plugin.clearWatch({id:proposedId})).catch(()=>{});
     return false;
    }
    if(typeof proposedId!=='string'||!proposedId){
     report('error');return false;
    }
    watchId=proposedId;
    return true;
   }catch{
    if(token===generation)report('error');
    return false;
   }finally{
    if(token===generation)pending=false;
   }
  }
  function stop(){
   ++generation;pending=false;
   const id=watchId;watchId=null;report('stopped');
   return id!==null
    ?Promise.resolve().then(()=>plugin.clearWatch({id})).catch(()=>{})
    :Promise.resolve();
  }
  return Object.freeze({start,stop,isActive:()=>watchId!==null,isPending:()=>pending});
 }
 function init(){
  const doc=root.document;
  if(!doc)return;
  const startButton=doc.getElementById('gpsStart'),stopButton=doc.getElementById('gpsStop');
  const status=doc.getElementById('gpsStatus'),dial=doc.querySelector('.hero-tile .dial');
  const speedNumber=dial?.querySelector('.dial-inner b'),description=doc.getElementById('gpsDescription');
  if(!startButton||!stopButton||!status||!dial||!speedNumber||!description)return;
  const english=doc.documentElement.lang==='en';
  const say=(ar,en)=>english?en:ar;
  const phrases={
   unavailable:['GPS هنا يحتاج نسخة Android متوافقة. لا نطلب موقعك في الويب.','GPS speed requires a compatible Android app. No location is requested on the web.'],
   request:['جارٍ طلب صلاحية الموقع الدقيق…','Requesting precise location permission…'],
   denied:['الصلاحية غير ممنوحة. فعّل الموقع الدقيق من إعدادات الجهاز إن رغبت.','Precise location not granted. You can enable it in device settings.'],
   waiting:['جارٍ انتظار قراءة سرعة فعلية من GPS…','Waiting for an actual GPS speed reading…'],
   weak:['الإشارة أو دقة القراءة غير كافية. لن نعرض سرعة غير موثوقة.','GPS accuracy or speed is unavailable; no unverified speed shown.'],
   tracking:['قراءة GPS فعلية داخل التطبيق — للاسترشاد فقط.','Live GPS speed in this app — informational only.'],
   stopped:['توقف مراقب سرعة GPS لهذه الشاشة. قد تستمر خدمة رحلة مفعّلة.','Screen GPS speed watcher stopped. An enabled trip service may continue.'],
   error:['تعذرت قراءة GPS. تحقق من إعدادات الموقع وحاول مجددًا.','GPS could not provide a reading. Check location settings and retry.'],
   'error-active':['انقطعت قراءة GPS. اضغط إيقاف لإغلاق الجلسة، ثم أعد المحاولة.','GPS reading failed. Tap Stop to close the session before retrying.']
  };
  const plugin=(root.Capacitor?.isNativePlatform?.()===true||root.TablohNativeApp===true)?(root.TablohDriveNative?.plugin('Geolocation')||root.Capacitor?.Plugins?.Geolocation):null;
  let session,wanted=false,permissionPending=false;
  function update({phase,kmh=null,timestamp=0,fix=null}){
   permissionPending=phase==='request';
   // In-memory, foreground-only map input. No second watch, persistence or upload.
   if(!doc.hidden||phase==='stopped')root.dispatchEvent?.(new CustomEvent('tabloh-gps-fix',{detail:{phase,fix:doc.hidden?null:fix,kmh}}));
   if(phase==='waiting'&&doc.hidden){queueMicrotask(()=>{if(doc.hidden&&session)void session.stop()})}
   if(['denied','error','unsupported','unavailable'].includes(phase))wanted=false;
   const valid=phase==='tracking'&&typeof kmh==='number'&&Number.isFinite(kmh);
   if(root.TablohSpeedSource)root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'watch',kmh:valid?kmh:null,timestamp}}));
   else speedNumber.textContent=valid?String(kmh):'—';
   if(!root.TablohSpeedSource)dial.setAttribute('aria-label',valid?say('السرعة من GPS: '+kmh+' كم/س','GPS speed: '+kmh+' km/h'):say('سرعة غير متاحة','Speed unavailable'));
   if(!root.TablohSpeedSource)description.textContent=valid
     ?say('القراءة من GPS الهاتف وليست من عداد السيارة. لا تعتمد عليها للقيادة.','Phone GPS estimate, not your car speedometer. Do not rely on it while driving.')
     :say('لا توجد قراءة سرعة موثوقة حاليًا.','No reliable speed reading available.');
   status.textContent=say(...(phrases[phase]||phrases.error));
   startButton.disabled=!plugin||phase==='request'||phase==='waiting'||phase==='weak'||phase==='tracking'||phase==='error-active';
   stopButton.disabled=!plugin||!(phase==='request'||phase==='waiting'||phase==='weak'||phase==='tracking'||phase==='error-active');
  }
  if(!plugin){update({phase:'unavailable'});return;}
  session=createSession(plugin,update);
  let retrying=false,request=0,explicitStopped=false;
  function start(prompt=true){if(doc.visibilityState!=='hidden'){wanted=true;return session.start(prompt)}}
  // The map can explicitly retry the same foreground session after a GPS error.
  root.TablohGpsScreen=Object.freeze({startIfGranted(){if(!explicitStopped)return start(false)},async retry(){
   if(retrying||doc.hidden||session.isPending())return;
   retrying=true;explicitStopped=false;const token=++request;
   try{await session.stop();if(token===request&&!doc.hidden)await start()}finally{retrying=false}
  }});
  startButton.addEventListener('click',()=>{explicitStopped=false;void start()});
  stopButton.addEventListener('click',()=>{request++;explicitStopped=true;wanted=false;void session.stop();});
  doc.addEventListener('visibilitychange',()=>{
   if(doc.visibilityState==='hidden'){if(retrying&&!permissionPending)request++;if(!permissionPending)void session.stop();}
   else if(wanted&&!session.isActive()&&!session.isPending())void session.start(false);
  });
  root.addEventListener('pagehide',()=>{request++;void session.stop();},{once:true});
  update({phase:'stopped'});
 }
 const api=Object.freeze({MAX_AGE_MS,MAX_ACCURACY_M,MAX_SPEED_MPS,speedKmh,locationFix,createSession});
 root.TablohGpsSpeed=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
