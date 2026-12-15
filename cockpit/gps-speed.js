/* Opt-in Android foreground speed display. No logging, tracking history or uploads. */
(function(root){
 'use strict';
 const MAX_AGE_MS=15000,MAX_ACCURACY_M=50,MAX_SPEED_MPS=100,MAP_ACCURACY_M=150;
 const RETRY_MS=[2000,5000,10000];
 const retryable=error=>['OS-PLUG-GLOC-0002','OS-PLUG-GLOC-0010'].includes(error?.code);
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
 function locationFix(position,now=Date.now(),maxAccuracy=MAX_ACCURACY_M,native=false){
  const c=position?.coords,t=position?.timestamp;
  if(!c||!Number.isFinite(t)||!Number.isFinite(now)||t>now+2000||now-t>MAX_AGE_MS||
   !Number.isFinite(c.latitude)||Math.abs(c.latitude)>85.05112878||
   !Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||
   !Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>maxAccuracy)return null;
  // Android's heading prioritizes the phone compass; course is Location.getBearing().
  const direction=native?c.course:c.heading;
  const heading=c.accuracy<=MAX_ACCURACY_M&&Number.isFinite(direction)&&direction>=0&&direction<360&&Number.isFinite(c.speed)&&c.speed>=1&&c.speed<=MAX_SPEED_MPS?direction:null;
  return {lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,heading,timestamp:t};
 }
 function observedCourse(previous,fix){
  if(!previous||!fix||previous.accuracy>20||fix.accuracy>20)return null;
  const seconds=(fix.timestamp-previous.timestamp)/1000;
  if(seconds<1||seconds>5)return null;
  const rad=Math.PI/180,x=((fix.lon-previous.lon+540)%360-180)*rad*Math.cos((fix.lat+previous.lat)/2*rad);
  const distance=6371008.8*Math.hypot(x,(fix.lat-previous.lat)*rad);
  if(distance<=Math.max(12,1.2*(fix.accuracy+previous.accuracy))||distance>100*seconds)return null;
  const a=previous.lat*rad,b=fix.lat*rad,delta=((fix.lon-previous.lon+540)%360-180)*rad;
  const east=Math.sin(delta)*Math.cos(b),north=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(delta);
  return (Math.atan2(east,north)/rad+360)%360;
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
 function createSession(plugin,notify,clock=()=>Date.now(),timers=root,{nativeCourse=false}={}){
  let generation=0,watchId=null,pending=false,requestingPermission=false,retryTimer=null,healthTimer=null,attempts=0;
  let lastFix=null,lastMapFix=null,lastReadingAt=null,providerIdle=null,unclearedId=null;
  const course=createCourseTracker();
  const report=phase=>notify({phase,kmh:null});
  async function clearWatch(id){
   unclearedId=id;
   try{await plugin.clearWatch({id})}catch(error){if(error?.code!=='OS-PLUG-GLOC-0012')throw error}
   unclearedId=null;
  }
  function closeWatch(id){
   const closing=Promise.resolve(providerIdle).then(()=>clearWatch(id));
   providerIdle=closing.catch(()=>{});
   const idle=providerIdle;
   return closing.finally(()=>{if(providerIdle===idle)providerIdle=null});
  }
  function cancelHealth(){if(healthTimer!==null)timers.clearTimeout(healthTimer);healthTimer=null}
  function cancelRetry(){if(retryTimer!==null)timers.clearTimeout(retryTimer);retryTimer=null}
  function checkHealth(action,ms=MAX_AGE_MS+1){
   cancelHealth();
   healthTimer=timers.setTimeout(()=>{healthTimer=null;action()},ms);
   healthTimer?.unref?.();
  }
  function publish(phase,now,kmh=null,timestamp=0){
   const fix=fresh(lastFix,now)?lastFix:null;
   const mapFix=fresh(lastMapFix,now)?lastMapFix:fix;
   notify({phase,kmh,timestamp,fix,mapFix});
  }
  function recover(token){
   if(token!==generation||retryTimer!==null)return;
   cancelHealth();course.reset();
   if(attempts>=RETRY_MS.length){
    publish('error-active',clock());return;
   }
   retryTimer=timers.setTimeout(()=>{
    retryTimer=null;
    if(token!==generation||watchId===null)return;
    const id=watchId;watchId=null;
    void start(false,true,id);
   },RETRY_MS[attempts++]);
   retryTimer?.unref?.();
   publish('recovering',clock());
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
   // A delayed native handle is cleaned up before a replacement can open.
   const startupExpired=()=>{
    if(token!==generation||!pending)return;
    generation++;pending=false;report('error-active');
   };
   if(!recovery)report('request');
   try{
    if(providerIdle||previousId!==null||unclearedId!==null){
     checkHealth(startupExpired);
     if(previousId!==null)await closeWatch(previousId);
     else{
      if(providerIdle)await providerIdle;
      if(token===generation&&unclearedId!==null)await closeWatch(unclearedId);
     }
     if(token!==generation)return false;
     cancelHealth();
    }
    let permission=await plugin.checkPermissions();
    if(token!==generation)return false;
    if(permission?.location!=='granted'&&permission?.coarseLocation!=='granted'&&prompt){
     requestingPermission=true;
     try{permission=await plugin.requestPermissions({permissions:['location']})}
     finally{if(token===generation)requestingPermission=false}
    }
    if(token!==generation)return false;
    const precise=permission?.location==='granted';
    if(!precise&&permission?.coarseLocation!=='granted'){report('denied');return false;}
    if(!precise){lastFix=null;if(!lastMapFix?.approximatePermission)lastMapFix=null;course.reset()}
    if(!recovery)report('waiting');
    let finishOpen;
    const opening=new Promise(resolve=>{finishOpen=resolve});
    providerIdle=opening;
    let receivedAt=null,terminal=false,startupError=null;
    checkHealth(startupExpired);
    try{
     const onPosition=(position,error)=>{

      if(token!==generation)return;
      const now=clock();
      if(error){
       if(watchId===null){startupError=error;return}
       course.reset();
       if(retryable(error)){recover(token);return;}
       terminal=true;cancelRetry();cancelHealth();lastFix=null;lastMapFix=null;report('error-active');return;
      }
      const timestamp=position?.timestamp;
      if(Number.isFinite(timestamp)&&timestamp<=now+2000&&now-timestamp<=MAX_AGE_MS){
       if(lastReadingAt!==null&&timestamp<lastReadingAt)return;
       lastReadingAt=timestamp;
      }
      const fix=precise?locationFix(position,now,MAX_ACCURACY_M,nativeCourse):null;
      const speed=position?.coords?.speed;
      const displaced=nativeCourse&&(speed===0||speed==null)?observedCourse(lastFix,fix):null;
      const contradictoryZero=speed===0&&displaced!==null;
      if(fix&&(!lastFix||fix.timestamp>lastFix.timestamp))fix.heading=course.direction(fix,speed)??displaced;
      else if(fix&&lastFix?.timestamp===fix.timestamp)fix.heading=lastFix.heading;
      const mapFix=fix||locationFix(position,now,MAP_ACCURACY_M,nativeCourse);
      if(mapFix){
       if(!precise)mapFix.approximatePermission=true;
       startupError=null;
       if(receivedAt===null||mapFix.timestamp>receivedAt||terminal){
        const advancing=!lastMapFix||mapFix.timestamp>lastMapFix.timestamp;
        receivedAt=mapFix.timestamp;terminal=false;
        if(advancing){cancelRetry();attempts=0;}
        if(watchId!==null&&retryTimer===null)checkHealth(()=>recover(token),MAX_AGE_MS+1-Math.max(0,now-mapFix.timestamp));
       }
       if(!lastMapFix||mapFix.timestamp>=lastMapFix.timestamp)lastMapFix=mapFix;
       if(fix&&(!lastFix||fix.timestamp>=lastFix.timestamp))lastFix=fix;
      }
      const kmh=precise&&!contradictoryZero?speedKmh(position,now):null;
      publish(kmh!==null?'tracking':fresh(lastFix,now)?'located':fresh(lastMapFix,now)?'approximate':'weak',now,kmh,timestamp);
     };
     const proposedId=await plugin.watchPosition({
      enableHighAccuracy:precise,timeout:35000,maximumAge:10000,
      minimumUpdateInterval:1000,interval:2000,enableLocationFallback:true
     },onPosition);
     if(token!==generation){
      if(typeof proposedId==='string'&&proposedId)await clearWatch(proposedId).catch(()=>{});
      return false;
     }
     if(typeof proposedId!=='string'||!proposedId){
      cancelHealth();report('error');return false;
     }
     watchId=proposedId;
     if(startupError)onPosition(null,startupError);
     if(!terminal&&retryTimer===null)checkHealth(()=>recover(token),receivedAt===null?MAX_AGE_MS+1:MAX_AGE_MS+1-Math.max(0,clock()-receivedAt));
     return true;
    }finally{if(providerIdle===opening)providerIdle=null;finishOpen()}
   }catch{
    if(token===generation){cancelHealth();report('error-active')}
    return false;
   }finally{
    if(token===generation)pending=false;
   }
  }
  function stop(){
   ++generation;pending=false;requestingPermission=false;cancelRetry();cancelHealth();attempts=0;lastFix=null;lastMapFix=null;lastReadingAt=null;course.reset();
   const id=watchId??unclearedId;watchId=null;report('stopped');
   return id!==null?closeWatch(id).catch(()=>{}):Promise.resolve();
  }
  return Object.freeze({start,stop,isActive:()=>watchId!==null,isPending:()=>pending,isRequestingPermission:()=>requestingPermission});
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
  let session,wanted=false,navigationWanted=false,currentPhase='stopped',lastUpdate=null;
  let retrying=false,request=0,explicitStopped=false;
  const networkRecovery=createNetworkRecoveryGate();
  function update({phase,kmh=null,timestamp=0,fix=null,mapFix=null}){
   if(retrying&&phase==='stopped')phase='recovering';
   currentPhase=phase;
   if(phase==='tracking'&&Number.isFinite(kmh)&&Number.isSafeInteger(timestamp)&&timestamp<=Date.now()&&Date.now()-timestamp<=MAX_AGE_MS)networkRecovery.reset();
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
  session=createSession(plugin,update,()=>Date.now(),root,{nativeCourse:true});
  function start(prompt=true,forScreen=true){
   if(doc.hidden)return;
   if(forScreen)wanted=true;
   return session.start(prompt);
  }
  // The map can explicitly retry the same foreground session after a GPS error.
  async function retry(forScreen=true,prompt=true,allowed=()=>true){
   if(retrying||doc.hidden||session.isPending()||!allowed())return false;
   retrying=true;explicitStopped=false;const token=++request;
   try{await session.stop();if(token===request&&!doc.hidden&&allowed()){await start(prompt,forScreen);return true}return false}finally{retrying=false}
  }
  const reviewedRecovery=createReviewedRecoveryGate();
  async function requestReviewedRecovery(allowed){
   if(typeof allowed!=='function'||!allowed()||!reviewedRecovery.claim({phase:currentPhase,wanted,navigationWanted,hidden:doc.hidden,explicitStopped,retrying,pending:session.isPending()}))return 'unavailable';
   try{return await retry(wanted,false,allowed)?'requested':'cancelled'}catch{return 'unconfirmed'}
  }
  root.TablohGpsScreen=Object.freeze({
   startIfGranted(){if(!explicitStopped)return start(false)},
   retry,requestReviewedRecovery,
   isRequestingPermission:session.isRequestingPermission,
   acquireNavigation(prompt=true){
    if(doc.hidden||(!prompt&&explicitStopped))return;
    navigationWanted=true;explicitStopped=false;
    if(currentPhase==='error-active')return retry(false,prompt);
    if(session.isActive()&&lastUpdate){
     root.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:lastUpdate}));
     return;
    }
    if(!session.isPending())return start(prompt,false);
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
  startButton.addEventListener('click',()=>{networkRecovery.reset();explicitStopped=false;void start()});
  stopButton.addEventListener('click',()=>{networkRecovery.reset();request++;explicitStopped=true;wanted=false;navigationWanted=false;void session.stop();});
  doc.addEventListener('visibilitychange',()=>{
   if(doc.hidden){
    if(session.isRequestingPermission())return;
    if(retrying)request++;
    void session.stop();
   }
   else if((wanted||navigationWanted)&&!session.isActive()&&!session.isPending())void session.start(false);
  });
  const networkRetry=()=>{if(networkRecovery.claim({phase:currentPhase,wanted,navigationWanted,hidden:doc.hidden,explicitStopped,retrying,pending:session.isPending()}))return retry(wanted,false)};
  const networkAllowed=()=>currentPhase==='error-active'&&(wanted||navigationWanted)&&!doc.hidden&&!explicitStopped&&!retrying&&!session.isPending();
  if(root.TablohServiceRecovery)root.TablohServiceRecovery.online.register('navigation',{allowed:networkAllowed,run:networkRetry});
  else root.addEventListener('online',networkRetry);
  root.addEventListener('pagehide',()=>{request++;void session.stop();},{once:true});
  update({phase:'stopped'});
 }
 // Explicit parked review may retry an already-requested failed foreground
 // location owner. It cannot enable a stopped service or request permission.
 function createReviewedRecoveryGate(clock=Date.now){
  let last=null;
  return Object.freeze({claim(state){
   const now=clock();
   if(!Number.isSafeInteger(now)||state?.phase!=='error-active'||!(state.wanted===true||state.navigationWanted===true)||state.hidden!==false||state.explicitStopped!==false||state.retrying!==false||state.pending!==false||last!==null&&(now<last||now-last<30000))return false;
   last=now;return true;
  }});
 }
 function createNetworkRecoveryGate(){
  let used=false;
  return Object.freeze({
   reset(){used=false},
   claim({phase,wanted,navigationWanted,hidden,explicitStopped,retrying,pending}){
    if(used||phase!=='error-active'||(!wanted&&!navigationWanted)||hidden||explicitStopped||retrying||pending)return false;
    used=true;return true;
   }
  });
 }
 const api=Object.freeze({MAX_AGE_MS,MAX_ACCURACY_M,MAX_SPEED_MPS,speedKmh,locationFix,observedCourse,createCourseTracker,createSession,createNetworkRecoveryGate,createReviewedRecoveryGate});
 root.TablohGpsSpeed=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
