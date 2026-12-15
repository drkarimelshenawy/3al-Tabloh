/* Vehicle health visuals: a gauge arc for the readiness the adapter actually
   reported, a four-tire diagram, and a comparison against the pressure written
   on the vehicle's sticker. Nothing here estimates a pressure or a health score:
   a tire with no reading says so, and a vehicle with no recorded sticker says
   that instead of comparing against a default. */
(function(root){'use strict';
 const evidence=root.TablohObdProfiles||(typeof module==='object'&&module.exports?require('../assets/obd-profile-store.js'):null);
 const TIRES=Object.freeze([{id:'fl',ar:'أمامي شمال',en:'Front left'},{id:'fr',ar:'أمامي يمين',en:'Front right'},
  {id:'rl',ar:'خلفي شمال',en:'Rear left'},{id:'rr',ar:'خلفي يمين',en:'Rear right'}]);
 const KPA_MIN=100,KPA_MAX=450,TOLERANCE_KPA=20;
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,40):'';
 function stickerValue(value){
  if(!value||typeof value!=='object')return null;
  const kpa=Number(value.kpa);
  if(!Number.isFinite(kpa)||kpa<KPA_MIN||kpa>KPA_MAX)return null;
  return {kpa:Math.round(kpa),at:Number.isSafeInteger(value.at)&&value.at>0?value.at:null,source:'user'};
 }
 function gaugeArc(fraction,{start=-134,sweep=268,cx=120,cy=120,r=103}={}){
  const clamped=Number.isFinite(fraction)?Math.min(1,Math.max(0,fraction)):0;
  const angle=(start+sweep*clamped)*Math.PI/180;
  const x=(cx+Math.sin(angle)*r).toFixed(2),y=(cy-Math.cos(angle)*r).toFixed(2);
  const from=(start)*Math.PI/180;
  const x0=(cx+Math.sin(from)*r).toFixed(2),y0=(cy-Math.cos(from)*r).toFixed(2);
  const large=clamped*sweep>180?1:0;
  return {fraction:clamped,d:`M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x} ${y}`,end:{x:Number(x),y:Number(y)}};
}
 function readinessGauge(report){
  if(report?.readiness?.partial===true)return {fraction:null,label:{ar:'رد الجاهزية غير مكتمل',en:'Readiness response incomplete'},complete:0,total:0};
  const monitors=Array.isArray(report?.readiness?.monitors)?report.readiness.monitors:[];
  if(!monitors.length||monitors.some(monitor=>typeof monitor?.complete!=='boolean'))return {fraction:null,label:{ar:'الجاهزية غير مقروءة',en:'Readiness not read'},complete:0,total:0};
  const complete=monitors.filter(monitor=>monitor.complete===true).length;
  return {fraction:complete/monitors.length,label:{ar:'مراقبات مكتملة',en:'Monitors complete'},complete,total:monitors.length};
 }
 function tyreRow(id,reading,sticker,lang){
  const en=lang==='en',tire=TIRES.find(entry=>entry.id===id);
  const kpa=Number(reading?.kpa);
  const measured=Number.isFinite(kpa)&&kpa>0?Math.round(kpa):null;
  if(measured===null)return {id,label:L(tire,en),kpa:null,status:'no-reading',detail:en?'Not measured':'لا توجد قراءة'};
  if(!sticker)return {id,label:L(tire,en),kpa:measured,status:'no-sticker',detail:en?'No sticker pressure recorded':'لا يوجد ضغط مسجّل من الاستيكر'};
  const delta=measured-sticker.kpa;
  const status=Math.abs(delta)<=TOLERANCE_KPA?'ok':delta<0?'low':'high';
  const detail=(status==='ok'?(en?'Within tolerance':'داخل الحد المسموح'):status==='low'?(en?'Below the sticker':'أقل من الاستيكر'):(en?'Above the sticker':'أعلى من الاستيكر'))
   +' · '+(delta>0?'+':'')+delta+' kPa';
  return {id,label:L(tire,en),kpa:measured,sticker:sticker.kpa,delta,status,detail};
}
 function tyreDiagram(readings,sticker,lang='ar'){
  const rows=TIRES.map(tire=>tyreRow(tire.id,readings?.[tire.id],sticker,lang));
  const measured=rows.filter(row=>row.kpa!==null).length;
  const en=lang==='en';
  return {rows,measured,
   headline:measured?en?measured+' of 4 tires measured':measured+' من 4 إطارات مقاسة':en?'No tire pressure readings':'لا توجد قراءات لضغط الإطارات',
   stickerMissing:!sticker};
 }
 function verdict(gauge,tyres,report,lang='ar'){
  const en=lang==='en';
  if(!report)return {state:'no-scan',text:en?'No stored inspection':'لا يوجد فحص محفوظ'};
  const scan=evidence.summarizeInspection(report);
  if(scan.codes.length)return {state:'attention',text:en?'Codes observed in the last inspection':'آخر فحص فيه أكواد تستحق المراجعة'};
  if(report.readiness?.mil===true)return {state:'attention',text:en?'Malfunction indicator reported on':'لمبة الأعطال مضاءة حسب الفحص'};
  if(report.readiness?.partial===true||report.dtcEvidence?.storedDtc?.partial===true||!Array.isArray(report.storedDtc))
   return {state:'partial',text:en?'Scan incomplete; vehicle health is not verified':'الفحص غير مكتمل؛ حالة المركبة لسه مش مؤكدة'};
  if(gauge.fraction===null)return {state:'unknown',text:en?'Health cannot be judged without readiness':'الحالة مش قابلة للحكم بدون قراءة الجاهزية'};
  if(!scan.complete)return {state:'partial',text:en?'Not all diagnostic code groups were verified':'مش كل مجموعات الأكواد اتقرأت بشكل مؤكد'};
  if(tyres.stickerMissing&&tyres.measured)return {state:'partial',text:en?'Tire pressures have no sticker to compare against':'في قراءات إطارات بس مفيش ضغط استيكر للمقارنة'};
  return {state:gauge.fraction===1?'ok':'follow',text:gauge.fraction===1?(en?'Last scan: monitors complete, no codes observed':'آخر فحص: المراقبات مكتملة ولم تُرصد أكواد'):(en?'Some monitors are still incomplete':'فيه مراقبات لسه غير مكتملة')};
}
 const api=Object.freeze({TIRES,KPA_MIN,KPA_MAX,TOLERANCE_KPA,stickerValue,gaugeArc,readinessGauge,tyreRow,tyreDiagram,verdict});
 root.TablohVehicleHealth=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={report:null,sticker:null,readings:null,vehicleId:null,preview:null};
 let loadGeneration=0;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 const stickerKey=vehicleId=>'obdHealth:sticker:'+vehicleId;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function readSticker(vehicleId){
  try{return stickerValue(JSON.parse(root.localStorage?.getItem(stickerKey(vehicleId))||'null'))}catch{return null}
 }
 function writeSticker(vehicleId,value){
  try{root.localStorage?.setItem(stickerKey(vehicleId),JSON.stringify(value))}catch{/* Storage blocked: keep it on screen only. */}
 }
 function render(){
  const host=doc.getElementById('obd-health');
  if(!host)return;
  const current=lang(),gauge=readinessGauge(state.report),tyres=tyreDiagram(state.readings,state.sticker,current),view=verdict(gauge,tyres,state.report,current);
  host.replaceChildren();
  const head=node('p','obd-settings-note',view.text);
  head.id='obd-health-state';head.setAttribute('role','status');
  host.append(head);
  if(state.preview){
   const figure=node('figure','obd-health-vehicle');
   const img=node('img');img.src=state.preview.src;img.alt=state.preview.label;img.width=240;img.loading='lazy';
   img.addEventListener('error',()=>figure.remove(),{once:true});
   figure.append(img,node('figcaption','obd-settings-note',state.preview.label));host.append(figure);
  }
  const svgNs='http://www.w3.org/2000/svg';
  const svg=doc.createElementNS(svgNs,'svg');
  svg.setAttribute('viewBox','0 0 240 240');svg.setAttribute('class','obd-health-gauge');svg.setAttribute('aria-hidden','true');
  const track=doc.createElementNS(svgNs,'path');
  track.setAttribute('d',gaugeArc(1).d);track.setAttribute('class','obd-health-track');
  const fill=doc.createElementNS(svgNs,'path');
  fill.setAttribute('d',gaugeArc(gauge.fraction===null?0:gauge.fraction).d);fill.setAttribute('class','obd-health-fill');
  svg.append(track);
  if(gauge.fraction!==null)svg.append(fill);
  const caption=node('p','obd-health-caption',gauge.fraction===null?say(gauge.label.ar,gauge.label.en):say(gauge.complete+' من '+gauge.total+' مراقب مكتمل',gauge.complete+' of '+gauge.total+' monitors complete'));
  host.append(svg,caption);
  const grid=node('div','obd-tyre-grid');
  for(const row of tyres.rows){
   const card=node('div','obd-tyre-card');
   card.dataset.tire=row.id;card.dataset.status=row.status;
   card.append(node('span','obd-tyre-name',row.label),
    node('strong','obd-tyre-value',row.kpa===null?say('غير مقاس','Not measured'):row.kpa+' kPa'),
    node('small','obd-tyre-detail',row.detail));
   grid.append(card);
  }
  host.append(node('p','obd-settings-note',tyres.headline),grid);
  const field=node('label','obd-history-field');
  field.append(node('span','',say('ضغط الاستيكر (kPa)','Sticker pressure (kPa)')));
  const input=node('input');input.type='number';input.min=String(KPA_MIN);input.max=String(KPA_MAX);input.step='5';
  input.id='obd-health-sticker';input.value=state.sticker?String(state.sticker.kpa):'';
  const save=node('button','obd-button obd-quiet',say('احفظ ضغط الاستيكر','Save sticker pressure'));
  save.type='button';save.id='obd-health-sticker-save';
  save.addEventListener('click',()=>{
   const next=stickerValue({kpa:Number(input.value),at:Date.now()});
   if(!next){head.textContent=say('اكتب ضغط بين '+KPA_MIN+' و'+KPA_MAX+' كيلوباسكال.','Enter a pressure between '+KPA_MIN+' and '+KPA_MAX+' kPa.');return}
   if(!state.vehicleId){head.textContent=say('اختار مركبة قبل الحفظ.','Select a vehicle before saving.');return}
   state.sticker=next;
   if(state.vehicleId)writeSticker(state.vehicleId,next);
   render();
  });
  field.append(input);
  host.append(field,save);
  if(!state.sticker)host.append(node('p','obd-settings-note',say('مفيش ضغط استيكر مسجّل للمركبة دي، فالمقارنة مش هتتم.','No sticker pressure is recorded for this vehicle, so no comparison is made.')));
 }
 async function load(){
  const store=root.TablohObdProfiles;
  const generation=++loadGeneration;
  state.report=null;state.sticker=null;state.vehicleId=null;state.preview=null;render();
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    const inspections=await store.listInspections(vehicleId);
    if(generation!==loadGeneration||await store.current()!==vehicleId||generation!==loadGeneration)return;
    state.vehicleId=vehicleId;
    state.report=Array.isArray(inspections)&&inspections.length?inspections[0]:null;
    state.sticker=readSticker(vehicleId);
    render();
    const library=root.TablohModels;
    if(library&&vehicleId){
     const v=await library.active();
     if(generation!==loadGeneration)return;
     if(v?.id===vehicleId){
      const preview=await library.preview(v,{ar:lang()==='ar'}).catch(()=>null);
      if(generation!==loadGeneration)return;
      state.preview=preview;
     }
    }
   }catch{/* No active vehicle: the state line explains it. */}
  }
  if(generation===loadGeneration)render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('tabloh-obd-inspection-changed',event=>{if(!state.vehicleId||event.detail?.vehicleId===state.vehicleId)void load()});
 root.addEventListener('storage',()=>{void load()});
 root.addEventListener('tabloh-vehicle-paint',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
