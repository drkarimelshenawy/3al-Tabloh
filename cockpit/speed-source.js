/* Speed arbitration: no sensor activation, stored readings or manufactured values. */
(function(root){'use strict';
 const MODES=['auto','obd','gps'],MAX_AGE={obd:5000,gps:15000};
 function choose(mode,readings,now=Date.now()){
  const valid=source=>{const x=readings?.[source];return x&&Number.isFinite(x.kmh)&&x.kmh>=0&&x.kmh<=360&&Number.isFinite(x.timestamp)&&x.timestamp<=now&&now-x.timestamp<=MAX_AGE[source]?{source,kmh:x.kmh}:null};
  if(mode==='obd'||mode==='gps')return valid(mode);
  return valid('obd')||valid('gps');
 }
 function latest(source,producers,now=Date.now()){
  let result=null;for(const item of Object.values(producers||{}))if(choose(source,{[source]:item},now)&&(!result||item.timestamp>result.timestamp))result=item;return result;
 }
 function createSpeedWarning(){
 let run=null,active=false,source=null,lastAt=null,lastSpeed=null,limit=null;
 const reset=()=>{run=null;active=false;source=null;lastAt=null;lastSpeed=null;limit=null};
 const result=state=>Object.freeze({state,active:state==='over-threshold'});
 function observe(sample,threshold,now=Date.now()){
  if(!Number.isSafeInteger(threshold)||threshold<10||threshold>160){reset();return result('disabled')}
  const at=sample?.timestamp,kmh=sample?.kmh,kind=sample?.source;
  if(!['gps','obd'].includes(kind)||!Number.isSafeInteger(at)||!Number.isFinite(now)||at>now||now-at>MAX_AGE[kind]||!Number.isFinite(kmh)||kmh<0||kmh>360){reset();return result('unavailable')}
  if(source!==kind||limit!==threshold){reset();source=kind;limit=threshold}
  if(lastAt!==null&&(at<lastAt||at===lastAt&&kmh!==lastSpeed)){reset();return result('unavailable')}
  if(lastAt!==null&&at-lastAt>5000){run=null;active=false}
  if(at===lastAt)return result(active?'over-threshold':run?.kind==='above'?'checking':'below-threshold');
  lastAt=at;lastSpeed=kmh;
  const side=active?(kmh<=threshold-3?'below':null):(kmh>threshold?'above':null);
  if(!side)run=null;
  else if(!run||run.kind!==side)run={kind:side,first:at,count:1};
  else run.count++;
  if(run?.kind==='above'&&run.count>=3&&at-run.first>=3000){active=true;run=null}
  else if(run?.kind==='below'&&run.count>=2&&at-run.first>=2000){active=false;run=null}
  return result(active?'over-threshold':run?.kind==='above'?'checking':'below-threshold');
 }
 return Object.freeze({observe,reset});
}
 function createArbitrator(){
  let selected=null,pending=null,lastMode=null;
  const reset=()=>{selected=null;pending=null;lastMode=null};
  function select(mode,readings,now=Date.now()){
   if(mode!==lastMode){reset();lastMode=mode}
   if(mode!=='auto'){selected=choose(mode,readings,now)?.source||null;return choose(mode,readings,now)}
   const gps=choose('gps',readings,now),obd=choose('obd',readings,now);
   // A missing current source always falls back immediately. Hold only recovery
   // of the preferred source while GPS still has a valid reading.
   if(!gps||!obd||selected!=='gps'){const value=obd||gps;selected=value?.source||null;pending=null;return value}
   const at=readings.obd.timestamp;
   if(!pending||at<pending.last||at-pending.last>5000)pending={first:at,last:at,count:1};
   else if(at>pending.last){pending.last=at;pending.count++}
   if(pending.count>=3&&pending.last-pending.first>=2000){selected='obd';pending=null;return obd}
   return gps;
  }
  return Object.freeze({select,reset});
 }
 const api=Object.freeze({choose,MAX_AGE,latest,createSpeedWarning,createArbitrator});root.TablohSpeedSource=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 root.document.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,panel=doc.getElementById('gpsPanel');if(!panel)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  let mode='auto',readings={},producers={gps:Object.create(null),obd:Object.create(null)},timer;
  const arbitrator=createArbitrator();
  try{const saved=root.localStorage.getItem('3al-tabloh:speed-source:v1');if(MODES.includes(saved))mode=saved}catch{}
  const label=doc.createElement('label'),select=doc.createElement('select'),status=doc.createElement('p');
  label.textContent=say('مصدر السرعة','Speed source');
  for(const [id,title] of [['auto',say('تلقائي: OBD ثم GPS','Auto: OBD then GPS')],['obd','OBD'],['gps','GPS']]){
   const option=doc.createElement('option');option.value=id;option.textContent=title;select.append(option);
  }
  select.value=mode;label.append(select);status.setAttribute('role','status');panel.append(label,status);
  // Optional personal threshold, never a mapped or legal road speed limit.
  const warning=createSpeedWarning(),warningKey='3al-tabloh:personal-speed-warning:v1';
  let warningPrefs={enabled:false,threshold:100};
  try{const x=JSON.parse(root.localStorage.getItem(warningKey)||'null');if(x&&Number.isSafeInteger(x.threshold)&&x.threshold>=10&&x.threshold<=160)warningPrefs={enabled:x.enabled===true,threshold:x.threshold}}catch{}
  const warningSettings=doc.createElement('section'),warningLabel=doc.createElement('label'),warningSwitch=doc.createElement('input'),thresholdLabel=doc.createElement('label'),thresholdInput=doc.createElement('input'),warningNote=doc.createElement('p'),warningStatus=doc.createElement('p'),warningDisplay=doc.createElement('p');
  warningSwitch.type='checkbox';warningSwitch.checked=warningPrefs.enabled;
  warningLabel.append(warningSwitch,doc.createTextNode(say(' تنبيه سرعة شخصي (اختياري)',' Personal speed warning (optional)')));
  thresholdInput.type='number';thresholdInput.min='10';thresholdInput.max='160';thresholdInput.step='1';thresholdInput.value=String(warningPrefs.threshold);
  thresholdLabel.append(doc.createTextNode(say('الحد الشخصي كم/س ','Personal threshold km/h ')),thresholdInput);
  warningNote.textContent=say('حد تحدده بنفسك، وليس حد الطريق القانوني. اضبطه فقط بعد الركن.','Your own threshold, not the legal road limit. Configure only while parked.');
  warningStatus.setAttribute('role','status');
  warningDisplay.setAttribute('role','status');warningDisplay.hidden=true;warningDisplay.dataset.personalSpeedWarning='true';
  warningSettings.append(warningLabel,thresholdLabel,warningNote,warningStatus);panel.append(warningSettings);
  const speedDescription=doc.getElementById('gpsDescription');if(speedDescription)speedDescription.after(warningDisplay);else panel.append(warningDisplay);
  let selectedSample=null;
  const canConfigure=()=>!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&(!selectedSample||selectedSample.kmh<=2);
  function saveWarning(){
   try{root.localStorage.setItem(warningKey,JSON.stringify(warningPrefs));warningStatus.textContent=''}catch{warningStatus.textContent=say('الإعداد لهذه الجلسة فقط؛ تعذر حفظه.','Session-only setting; could not save.')}
   warning.reset();render();
  }
  warningSwitch.onchange=()=>{
   if(warningSwitch.checked&&!canConfigure()){warningSwitch.checked=warningPrefs.enabled;return}
   warningPrefs.enabled=warningSwitch.checked;saveWarning();
  };
  thresholdInput.onchange=()=>{
   const n=thresholdInput.valueAsNumber;
   if(!canConfigure()||!Number.isSafeInteger(n)||n<10||n>160){thresholdInput.value=String(warningPrefs.threshold);return}
   warningPrefs.threshold=n;saveWarning();
  };
  function render(){
   for(const source of ['gps','obd'])readings[source]=latest(source,producers[source]);
   const current=arbitrator.select(mode,readings),dial=doc.querySelector('.dial'),number=dial?.querySelector('.dial-inner b');
   if(number)number.textContent=current?String(Math.round(current.kmh)):'—';
   dial?.setAttribute('aria-label',current?current.source.toUpperCase()+': '+Math.round(current.kmh)+' km/h':say('السرعة غير متاحة','Speed unavailable'));
   const description=doc.getElementById('gpsDescription');if(description)description.textContent=current?say('مصدر السرعة الحالي: ','Current speed source: ')+current.source.toUpperCase():say('لا توجد قراءة حديثة موثوقة.','No fresh reliable speed reading.');
   status.textContent=current?say('المصدر الحالي: ','Current source: ')+current.source.toUpperCase():say('لا توجد قراءة حديثة موثوقة للمصدر المحدد. شغّل GPS أو قراءات OBD عند الحاجة.','No fresh reading for the selected source. Enable GPS or OBD readings when needed.');
   // Preserve the real acquisition timestamp; the repaint timer is not a new sample.
   selectedSample=current?{...current,timestamp:readings[current.source].timestamp}:null;
   const allowed=!doc.hidden&&warningPrefs.enabled;
   const outcome=warning.observe(allowed?selectedSample:null,allowed?warningPrefs.threshold:null);
   warningSwitch.disabled=!warningPrefs.enabled&&!canConfigure();thresholdInput.disabled=!canConfigure();
   const show=outcome.active;
   if(warningDisplay.hidden===show){warningDisplay.hidden=!show;warningDisplay.textContent=show?say('تجاوزت حد السرعة الشخصي ','Personal speed threshold exceeded: ')+warningPrefs.threshold+say(' كم/س',' km/h'):''}
   root.dispatchEvent(new CustomEvent('tabloh-speed',{detail:current?{...current,timestamp:readings[current.source].timestamp}:null}));
  }
  select.addEventListener('change',()=>{mode=select.value;try{root.localStorage.setItem('3al-tabloh:speed-source:v1',mode)}catch{}render()});
  root.addEventListener('tabloh-speed-reading',event=>{const x=event.detail;if(!x||!Object.hasOwn(MAX_AGE,x.source))return;producers[x.source][typeof x.producer==='string'?x.producer:'default']=x;render()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){arbitrator.reset();readings={};producers={gps:Object.create(null),obd:Object.create(null)};clearInterval(timer);timer=null;render()}else{clearInterval(timer);timer=setInterval(render,1000);render()}});
  root.addEventListener('pagehide',()=>{arbitrator.reset();warning.reset();warningDisplay.hidden=true;warningDisplay.textContent='';readings={};producers={gps:Object.create(null),obd:Object.create(null)};selectedSample=null;clearInterval(timer);timer=null});
  root.addEventListener('pageshow',()=>{if(!timer&&!doc.hidden)timer=setInterval(render,1000)});
  timer=setInterval(render,1000);render();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
