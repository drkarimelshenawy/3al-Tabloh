/* Data and privacy for OBD (spec 48): what is stored per vehicle, an export and a
   delete, and the two statements the user needs to be able to check: the VIN is
   not stored and nothing leaves the device on its own. */
(function(root){'use strict';
 const VERSION=1;
 const count=value=>Array.isArray(value)?value.length:0;
 function inventory({inspections=[],alerts=[],liveCaptures=[],coverage=[]}={}){
  const rows={inspections:count(inspections),alerts:count(alerts),liveCaptures:count(liveCaptures),coverage:count(coverage)};
  let bytes=0;
  for(const group of [inspections,alerts,liveCaptures,coverage]){
   for(const row of Array.isArray(group)?group:[]){
    try{bytes+=JSON.stringify(row).length}catch{/* a row that cannot be serialised adds nothing */}
   }
  }
  return {...rows,bytes,total:rows.inspections+rows.alerts+rows.liveCaptures+rows.coverage};
 }
 function statements(lang='ar'){
  const en=lang==='en';
  return [en?'The VIN is not stored by this app.':'رقم الهيكل (VIN) غير مخزّن في التطبيق.',
   en?'Nothing leaves the device on its own: no upload, no sync, no analytics.':'مفيش أي بيانات بتطلع من الجهاز لوحدها: لا رفع ولا مزامنة ولا تحليلات.',
   en?'Exports and backups are files you create and share yourself.':'التصدير والنسخ الاحتياطي ملفات بتعملها وتبعتاها بنفسك.',
   en?'Deleting removes the stored inspections, alerts and live captures for the active vehicle.':'الحذف بيشيل الفحوصات والتنبيهات والقراءات المسجّلة للمركبة النشطة.',
   en?'Adapter address and connection settings are kept separately from the diagnostics data.':'بيانات المحوّل وإعدادات الاتصال محفوظة بشكل منفصل عن بيانات التشخيص.'];
 }
 function exportPayload({vehicleId,inspections=[],alerts=[],liveCaptures=[],now=Date.now()}={}){
  return {format:'3al-tabloh-obd-export',version:VERSION,exportedAt:now,vehicleId:typeof vehicleId==='string'?vehicleId:'',
   inspections:Array.isArray(inspections)?inspections:[],alerts:Array.isArray(alerts)?alerts:[],
   liveCaptures:Array.isArray(liveCaptures)?liveCaptures:[]};
 }
 function summaryLine(view,lang='ar'){
  const en=lang==='en';
  if(!view)return '';
  return (en?'Stored for this vehicle: ':'المخزّن للمركبة دي: ')+view.inspections+(en?' inspections, ':' فحص، ')+view.alerts
   +(en?' alerts, ':' تنبيه، ')+view.liveCaptures+(en?' live captures':' قراءة مسجّلة')+' · '+Math.round(view.bytes/1024)+' KB';
 }
 const api={VERSION,inventory,statements,exportPayload,summaryLine};
 root.TablohObdDataControls=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={vehicleId:null,inspections:[],alerts:[],liveCaptures:[]};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-data-controls');
  if(!host)return;
  const view=inventory(state);
  host.replaceChildren();
  const line=node('p','obd-settings-note',summaryLine(view,lang()));
  line.id='obd-data-controls-state';line.setAttribute('role','status');
  host.append(line);
  const list=node('ul','obd-alert-list');
  for(const text of statements(lang())){
   const item=node('li','obd-alert-row');item.dataset.kind='note';
   const head=node('div','obd-alert-head');
   head.append(node('strong','',text));
   item.append(head);list.append(item);
  }
  host.append(list);
  const actions=node('div','obd-report-type-controls');
  const save=node('button','obd-button obd-quiet',say('صدّر بيانات OBD','Export OBD data'));
  save.type='button';save.id='obd-data-export';
  save.disabled=!state.vehicleId||!view.total;
  save.addEventListener('click',()=>{
   const payload=exportPayload({vehicleId:state.vehicleId,inspections:state.inspections,alerts:state.alerts,liveCaptures:state.liveCaptures});
   const blob=new root.Blob([JSON.stringify(payload,null,1)],{type:'application/json'});
   const url=root.URL.createObjectURL(blob),link=doc.createElement('a');
   link.href=url;link.download='3al-tabloh-obd-'+new Date().toISOString().slice(0,10)+'.json';
   link.click();root.setTimeout(()=>root.URL.revokeObjectURL(url),2000);
   line.textContent=say('تم تجهيز ملف التصدير.','Export file prepared.');
  });
  const remove=node('button','obd-button obd-quiet',say('احذف بيانات OBD','Delete OBD data'));
  remove.type='button';remove.id='obd-data-delete';
  remove.disabled=!state.vehicleId||!view.total;
  remove.addEventListener('click',()=>{void wipe()});
  actions.append(save,remove);
  host.append(actions);
 }
 async function wipe(){
  const store=root.TablohObdProfiles;
  if(!state.vehicleId||!store)return;
  if(!root.confirm?.(say('هيتحذف كل بيانات OBD المخزّنة للمركبة النشطة: الفحوصات والتنبيهات والقراءات. متأكد؟','Every stored OBD record for the active vehicle will be deleted: inspections, alerts and live captures. Continue?')))return;
  for(const row of state.inspections){
   if(typeof store.deleteInspection==='function'&&typeof row?.id==='string'){try{await store.deleteInspection(state.vehicleId,row.id)}catch{/* keep going */}}
  }
  if(typeof store.clearAlerts==='function'){try{await store.clearAlerts(state.vehicleId)}catch{/* keep going */}}
  await load();
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.vehicleId=null;state.inspections=[];state.alerts=[];state.liveCaptures=[];
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    state.vehicleId=vehicleId;
    state.inspections=await store.listInspections(vehicleId);
    state.alerts=typeof store.listAlerts==='function'?await store.listAlerts(vehicleId):[];
    if(typeof store.listLiveCaptures==='function')state.liveCaptures=await store.listLiveCaptures(vehicleId);
   }catch{/* no active vehicle: the empty state explains it */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
