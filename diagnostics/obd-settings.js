/* OBD settings: one place for the adapter, the capability profile, units and the
   speed source. Every value comes from storage the app already owns; nothing is
   duplicated into a new store and no unsupported choice is offered. */
(function(root){'use strict';
 const SPEED_KEY='3al-tabloh:speed-source:v1';
 const SPEED_MODES=Object.freeze(['auto','obd','gps']);
 const TRANSPORT_LABELS=Object.freeze({wifi:'Wi-Fi TCP',classic:'Bluetooth Classic',ble:'Bluetooth LE (UART)',usb:'USB Serial (OTG)'});
 // OBD-II reports metric units. Nothing here converts them: the screen shows
 // what the ECU sent instead of offering a choice the app cannot honour.
 const UNITS=Object.freeze({system:'metric',speed:'km/h',temperature:'°C',consumption:'L/100 km',voltage:'V',pressure:'kPa',rate:'L/h'});
 const DETECT_TIMEOUT_MS=20000;
 const hex=value=>typeof value==='string'&&/^[0-9A-F]{2}$/.test(value);
 function normalizeSpeedSource(value){return SPEED_MODES.includes(value)?value:'auto'}
 function adapterSummary(profile){
  const kind=typeof profile?.kind==='string'&&Object.hasOwn(TRANSPORT_LABELS,profile.kind)?profile.kind:null;
  if(!kind)return {state:'unset',kind:null,transport:null,target:null,reconnect:false};
  const host=typeof profile.host==='string'?profile.host.trim():'';
  const port=Number.isInteger(profile.port)&&profile.port>0&&profile.port<=65535?profile.port:35000;
  const label=typeof profile.label==='string'?profile.label.trim():'';
  const id=typeof profile.id==='string'?profile.id.trim():'';
  return {state:'saved',kind,transport:TRANSPORT_LABELS[kind],target:kind==='wifi'?(host?host+':'+port:null):(label||id||null),reconnect:profile.reconnect===true};
 }
 // What the last connection actually established, never what a vehicle "should" support.
 function capabilitySummary(coverage){
  const list=rows=>Array.isArray(rows)?[...new Set(rows.filter(hex))].sort():[];
  const advertised=list(coverage?.supportedPids),observed=list(coverage?.observedPids);
  const at=Number.isSafeInteger(coverage?.at)&&coverage.at>0?coverage.at:null;
  const transport=typeof coverage?.transport==='string'&&Object.hasOwn(TRANSPORT_LABELS,coverage.transport)?TRANSPORT_LABELS[coverage.transport]:null;
  const protocol=typeof coverage?.protocol==='string'&&coverage.protocol?coverage.protocol:null;
  if(!advertised.length&&!observed.length&&!at)return {state:'none',at:null,transport:null,protocol:null,advertised:0,observed:0,discoveryComplete:false};
  const complete=coverage.pidDiscoveryComplete===true;
  return {state:complete?'complete':'partial',at,transport,protocol,advertised:advertised.length,observed:observed.length,discoveryComplete:complete};
 }
 function settingsSnapshot({profile=null,coverage=null,speedSource='auto',connected=false}={}){
  return {connected:connected===true,adapter:adapterSummary(profile),capability:capabilitySummary(coverage),units:UNITS,speedSource:normalizeSpeedSource(speedSource)};
 }
 function readSpeedSource(storage){try{return normalizeSpeedSource(storage?.getItem(SPEED_KEY))}catch{return 'auto'}}
 function writeSpeedSource(storage,value){const mode=normalizeSpeedSource(value);try{storage?.setItem(SPEED_KEY,mode)}catch{}return mode}
 const api=Object.freeze({SPEED_KEY,SPEED_MODES,UNITS,TRANSPORT_LABELS,DETECT_TIMEOUT_MS,normalizeSpeedSource,adapterSummary,capabilitySummary,settingsSnapshot,readSpeedSource,writeSpeedSource});
 root.TablohObdSettings=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={vehicleId:null,profile:null,coverage:null,connected:false,detecting:false,busy:false};
 let safety=null;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function group(title,label){
  const section=doc.createElement('section');section.className='obd-panel obd-settings-group';
  const header=doc.createElement('header');header.className='obd-section-title';
  const box=doc.createElement('div'),kicker=doc.createElement('p'),heading=doc.createElement('h2');
  kicker.className='obd-kicker';kicker.textContent=label;heading.textContent=title;
  box.append(kicker,heading);header.append(box);
  const list=doc.createElement('dl');list.className='obd-settings-rows';
  section.append(header,list);
  return {section,list};
 }
 function row(list,label){
  const wrap=doc.createElement('div');wrap.className='obd-settings-row';
  const term=doc.createElement('dt');term.textContent=label;
  const value=doc.createElement('dd');wrap.append(term,value);list.append(wrap);
  return {wrap,value};
 }
 function note(entry,text){const line=doc.createElement('p');line.className='obd-settings-note';line.textContent=text;entry.wrap.append(line)}
 function vehicleLabel(){
  if(!state.vehicleId)return say('لا توجد مركبة نشطة','No active vehicle');
  const badge=doc.getElementById('obd-active-vehicle'),text=badge?.textContent?.trim();
  const placeholders=[badge?.dataset.ar,badge?.dataset.en].filter(Boolean);
  return text&&!placeholders.includes(text)?text:state.vehicleId;
 }
 async function saveReconnect(checked){
  const store=root.TablohObdProfiles;
  if(!state.vehicleId||!state.profile||typeof store?.write!=='function')return;
  state.busy=true;render();
  try{await store.write(state.vehicleId,{...state.profile,reconnect:checked===true});state.profile={...state.profile,reconnect:checked===true}}
  catch{/* Keep the stored value when the write is refused. */}
  finally{state.busy=false;render()}
 }
 function render(){
  const body=doc.getElementById('obd-settings-body');if(!body)return;
  body.replaceChildren();
  const snapshot=settingsSnapshot({profile:state.profile,coverage:state.coverage,speedSource:readSpeedSource(root.localStorage),connected:state.connected});

  const connection=group(say('الاتصال','Connection'),say('المحوّل','ADAPTER'));
  const device=row(connection.list,say('الجهاز المفضل','Preferred device'));
  device.value.textContent=snapshot.adapter.state==='saved'?snapshot.adapter.transport+(snapshot.adapter.target?' · '+snapshot.adapter.target:''):say('لم يُحفظ محوّل بعد','No adapter saved yet');
  const protocol=row(connection.list,say('البروتوكول','Protocol'));
  protocol.value.textContent=snapshot.capability.protocol||say('غير معروف حتى أول اتصال','Unknown until the first connection');
  const reconnect=row(connection.list,say('إعادة الاتصال التلقائي','Automatic reconnect'));
  const toggle=doc.createElement('input');toggle.type='checkbox';toggle.id='obd-setting-reconnect';
  toggle.checked=snapshot.adapter.reconnect;
  toggle.disabled=!state.vehicleId||snapshot.adapter.state!=='saved'||state.busy;
  const toggleLabel=doc.createElement('label');toggleLabel.htmlFor=toggle.id;toggleLabel.textContent=say('3 محاولات كحد أقصى','3 attempts at most');
  toggle.addEventListener('change',()=>{void saveReconnect(toggle.checked)});
  reconnect.value.append(toggle,toggleLabel);
  const test=row(connection.list,say('اختبار الجهاز','Test the adapter'));
  const testLink=doc.createElement('a');testLink.className='obd-text-link';testLink.href='#connection';
  testLink.textContent=say('افتح شاشة الاتصال','Open the connection screen');
  test.value.append(testLink);

  const vehicle=group(say('المركبة والإمكانيات','Vehicle and capability'),say('المركبة','VEHICLE'));
  const linked=row(vehicle.list,say('المركبة المرتبطة','Linked vehicle'));
  linked.value.textContent=vehicleLabel();
  const capabilityRow=row(vehicle.list,say('ملف الإمكانيات','Capability profile'));
  const capability=snapshot.capability;
  capabilityRow.value.textContent=capability.state==='none'?say('لم يُبنَ بعد','Not built yet'):say('إعلان '+capability.advertised+' · مرصود '+capability.observed,capability.advertised+' advertised · '+capability.observed+' observed');
  note(capabilityRow,capability.state==='complete'?say('الاكتشاف اكتمل على آخر اتصال.','Discovery completed on the last connection.'):capability.state==='partial'?say('الاكتشاف كان جزئيًا: بعض الردود لم تُقرأ كاملة.','Discovery was partial: some replies were not read completely.'):say('يُبنى ملف الإمكانيات بعد أول اكتشاف للحساسات.','The profile is built after the first sensor discovery.'));
  if(capability.at)note(capabilityRow,say('آخر تحديث: ','Last updated: ')+new Date(capability.at).toLocaleString(doc.documentElement.lang==='en'?'en-GB':'ar-EG'));
  const detectRow=row(vehicle.list,say('إعادة اكتشاف الحساسات','Re-detect sensors'));
  const detect=doc.createElement('button');detect.type='button';detect.className='obd-button obd-quiet';
  detect.textContent=state.detecting?say('جارٍ الاكتشاف…','Detecting…'):say('اكتشف الآن','Detect now');
  detect.disabled=!state.connected||state.detecting;
  detect.addEventListener('click',()=>{
   state.detecting=true;render();
   root.dispatchEvent(new CustomEvent('tabloh-obd-detect-request'));
   clearTimeout(safety);safety=setTimeout(()=>{state.detecting=false;render()},DETECT_TIMEOUT_MS);
  });
  detectRow.value.append(detect);
  if(!state.connected)note(detectRow,say('يحتاج محوّلًا متصلًا. وصّل المحوّل من شاشة الاتصال أولًا.','Needs a connected adapter. Connect it from the connection screen first.'));
  const vinRow=row(vehicle.list,'VIN');
  vinRow.value.textContent=say('لا يُخزَّن','Not stored');
  note(vinRow,say('قراءة VIN تبقى في الجلسة فقط ولا تُحفظ في ملف المركبة.','A VIN read stays in the session and is not saved to the vehicle profile.'));

  const live=group(say('البيانات الحية','Live data'),say('القراءات','READINGS'));
  const unitsRow=row(live.list,say('وحدات القياس','Units'));
  unitsRow.value.textContent=say('متري: كم/س · °م · لتر/100 كم','Metric: km/h · °C · L/100 km');
  note(unitsRow,say('الوحدات مترية كما يرسلها OBD-II، والتطبيق يعرضها كما هي؛ لا يوجد تحويل لوحدات أخرى.','Units are metric as sent by the ECU, and the app shows them as sent; there is no conversion setting.'));
  const speedRow=row(live.list,say('مصدر السرعة','Speed source'));
  const select=doc.createElement('select');select.id='obd-setting-speed';
  for(const [mode,label] of [['auto',say('تلقائي: OBD ثم GPS','Auto: OBD then GPS')],['obd','OBD'],['gps','GPS']]){
   const option=doc.createElement('option');option.value=mode;option.textContent=label;select.append(option);
  }
  select.value=snapshot.speedSource;
  select.addEventListener('change',()=>{writeSpeedSource(root.localStorage,select.value)});
  speedRow.value.append(select);
  note(speedRow,say('نفس الاختيار الذي تستخدمه لوحة العدادات.','The same choice the instrument panel uses.'));

  body.append(connection.section,vehicle.section,live.section);
 }
 async function reload(){
  const store=root.TablohObdProfiles;
  state.vehicleId=null;state.profile=null;state.coverage=null;
  if(typeof store?.current==='function'&&typeof store?.read==='function'){
   try{
    const id=await store.current();state.vehicleId=id;
    const [profile,coverage]=await Promise.all([
     store.read(id).catch(()=>null),
     typeof store.listCoverage==='function'?store.listCoverage(id).catch(()=>[]):[]
    ]);
    state.profile=profile||null;
    state.coverage=Array.isArray(coverage)&&coverage.length?coverage[0]:null;
   }catch{/* No active vehicle: the rows say what is missing. */}
  }
  render();
 }
 root.addEventListener('tabloh-obd-capabilities',event=>{state.connected=event.detail?.connected===true;render()});
 root.addEventListener('tabloh-obd-detect-result',()=>{clearTimeout(safety);state.detecting=false;void reload()});
 root.addEventListener('tabloh-active-vehicle',()=>{void reload()});
 root.addEventListener('hashchange',()=>{if(location.hash==='#obd-settings')void reload()});
 root.addEventListener('storage',()=>render());
 doc.addEventListener('DOMContentLoaded',()=>{void reload()});
})(typeof globalThis!=='undefined'?globalThis:this);
