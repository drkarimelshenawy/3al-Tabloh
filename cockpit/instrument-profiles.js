/* Read-only Cyber auxiliary gauges. The existing speed dial stays authoritative. */
(function(root){'use strict';
 const TTL_MS=5000;
 const GAUGES=Object.freeze([
  Object.freeze({pid:'0C',ar:'دورات المحرك',en:'Engine RPM',unit:'rpm',min:0,max:16383.75,digits:0}),
  Object.freeze({pid:'05',ar:'حرارة سائل التبريد',en:'Coolant',unit:'°C',min:-40,max:215,digits:0}),
  Object.freeze({pid:'2F',ar:'مستوى الوقود',en:'Fuel level',unit:'%',min:0,max:100,digits:1})
 ]);
 function gaugeSample(spec,row,connected,now){
  if(!connected||row?.pid!==spec.pid||!Number.isFinite(row.timestamp)||!Number.isFinite(now))return null;
  const reading=row.reading,age=now-row.timestamp;
  if(age<0||age>TTL_MS||!Number.isFinite(reading?.value)||reading.unit!==spec.unit||
     reading.value<spec.min||reading.value>spec.max)return null;
  return {value:reading.value,fill:(reading.value-spec.min)/(spec.max-spec.min),expires:row.timestamp+TTL_MS+1};
 }
 const api=Object.freeze({GAUGES,TTL_MS,gaugeSample});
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
   dial.setAttribute('viewBox','0 0 92 33');dial.setAttribute('aria-hidden','true');
   for(const path of [bed,pulse]){path.setAttribute('d','M 7 28 Q 46 -15 85 28');path.setAttribute('pathLength','100');}
   bed.setAttribute('class','cyber-gauge-track');pulse.setAttribute('class','cyber-gauge-fill');pulse.setAttribute('stroke-dasharray','0 100');dial.append(bed,pulse);
   const value=node('strong','cyber-gauge-value','—');value.dir='ltr';
   card.append(dial,node('span','cyber-gauge-label',t(spec.ar,spec.en)),value);grid.append(card);
   return {spec,card,value,pulse};
  });
  const formatter=new Intl.NumberFormat(doc.documentElement.lang==='en'?'en':'ar-EG',{maximumFractionDigits:1});
  let timer=null,state=null;
  function render(){
   root.clearTimeout(timer);timer=null;
   const now=Date.now(),connected=state?.connected===true;
   const presented=tracks.map(({spec,card,value,pulse})=>{
    const row=Array.isArray(state?.rows)?state.rows.find(item=>item?.pid===spec.pid):null;
    const sample=gaugeSample(spec,row,connected,now);
    const text=sample?formatter.format(spec.digits?sample.value:Math.round(sample.value))+' '+spec.unit:'—';
    if(value.textContent!==text)value.textContent=text;
    card.dataset.fresh=sample?'yes':'no';
    const dash=sample?(sample.fill*100).toFixed(2)+' 100':'0 100';
    if(pulse.getAttribute('stroke-dasharray')!==dash)pulse.setAttribute('stroke-dasharray',dash);
    return sample;
   }).filter(Boolean);
   const label=presented.length?t('قراءات حديثة','Fresh samples'):connected?t('في انتظار قراءات حديثة','Waiting for fresh samples'):t('OBD غير متصل','OBD disconnected');
   if(status.textContent!==label)status.textContent=label;
   if(presented.length)timer=root.setTimeout(render,Math.max(1,Math.min(...presented.map(s=>s.expires))-now));
  }
  root.addEventListener('tabloh-obd-readings',e=>{state=doc.hidden?null:e.detail;render()});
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
