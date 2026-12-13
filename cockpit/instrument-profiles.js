/* Read-only Cyber auxiliary gauges. The existing speed dial stays authoritative. */
(function(root){'use strict';
 const TTL_MS=5000;
 const GAUGES=Object.freeze([
  Object.freeze({pid:'0C',ar:'دورات المحرك',en:'Engine RPM',unit:'rpm',min:0,max:16383.75,digits:0}),
  Object.freeze({pid:'05',ar:'حرارة سائل التبريد',en:'Coolant',unit:'°C',min:-40,max:215,digits:0}),
  Object.freeze({pid:'2F',ar:'مستوى الوقود',en:'Fuel level',unit:'%',min:0,max:100,digits:1}),
  Object.freeze({pid:'42',ar:'جهد وحدة التحكم',en:'Control module voltage',unit:'V',min:0,max:65.535,digits:1}),
  Object.freeze({pid:'04',ar:'حمل المحرك',en:'Engine load',unit:'%',min:0,max:100,digits:1}),
  Object.freeze({pid:'0B',ar:'ضغط مجمع السحب',en:'Intake pressure',unit:'kPa',min:0,max:255,digits:0}),
  Object.freeze({pid:'efficiency',ar:'استهلاك محسوب',en:'Calculated consumption',unit:'L/100km',min:0,max:Number.MAX_VALUE,digits:1}),
  Object.freeze({pid:'tyre',ar:'ضغط الإطارات · غير متاح',en:'Tyre pressure · unavailable',unit:'kPa',min:0,max:0,digits:0})
 ]);
 function gaugeSample(spec,row,connected,now){
  if(spec.pid==='tyre'||!connected||row?.pid!==spec.pid||!Number.isFinite(row.timestamp)||!Number.isFinite(now))return null;
  const reading=row.reading,age=now-row.timestamp;
  if(age<0||age>TTL_MS||!Number.isFinite(reading?.value)||reading.unit!==spec.unit||
     reading.value<spec.min||reading.value>spec.max)return null;
  return {value:reading.value,fill:(reading.value-spec.min)/(spec.max-spec.min),expires:row.timestamp+TTL_MS+1};
 }
 // Select display geometry, not a vehicle-specific operating limit or health verdict.
 function presentation(spec,sample,profile){
  if(!profile)return {face:'arc',fraction:sample?.fill??null};
  const technical=['arc','bar','numeric','segment'].includes(profile.technicalFace)?profile.technicalFace:'arc';
  const faceMap={ring:'arc',analog:'arc','luxury-analog':'arc','retro-analog':'arc',motorcycle:'arc',dual:'arc',linear:'segment',digital:'numeric',minimal:'numeric',hud:'bar'};
  const themeFace={signature:'ring',luxury:'luxury-analog',motorsport:'linear',future:'digital',minimal:'minimal',retro:'retro-analog'};
  const rpmFace=profile.rpmFace==='theme'?themeFace[profile.theme]:profile.rpmFace;
  const face=spec.pid==='0C'?(Object.hasOwn(faceMap,rpmFace)?faceMap[rpmFace]:'arc'):technical;
  // Fuel has a known percentage scale; RPM and temperature have no verified
  // vehicle-specific range. Do not turn the protocol encoding maximum into a redline.
  return {face,fraction:sample&&spec.pid==='2F'?sample.fill:null};
 }
 function consumptionRow(rows,connected,now){
  if(!Array.isArray(rows)||!connected)return null;
  const read=(pid,unit,max)=>gaugeSample({pid,unit,min:0,max},rows.find(r=>r?.pid===pid),connected,now);
  const speed=read('0D','km/h',255),rate=read('5E','L/h',3276.75);
  if(!speed||!rate||speed.value<=0||Math.abs(speed.expires-rate.expires)>2000)return null;
  return {pid:'efficiency',timestamp:Math.min(speed.expires,rate.expires)-TTL_MS-1,reading:{value:rate.value*100/speed.value,unit:'L/100km'}};
 }
 const api=Object.freeze({GAUGES,TTL_MS,gaugeSample,presentation,consumptionRow});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 function init(){
  const doc=root.document,host=doc.getElementById('autoCluster')??doc.querySelector('#cockpit .hero-tile');
  if(!host||host.querySelector('.cyber-instruments'))return;
  const t=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
  const node=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=text;return n};
  const svg=(tag)=>doc.createElementNS('http://www.w3.org/2000/svg',tag);
  const section=node('section','cyber-instruments');section.setAttribute('aria-label',t('عدادات OBD الإضافية','Auxiliary OBD gauges'));
  const title=node('h2','cyber-instruments-title','CYBER / OBD-II'),status=node('small','cyber-instruments-status'),grid=node('div','cyber-instruments-grid');
  const heading=node('div','cyber-instruments-heading');heading.append(title,status);section.append(heading,grid);host.append(section);
  const tracks=GAUGES.map(spec=>{
   const card=node('article','cyber-gauge'),dial=svg('svg'),bed=svg('path'),pulse=svg('path');
   card.dataset.pid=spec.pid;
   dial.setAttribute('viewBox','0 0 92 33');dial.setAttribute('aria-hidden','true');
   for(const path of [bed,pulse]){path.setAttribute('d','M 7 28 Q 46 -15 85 28');path.setAttribute('pathLength','100');}
   bed.setAttribute('class','cyber-gauge-track');pulse.setAttribute('class','cyber-gauge-fill');pulse.setAttribute('stroke-dasharray','0 100');dial.append(bed,pulse);
   const value=node('strong','cyber-gauge-value','—');value.dir='ltr';
   const segments=node('div','cyber-gauge-segments');segments.setAttribute('aria-hidden','true');
   const cells=Array.from({length:10},()=>node('i',''));segments.append(...cells);
   card.append(dial,segments,node('span','cyber-gauge-label',t(spec.ar,spec.en)),value);grid.append(card);
   return {spec,card,value,bed,pulse,cells};
  });
  const formatter=new Intl.NumberFormat(doc.documentElement.lang==='en'?'en':'ar-EG',{maximumFractionDigits:1});
  let timer=null,state=null;
  function render(){
   root.clearTimeout(timer);timer=null;
   const now=Date.now(),connected=state?.connected===true;
   const profile=doc.body.dataset.runtime==='drive'?root.TablohAppearanceRuntime?.current('drive')?.appearance:null;
   const visiblePro=profile&&['digital','hybrid'].includes(profile.layout);
   section.dataset.proInstruments=visiblePro?'yes':'no';
   const titleText=visiblePro?'OBD-II':'CYBER / OBD-II';if(title.textContent!==titleText)title.textContent=titleText;
   const presented=tracks.map(({spec,card,value,bed,pulse,cells})=>{
    const row=spec.pid==='efficiency'?consumptionRow(state?.rows,connected,now):Array.isArray(state?.rows)?state.rows.find(item=>item?.pid===spec.pid):null;
    const sample=gaugeSample(spec,row,connected,now);
    const text=sample?formatter.format(spec.digits?sample.value:Math.round(sample.value))+' '+spec.unit:'—';
    if(value.textContent!==text)value.textContent=text;
    card.dataset.fresh=sample?'yes':'no';
    const view=presentation(spec,sample,visiblePro?profile:null);
    card.dataset.face=view.face;card.dataset.scaled=view.fraction===null?'no':'yes';
    const shape=view.face==='bar'?'M 7 17 H 85':'M 7 28 Q 46 -15 85 28';
    for(const path of [bed,pulse])if(path.getAttribute('d')!==shape)path.setAttribute('d',shape);
    const dash=view.fraction===null?'0 100':(view.fraction*100).toFixed(2)+' 100';
    if(pulse.getAttribute('stroke-dasharray')!==dash)pulse.setAttribute('stroke-dasharray',dash);
    for(const [i,cell] of cells.entries()){const filled=view.fraction===null?0:Math.max(0,Math.min(1,view.fraction*10-i));const v=String(filled);if(cell.style.getPropertyValue('--obd-segment')!==v)cell.style.setProperty('--obd-segment',v);}
    return sample;
   }).filter(Boolean);
   const label=presented.length?t('قراءات حديثة','Fresh samples'):connected?t('في انتظار قراءات حديثة','Waiting for fresh samples'):t('OBD غير متصل','OBD disconnected');
   if(status.textContent!==label)status.textContent=label;
   if(presented.length)timer=root.setTimeout(render,Math.max(1,Math.min(...presented.map(s=>s.expires))-now));
  }
  root.addEventListener('tabloh-obd-readings',e=>{state=doc.hidden?null:e.detail;render()});
  doc.addEventListener('tabloh-p7-appearance-changed',render);
  doc.addEventListener('tabloh-pro-layout-changed',render);
  root.addEventListener('pagehide',()=>{state=null;render()});
  root.addEventListener('tabloh-active-vehicle',()=>{state=null;render()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){state=null;render()}});
  render();
 }
 docReady();
 function docReady(){
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(init)),{once:true});
  else queueMicrotask(()=>queueMicrotask(init));
 }
})(typeof globalThis!=='undefined'?globalThis:this);
