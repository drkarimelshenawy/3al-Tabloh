/* Native trip session adapter shared by app, cockpit and journal. */
(function(root){'use strict';
 let registered,current={},busy=false;
 function plugin(){const cap=root.Capacitor;if(!cap?.isNativePlatform?.())return null;return cap.Plugins?.TablohTrip||(cap.isPluginAvailable?.('TablohTrip')?registered||(registered=cap.registerPlugin('TablohTrip')):null)}
 async function status(){const api=plugin();if(!api)return {};current=await api.status();return current}
 async function assertVehicle(id){const s=await status();if(s.error)throw Error(s.error);if(['running','paused'].includes(s.phase)&&s.vehicleId!==id)throw Error('active-trip-vehicle-locked')}
 async function control(command,extra={}){if(!plugin())throw Error('android-trip-unavailable');return plugin().control({command,...extra})}
 root.TablohTripSession=Object.freeze({plugin,status,control,assertVehicle});
 if(!root.document)return;
 root.document.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,mount=doc.getElementById('driveLauncherPanel')||doc.getElementById('content');if(!mount)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  const section=doc.createElement('section');section.className='section';const title=doc.createElement('h2');title.textContent=say('تتبع الرحلة','Trip tracking');
  const text=doc.createElement('p');text.setAttribute('role','status');section.append(title,text);
  const key='3al-tabloh:trip-preferences:v1';let prefs={statistics:true,route:false,background:false,extraNotifications:false,autoStart:false};
  try{const saved=JSON.parse(root.localStorage.getItem(key)||'{}');for(const name of Object.keys(prefs))if(typeof saved[name]==='boolean')prefs[name]=saved[name]}catch{}
  for(const [name,label] of [['statistics',say('إحصائيات الرحلة','Trip statistics')],['route',say('تسجيل المسار','Record route')],['background',say('استمرار الرحلة عند قفل الشاشة أو ترك التطبيق','Continue when screen locks or app is left')],['extraNotifications',say('إشعارات إضافية (إشعار الخدمة إلزامي)','Extra notifications (service notification is required)')],['autoStart',say('بدء تلقائي عند سرعة موثوقة أثناء فتح وضع القيادة','Auto start at reliable speed while Drive is open')]]){
   const labelEl=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=prefs[name];labelEl.append(input,doc.createTextNode(label));section.append(labelEl);input.onchange=()=>{prefs[name]=input.checked;try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{text.textContent=say('تعذر حفظ الخيارات','Could not save preferences')}};
  }
  const buttons={};for(const [command,label] of [['start',say('بدء رحلة','Start trip')],['pause',say('توقف مؤقت','Pause')],['resume',say('استئناف','Resume')],['finish',say('إنهاء','Finish')]]){
   const b=doc.createElement('button');b.type='button';b.dataset.tripCommand=command;b.textContent=label;buttons[command]=b;section.append(b);b.onclick=()=>void request(command);
  }
  const history=doc.createElement('div');section.append(history);mount.append(section);
  async function render(){
   if(!plugin()){text.textContent=say('التتبع يحتاج نسخة Android متوافقة. السجل اليدوي متاح.','Tracking requires compatible Android. The manual journal is available.');Object.values(buttons).forEach(b=>b.disabled=true);return}
   try{
    const s=await status(),active=['running','paused'].includes(s.phase);
    buttons.start.disabled=busy||active;buttons.pause.disabled=busy||s.phase!=='running';buttons.resume.disabled=busy||s.phase!=='paused';buttons.finish.disabled=busy||!active;
    const minutes=Math.floor((s.durationMs||0)/60000),km=(s.distanceM||0)/1000;
    text.textContent=s.error?String(s.error):active?`${s.vehicleLabel||s.vehicleId} · ${s.phase} · ${prefs.statistics?km.toFixed(2)+' km · '+minutes+' min · '+((s.durationMs||0)>0?(km*3600000/s.durationMs).toFixed(1):'0')+' km/h':''}`:say('لا توجد رحلة نشطة. البدء يدوي افتراضيًا.','No active trip. Manual start is the default.');
   }catch{text.textContent=say('تعذرت قراءة حالة الرحلة','Could not read trip state')}
  }
  async function request(command){
   if(busy)return;if(command==='finish'&&!root.confirm(say('إنهاء الرحلة وحفظها؟','Finish and save this trip?')))return;
   busy=true;Object.values(buttons).forEach(b=>b.disabled=true);
   try{
    let extra={};
    if(command==='start'){
     const api=root.TablohActiveVehicle;if(!api)throw Error('garage-unavailable');const db=await api.open();let selected;try{selected=await api.list(db)}finally{db.close()}
     if(!selected.active)throw Error('vehicle-required');
     let geo=root.TablohDriveNative?.plugin('Geolocation')||root.Capacitor?.Plugins?.Geolocation;
     if(!geo&&root.Capacitor?.isPluginAvailable?.('Geolocation'))geo=root.Capacitor.registerPlugin('Geolocation');
     if(!geo||((await geo.requestPermissions({permissions:['location']})).location!=='granted'))throw Error('precise-location-required');
     const notices=root.Capacitor?.Plugins?.LocalNotifications;if(notices?.requestPermissions&&(await notices.requestPermissions()).display!=='granted')throw Error('notification-permission-required');
     extra={vehicleId:selected.active.id,vehicleLabel:[selected.active.make,selected.active.model].filter(Boolean).join(' '),recordRoute:prefs.route,statistics:prefs.statistics,background:prefs.background,extraNotifications:prefs.extraNotifications};
    }
    await control(command,extra);text.textContent=say('طُلب الأمر؛ جارٍ التحقق من حالة الخدمة…','Command requested; checking service state…');
    setTimeout(()=>{void render();void refreshHistory()},500);
   }catch(error){text.textContent=say('تعذر تنفيذ الأمر: ','Could not execute: ')+error.message}
   finally{busy=false}
  }
  async function refreshHistory(){
   if(!plugin())return;
   try{const rows=(await plugin().history()).trips||[];history.replaceChildren();for(const row of rows.slice(0,100)){
    const p=doc.createElement('p');p.textContent=`${new Date(row.startedAt).toLocaleString()} · ${row.vehicleLabel||row.vehicleId} · ${((row.distanceM||0)/1000).toFixed(2)} km · ${Math.floor((row.durationMs||0)/60000)} min`;history.append(p);
   }}catch{/* History remains on device; do not overwrite on read failure. */}
  }
  let timer=setInterval(()=>{if(!doc.hidden)void render()},2000);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){if(!prefs.background&&current.phase==='running')void control('pause').catch(()=>{})}else{void render();void refreshHistory()}});
  root.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;if(!prefs.background&&current.phase==='running')void control('pause').catch(()=>{})});
  root.addEventListener('pageshow',()=>{if(!timer)timer=setInterval(()=>{if(!doc.hidden)void render()},2000)});
  let lastAutoAttempt=0;
  root.addEventListener('tabloh-speed',event=>{if(Date.now()-lastAutoAttempt>60000&&prefs.autoStart&&!doc.hidden&&!busy&&plugin()&&!['running','paused'].includes(current.phase)&&event.detail?.kmh>=10){lastAutoAttempt=Date.now();void request('start')}});
  void render();void refreshHistory();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
