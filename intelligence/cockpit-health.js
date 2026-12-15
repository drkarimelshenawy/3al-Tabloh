/* Foreground-only consumer of existing cockpit observations. No probe or extra sensor watch. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./system-health.js'));
  else factory(root.TablohSystemHealth).mount(root);
})(globalThis, function (policy) {
  'use strict';
  const sources = ['gps', 'obd', 'internet'];
  const age = { gps: 15000, obd: 15000 };
  const labels = {
    gps: ['إشارة الموقع (GPS)', 'Location signal (GPS)'],
    obd: ['اتصال محوّل OBD', 'OBD adapter connection'],
    internet: ['اتصال الشبكة', 'Network connection'],
    ready: ['قراءة حديثة', 'Recent location fix'],
    limited: ['دقة محدودة', 'Limited accuracy'],
    unavailable: ['غير متاح على هذه الشاشة', 'Unavailable on this screen'],
    disabled: ['متابعة الموقع متوقفة', 'Location watcher stopped'],
    connected: ['المحوّل متصل', 'Adapter connected'],
    disconnected: ['انقطع اتصال المحوّل', 'Adapter disconnected'],
    offline: ['الجهاز غير متصل بالشبكة', 'Device offline'],
    stale: ['آخر قراءة قديمة', 'Last observation is stale'],
    unknown: ['لم يتم التحقق', 'Not verified'],
  };

  const advice = {
    gps: {
      'not-observed': ['ابدأ قراءة الموقع من الإعدادات عند التوقف؛ لا توجد قراءة مؤكدة.', 'While parked, start the location reader if needed; no observation is verified.'],
      limited: ['راجع سماح الموقع الدقيق واتجه لمكان مفتوح عند التوقف.', 'While parked, check precise location permission and try an open area.'],
      stale: ['آخر عينة انتهت صلاحيتها. راجع حالة خدمة الموقع عند التوقف.', 'The last sample expired. Check the location service while parked.'],
      unavailable: ['راجع صلاحية الموقع وخدمة الموقع في إعدادات الجهاز عند التوقف.', 'While parked, check location permission and device location services.'],
      disabled: ['متابعة الموقع متوقفة؛ شغّلها يدويًا عند الحاجة.', 'Location monitoring is stopped; enable it manually when needed.'],
    },
    obd: {
      'not-observed': ['لا توجد حالة اتصال مؤكدة. راجع المحوّل المختار عند التوقف.', 'No adapter connection is verified. Check the selected adapter while parked.'],
      disconnected: ['راجع تغذية المحوّل ووسيلة الاتصال وصلاحياتها عند التوقف.', 'While parked, check adapter power, transport and permissions.'],
      stale: ['لم تصل حالة حديثة من المحوّل؛ لا تستنتج أن المحرك توقف.', 'No recent adapter observation; this does not establish engine shutdown.'],
    },
    internet: {
      offline: ['الجهاز يبلغ عن عدم الاتصال. راجع الشبكة؛ لا تفصل محوّل Wi-Fi تلقائيًا.', 'The device reports offline. Check network settings; do not automatically disconnect a Wi-Fi adapter.'],
      'not-observed': ['اتصال الإنترنت الفعلي غير متحقق؛ وجود شبكة لا يكفي.', 'Internet reachability is unverified; a network connection alone is insufficient.'],
    },
  };
  function guidance(records, en) {
    return records.flatMap(row => {
      const pair = advice[row.channel]?.[row.reason];
      return pair ? [{channel:row.channel, text:pair[en ? 1 : 0]}] : [];
    });
  }

  function collect(clock = Date.now) {
    const observations = Object.create(null);
    let hasSeenObd = false;
    let offline = false;
    let gpsDiagnostic = null, lastGpsPhase = null;
    function set(channel, state, at = clock()) { observations[channel] = { state, at }; }
    return Object.freeze({
      gps(detail = {}) {
        const phase = detail?.phase;
        if (phase === 'tracking' || phase === 'located' || phase === 'approximate' || phase === 'weak') {
          const fix = detail.fix || detail.mapFix;
          if (Number.isSafeInteger(fix?.timestamp) && fix.timestamp >= 0 && fix.timestamp <= clock() + 1000) {
            const precise = (phase === 'located' || phase === 'tracking') && detail.fix === fix &&
              Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 50 && fix.approximatePermission !== true;
            const previous = observations.gps;
            // A delayed position must not overwrite a newer state or refresh its age.
            if ((!previous || previous.at <= fix.timestamp) && (!gpsDiagnostic || gpsDiagnostic.at <= fix.timestamp)) {
              set('gps', precise ? 'ready' : 'limited', fix.timestamp);
              gpsDiagnostic = { at:fix.timestamp, accuracy: Number.isFinite(fix.accuracy) && fix.accuracy >= 0 ? fix.accuracy : null, approximate: phase === 'approximate' || fix.approximatePermission === true };
              lastGpsPhase = phase;
            }
          }
        } else if (phase === 'stopped') { set('gps', 'disabled'); gpsDiagnostic=null; lastGpsPhase=phase; }
        else if (['unavailable', 'denied', 'unsupported', 'error', 'error-active'].includes(phase)) { set('gps', 'unavailable'); gpsDiagnostic=null; lastGpsPhase=phase; }
        else if (['request', 'waiting', 'recovering'].includes(phase)) { delete observations.gps; gpsDiagnostic=null; lastGpsPhase=phase; }
      },
      obd(detail) {
        if (detail?.connected === true) { hasSeenObd = true; set('obd', 'connected'); }
        else if (detail?.connected === false && hasSeenObd) set('obd', 'disconnected');
      },
      network(isOnline) { offline = isOnline === false; },
      reset() { for (const source of sources) delete observations[source]; hasSeenObd = false; offline = false; gpsDiagnostic=null; lastGpsPhase=null; },
      gpsDiagnostics() {
        const now=clock();
        const fresh=gpsDiagnostic && now-gpsDiagnostic.at<=age.gps && gpsDiagnostic.at<=now+1000;
        return Object.freeze({
          phase:lastGpsPhase,
          accuracyM:fresh ? gpsDiagnostic.accuracy : null,
          ageMs:fresh ? Math.max(0,now-gpsDiagnostic.at) : null,
          approximate:fresh ? gpsDiagnostic.approximate : null,
          stale:!!gpsDiagnostic&&!fresh,
        });
      },
      read() {
        const now = clock();
        const current = { ...observations };
        // navigator.onLine can report false for offline but true does not prove Internet reachability.
        if (offline) current.internet = { state: 'offline', at: now };
        const records = policy.assess(current, now).records.filter(({ channel }) => sources.includes(channel));
        return Object.freeze(records);
      },
      millisecondsUntilStale() {
        const now = clock();
        const delays = Object.keys(age).flatMap(channel => observations[channel] ?
          [observations[channel].at + age[channel] - now + 1] : []).filter(delay => delay > 0);
        return delays.length ? Math.min(...delays) : null;
      },
    });
  }

  // Normalize only the small native snapshot contract; no device IDs, temperatures or raw details.
  function nativeDeviceSnapshot(value){
   if(value?.schema!==1)return null;
   const permission=x=>['granted','denied','not-required','unknown'].includes(x)?x:'unknown';
   const thermal=['none','light','moderate','severe','critical','emergency','shutdown'];
   const percent=Number.isInteger(value.batteryPercent)&&value.batteryPercent>=0&&value.batteryPercent<=100?value.batteryPercent:null;
   const charging=typeof value.charging==='boolean'?value.charging:null;
   return Object.freeze({
    battery:percent!==null&&charging!==null?{percent,charging,low:percent<=15&&!charging}:null,
    powerSaver:typeof value.powerSaver==='boolean'?value.powerSaver:null,
    thermal:Number.isInteger(value.thermalStatus)&&value.thermalStatus>=0&&value.thermalStatus<thermal.length?thermal[value.thermalStatus]:null,
    bluetooth:['enabled','disabled','unsupported'].includes(value.bluetooth)?value.bluetooth:null,
    bluetoothConnect:permission(value.bluetoothConnect),bluetoothScan:permission(value.bluetoothScan),backgroundLocation:permission(value.backgroundLocation)
   });
  }

  // A stationary reading expires even if the speed producer stops sending events.
  function createStationaryGate(win,onUnsafe,clock=Date.now){
   let sample=null,lastAt=null,lastKmh=null,timer=null,armed=false;
   const disarm=()=>{armed=false;if(timer!==null)win.clearTimeout?.(timer);timer=null};
   const fresh=()=>!!sample&&clock()>=sample.at&&clock()-sample.at<=5000&&sample.kmh<=2;
   function schedule(){
    if(timer!==null)win.clearTimeout?.(timer);timer=null;
    if(armed&&fresh()&&typeof win.setTimeout==='function')timer=win.setTimeout(()=>{timer=null;if(!fresh()){disarm();onUnsafe()}else schedule()},Math.max(1,5001-(clock()-sample.at)));
   }
   function update(value){
    const now=clock(),at=value?.timestamp,kmh=value?.kmh;
    const valid=['gps','obd'].includes(value?.source)&&Number.isSafeInteger(at)&&at>=0&&at<=now&&now-at<=5000&&Number.isFinite(kmh)&&kmh>=0&&kmh<=360;
    if(!valid||lastAt!==null&&(at<lastAt||at===lastAt&&(!sample||kmh!==lastKmh))){sample=null;disarm();onUnsafe();return}
    lastAt=at;lastKmh=kmh;sample={at,kmh};
    if(!fresh()){disarm();onUnsafe();return}
    schedule();
   }
   function reset(){sample=null;lastAt=lastKmh=null;disarm();onUnsafe()}
   return Object.freeze({fresh,update,reset,disarm,arm:()=>{armed=true;schedule()}});
  }

  function checkup(win){
 const nav=win.navigator||{};
 const permissionState=value=>['granted','denied','prompt','prompt-with-rationale'].includes(value)?(value==='prompt-with-rationale'?'prompt':value):'unknown';
 const attempt=async fn=>{try{return await fn()}catch{return null}};
 const native=win.Capacitor?.isNativePlatform?.()===true;
 const bytes=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const storagePlugin=()=>win.TablohDriveNative?.plugin('TablohOfflineTrip')||win.Capacitor?.Plugins?.TablohOfflineTrip;
 const checks=[
  attempt(async()=>{
   if(typeof nav.getBattery!=='function')return null;
   const v=await nav.getBattery();
   if(!Number.isFinite(v?.level)||v.level<0||v.level>1||typeof v.charging!=='boolean')return null;
   return {percent:Math.round(v.level*100),charging:v.charging,low:v.level<=0.15&&!v.charging};
  }),
  attempt(async()=>{
   if(typeof nav.storage?.estimate!=='function')return null;
   const x=await nav.storage.estimate();
   if(!Number.isFinite(x?.usage)||!Number.isFinite(x?.quota)||x.usage<0||x.quota<=0)return null;
   return {usedPercent:Math.min(100,Math.round(x.usage/x.quota*100)),limited:x.usage/x.quota>=0.9};
  }),
  attempt(async()=>{
   if(native){
    const geo=win.TablohDriveNative?.plugin('Geolocation')||win.Capacitor?.Plugins?.Geolocation;
    if(typeof geo?.checkPermissions!=='function')return null;
    const p=await geo.checkPermissions();
    const precise=permissionState(p?.location),approximate=permissionState(p?.coarseLocation);
    return {scope:'native-location',state:precise==='granted'?'granted':approximate==='granted'?'approximate':precise};
   }
   if(typeof nav.permissions?.query!=='function')return null;
   const p=await nav.permissions.query({name:'geolocation'});
   return {scope:'browser-location',state:permissionState(p?.state)};
  }),
  attempt(async()=>{
   if(native){
    const notices=win.Capacitor?.Plugins?.LocalNotifications;
    if(typeof notices?.checkPermissions!=='function')return null;
    return {scope:'native-notifications',state:permissionState((await notices.checkPermissions())?.display)};
   }
   if(!win.Notification)return null;
   return {scope:'browser-notifications',state:win.Notification.permission==='default'?'prompt':permissionState(win.Notification.permission)};
  }),
  attempt(async()=>{
   if(!native)return null;
   const plugin=storagePlugin();if(typeof plugin?.storageSummary!=='function')return null;
   const x=await plugin.storageSummary();if(x?.schema!==1)return null;
   const availableBytes=bytes(x.availableBytes);
   const packagesBusy=typeof x.packageBusy==='boolean'?x.packageBusy:null;
   const partialBytes=packagesBusy===false?bytes(x.partialBytes):null;
   return {availableBytes,partialBytes,packagesBusy};
  }),
  attempt(async()=>{
   if(!native)return null;
   const plugin=storagePlugin();if(typeof plugin?.appStorageStats!=='function')return null;
   const x=await plugin.appStorageStats(),appBytes=bytes(x?.appBytes),dataBytes=bytes(x?.dataBytes),cacheBytes=bytes(x?.cacheBytes);
   if(appBytes===null&&dataBytes===null&&cacheBytes===null)return null;
   return {appBytes,dataBytes,cacheBytes};
  }),
  attempt(async()=>{
   if(!native)return null;
   const drive=win.TablohDriveNative?.plugin('TablohDrive')||win.Capacitor?.Plugins?.TablohDrive;
   if(typeof drive?.deviceCheckup!=='function')return null;
   return nativeDeviceSnapshot(await drive.deviceCheckup());
  }),
 ];
 return Promise.all(checks).then(([battery,storage,location,notifications,nativeStorage,appStorage,nativeDevice])=>Object.freeze({
  battery:battery||nativeDevice?.battery||null,storage,location,notifications,nativeStorage,appStorage,nativeDevice,
  network:nav.onLine===false?'offline':'unverified',
  dataSaver:typeof nav.connection?.saveData==='boolean'?nav.connection.saveData:null,
 }));
}
  function mountCheckup(win,panel){
 const doc=win.document;
 if(typeof panel.append!=='function')return;
 const button=doc.createElement('button'),out=doc.createElement('div');
 button.type='button';button.dataset.systemCheckup='true';out.setAttribute('role','status');
 const en=()=>doc.documentElement.lang==='en';
 const say=(ar,eng)=>en()?eng:ar;
 button.textContent=say('فحص حالة الجهاز والصلاحيات بعد الركن','Check device and permissions while parked');
 panel.append(button,out);
 let serial=0,timer=null,cancelWait=null,knownMoving=false;
 const stationarity=createStationaryGate(win,()=>clear());
 const outer=panel.parentElement?.closest?.('details');
 const visible=()=>panel.open&&(!outer||outer.open)&&!knownMoving&&(!['drive','autohome'].includes(doc.body?.dataset.runtime)||stationarity.fresh())&&!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&!doc.documentElement.dataset.managedCockpitBlocked;
 function clear(){
  stationarity.disarm();serial++;if(timer!==null)win.clearTimeout(timer);timer=null;cancelWait?.(null);cancelWait=null;
  out.replaceChildren();button.disabled=false;
 }
 button.onclick=async()=>{
  if(!visible()||button.disabled)return;
  clear();stationarity.arm();const mark=serial;button.disabled=true;
  out.textContent=say('جارٍ قراءة الحالات المتاحة…','Reading available status…');
  const timeout=new Promise(resolve=>{cancelWait=resolve;timer=win.setTimeout(()=>resolve(null),4500)});
  let result=null;
  try{result=await Promise.race([checkup(win),timeout])}catch{}
  if(mark!==serial)return;
  if(timer!==null)win.clearTimeout(timer);timer=null;cancelWait=null;
  button.disabled=false;
  if(!visible()){clear();return}
  out.replaceChildren();
  const add=(label,value)=>{const p=doc.createElement('p');p.textContent=label+': '+value;out.append(p)};
  const unknown=say('غير متحقق','Not verified');
  const pstate=x=>({granted:say('مسموح','Granted'),denied:say('مرفوض','Denied'),prompt:say('لم يتم السماح بعد','Not yet granted'),approximate:say('تقريبي فقط','Approximate only'),'not-required':say('غير مطلوبة في إصدار النظام','Not required on this OS version')})[x?.state]||unknown;
  if(!result){add(say('الفحص','Checkup'),say('تعذرت القراءة؛ لا يوجد تغيير في الإعدادات.','Reading timed out; settings were not changed.'));return}
  add(say('بطارية الجهاز','Device battery'),result.battery?result.battery.percent+'% · '+(result.battery.charging?say('يشحن','Charging'):say('لا يشحن','Not charging')):unknown);
  if(result.battery&&typeof win.CustomEvent==='function'&&typeof win.dispatchEvent==='function')win.dispatchEvent(new win.CustomEvent('tabloh-device-power-check',{detail:{low:result.battery.low,at:Date.now()}}));
  if(result.battery?.low)add(say('اقتراح الطاقة','Power suggestion'),say('اشحن الجهاز عند التوقف؛ لن يتم إيقاف الرحلة أو الملاحة تلقائيًا.','Charge while parked; trips and navigation will not be stopped automatically.'));
  add(say('مساحة تخزين التطبيق المقدرة (ليست مساحة الجهاز)','Estimated app origin quota use (not device storage)'),result.storage?result.storage.usedPercent+'%':unknown);
  if(result.storage?.limited)add(say('اقتراح التخزين','Storage suggestion'),say('راجع التنزيلات من مديرها الحالي؛ لن يُحذف شيء تلقائيًا.','Review downloads in their existing manager; nothing is deleted automatically.'));
  if(result.nativeStorage||result.appStorage){
   const formatBytes=n=>Number.isSafeInteger(n)?new Intl.NumberFormat(en()?'en-GB':'ar-EG',{maximumFractionDigits:1}).format(n/1048576)+' MiB':unknown;
   add(say('المتاح على وحدة تخزين التطبيق','Available on app storage volume'),formatBytes(result.nativeStorage?.availableBytes));
   add(say('حزم خرائط جزئية محفوظة','Saved partial map packages'),result.nativeStorage?.packagesBusy===true?say('التنزيل قيد العمل؛ القياس غير مستقر','Download active; measurement unstable'):formatBytes(result.nativeStorage?.partialBytes));
   add(say('حجم التطبيق حسب Android','Android app size'),formatBytes(result.appStorage?.appBytes));
   add(say('بيانات التطبيق (تشمل الكاش)','App data (includes cache)'),formatBytes(result.appStorage?.dataBytes));
   add(say('الكاش (جزء من البيانات)','Cache (part of data)'),formatBytes(result.appStorage?.cacheBytes));
  }
  add(result.location?.scope==='native-location'?say('صلاحية الموقع الدقيق','Precise location permission'):say('صلاحية الموقع (لا تثبت الدقة)','Location permission (does not prove precision)'),pstate(result.location));
  add(say('صلاحية الإشعارات','Notification permission'),pstate(result.notifications));
  add(say('حالة الشبكة','Network status'),result.network==='offline'?say('الجهاز يبلغ عن عدم الاتصال','Device reports offline'):say('الوصول للإنترنت غير متحقق','Internet reachability unverified'));
  add(say('توفير البيانات المبلغ عنه','Reported data saver'),result.dataSaver===null?unknown:result.dataSaver?say('مفعّل','On'):say('غير مفعّل','Off'));
  if(result.dataSaver===true||result.network==='offline')add(say('اقتراح الاتصال','Connection suggestion'),say('استخدم الخرائط المحفوظة إن كانت تغطي المسار، وأجّل التنزيلات الاختيارية. لا يتم تبديل شبكة OBD أو إيقاف الملاحة.','Use saved maps if they cover the route and defer optional downloads. OBD network and navigation are not changed.'));
  const device=result.nativeDevice;
  const thermalLabels={none:say('لا ضغط حراري مُبلغ عنه','No reported thermal pressure'),light:say('خفيف','Light'),moderate:say('متوسط','Moderate'),severe:say('شديد','Severe'),critical:say('حرج','Critical'),emergency:say('طارئ','Emergency'),shutdown:say('إيقاف حراري','Thermal shutdown')};
  add(say('الحالة الحرارية حسب Android (ليست درجة حرارة)','Android thermal status (not a temperature)'),thermalLabels[device?.thermal]||unknown);
  add(say('وضع توفير الطاقة في Android','Android power saver'),typeof device?.powerSaver==='boolean'?(device.powerSaver?say('مفعّل','On'):say('متوقف','Off')):unknown);
  add(say('راديو البلوتوث (ليس اتصال OBD)','Bluetooth radio (not OBD connection)'),({enabled:say('مفعّل','Enabled'),disabled:say('متوقف','Off'),unsupported:say('غير مدعوم','Unsupported')})[device?.bluetooth]||unknown);
  if(device){
   add(say('صلاحية اتصال Bluetooth','Bluetooth connect permission'),pstate({state:device.bluetoothConnect}));
   add(say('صلاحية البحث عن Bluetooth','Bluetooth scan permission'),pstate({state:device.bluetoothScan}));
   add(say('صلاحية الموقع في الخلفية','Background location permission'),pstate({state:device.backgroundLocation}));
   if(['severe','critical','emergency','shutdown'].includes(device.thermal))add(say('اقتراح الحرارة','Thermal suggestion'),say('أجّل التنزيلات والفحص الاختياري وراجع تبريد الجهاز عند التوقف. لن يتم إيقاف خدمات القيادة تلقائيًا.','Defer optional downloads and checks; review device cooling while parked. Driving services are not stopped automatically.'));
   if(device.bluetoothConnect==='denied'||device.bluetoothScan==='denied')add(say('اقتراح الصلاحيات','Permission suggestion'),say('راجع أذونات الأجهزة القريبة في إعدادات Android فقط إذا كنت تستخدم محوّل Bluetooth.','Review Nearby devices permissions in Android settings only if you use a Bluetooth adapter.'));
  }
  const note=doc.createElement('p');note.textContent=say('لقطة وقت الفحص فقط، بدون طلب صلاحيات أو تعديل إعدادات أو قياس درجات حرارة مباشرة.','Snapshot at check time only; no permission prompts, settings changes or direct temperature measurements.');out.append(note);
 };
 panel.addEventListener('toggle',()=>{if(!panel.open)clear()});
 outer?.addEventListener('toggle',()=>{if(!outer.open)clear()});
 win.addEventListener('tabloh-speed',event=>{knownMoving=Number.isFinite(event.detail?.kmh)&&event.detail.kmh>2;stationarity.update(event.detail)});
 doc.addEventListener('tabloh-cockpit-blocked',stationarity.reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stationarity.reset()});
 win.addEventListener('pagehide',stationarity.reset);
 win.addEventListener('tabloh-active-vehicle',stationarity.reset);
 if(win.MutationObserver&&doc.body)new win.MutationObserver(()=>{if(!visible())clear()}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
}

  function assistantSuggestions(records){
 const codes=new Set(),items=[];
 for(const row of Array.isArray(records)?records.slice(0,16):[]){
  if(!row||!['gps','obd','internet'].includes(row.channel)||!['degraded','unknown'].includes(row.state))continue;
  if(row.reason==='stale'?row.state!=='unknown':row.state!=='degraded')continue;
  const key=row.channel+':'+row.reason;
  if(codes.has(key))continue;codes.add(key);
  if(['gps:limited','gps:stale','gps:unavailable'].includes(key))items.push({id:'location',priority:2});
  if(key==='obd:disconnected')items.push({id:'adapter',priority:2});
  if(key==='internet:offline')items.push({id:'offline',priority:1});
 }
 return [...new Map(items.map(x=>[x.id,x])).values()].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
  // Fixed read-only intents, not a general text or native command interpreter.
  function commandKey(value){
   return typeof value==='string'&&value.length<=120?value.normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim().replace(/\s+/g,' '):'';
  }
  const COMMANDS=Object.freeze(Object.fromEntries(Object.entries({
   gps:['gps','location','check gps','check location','الموقع','فحص الموقع','حالة الموقع','جي بي اس'],
   obd:['obd','adapter','check obd','check adapter','المحول','فحص المحول','حالة المحول','فحص او بي دي'],
   internet:['internet','network','check network','الانترنت','الشبكة','فحص الشبكة','حالة الاتصال'],
   battery:['battery','check battery','البطارية','فحص البطارية','حالة البطارية'],
   storage:['storage','check storage','التخزين','المساحة','فحص التخزين','مساحة الجهاز'],
   permissions:['permissions','check permissions','الاذونات','الصلاحيات','فحص الصلاحيات'],
   thermal:['temperature','thermal status','الحرارة','الحالة الحرارية'],
   checks:['suggest checks','system check','فحص النظام','اقترح فحص'],
   report:['support report','preview report','تقرير الدعم','معاينة التقرير'],
   maps:['open maps','open navigation','افتح الخرائط','افتح الملاحة'],
   trips:['open trips','open trip manager','افتح الرحلات','افتح ادارة الرحلة'],
   media:['open media','افتح الوسائط','افتح الموسيقى'],
   notices:['open notifications','افتح التنبيهات','افتح الاشعارات'],
   automation:['open automation','افتح الاتمتة','افتح القواعد']
  }).flatMap(([id,words])=>words.map(word=>[commandKey(word),id]))));
  function assistantCommand(value){
   const key=commandKey(value);return Object.hasOwn(COMMANDS,key)?COMMANDS[key]:null;
  }
  const ASSISTANT_TARGETS=Object.freeze({maps:'navigationPanel',trips:'tripTrackingPanel',media:'localMediaPanel',notices:'[data-local-notification-center]',automation:'[data-automation-center]'});
  function openAssistantTarget(doc,id,allowed){
   if(!Object.hasOwn(ASSISTANT_TARGETS,id)||typeof allowed!=='function'||!allowed())return false;
   const selector=ASSISTANT_TARGETS[id],target=selector.startsWith('[')?doc.querySelector(selector):doc.getElementById(selector);
   if(!target||!target.isConnected||target.tagName!=='DETAILS')return false;
   const chain=[];for(let n=target;n;n=n.parentElement)if(n.tagName==='DETAILS')chain.unshift(n);
   if(chain.some(n=>n.hidden)||!allowed())return false;
   for(const n of chain)n.open=true;
   target.querySelector('summary')?.scrollIntoView?.({block:'nearest'});return true;
  }
  function localVoiceAvailable(win){
   const api=win.SpeechRecognition||win.webkitSpeechRecognition;
   return typeof api==='function'&&typeof api.available==='function'&&'processLocally' in api.prototype?api:null;
  }
  function mountAssistant(win,panel,readings){
 const doc=win.document;
 if(typeof panel.append!=='function'||!win.TablohSupportReport)return;
 const en=()=>doc.documentElement.lang==='en',say=(a,b)=>en()?b:a;
 const area=doc.createElement('details'),heading=doc.createElement('summary'),ask=doc.createElement('button'),preview=doc.createElement('button'),copy=doc.createElement('button'),out=doc.createElement('div'),report=doc.createElement('textarea'),notice=doc.createElement('p');
 heading.textContent=say('مساعد التابلوه المحلي','Local Tabloh assistant');ask.textContent=say('اقترح خطوات الفحص','Suggest checks');preview.textContent=say('معاينة تقرير الدعم المنقح','Preview redacted support report');copy.textContent=say('نسخ التقرير بعد مراجعته','Copy reviewed report');
 for(const button of [ask,preview,copy])button.type='button';
 report.readOnly=true;report.rows=6;report.hidden=copy.hidden=true;report.setAttribute('aria-label',say('معاينة تقرير الدعم','Support report preview'));notice.setAttribute('role','status');
 area.append(heading,ask,preview,out,report,copy,notice);panel.append(area);
 const command=doc.createElement('input'),runCommand=doc.createElement('button'),voice=doc.createElement('button'),commandHelp=doc.createElement('p'),commandOut=doc.createElement('div');
 command.type='text';command.maxLength=120;command.autocomplete='off';command.placeholder=say('مثال: فحص البطارية','Example: check battery');command.setAttribute('aria-label',say('أمر المساعد المحلي','Local assistant command'));
 runCommand.type=voice.type='button';runCommand.textContent=say('عرض نتيجة الأمر','Review command');voice.textContent=say('أمر صوتي محلي','Local voice command');
 commandHelp.textContent=say('الأوامر: الموقع، المحول، الشبكة، البطارية، التخزين، الصلاحيات، الحرارة، فحص النظام، تقرير الدعم، افتح الخرائط أو الرحلات أو الوسائط أو التنبيهات أو الأتمتة. الصوت يحتاج تعرفًا محليًا مثبتًا؛ لا يوجد بديل سحابي.','Commands: GPS, adapter, network, battery, storage, permissions, thermal status, system check, support report, open maps/trips/media/notifications/automation. Voice requires installed local recognition; no cloud fallback.');
 voice.hidden=!localVoiceAvailable(win);commandOut.setAttribute('role','status');area.append(commandHelp,command,runCommand,voice,commandOut);
 let prepared=null,commandEpoch=0,recognizer=null,voicePending=false;const stationarity=createStationaryGate(win,()=>clear());
 const assistantEnabled=()=>win.TablohManagement?.allowed?.('assistant')!==false;
 const outer=panel.parentElement?.closest?.('details');
 const safe=()=>assistantEnabled()&&area.open&&panel.open&&(!outer||outer.open)&&!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&!doc.documentElement.dataset.managedCockpitBlocked&&stationarity.fresh();
 function clear(){
  stationarity.disarm();commandEpoch++;voicePending=false;
  if(recognizer){const old=recognizer;recognizer=null;try{old.abort()}catch{}}
  voice.disabled=false;runCommand.disabled=false;command.value='';commandOut.replaceChildren();
  prepared=null;report.value='';report.hidden=copy.hidden=true;out.replaceChildren();notice.textContent='';
 }
 function answerCommand(id){
  if(!safe())return;
  clear();stationarity.arm();const stamp=commandEpoch;
  const valid=()=>stamp===commandEpoch&&safe();
  const show=text=>{if(valid()){const row=doc.createElement('p');row.textContent=text;commandOut.append(row)}};
  const unknown=say('غير متحقق','Not verified');
  if(!id){show(say('الأمر غير معروف؛ استخدم أحد الأوامر المحددة.','Unknown command; use a listed command.'));return}
  if(Object.hasOwn(ASSISTANT_TARGETS,id)){show(openAssistantTarget(doc,id,valid)?say('تم فتح المراجعة.','Review opened.'):say('واجهة المراجعة غير متاحة.','Review unavailable.'));return}
  if(id==='checks'){ask.onclick();return}
  if(id==='report'){preview.onclick();return}
  if(['gps','obd','internet'].includes(id)){
   const row=readings.read().find(x=>x.channel===id);
   show(row?(labels[id]?.[en()?1:0]||id)+': '+(labels[row.reason]?.[en()?1:0]||unknown):unknown);
   if(row)for(const item of guidance([row],en()))show(item.text);
   return;
  }
  runCommand.disabled=true;
  void checkup(win).then(result=>{
   if(!valid())return;
   if(id==='battery'){
    const b=result.battery;show(b?say('البطارية: ','Battery: ')+b.percent+'% · '+(b.charging?say('يشحن','Charging'):say('لا يشحن','Not charging')):unknown);
   }else if(id==='storage'){
    show(result.storage?say('المساحة المستخدمة من حصة WebView: ','WebView quota used: ')+result.storage.usedPercent+'%':unknown);
    if(Number.isSafeInteger(result.nativeStorage?.availableBytes))show(say('المساحة المتاحة بالجيجابايت تقريبًا: ','Approximate available GB: ')+(result.nativeStorage.availableBytes/1e9).toFixed(2));
   }else if(id==='thermal'){
    const names={none:['لا ضغط حراري مُبلغ عنه','No reported thermal pressure'],light:['خفيف','Light'],moderate:['متوسط','Moderate'],severe:['شديد','Severe'],critical:['حرج','Critical'],emergency:['طارئ','Emergency'],shutdown:['إيقاف حراري','Thermal shutdown']};
    show(names[result.nativeDevice?.thermal]?.[en()?1:0]||unknown);
   }else if(id==='permissions'){
    const names={granted:['مسموح','Granted'],denied:['مرفوض','Denied'],prompt:['يحتاج إذن','Permission required'],approximate:['تقريبي','Approximate'],'not-required':['غير مطلوب','Not required']};
    for(const [ar,eng,value] of [['الموقع','Location',result.location?.state],['الإشعارات','Notifications',result.notifications?.state],['اتصال Bluetooth','Bluetooth connect',result.nativeDevice?.bluetoothConnect],['بحث Bluetooth','Bluetooth scan',result.nativeDevice?.bluetoothScan],['الموقع في الخلفية','Background location',result.nativeDevice?.backgroundLocation]])show(say(ar,eng)+': '+(names[value]?.[en()?1:0]||unknown));
   }
  }).catch(()=>show(unknown)).finally(()=>{if(valid())runCommand.disabled=false});
 }
 runCommand.onclick=()=>{if(safe()&&!runCommand.disabled)answerCommand(assistantCommand(command.value))};
 voice.onclick=async()=>{
  const api=localVoiceAvailable(win);if(!api||!safe()||voicePending||recognizer)return;
  clear();stationarity.arm();const stamp=commandEpoch;voicePending=true;voice.disabled=true;
  const valid=()=>stamp===commandEpoch&&safe();
  const fail=()=>{if(valid()){voicePending=false;voice.disabled=false;commandOut.textContent=say('التعرف الصوتي المحلي غير متاح؛ استخدم الكتابة.','Local speech recognition unavailable; use typing.')}};
  try{
   const lang=en()?'en-US':'ar-EG';
   if(await api.available({langs:[lang],processLocally:true})!=='available'){fail();return}
   if(!valid())return;
   const r=new api();r.processLocally=true;
   if(r.processLocally!==true){fail();return}
   recognizer=r;voicePending=false;r.lang=lang;r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
   r.onresult=event=>{
    if(recognizer!==r||!valid())return;
    const id=assistantCommand(event.results?.[0]?.[0]?.transcript);
    recognizer=null;try{r.abort()}catch{}
    answerCommand(id);
   };
   r.onerror=()=>{if(recognizer===r){recognizer=null;fail()}};
   r.onend=()=>{if(recognizer===r){recognizer=null;if(valid())voice.disabled=false}};
   r.start();
  }catch{recognizer=null;fail()}
 };
 const texts={location:['راجع دقة الموقع وصلاحياته بعد الركن. لا توقف الملاحة لإجراء الفحص.','While parked, review location accuracy and permission. Do not stop navigation to run a check.'],adapter:['راجع المحول وتغذيته وصلاحية الاتصال بعد الركن. لا ترسل أوامر للمركبة.','While parked, check adapter power and connection permissions. Do not send vehicle commands.'],offline:['راجع الخرائط التي نزلتها مسبقًا؛ اتصال الشبكة لا يثبت الوصول للإنترنت.','Review previously downloaded maps; network connectivity does not prove internet access.']};
 ask.onclick=()=>{if(!safe())return;clear();stationarity.arm();const items=assistantSuggestions(readings.read());for(const item of items){const p=doc.createElement('p');p.textContent=texts[item.id][en()?1:0];out.append(p)}
  if(items.some(item=>item.id==='location')&&readings.gpsDiagnostics?.().phase==='error-active'&&typeof win.TablohGpsScreen?.requestReviewedRecovery==='function'){
   const retry=doc.createElement('button');retry.type='button';retry.textContent=say('إعادة محاولة GPS الحالية دون طلب صلاحيات','Retry current GPS session without permission prompts');out.append(retry);
   retry.onclick=async()=>{
    if(!safe()||!retry.isConnected||retry.disabled||readings.gpsDiagnostics?.().phase!=='error-active')return;
    retry.disabled=true;const allowed=()=>safe()&&retry.isConnected;
    try{const result=await win.TablohGpsScreen.requestReviewedRecovery(allowed);
     if(allowed())notice.textContent=result==='requested'?say('تم طلب إعادة المحاولة؛ راجع قراءة الموقع الفعلية.','Retry requested; review the actual location reading.'):say('إعادة المحاولة غير متاحة أو لم تتأكد.','Retry unavailable or unconfirmed.');
    }catch{if(allowed())notice.textContent=say('تعذرت إعادة المحاولة.','Retry could not be requested.')}
    finally{retry.disabled=false}
   };
  }
  if(!items.length){const p=doc.createElement('p');p.textContent=say('لا يوجد اقتراح مؤكد من الحالات الحالية؛ هذا لا يعني أن جميع الخدمات سليمة.','No suggestion supported by current observations; this is not an all-clear.');out.append(p)}};
 preview.onclick=()=>{if(!safe())return;clear();stationarity.arm();const result=win.TablohSupportReport.prepare(readings.read(),en()?'en':'ar');if(result.status!=='ready'){notice.textContent=say('لا توجد حالات حديثة كافية للتقرير.','No sufficient current observations.');return}prepared=result.text;report.value=prepared;report.hidden=false;copy.hidden=typeof win.navigator?.clipboard?.writeText!=='function';notice.textContent=say('التقرير محلي ومنقح. راجعه قبل النسخ؛ لا يتم إرساله.','Local redacted report. Review before copying; nothing is sent.');};
 copy.onclick=async()=>{if(!safe()||!prepared||report.value!==prepared)return;const text=prepared;try{await win.navigator.clipboard.writeText(text);if(safe()&&prepared===text)notice.textContent=say('تم نسخ التقرير.','Report copied.')}catch{if(safe()&&prepared===text)notice.textContent=say('تعذر النسخ؛ يمكنك تحديد النص بنفسك.','Copy failed; you can select the text manually.')}};
 win.addEventListener('tabloh-speed',e=>stationarity.update(e.detail));
 for(const node of [area,panel,outer])node?.addEventListener('toggle',()=>{if(!safe())clear()});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stationarity.reset()});
 win.addEventListener('pagehide',stationarity.reset);
 win.addEventListener('tabloh-active-vehicle',stationarity.reset);
 const syncAvailability=()=>{area.hidden=!assistantEnabled();if(area.hidden){area.open=false;clear()}};
 win.addEventListener('tabloh-management-change',syncAvailability);doc.addEventListener('tabloh-cockpit-blocked',stationarity.reset);syncAvailability();
 if(win.MutationObserver&&doc.body)new win.MutationObserver(()=>{if(!safe())clear()}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
}

  function journeyAdvice(summary,network,now=Date.now()){
 if(!summary||!Number.isSafeInteger(summary.at)||summary.at>now||now-summary.at>30000||!['preview','guidance','waiting','rerouting','arrived'].includes(summary.phase))return ['unverified'];
 const codes=[];
 if(summary.phase==='arrived')return ['arrived'];
 if(summary.source==='downloaded')codes.push('saved-route');
 else if(summary.source==='online')codes.push('online-route');
 else codes.push('source-unverified');
 if(network===false&&summary.source!=='downloaded')codes.push('offline-review');
 if(['waiting','rerouting'].includes(summary.phase))codes.push('route-waiting');
 return codes;
}
  function mountJourney(win,panel){
 const doc=win.document;if(typeof panel.append!=='function')return;
 const area=doc.createElement('details'),heading=doc.createElement('summary'),button=doc.createElement('button'),out=doc.createElement('div');
 const en=()=>doc.documentElement.lang==='en',say=(a,b)=>en()?b:a;
 heading.textContent=say('مساعد جاهزية الرحلة','Journey readiness assistant');button.type='button';button.textContent=say('راجع حالة المسار بعد الركن','Review route while parked');area.append(heading,button,out);panel.append(area);
 let route=null;const stationarity=createStationaryGate(win,()=>clear());const outer=panel.parentElement?.closest?.('details');
 const safe=()=>area.open&&panel.open&&(!outer||outer.open)&&!doc.hidden&&!doc.documentElement.dataset.managedCockpitBlocked&&doc.body?.dataset.drivingSafety!=='active'&&stationarity.fresh();
 const clear=()=>{stationarity.disarm();out.replaceChildren()};
 const texts={unverified:['حالة المسار غير متحققة من قراءة حديثة.','No recent verified route status.'],'saved-route':['المصدر المبلغ عنه للمسار حزمة محفوظة؛ لا يثبت تغطية طريق بديل.','Reported route source is a downloaded package; alternative-route coverage is not established.'],'online-route':['المسار الحالي محسوب من مصدر متصل.','Current route was calculated using an online source.'],'source-unverified':['مصدر المسار غير متحقق.','Route source unverified.'],'offline-review':['الجهاز يبلغ عن عدم الاتصال. راجع التغطية المحفوظة قبل استكمال الرحلة.','Device reports offline. Review saved coverage before continuing.'],'route-waiting':['الملاحة تنتظر أو تعيد الحساب؛ لا يتم إيقافها أو إعادة تشغيلها من هنا.','Navigation is waiting or rerouting; this does not stop or restart it.'],arrived:['الملاحة أبلغت عن الوصول؛ إنهاء تسجيل الرحلة يظل قرارك.','Navigation reported arrival; trip recording remains under your control.']};
 button.onclick=()=>{clear();if(!safe())return;stationarity.arm();for(const code of journeyAdvice(route,win.navigator?.onLine)){const p=doc.createElement('p');p.textContent=texts[code][en()?1:0];out.append(p)}};
 win.addEventListener('tabloh-drive-navigation-summary',e=>{const x=e.detail;route={phase:x?.phase,source:x?.source,at:Date.now()};clear()});
 win.addEventListener('tabloh-speed',e=>stationarity.update(e.detail));
 for(const node of [area,panel,outer])node?.addEventListener('toggle',()=>{if(!safe())clear()});
 const reset=()=>{route=null;stationarity.reset()};doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset()});win.addEventListener('pagehide',reset);win.addEventListener('tabloh-active-vehicle',reset);doc.addEventListener('tabloh-cockpit-blocked',reset);
 win.addEventListener('offline',clear);win.addEventListener('online',clear);
 if(win.MutationObserver&&doc.body)new win.MutationObserver(()=>{if(!safe())clear()}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
}
  function mount(win) {
    const doc = win.document;
    const panel = doc?.getElementById('phase08-system-health');
    if (!panel || !policy) return;
    const list = panel.querySelector('dl');
    if (!list) return;
    const readings = collect();
    mountCheckup(win,panel);
    mountAssistant(win,panel,readings);
    mountJourney(win,panel);
    let timer = null;
    let rendered = '';
    function draw() {
      if (timer !== null) win.clearTimeout(timer);
      timer = null;
      if (!panel.open || doc.hidden) return;
      const en = doc.documentElement.lang === 'en' ? 1 : 0;
      const rows = readings.read();
      const diagnostic = readings.gpsDiagnostics();
      // Age is an observation at render time, not a continuously updating stopwatch.
      const fingerprint = JSON.stringify([en, rows, diagnostic.phase, diagnostic.accuracyM, diagnostic.approximate, diagnostic.stale]);
      if (rendered !== fingerprint) {
        const elements = rows.flatMap(row => {
          const name = doc.createElement('dt');
          name.textContent = labels[row.channel][en];
          const value = doc.createElement('dd');
          value.textContent = (labels[row.reason] || labels.unknown)[en];
          return [name, value];
        });
        const add = (label, value) => {
          const dt=doc.createElement('dt'), dd=doc.createElement('dd');
          dt.textContent=label; dd.textContent=value; elements.push(dt,dd);
        };
        const unknown=en?'Not verified':'لم يتم التحقق';
        const nf=new Intl.NumberFormat(en?'en':'ar-EG',{maximumFractionDigits:1});
        add(en?'GPS accuracy':'دقة GPS',diagnostic.accuracyM===null?unknown:nf.format(diagnostic.accuracyM)+(en?' m':' متر'));
        add(en?'Age when displayed':'عمر القراءة وقت العرض',diagnostic.ageMs===null?unknown:nf.format(diagnostic.ageMs/1000)+(en?' s':' ثانية'));
        add(en?'Approximate location':'الموقع التقريبي',diagnostic.approximate===null?unknown:diagnostic.approximate?(en?'Reported':'تم الإبلاغ عنه'):(en?'Not reported':'لم يتم الإبلاغ عنه'));
        for (const item of guidance(rows, en)) add(en?'Suggested check':'فحص مقترح',item.text);
        list.replaceChildren(...elements);
        rendered = fingerprint;
      }
      const next = readings.millisecondsUntilStale();
      if (next !== null) timer = win.setTimeout(draw, next);
    }
    const offline = () => { readings.network(win.navigator?.onLine); draw(); };
    const on = (type, action) => win.addEventListener(type, ev => {
      if (doc.hidden) return;
      action(ev.detail);
      draw();
    });
    on('tabloh-gps-fix', readings.gps);
    on('tabloh-obd-readings', readings.obd);
    win.addEventListener('offline', offline);
    win.addEventListener('online', offline);
    const reset = () => { readings.reset(); list.replaceChildren(); rendered = ''; draw(); };
    win.addEventListener('pagehide', reset);
    win.addEventListener('pageshow', offline);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset(); else offline(); });
    panel.addEventListener('toggle', offline);
    offline();
  }

  return Object.freeze({ collect, mount, guidance, nativeDeviceSnapshot, createStationaryGate, checkup, mountCheckup, assistantSuggestions, assistantCommand, openAssistantTarget, localVoiceAvailable, mountAssistant, journeyAdvice, mountJourney });
});
