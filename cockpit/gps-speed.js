/* Opt-in Android foreground speed display. No logging, tracking history or uploads. */
(function(root){
 'use strict';
 const MAX_AGE_MS=15000,MAX_ACCURACY_M=50,MAX_SPEED_MPS=100,MAP_ACCURACY_M=150;
 const RETRY_MS=[2000,5000,10000];
 const isWatchTimeout=error=>error?.code==='OS-PLUG-GLOC-0010';
 function fresh(fix,now){return !!fix&&now-fix.timestamp<=MAX_AGE_MS&&fix.timestamp<=now+2000}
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
 function locationFix(position,now=Date.now(),maxAccuracy=MAX_ACCURACY_M){
  const c=position?.coords,t=position?.timestamp;
  if(!c||!Number.isFinite(t)||!Number.isFinite(now)||t>now+2000||now-t>MAX_AGE_MS||
   !Number.isFinite(c.latitude)||Math.abs(c.latitude)>85.05112878||
   !Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||
   !Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>maxAccuracy)return null;
  const heading=c.accuracy<=MAX_ACCURACY_M&&Number.isFinite(c.heading)&&c.heading>=0&&c.heading<360&&Number.isFinite(c.speed)&&c.speed>=1&&c.speed<=MAX_SPEED_MPS?c.heading:null;
  return {lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,heading,timestamp:t};
 }
 // Derive a course only when movement is measured and the positional change
 // clearly exceeds GPS uncertainty. Never point toward the planned destination.
 function createCourseTracker(){
  const rad=Math.PI/180;
  let anchor=null,latestAt=null,course=null,courseAt=0;
  function reset(){anchor=null;latestAt=null;course=null;courseAt=0}
  function direction(fix,speed){
   if(!fix||!Number.isFinite(speed)||speed<1||speed>MAX_SPEED_MPS){reset();return null}
   if(latestAt!==null&&fix.timestamp<=latestAt)return fix.heading??null;
   latestAt=fix.timestamp;
   if(Number.isFinite(fix.heading)){anchor=fix;course=null;return fix.heading}
   if(fix.accuracy>20){reset();return null}
   if(!anchor||anchor.accuracy>20||fix.timestamp-anchor.timestamp>12000){anchor=fix;course=null;return null}
   const dt=(fix.timestamp-anchor.timestamp)/1000;
   const a=anchor.lat*rad,b=fix.lat*rad,delta=((fix.lon-anchor.lon+540)%360-180)*rad;
   const x=delta*Math.cos((a+b)/2),y=b-a;
   const distance=6371008.8*Math.hypot(x,y),uncertainty=anchor.accuracy+fix.accuracy;
   if(distance>speed*dt*2.2+Math.max(12,uncertainty)){anchor=fix;course=null;return null}
   if(dt>=1&&distance>=Math.max(12,uncertainty*1.2)){
    const east=Math.sin(delta)*Math.cos(b);
    const north=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(delta);
    course=(Math.atan2(east,north)/rad+360)%360;courseAt=fix.timestamp;anchor=fix;
   }
   return fix.timestamp-courseAt<=4000?course:null;
  }
  return {direction,reset};
 }
 function createSession(plugin,notify,clock=()=>Date.now(),timers=root){
  let generation=0,watchId=null,pending=false,retryTimer=null,attempts=0,lastFix=null,lastMapFix=null,lastReadingAt=null;
  let providerIdle=null;
  const course=createCourseTracker();
  const report=(phase,kmh=null)=>notify({phase,kmh});
  function clearProviderWatch(id){
   const clearing=Promise.resolve(providerIdle).then(()=>plugin.clearWatch({id})).catch(()=>{});
   providerIdle=clearing;
   return clearing.finally(()=>{if(providerIdle===clearing)providerIdle=null});
  }
  function cancelRetry(){
   if(retryTimer!==null){timers.clearTimeout(retryTimer);retryTimer=null}
  }
  function publish(phase,now,kmh=null,timestamp=0){
   const fix=fresh(lastFix,now)?lastFix:null;
   const mapFix=fix||(fresh(lastMapFix,now)?lastMapFix:null);
   notify({phase,kmh,timestamp,fix,mapFix});
  }
  async function start(prompt=true,recovery=false,previousId=null){
   if(pending||watchId!==null)return false;
   if(!plugin||typeof plugin.checkPermissions!=='function'||
      typeof plugin.requestPermissions!=='function'||
      typeof plugin.watchPosition!=='function'||typeof plugin.clearWatch!=='function'){
    report('unsupported');return false;
   }
   if(!recovery){attempts=0;lastFix=null;lastMapFix=null;lastReadingAt=null;course.reset()}
   const token=++generation;pending=true;
   if(!recovery)report('request');
   try{
    if(previousId!==null)await clearProviderWatch(previousId);
    else if(providerIdle)await providerIdle;
    if(token!==generation)return false;
    let permission=await plugin.checkPermissions();
    if(token!==generation)return false;
    if(permission?.location!=='granted'&&prompt){
     permission=await plugin.requestPermissions({permissions:['location']});
    }
    if(token!==generation)return false;
    // Precise location is required for credible speed; coarse alone is insufficient.
    if(permission?.location!=='granted'){report('denied');return false;}
    if(!recovery)report('waiting');
    let finishOpen;
    const opening=new Promise(resolve=>{finishOpen=resolve});
    providerIdle=opening;
    try{
     const proposedId=await plugin.watchPosition({
      enableHighAccuracy:true,timeout:35000,maximumAge:10000,
      minimumUpdateInterval:1000,interval:2000,enableLocationFallback:true
     },(position,error)=>{
      if(token!==generation)return;
      const now=clock();
      if(error){
       course.reset();
       if(!isWatchTimeout(error)){cancelRetry();lastFix=null;lastMapFix=null;report('error-active');return;}
       if(retryTimer!==null)return;
       if(attempts>=RETRY_MS.length){publish('error-active',now);return}
       // Some Android providers end their watch on timeout. Clear it before starting
       // one replacement, without a new permission prompt or a fake "stopped" state.
       retryTimer=timers.setTimeout(()=>{
        retryTimer=null;
        if(token!==generation||watchId===null)return;
        const id=watchId;watchId=null;
        void start(false,true,id);
       },RETRY_MS[attempts++]);
       publish('recovering',now);return;
      }
      const timestamp=position?.timestamp;
      if(Number.isFinite(timestamp)&&timestamp<=now+2000&&now-timestamp<=MAX_AGE_MS){
       if(lastReadingAt!==null&&timestamp<lastReadingAt)return;
       lastReadingAt=timestamp;
      }
      const fix=locationFix(position,now);
      if(fix&&(!lastFix||fix.timestamp>lastFix.timestamp))fix.heading=course.direction(fix,position.coords.speed);
      else if(fix&&lastFix?.timestamp===fix.timestamp)fix.heading=lastFix.heading;
      else if(!fix)course.reset();
      const mapFix=fix||locationFix(position,now,MAP_ACCURACY_M);
      if(mapFix){
       cancelRetry();attempts=0;
       if(!lastMapFix||mapFix.timestamp>=lastMapFix.timestamp)lastMapFix=mapFix;
       if(fix&&(!lastFix||fix.timestamp>=lastFix.timestamp))lastFix=fix;
      }
      const kmh=speedKmh(position,now);
      publish(kmh!==null?'tracking':fresh(lastFix,now)?'located':fresh(lastMapFix,now)?'approximate':'weak',now,kmh,position?.timestamp);
     });
     if(token!==generation){
      if(typeof proposedId==='string'&&proposedId)await Promise.resolve(plugin.clearWatch({id:proposedId})).catch(()=>{});
      return false;
     }
     if(typeof proposedId!=='string'||!proposedId){
      report('error');return false;
     }
     watchId=proposedId;
     return true;
    }finally{if(providerIdle===opening)providerIdle=null;finishOpen()}
   }catch{
    if(token===generation)report('error');
    return false;
   }finally{
    if(token===generation)pending=false;
   }
  }
  function stop(){
   ++generation;pending=false;cancelRetry();attempts=0;lastFix=null;lastMapFix=null;lastReadingAt=null;course.reset();
   const id=watchId;watchId=null;report('stopped');
   return id!==null
    ?clearProviderWatch(id)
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
   located:['تم تحديد موقعك. لا توجد قراءة سرعة موثوقة حاليًا.','Location ready; reliable speed unavailable.'],
   approximate:['الموقع تقريبي. الإرشاد ينتظر قراءة أدق.','Approximate location; guidance needs a more precise fix.'],
   recovering:['جارٍ استعادة إشارة الموقع…','Reconnecting to location…'],
   tracking:['قراءة GPS فعلية داخل التطبيق — للاسترشاد فقط.','Live GPS speed in this app — informational only.'],
   stopped:['توقف مراقب سرعة GPS لهذه الشاشة. قد تستمر خدمة رحلة مفعّلة.','Screen GPS speed watcher stopped. An enabled trip service may continue.'],
   error:['تعذرت قراءة GPS. تحقق من إعدادات الموقع وحاول مجددًا.','GPS could not provide a reading. Check location settings and retry.'],
   'error-active':['انقطعت قراءة GPS. اضغط إيقاف لإغلاق الجلسة، ثم أعد المحاولة.','GPS reading failed. Tap Stop to close the session before retrying.']
  };
  const plugin=(root.Capacitor?.isNativePlatform?.()===true||root.TablohNativeApp===true)?(root.TablohDriveNative?.plugin('Geolocation')||root.Capacitor?.Plugins?.Geolocation):null;
  let session,wanted=false,navigationWanted=false,permissionPending=false,currentPhase='stopped',lastUpdate=null;
  let retrying=false,request=0,explicitStopped=false;
  function update({phase,kmh=null,timestamp=0,fix=null,mapFix=null}){
   if(retrying&&phase==='stopped')phase='recovering';
   currentPhase=phase;permissionPending=phase==='request';
   lastUpdate={phase,fix,mapFix,kmh};
   // In-memory, foreground-only map input. No second watch, persistence or upload.
   if(!doc.hidden||phase==='stopped')root.dispatchEvent?.(new CustomEvent('tabloh-gps-fix',{detail:doc.hidden?{phase,fix:null,mapFix:null,kmh:null}:lastUpdate}));
   if(phase==='waiting'&&doc.hidden){queueMicrotask(()=>{if(doc.hidden&&session)void session.stop()})}
   if(['denied','error','unsupported','unavailable'].includes(phase)){wanted=false;navigationWanted=false;}
   const valid=phase==='tracking'&&typeof kmh==='number'&&Number.isFinite(kmh);
   if(root.TablohSpeedSource)root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'watch',kmh:valid?kmh:null,timestamp}}));
   else speedNumber.textContent=valid?String(kmh):'—';
   if(!root.TablohSpeedSource)dial.setAttribute('aria-label',valid?say('السرعة من GPS: '+kmh+' كم/س','GPS speed: '+kmh+' km/h'):say('سرعة غير متاحة','Speed unavailable'));
   if(!root.TablohSpeedSource)description.textContent=valid
     ?say('القراءة من GPS الهاتف وليست من عداد السيارة. لا تعتمد عليها للقيادة.','Phone GPS estimate, not your car speedometer. Do not rely on it while driving.')
     :say('لا توجد قراءة سرعة موثوقة حاليًا.','No reliable speed reading available.');
   const label=say(...(phrases[phase]||phrases.error));
   if(status.textContent!==label)status.textContent=label;
   startButton.disabled=!plugin||phase==='request'||phase==='waiting'||phase==='weak'||phase==='located'||phase==='approximate'||phase==='recovering'||phase==='tracking'||phase==='error-active';
   stopButton.disabled=!plugin||!(phase==='request'||phase==='waiting'||phase==='weak'||phase==='located'||phase==='approximate'||phase==='recovering'||phase==='tracking'||phase==='error-active');
  }
  if(!plugin){update({phase:'unavailable'});return;}
  session=createSession(plugin,update);
  function start(prompt=true,forScreen=true){
   if(doc.hidden)return;
   if(forScreen)wanted=true;
   return session.start(prompt);
  }
  // The map can explicitly retry the same foreground session after a GPS error.
  async function retry(forScreen=true){
   if(retrying||doc.hidden||session.isPending())return;
   retrying=true;explicitStopped=false;const token=++request;
   try{await session.stop();if(token===request&&!doc.hidden)await start(true,forScreen)}finally{retrying=false}
  }
  root.TablohGpsScreen=Object.freeze({
   startIfGranted(){if(!explicitStopped)return start(false)},
   retry,
   acquireNavigation(){
    if(doc.hidden)return;
    navigationWanted=true;explicitStopped=false;
    if(currentPhase==='error-active')return retry(false);
    if(session.isActive()&&lastUpdate){
     root.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:lastUpdate}));
     return;
    }
    if(!session.isPending())return start(true,false);
   },
   releaseNavigation(){
    if(!navigationWanted)return;
    navigationWanted=false;
    if(!wanted){request++;void session.stop()}
   },
   locate(){
    if(doc.hidden||session.isPending())return;
    if(currentPhase==='error-active')return retry();
    if(!session.isActive()){explicitStopped=false;return start();}
   }
  });
  startButton.addEventListener('click',()=>{explicitStopped=false;void start()});
  stopButton.addEventListener('click',()=>{request++;explicitStopped=true;wanted=false;navigationWanted=false;void session.stop();});
  doc.addEventListener('visibilitychange',()=>{
   if(doc.visibilityState==='hidden'){if(retrying&&!permissionPending)request++;if(!permissionPending)void session.stop();}
   else if((wanted||navigationWanted)&&!session.isActive()&&!session.isPending())void session.start(false);
  });
  root.addEventListener('pagehide',()=>{request++;void session.stop();},{once:true});
  update({phase:'stopped'});
 }
 const api=Object.freeze({MAX_AGE_MS,MAX_ACCURACY_M,MAX_SPEED_MPS,speedKmh,locationFix,createCourseTracker,createSession});
 root.TablohGpsSpeed=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
