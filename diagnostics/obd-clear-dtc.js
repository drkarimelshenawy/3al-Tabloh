/* Clear DTC (spec 25), off unless a build turns it on. The flag is read from
   TablohObdFlags.clearDtc and defaults to false, so nothing here runs in a
   normal build. When a build does enable it, the screen still refuses unless the
   vehicle is parked, a scan exists to compare against, and the transport exposes
   a clear function; it always explains the effects, takes an explicit
   confirmation, keeps a before report and asks for a re-scan afterwards. */
(function(root){'use strict';
 const FLAG_KEY='clearDtc';
 const MODES=[['storedDtc',{ar:'أعطال محفوظة',en:'Stored DTCs'}],['pendingDtc',{ar:'أعطال معلقة',en:'Pending DTCs'}],['permanentDtc',{ar:'أعطال دائمة',en:'Permanent DTCs'}]];
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const L=(value,en)=>value[en?'en':'ar'];
 const REASONS={ 'flag-off':{ar:'الميزة مقفولة في هذا الإصدار.',en:'This feature is off in this build.'},
  'no-scan':{ar:'لازم فحص محفوظ قبل المسح عشان نقدر نقارن.',en:'A stored scan is required before clearing so the result can be compared.'},
  'not-parked':{ar:'العملية مسموحة فقط والمركبة واقفة.',en:'Only allowed while the vehicle is parked.'},
  'moving':{ar:'المركبة بتتحرك، والعملية متوقفة.',en:'The vehicle is moving, so the operation is refused.'},
  'parked-unknown':{ar:'مش قادرين نتأكد إن المركبة واقفة.',en:'We cannot establish that the vehicle is parked.'},
  'transport-unavailable':{ar:'المحوّل في هذا الإصدار لا يدعم مسح الأكواد.',en:'The transport in this build cannot clear codes.'},
  ready:{ar:'الظروف مناسبة للطلب.',en:'The conditions allow the request.'} };
 function flagEnabled(flags){return flags?.[FLAG_KEY]===true}
 function reasonText(reason,lang='ar'){return L(REASONS[reason]||REASONS['flag-off'],lang==='en')}
 function evaluate({flags,parked,speed,transport,inspection}={}){
  if(!flagEnabled(flags))return {allowed:false,reason:'flag-off'};
  if(!inspection)return {allowed:false,reason:'no-scan'};
  if(parked!==true&&parked!==false)return {allowed:false,reason:'parked-unknown'};
  if(parked!==true)return {allowed:false,reason:'not-parked'};
  if(Number.isFinite(speed)&&speed>0)return {allowed:false,reason:'moving'};
  if(typeof transport!=='function')return {allowed:false,reason:'transport-unavailable'};
  return {allowed:true,reason:'ready'};
 }
 function codesOf(report,key){return (Array.isArray(report?.[key])?report[key]:[]).filter(code=>DTC.test(code)).sort()}
 function beforeReport(inspection){
  if(!inspection||!Number.isSafeInteger(inspection.at))return null;
  const codes={};
  for(const [key] of MODES)codes[key]=codesOf(inspection,key);
  return {at:inspection.at,id:typeof inspection.id==='string'?inspection.id:'',codes,
   mil:inspection.readiness?.mil===true?'on':inspection.readiness?.mil===false?'off':'unverified',
   freezeFrame:inspection.freezeFrame&&typeof inspection.freezeFrame==='object'?inspection.freezeFrame:null};
 }
 function compare(before,after){
  if(!before||!after)return null;
  const perMode=MODES.map(([key,label])=>({mode:key,label,prior:before.codes?.[key]||[],next:codesOf(after,key)}))
   .map(entry=>({...entry,cleared:entry.prior.filter(code=>!entry.next.includes(code)),
    remaining:entry.prior.filter(code=>entry.next.includes(code)),
    added:entry.next.filter(code=>!entry.prior.includes(code))}));
  return {beforeAt:before.at,afterAt:after.at,rescan:true,modes:perMode,
   cleared:[...new Set(perMode.flatMap(entry=>entry.cleared))].sort(),
   remaining:[...new Set(perMode.flatMap(entry=>entry.remaining))].sort(),
   added:[...new Set(perMode.flatMap(entry=>entry.added))].sort()};
 }
 function effects(lang='ar'){
  const en=lang==='en';
  return [en?'Clearing codes does not repair the fault.':'مسح الأكواد لا يعني إصلاح العطل.',
   en?'It can erase diagnostic data you may need later.':'ممكن يمسح بيانات تشخيصية هتحتاجها بعدين.',
   en?'It can reset some readiness tests.':'ممكن يعيد ضبط بعض اختبارات الجاهزية.',
   en?'It may not clear permanent codes.':'ممكن لا يمسح الأكواد الدائمة.',
   en?'The codes can return if the cause remains.':'الأكواد ممكن ترجع لو السبب لسه موجود.'];
 }
 function summary(before,lang='ar'){
  if(!before)return null;
  const en=lang==='en';
  return {at:before.at,mil:before.mil,
   lines:MODES.map(([key,label])=>({label:L(label,en),value:before.codes?.[key]?.length?before.codes[key].join(' '):(en?'none':'لا شيء')})),
   freeze:before.freezeFrame&&Object.keys(before.freezeFrame).length?(en?'Freeze frame stored':'لقطة وقت العطل محفوظة'):(en?'No freeze frame':'لا توجد لقطة وقت عطل')};
 }
 const api=Object.freeze({FLAG_KEY,flagEnabled,reasonText,evaluate,beforeReport,compare,effects,summary,codesOf});
 root.TablohObdClearDtc=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={inspection:null,before:null,busy:false};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function transport(){
  const candidate=root.TablohObdClearTransport;
  return candidate&&typeof candidate.clear==='function'?candidate.clear.bind(candidate):null;
 }
 function speed(){
  const value=root.TablohObdReadOnly?.lastSpeed;
  return Number.isFinite(value)?value:null;
 }
 function parked(){
  const value=speed();
  return value===null?null:value<=0;
 }
 function render(){
  const host=doc.getElementById('obd-clear-dtc');
  if(!host)return;
  const panel=host.closest('details');
  if(!flagEnabled(root.TablohObdFlags)){host.replaceChildren();if(panel)panel.hidden=true;return}
  if(panel)panel.hidden=false;
  const current=lang(),check=evaluate({flags:root.TablohObdFlags,parked:parked(),speed:speed(),transport:transport(),inspection:state.inspection});
  host.replaceChildren();
  const status=node('p','obd-settings-note',reasonText(check.reason,current));
  status.id='obd-clear-dtc-state';
  status.setAttribute('role','status');
  host.append(status);
  const list=node('ul','obd-alert-list');
  for(const line of effects(current)){
   const item=node('li','obd-alert-row');item.dataset.kind='alert';
   const head=node('div','obd-alert-head');
   head.append(node('strong','',line));
   item.append(head);list.append(item);
  }
  host.append(list);
  const view=summary(state.before,current);
  if(view){
   const block=node('section','obd-report-type-section');
   block.append(node('h3','',say('تقرير ما قبل المسح','Report before clearing')));
   const rows=node('dl','obd-report-type-rows');
   for(const row of view.lines){
    const line=node('div');line.append(node('dt','',row.label),node('dd','',row.value));rows.append(line);
   }
   const frame=node('div');frame.append(node('dt','',say('لقطة وقت العطل','Freeze frame')),node('dd','',view.freeze));rows.append(frame);
   block.append(rows);host.append(block);
  }
  const confirm=node('label','obd-history-field');
  const box=node('input');box.type='checkbox';box.id='obd-clear-dtc-confirm';
  confirm.append(box,node('span','',say('أفهم إن المسح لا يصلح العطل وأن الأكواد قد ترجع.','I understand clearing does not repair the fault and the codes may return.')));
  const run=node('button','obd-button obd-quiet',say('اطلب مسح الأعطال','Request code clear'));
  run.type='button';run.id='obd-clear-dtc-run';run.disabled=!check.allowed||state.busy;
  box.addEventListener('change',()=>{run.disabled=!check.allowed||state.busy||!box.checked});
  run.disabled=run.disabled||!box.checked;
  run.addEventListener('click',()=>{void request()});
  host.append(confirm,run);
 }
 async function request(){
  const current=lang(),clear=transport();
  const check=evaluate({flags:root.TablohObdFlags,parked:parked(),speed:speed(),transport:clear,inspection:state.inspection});
  if(!check.allowed){render();return}
  if(!root.confirm?.(say('هيتبعت طلب مسح الأكواد للمحوّل. متأكد؟','A clear request will be sent to the adapter. Continue?')))return;
  state.busy=true;render();
  try{
   await clear();
   const rescan=root.TablohObdClearTransport?.scan;
   const after=typeof rescan==='function'?await rescan():null;
   state.after=after?compare(state.before,after):null;
  }catch{/* A refused or failed request leaves the stored scan untouched. */}
  finally{state.busy=false;render()}
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.inspection=null;state.before=null;
  if(flagEnabled(root.TablohObdFlags)&&typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    const inspections=await store.listInspections(vehicleId);
    state.inspection=Array.isArray(inspections)&&inspections.length?inspections[0]:null;
    state.before=beforeReport(state.inspection);
   }catch{/* No active vehicle: the state line explains what is missing. */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
