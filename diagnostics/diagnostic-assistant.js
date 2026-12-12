/* Diagnostic assistant (spec 21): an ordered next-step list built only from what
   the stored inspection and the recorded readings contain. Every step carries the
   evidence it came from, and the list ends with the limit: this is not a
   diagnosis and it does not name a part to replace. */
(function(root){'use strict';
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const LIMIT={ar:'دي خطوات مبنية على البيانات المسجّلة، وليست تشخيصًا ولا توصية بتغيير قطعة.',
  en:'These steps come from the stored data. They are not a diagnosis and they do not recommend replacing a part.'};
 function codesOf(report){
  return [...new Set(['storedDtc','pendingDtc','permanentDtc'].flatMap(key=>Array.isArray(report?.[key])?report[key]:[]))].filter(code=>DTC.test(code)).sort();
 }
 function steps({report=null,voltage=null,causes={}}={},lang='ar'){
  const en=lang==='en',out=[];
  if(!report){
   return {steps:[{id:'scan',kind:'scan',title:en?'Run a scan first':'اعمل فحص الأول',
    because:en?'No stored inspection exists for this vehicle':'مفيش فحص محفوظ للمركبة دي'}],limit:LIMIT[en?'en':'ar'],codes:[]};
  }
  const codes=codesOf(report);
  const monitors=Array.isArray(report.readiness?.monitors)?report.readiness.monitors:[];
  const incomplete=monitors.filter(monitor=>monitor.complete!==true).map(monitor=>monitor.name);
  if(report.readiness?.partial||['storedDtc','pendingDtc','permanentDtc'].some(key=>report.dtcEvidence?.[key]?.partial===true)){
   out.push({id:'rescan',kind:'evidence',title:en?'Repeat the scan before acting on the codes':'أعد الفحص قبل ما تعتمد على الأكواد',
    because:en?'The stored scan was incomplete':'الفحص المسجّل كان غير مكتمل'});
  }
  for(const code of codes.slice(0,6)){
   const list=Array.isArray(causes[code])?causes[code]:[];
   out.push({id:'code:'+code,kind:'code',code,
    title:(en?'Read the stored code ':'راجع الكود المسجّل ')+code,
    because:list.length?(en?'The curated record lists '+list.length+' causes; the first is: ':'السجل المنسّق فيه '+list.length+' سبب، أولهم: ')+list[0]
     :(en?'Stored in the inspection, no curated causes for it yet':'مسجّل في الفحص، ومفيش أسباب منسّقة له لسه')});
  }
  if(report.readiness?.mil===true&&!codes.length){
   out.push({id:'mil',kind:'evidence',title:en?'The indicator is on with no stored codes':'لمبة الأعطال مضاءة ومفيش أكواد محفوظة',
    because:en?'Readiness reported the indicator on while the code lists came back empty':'الجاهزية قالت إن اللمبة مضاءة وقوائم الأكواد رجعت فاضية'});
  }
  if(incomplete.length){
   out.push({id:'monitors',kind:'evidence',title:en?'Complete a drive cycle covering: '+incomplete.slice(0,4).join(', '):'كمّل دورة سواقة تغطي: '+incomplete.slice(0,4).join(', '),
    because:en?incomplete.length+' monitors are still incomplete':'عدد مراقبات غير مكتملة: '+incomplete.length});
  }
  if(Number.isFinite(voltage)&&voltage<11.5){
   out.push({id:'voltage',kind:'reading',title:en?'Check the battery and charging':'افحص البطارية والشحن',
    because:(en?'The recorded module voltage was ':'جهد الوحدة المسجّل كان ')+voltage.toFixed(1)+' V'});
  }
  if(!out.length){
   out.push({id:'clear',kind:'none',title:en?'Nothing in the stored data needs action':'مفيش في البيانات المسجّلة ما يستدعي إجراء',
    because:en?'No stored codes, no incomplete monitors and the recorded voltage is normal':'مفيش أكواد محفوظة ولا مراقبات ناقصة والجهد المسجّل طبيعي'});
  }
  return {steps:out,limit:LIMIT[en?'en':'ar'],codes};
 }
 const api={steps,codesOf,LIMIT};
 root.TablohDiagnosticAssistant=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={report:null,causes:{}};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-assistant');
  if(!host)return;
  const view=steps({report:state.report,voltage:root.TablohObdReadOnly?.lastVoltage,causes:state.causes},
   doc.documentElement.lang==='en'?'en':'ar');
  host.replaceChildren();
  const list=node('ol','obd-assistant-steps');
  for(const step of view.steps){
   const item=node('li','obd-alert-row');
   item.dataset.kind=step.kind==='code'?'alert':'inspection';
   const head=node('div','obd-alert-head');
   head.append(node('strong','',step.title));
   item.append(head,node('p','obd-alert-meta',step.because));
   list.append(item);
  }
  host.append(list,node('p','obd-settings-note',view.limit));
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.report=null;
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    const inspections=await store.listInspections(vehicleId);
    state.report=Array.isArray(inspections)&&inspections.length?inspections[0]:null;
   }catch{/* no active vehicle */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
