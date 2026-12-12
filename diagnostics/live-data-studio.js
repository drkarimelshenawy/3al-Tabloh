/* Live Data Studio (spec 14): reads a saved live capture and draws it. A capture
   the store rejected never reaches here, and a capture with no samples says so
   instead of drawing an empty chart that looks like zero. */
(function(root){'use strict';
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function series(capture,pid){
  const rows=Array.isArray(capture?.rows)?capture.rows:[];
  return rows.filter(row=>row?.pid===pid&&validAt(row.at)&&Number.isFinite(row.value))
   .map(row=>({at:row.at,value:row.value})).sort((a,b)=>a.at-b.at);
 }
 function pidsOf(capture){
  const rows=Array.isArray(capture?.rows)?capture.rows:[];
  const seen=new Map();
  for(const row of rows){
   if(typeof row?.pid!=='string'||!Number.isFinite(row.value))continue;
   if(!seen.has(row.pid))seen.set(row.pid,{pid:row.pid,unit:typeof row.unit==='string'?row.unit:'',samples:0});
   seen.get(row.pid).samples++;
  }
  return [...seen.values()].sort((a,b)=>a.pid<b.pid?-1:1);
 }
 function summarizeCapture(capture){
  const rows=Array.isArray(capture?.rows)?capture.rows:[];
  const times=rows.map(row=>row.at).filter(validAt);
  return {startedAt:validAt(capture?.startedAt)?capture.startedAt:null,
   durationMs:times.length?Math.max(...times)-Math.min(...times):0,
   samples:rows.length,pids:pidsOf(capture)};
 }
 function stats(points){
  if(!Array.isArray(points)||!points.length)return null;
  const values=points.map(point=>point.value);
  const sum=values.reduce((total,value)=>total+value,0);
  return {count:values.length,min:Math.min(...values),max:Math.max(...values),avg:sum/values.length};
 }
 function chartPath(points,{width=320,height=96,padding=6}={}){
  if(!Array.isArray(points)||points.length<2)return '';
  const values=points.map(point=>point.value),min=Math.min(...values),max=Math.max(...values);
  const span=max-min||1,t0=points[0].at,t1=points[points.length-1].at||t0+1,dt=t1-t0||1;
  return points.map((point,index)=>{
   const x=padding+(width-padding*2)*((point.at-t0)/dt);
   const y=height-padding-(height-padding*2)*((point.value-min)/span);
   return (index?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
  }).join(' ');
}
 const api={series,pidsOf,summarizeCapture,stats,chartPath};
 root.TablohLiveDataStudio=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={captures:[],capture:null,pid:null};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-live-studio');
  if(!host)return;
  host.replaceChildren();
  const view=state.capture?summarizeCapture(state.capture):null;
  const line=node('p','obd-settings-note',view
   ?say('قراءة مسجّلة · '+view.samples+' عينة · '+Math.round(view.durationMs/1000)+' ثانية',view.samples+' samples · '+Math.round(view.durationMs/1000)+' s')
   :say('مفيش قراءة حية مسجّلة للمركبة دي.','No live capture is stored for this vehicle.'));
  line.id='obd-live-studio-state';line.setAttribute('role','status');
  host.append(line);
  if(!view){return}
  const picker=node('label','obd-history-field');
  picker.append(node('span','',say('القراءة','Capture')));
  const select=node('select');select.id='obd-live-studio-capture';
  state.captures.forEach((capture,index)=>{
   const option=node('option','',new Date(capture.startedAt).toLocaleString(lang()));
   option.value=String(index);select.append(option);
  });
  select.value=String(Math.max(0,state.captures.indexOf(state.capture)));
  select.addEventListener('change',()=>{state.capture=state.captures[Number(select.value)]||null;state.pid=null;render()});
  picker.append(select);host.append(picker);
  const pidPicker=node('label','obd-history-field');
  pidPicker.append(node('span','',say('الحساس','Sensor')));
  const pidSelect=node('select');pidSelect.id='obd-live-studio-pid';
  for(const entry of view.pids){
   const option=node('option','',entry.pid+(entry.unit?' · '+entry.unit:''));
   option.value=entry.pid;pidSelect.append(option);
  }
  if(!state.pid&&view.pids.length)state.pid=view.pids[0].pid;
  pidSelect.value=state.pid||'';
  pidSelect.addEventListener('change',()=>{state.pid=pidSelect.value;render()});
  pidPicker.append(pidSelect);host.append(pidPicker);
  const points=state.pid?series(state.capture,state.pid):[];
  const numbers=stats(points);
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 320 96');svg.setAttribute('class','obd-live-chart');svg.setAttribute('aria-hidden','true');
  const path=doc.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',chartPath(points)||'M6 90 L314 90');path.setAttribute('class',points.length>1?'obd-live-line':'obd-live-empty');
  svg.append(path);host.append(svg);
  if(numbers){
   const rows=node('dl','obd-report-type-rows');
   for(const [label,value] of [[say('أقل','Min'),numbers.min],[say('أعلى','Max'),numbers.max],[say('المتوسط','Average'),Number(numbers.avg.toFixed(2))],[say('العينات','Samples'),numbers.count]]){
    const lineRow=node('div');lineRow.append(node('dt','',label),node('dd','',String(value)));rows.append(lineRow);
   }
   host.append(rows);
  }else{
   host.append(node('p','obd-settings-note',say('الحساس ده مالوش عينات كفاية للرسم.','This sensor does not have enough samples to draw.')));
  }
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.captures=[];state.capture=null;state.pid=null;
  if(typeof store?.current==='function'&&typeof store?.listLiveCaptures==='function'){
   try{
    const vehicleId=await store.current();
    const captures=await store.listLiveCaptures(vehicleId);
    state.captures=(Array.isArray(captures)?captures:[]).filter(capture=>validAt(capture?.startedAt));
    state.capture=state.captures[0]||null;
   }catch{/* no active vehicle: the empty state explains it */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
