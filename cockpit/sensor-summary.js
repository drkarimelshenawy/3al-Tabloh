/* Drive instruments consume verified, read-only OBD and speed-service events. */
(function(root){
'use strict';
const MAX_AGE=5000;
const metrics=Object.freeze([
 ['0C','دورات المحرك','RPM','rpm',0,16383.75,0],
 ['05','حرارة التبريد','Coolant','°C',-40,215,0],
 ['2F','الوقود','Fuel level','%',0,100,0],
 ['42','جهد وحدة التحكم','ECU voltage','V',0,65.535,1]
]);
function speedReading(reading){
 return reading&&['obd','gps'].includes(reading.source)&&Number.isFinite(reading.kmh)&&reading.kmh>=0&&reading.kmh<=360
  ?{value:Math.round(reading.kmh),source:reading.source.toUpperCase()}:null;
}
function obdReading(metric,session,coverage,now=Date.now()){
 const [pid,,,unit,min,max]=metric;
 if(session?.connected!==true)return {status:'disconnected',value:null};
 const rows=Array.isArray(session.rows)?session.rows:[];
 const row=rows.find(sample=>sample?.pid===pid);
 const value=row?.reading?.value;
 if(Number.isFinite(value)&&value>=min&&value<=max&&row.reading.unit?.toLowerCase?.()===unit.toLowerCase()&&
    Number.isFinite(row.timestamp)&&row.timestamp<=now&&now-row.timestamp<=MAX_AGE)return {status:'live',value};
 if(coverage?.connected===true&&coverage.pidDiscoveryComplete===true&&Array.isArray(coverage.supportedPids)&&!coverage.supportedPids.includes(pid)&&!(Array.isArray(coverage.observedPids)&&coverage.observedPids.includes(pid)))
  return {status:'unsupported',value:null};
 return {status:'unavailable',value:null};
}

const signalMetrics=[...metrics,['0D','','','km/h',0,255,0]];
function obdSignal(session,now=Date.now()){
 if(session?.connected!==true)return 'off';
 const rows=Array.isArray(session.rows)?session.rows.filter(row=>row?.reading?.source==='obd-mode01-response'):[];
 return signalMetrics.some(metric=>obdReading(metric,{connected:true,rows},null,now).status==='live')?'good':'weak';
}
if(typeof module==='object'&&module.exports)module.exports={speedReading,obdReading,obdSignal,metrics};
root.TablohObdSignal=Object.freeze({state:obdSignal});
const doc=root.document;
if(!doc)return;
doc.addEventListener('tabloh-cockpit-ready',()=>queueMicrotask(()=>{
 const badge=doc.querySelector('.auto-signals [data-obd-signal]');
 const say=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
 let session=null,expiry=null;
 function render(){
  clearTimeout(expiry);expiry=null;
  if(!badge)return;
  const now=Date.now(),state=obdSignal(session,now);
  const label=state==='good'?say('OBD: قراءات حديثة','OBD: Fresh readings'):state==='weak'?say('OBD: متصل بلا قراءات حديثة','OBD: Connected, no fresh readings'):say('OBD: غير متصل','OBD: Disconnected');
  if(badge.dataset.proSignal!==state)badge.dataset.proSignal=state;
  if(badge.title!==label){badge.title=label;badge.setAttribute('aria-label',label)}
  if(state==='good'){
   const times=session.rows.filter(row=>row?.reading?.source==='obd-mode01-response'&&Number.isFinite(row.timestamp)&&row.timestamp<=now&&now-row.timestamp<=MAX_AGE).map(row=>row.timestamp+MAX_AGE+1);
   if(times.length)expiry=setTimeout(render,Math.max(1,Math.min(...times)-now));
  }
 }
 function reset(){session=null;render()}
 root.addEventListener('tabloh-obd-readings',event=>{if(!doc.hidden){session=event.detail;render()}});
 root.addEventListener('tabloh-active-vehicle',reset);
 root.addEventListener('pagehide',reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset()});
 render();
}),{once:true});
doc.addEventListener('tabloh-cockpit-ready',()=>queueMicrotask(()=>{
 const target=doc.querySelector('#cockpit-settings-drive-speed .settings-deck-rows');
 if(doc.body.dataset.runtime!=='drive'||!target)return;
 const say=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
 function view(container,dashboard=false){
  const panel=doc.createElement('section'),heading=doc.createElement(dashboard?'h2':'h4'),connection=doc.createElement('p'),summary=doc.createElement('dl');
  panel.className=dashboard?'drive-obd-overview auto-surface pro-drive-obd':'drive-obd-overview';
  if(dashboard){panel.dataset.proZone='obd';panel.dataset.proSlot='obd';}
  heading.id=dashboard?'driveObdStageTitle':'driveObdOverviewTitle';panel.setAttribute('aria-labelledby',heading.id);
  heading.textContent=say('قراءات المركبة','Vehicle readings');connection.className='drive-obd-overview-state';
  function addField(ar,en){
   const item=doc.createElement('div'),term=doc.createElement('dt'),value=doc.createElement('dd');
   term.textContent=say(ar,en);item.append(term,value);summary.append(item);return value;
  }
  const speedField=dashboard?null:addField('السرعة ومصدرها','Speed & source');
  const fields=metrics.map(([,ar,en])=>addField(ar,en));
  panel.append(heading,connection,summary);container.prepend(panel);
  return {panel,fields,speedField,connection};
 }
 // Reference-inspired second face, reusing the existing view session without polling.
 const hero=doc.querySelector('.auto-cluster .hero-tile');
 const rpmDial=doc.createElement('section'),rpmNumber=doc.createElement('strong'),rpmLabel=doc.createElement('span');
 rpmDial.className='pro-signature-rpm';rpmDial.hidden=true;
 rpmDial.setAttribute('aria-label',say('دورات المحرك','Engine RPM'));
 const rpmFace=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 rpmFace.setAttribute('viewBox','0 0 100 100');rpmFace.setAttribute('aria-hidden','true');rpmFace.setAttribute('focusable','false');
 const rim=doc.createElementNS('http://www.w3.org/2000/svg','path');
 rim.setAttribute('class','pro-signature-rpm-rim');rim.setAttribute('d','M22 82a42 42 0 1 1 56 0');rpmFace.append(rim);
 for(let i=0;i<=32;i++){
  const tick=doc.createElementNS('http://www.w3.org/2000/svg','path');
  tick.setAttribute('d',i%4?'M50 10v2':'M50 10v5');
  tick.setAttribute('transform','rotate('+(-135+i*270/32)+' 50 50)');
  if(i%4===0)tick.setAttribute('class','pro-signature-rpm-major');rpmFace.append(tick);
 }
 rpmLabel.textContent='RPM';rpmDial.append(rpmFace,rpmNumber,rpmLabel);hero?.append(rpmDial);
 const rpmFormat=new Intl.NumberFormat(doc.documentElement.lang||'ar',{maximumFractionDigits:0});
 let observedVehicle=null;
 const views=[view(target)],stage=doc.querySelector('.auto-stage');
 if(stage)views.push(view(stage,true));
 const write=(node,text)=>{if(node.textContent!==text)node.textContent=text};
 let session=null,coverage=null,speed=null,timer=null;
 function paint(){
  const now=Date.now(),current=!doc.hidden&&speedReading(speed),visibleSession=doc.hidden?null:session;
  const theme=doc.body.dataset.p7Theme;
  const paired=['signature','luxury','motorsport','future','minimal','retro'].includes(theme)&&doc.body.dataset.proLayout==='digital';
  rpmDial.hidden=!paired;
  if(paired)rpmDial.dataset.referenceFace=theme;
  else delete rpmDial.dataset.referenceFace;
  const owner=visibleSession?.vehicleId;
  const rows=Array.isArray(visibleSession?.rows)?visibleSession.rows:[];
  const rpm=paired&&typeof owner==='string'&&owner&&(!observedVehicle||owner===observedVehicle)?
   obdReading(metrics[0],{connected:visibleSession.connected,rows:rows.filter(r=>r?.pid==='0C'&&r?.reading?.pid==='0C'&&r.reading.source==='obd-mode01-response')},null,now).value:null;
  rpmDial.dataset.quality=rpm===null?'unavailable':'live';
  write(rpmNumber,rpm===null?'—':rpmFormat.format(rpm));

  metrics.forEach((metric,i)=>{
   const r=obdReading(metric,visibleSession,coverage,now),[,,,unit,,,precision]=metric;
   const state=r.status==='unsupported'?say('غير مدعوم','Not supported'):say('غير متاح','Unavailable');
   for(const view of views){
    if(view.panel.hasAttribute?.('data-pro-suppressed'))continue;
    const field=view.fields[i];write(field,r.value===null?state:r.value.toFixed(precision)+' '+unit);
    if(field.dataset.quality!==r.status)field.dataset.quality=r.status;
   }
  });
  for(const view of views){
   if(view.panel.hasAttribute?.('data-pro-suppressed'))continue;
   if(view.speedField)write(view.speedField,current?current.value+' km/h · '+current.source:say('غير متاحة','Unavailable'));
   const signal=obdSignal(visibleSession,now);
   write(view.connection,signal==='good'?say('قراءات حديثة','Fresh readings'):signal==='weak'?say('المحول متصل بلا قراءات حديثة','Adapter connected, no fresh readings'):say('المحول غير متصل','Adapter disconnected'));
  }
  clearTimeout(timer);timer=null;
  // One shot expiry, not an idle polling interval.
  const expiries=(Array.isArray(visibleSession?.rows)?visibleSession.rows:[])
   .filter(row=>Number.isFinite(row?.timestamp)&&row.timestamp<=now&&row.timestamp+MAX_AGE>=now)
   .map(row=>row.timestamp+MAX_AGE+1);
  if(expiries.length)timer=setTimeout(paint,Math.max(1,Math.min(...expiries)-now));
 }
 function suspend(){session=null;coverage=null;speed=null;paint()}
 root.addEventListener('tabloh-speed',event=>{if(!doc.hidden){speed=event.detail;paint()}});
 root.addEventListener('tabloh-obd-capabilities',event=>{if(!doc.hidden){coverage=event.detail;paint()}});
 root.addEventListener('tabloh-obd-readings',event=>{
  if(doc.hidden)return;
  session=event.detail;
  if(session?.connected!==true)coverage=null;
  paint();
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)suspend()});
 root.addEventListener('pagehide',suspend);
 root.addEventListener('tabloh-active-vehicle',event=>{observedVehicle=event.detail?.vehicleId??null;suspend()});
 doc.addEventListener('tabloh-p7-appearance-changed',()=>queueMicrotask(paint));
 doc.addEventListener('tabloh-pro-layout-changed',paint);
 paint();
}),{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
