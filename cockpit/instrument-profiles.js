/* Read-only Cyber auxiliary gauges. The existing speed dial stays authoritative. */
(function(root){'use strict';
 const TTL_MS=5000;
 const GAUGES=Object.freeze([
  Object.freeze({pid:'0C',ar:'دورات المحرك',en:'Engine RPM',unit:'rpm',min:0,max:16383.75,digits:0}),
  Object.freeze({pid:'05',ar:'حرارة سائل التبريد',en:'Coolant',unit:'°C',min:-40,max:215,digits:0}),
  Object.freeze({pid:'2F',ar:'مستوى الوقود',en:'Fuel level',unit:'%',min:0,max:100,digits:1})
 ]);
 const EXTRA_GAUGES=Object.freeze([
  Object.freeze({pid:'42',ar:'جهد وحدة التحكم',en:'Control module voltage',unit:'V',min:0,max:65.535,digits:2}),
  Object.freeze({pid:'04',ar:'حمل المحرك',en:'Engine load',unit:'%',min:0,max:100,digits:1}),
  Object.freeze({pid:'0B',ar:'ضغط مجمع السحب',en:'Intake manifold pressure',unit:'kPa',min:0,max:255,digits:0}),
  Object.freeze({pid:'efficiency',ar:'الاستهلاك المحسوب',en:'Calculated consumption',unit:'L/100 km',digits:1}),
  Object.freeze({pid:'tyre',ar:'ضغط الإطارات',en:'Tyre pressure',unit:'kPa',digits:0})
 ]);
 function gaugeSample(spec,row,connected,now){
  if(!connected||row?.pid!==spec.pid||!Number.isFinite(row.timestamp)||!Number.isFinite(now))return null;
  const reading=row.reading,age=now-row.timestamp;
  if(age<0||age>TTL_MS||!Number.isFinite(reading?.value)||reading.unit!==spec.unit||
     reading.value<spec.min||reading.value>spec.max)return null;
  return {value:reading.value,fill:(reading.value-spec.min)/(spec.max-spec.min),expires:row.timestamp+TTL_MS+1};
 }
 // The extended panel only accepts evidence from the already-owned OBD stream.
 // No generic OBD-II TPMS source is implemented; never copy sticker pressure into a live reading.
 function extendedSample(spec,rows,connected,now,evidence){
  if(!connected||!Array.isArray(rows)||spec.pid==='tyre')return null;
  if(spec.pid==='efficiency'){
   const result=typeof evidence==='function'?evidence({connected,samples:rows,now}).fuel.efficiency:null;
   if(result?.state!=='calculated'||result.source!=='calculated-from-obd-speed-and-fuel-rate'||result.unit!==spec.unit||!Number.isFinite(result.value)||result.value<0||!Number.isFinite(result.timestamp)||result.timestamp>now||now-result.timestamp>TTL_MS)return null;
   return {value:result.value,fill:null,expires:result.timestamp+TTL_MS+1};
  }
  const row=rows.find(r=>r?.pid===spec.pid);
  if(row?.reading?.source!=='obd-mode01-response'||row.reading.pid!==spec.pid)return null;
  return gaugeSample(spec,row,connected,now);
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
  return {face,fraction:sample&&['2F','04'].includes(spec.pid)?sample.fill:null};
 }
 const api=Object.freeze({GAUGES,EXTRA_GAUGES,TTL_MS,gaugeSample,presentation,extendedSample});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 root.TablohInstrumentPresentation=Object.freeze({face:(pid,profile)=>presentation({pid},null,profile).face});
 function init(){
  const doc=root.document,host=doc.getElementById('autoCluster')??doc.querySelector('#cockpit .hero-tile');
  if(!host||host.querySelector('.cyber-instruments'))return;
  const t=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
  const node=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=text;return n};
  const svg=(tag)=>doc.createElementNS('http://www.w3.org/2000/svg',tag);
  const section=node('section','cyber-instruments');section.setAttribute('aria-label',t('عدادات OBD الإضافية','Auxiliary OBD gauges'));
  const title=node('h2','cyber-instruments-title','CYBER / OBD-II'),status=node('small','cyber-instruments-status'),grid=node('div','cyber-instruments-grid');
  const heading=node('div','cyber-instruments-heading');heading.append(title,status);section.append(heading,grid);host.append(section);
  const makeTrack=(spec,container,extended=false)=>{
   const card=node('article','cyber-gauge'),dial=svg('svg'),bed=svg('path'),pulse=svg('path');
   card.dataset.pid=spec.pid;
   dial.setAttribute('viewBox','0 0 92 33');dial.setAttribute('aria-hidden','true');
   for(const path of [bed,pulse]){path.setAttribute('d','M 7 28 Q 46 -15 85 28');path.setAttribute('pathLength','100');}
   bed.setAttribute('class','cyber-gauge-track');pulse.setAttribute('class','cyber-gauge-fill');pulse.setAttribute('stroke-dasharray','0 100');dial.append(bed,pulse);
   const value=node('strong','cyber-gauge-value','—');value.dir='ltr';
   const segments=node('div','cyber-gauge-segments');segments.setAttribute('aria-hidden','true');
   const cells=Array.from({length:10},()=>node('i',''));segments.append(...cells);
   card.append(dial,segments,node('span','cyber-gauge-label',t(spec.ar,spec.en)),value);container.append(card);
   return {spec,card,value,bed,pulse,cells,extended};
  };
  const tracks=GAUGES.map(spec=>makeTrack(spec,grid));
  // Put supplementary instruments in the existing OBD settings panel, not over the speed dial.
  const obdPanel=doc.getElementById('obdWifi');
  let extendedSection=null;
  if(obdPanel){extendedSection=node('section','p7-obd-extended');extendedSection.hidden=true;
   const extraTitle=node('h3','',t('قراءات Pro الإضافية','Additional Pro readings'));
   const extraNote=node('p','obd-settings-note',t('جهد وحدة التحكم وليس اختبار صحة البطارية. الاستهلاك محسوب من قراءتين حديثتين. ضغط الإطارات غير متاح دون مصدر TPMS موثّق.','Control-module voltage is not a battery health test. Consumption requires two fresh inputs. Tyre pressure is unavailable without a verified TPMS source.'));
   const extraGrid=node('div','cyber-instruments-grid');extendedSection.append(extraTitle,extraNote,extraGrid);obdPanel.append(extendedSection);
   tracks.push(...EXTRA_GAUGES.map(spec=>makeTrack(spec,extraGrid,true)));
  }
  const formatter=new Intl.NumberFormat(doc.documentElement.lang==='en'?'en':'ar-EG',{maximumFractionDigits:2});
  let timer=null,state=null;
  function render(){
   root.clearTimeout(timer);timer=null;
   const now=Date.now(),connected=state?.connected===true;
   const profile=doc.body.dataset.runtime==='drive'?root.TablohAppearanceRuntime?.current('drive')?.appearance:null;
   const visiblePro=profile&&['digital','hybrid'].includes(profile.layout);
   section.dataset.proInstruments=visiblePro?'yes':'no';
   const titleText=visiblePro?'OBD-II':'CYBER / OBD-II';if(title.textContent!==titleText)title.textContent=titleText;
   if(extendedSection)extendedSection.hidden=!profile;
   const presented=tracks.map(({spec,card,value,bed,pulse,cells,extended})=>{
    const row=Array.isArray(state?.rows)?state.rows.find(item=>item?.pid===spec.pid):null;
    const sample=extended?(profile?extendedSample(spec,state?.rows,connected,now,root.TablohObdTransports?.powertrainEvidence):null):gaugeSample(spec,row,connected,now);
    const text=sample?formatter.format(spec.digits?sample.value:Math.round(sample.value))+' '+spec.unit:'—';
    if(value.textContent!==text)value.textContent=text;
    card.dataset.fresh=sample?'yes':'no';
    const view=presentation(spec,sample,extended?profile:visiblePro?profile:null);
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
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){state=null;render()}});
  render();
 }
 docReady();
 function docReady(){
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(init)),{once:true});
  else queueMicrotask(()=>queueMicrotask(init));
 }
})(typeof globalThis!=='undefined'?globalThis:this);
