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
 const api=Object.freeze({choose,MAX_AGE,latest});root.TablohSpeedSource=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 root.document.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,panel=doc.getElementById('gpsPanel');if(!panel)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  let mode='auto',readings={},producers={gps:Object.create(null),obd:Object.create(null)},timer;
  try{const saved=root.localStorage.getItem('3al-tabloh:speed-source:v1');if(MODES.includes(saved))mode=saved}catch{}
  const label=doc.createElement('label'),select=doc.createElement('select'),status=doc.createElement('p');
  label.textContent=say('مصدر السرعة','Speed source');
  for(const [id,title] of [['auto',say('تلقائي: OBD ثم GPS','Auto: OBD then GPS')],['obd','OBD'],['gps','GPS']]){
   const option=doc.createElement('option');option.value=id;option.textContent=title;select.append(option);
  }
  select.value=mode;label.append(select);status.setAttribute('role','status');panel.append(label,status);
  function render(){
   for(const source of ['gps','obd'])readings[source]=latest(source,producers[source]);
   const current=choose(mode,readings),dial=doc.querySelector('.dial'),number=dial?.querySelector('.dial-inner b');
   if(number)number.textContent=current?String(Math.round(current.kmh)):'—';
   dial?.setAttribute('aria-label',current?current.source.toUpperCase()+': '+Math.round(current.kmh)+' km/h':say('السرعة غير متاحة','Speed unavailable'));
   const description=doc.getElementById('gpsDescription');if(description)description.textContent=current?say('مصدر السرعة الحالي: ','Current speed source: ')+current.source.toUpperCase():say('لا توجد قراءة حديثة موثوقة.','No fresh reliable speed reading.');
   status.textContent=current?say('المصدر الحالي: ','Current source: ')+current.source.toUpperCase():say('لا توجد قراءة حديثة موثوقة للمصدر المحدد. شغّل GPS أو قراءات OBD عند الحاجة.','No fresh reading for the selected source. Enable GPS or OBD readings when needed.');
   // Preserve the real acquisition timestamp; the repaint timer is not a new sample.
   root.dispatchEvent(new CustomEvent('tabloh-speed',{detail:current?{...current,timestamp:readings[current.source].timestamp}:null}));
  }
  select.addEventListener('change',()=>{mode=select.value;try{root.localStorage.setItem('3al-tabloh:speed-source:v1',mode)}catch{}render()});
  root.addEventListener('tabloh-speed-reading',event=>{const x=event.detail;if(!x||!Object.hasOwn(MAX_AGE,x.source))return;producers[x.source][typeof x.producer==='string'?x.producer:'default']=x;render()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){readings={};producers={gps:Object.create(null),obd:Object.create(null)};clearInterval(timer);timer=null;render()}else{clearInterval(timer);timer=setInterval(render,1000);render()}});
  root.addEventListener('pagehide',()=>{clearInterval(timer);timer=null});
  root.addEventListener('pageshow',()=>{if(!timer&&!doc.hidden)timer=setInterval(render,1000)});
  timer=setInterval(render,1000);render();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
