/* Technical state history (spec 35): one timeline per vehicle, assembled from the
   records the app already keeps, plus notes the owner writes. An entry exists only
   because a stored record produced it; nothing is synthesised for display. */
(function(root){'use strict';
 const KINDS=Object.freeze({inspection:{ar:'فحص OBD',en:'OBD inspection'},clear:{ar:'مسح أعطال',en:'DTC clear'},alert:{ar:'تنبيه فني',en:'Technical alert'},connection:{ar:'تغيّر اتصال',en:'Connection change'},note:{ar:'ملاحظة',en:'Note'}});
 const ORDER=Object.freeze(['inspection','clear','alert','connection','note']);
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const ECU=/^(?:7E[89A-F]|18DAF1[0-9A-F]{2})$/;
 const ID=/^[-a-zA-Z0-9]{10,64}$/;
 const NOTES_MAX=200,NOTE_CHARS=500,TEXT_CHARS=200;
 const MODES=['storedDtc','pendingDtc','permanentDtc'];
 const clean=(value,limit=TEXT_CHARS)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,limit):'';
 const validAt=at=>Number.isSafeInteger(at)&&at>0&&at<=8640000000000000;
 function codesOf(report){
  const out=new Set();
  for(const key of MODES)for(const code of Array.isArray(report?.[key])?report[key]:[])if(DTC.test(code))out.add(code);
  return [...out].sort();
 }
 function ecusOf(report){
  const out=new Set();
  for(const key of MODES)for(const row of Array.isArray(report?.dtcEvidence?.[key]?.controllers)?report.dtcEvidence[key].controllers:[]){
   if(typeof row?.source==='string'&&ECU.test(row.source))out.add(row.source);
  }
  return [...out].sort();
 }
 function fromInspection(report){
  if(!report||typeof report.id!=='string'||!ID.test(report.id)||!validAt(report.at))return null;
  return {kind:'inspection',id:report.id,at:report.at,codes:codesOf(report),ecu:ecusOf(report),
   transport:['wifi','classic','ble','usb'].includes(report.transport)?report.transport:null,
   mil:report.readiness?.mil===true?'on':report.readiness?.mil===false&&report.readiness?.partial!==true?'off':'unverified',
   partial:report.readiness?.partial===true||MODES.some(key=>report.dtcEvidence?.[key]?.partial===true)};
 }
 function fromAlert(alert){
  if(!alert||!validAt(alert.at))return null;
  const type=clean(alert.type,40);
  if(!type)return null;
  return {kind:type==='disconnect'?'connection':'alert',id:clean(alert.id,64),at:alert.at,type,
   severity:['warning','notice','info'].includes(alert.severity)?alert.severity:'info',
   source:clean(alert.source,20),codes:(Array.isArray(alert.codes)?alert.codes:[]).filter(code=>DTC.test(code)).sort(),ecu:[]};
 }
 function fromClear(record){
  if(!record||!validAt(record.at))return null;
  const before=(Array.isArray(record.before)?record.before:[]).filter(code=>DTC.test(code)).sort();
  const after=(Array.isArray(record.after)?record.after:[]).filter(code=>DTC.test(code)).sort();
  return {kind:'clear',id:clean(record.id,64),at:record.at,before,after,rescan:record.rescan===true,
   ecu:(Array.isArray(record.ecu)?record.ecu:[]).filter(address=>ECU.test(address)).sort(),
   codes:[...new Set([...before,...after])].sort()};
 }
 function fromNote(note){
  const text=clean(note?.text,NOTE_CHARS);
  if(!text||!validAt(note?.at))return null;
  return {kind:'note',id:clean(note.id,64)||('note:'+note.at),at:note.at,text};
 }
 function buildHistory({inspections=[],alerts=[],clears=[],notes=[]}={}){
  return [...inspections.map(fromInspection),...alerts.map(fromAlert),...clears.map(fromClear),...notes.map(fromNote)]
   .filter(Boolean).sort((a,b)=>b.at-a.at||(a.kind<b.kind?-1:a.kind>b.kind?1:0));
 }
 function haystack(entry){
  return [KINDS[entry.kind]?.ar,KINDS[entry.kind]?.en,entry.kind,entry.transport||'',entry.type||'',entry.text||'',
   ...(entry.codes||[]),...(entry.ecu||[]),...(entry.before||[]),...(entry.after||[])].join(' ').toLowerCase();
 }
 function filterHistory(entries,filters={}){
  const text=clean(filters.text,60).toLowerCase(),code=clean(filters.code,8).toUpperCase(),ecu=clean(filters.ecu,20).toUpperCase();
  const kind=Object.hasOwn(KINDS,filters.kind)?filters.kind:'';
  const from=validAt(filters.from)?filters.from:null,to=validAt(filters.to)?filters.to:null;
  return (Array.isArray(entries)?entries:[]).filter(entry=>{
   if(!entry||!validAt(entry.at))return false;
   if(kind&&entry.kind!==kind)return false;
   if(code&&!(entry.codes||[]).includes(code))return false;
   if(ecu&&!(entry.ecu||[]).includes(ecu))return false;
   if(from!==null&&entry.at<from)return false;
   if(to!==null&&entry.at>to)return false;
   return !text||haystack(entry).includes(text);
  });
 }
 function summarize(entries){
  const rows=(Array.isArray(entries)?entries:[]).filter(entry=>entry&&validAt(entry.at));
  const times=rows.map(entry=>entry.at);
  return {total:rows.length,
   byKind:Object.fromEntries(ORDER.map(kind=>[kind,rows.filter(entry=>entry.kind===kind).length])),
   first:times.length?Math.min(...times):null,last:times.length?Math.max(...times):null,
   codes:[...new Set(rows.flatMap(entry=>entry.codes||[]))].sort()};
 }
 function normalizeNote(value){
  const text=clean(value?.text,NOTE_CHARS);
  if(!text||!validAt(value?.at))return null;
  return {id:clean(value.id,64)||('note:'+value.at),at:value.at,text};
 }
 function addNote(list,value,now=Date.now()){
  const note=normalizeNote({...value,at:value?.at??now});
  if(!note)return null;
  const rows=(Array.isArray(list)?list:[]).map(normalizeNote).filter(Boolean);
  return [note,...rows].sort((a,b)=>b.at-a.at).slice(0,NOTES_MAX);
 }
 function describe(entry,lang='ar'){
  const kind=KINDS[entry?.kind];
  if(!kind||!validAt(entry.at))return null;
  const en=lang==='en',title=kind[en?'en':'ar'];
  const list=codes=>(Array.isArray(codes)&&codes.length?codes.slice(0,12).join(' '):(en?'none':'لا شيء'));
  const meta=parts=>parts.filter(Boolean).join(' · ');
  if(entry.kind==='inspection')return {title,detail:entry.partial?(en?'Scan incomplete':'الفحص غير مكتمل'):
   (entry.codes.length?(en?'Codes reported: ':'الأكواد المسجّلة: ')+list(entry.codes):(en?'No codes reported':'لا توجد أكواد')),
   meta:meta([entry.transport?entry.transport.toUpperCase():'',entry.ecu.length?(en?'ECU ':'وحدة ')+entry.ecu.join(' '):'',
    entry.mil==='unverified'?'':(en?'MIL ':'لمبة الأعطال ')+(en?entry.mil:entry.mil==='on'?'نوران':'مطفية')])};
  if(entry.kind==='clear')return {title,detail:(en?'Before: ':'قبل: ')+list(entry.before)+' / '+(en?'After: ':'بعد: ')+
   (entry.rescan?list(entry.after):(en?'re-scan pending':'إعادة الفحص لم تُنفَّذ')),
   meta:meta([entry.ecu.length?(en?'ECU ':'وحدة ')+entry.ecu.join(' '):'',entry.rescan?'':(en?'no re-scan':'بدون إعادة فحص')])};
  if(entry.kind==='connection')return {title,detail:entry.codes.length?list(entry.codes):(en?'Adapter link changed state':'حالة اتصال المحوّل اتغيّرت'),
   meta:meta([entry.source,entry.severity])};
  if(entry.kind==='alert')return {title,detail:entry.codes.length?list(entry.codes):(en?'No codes attached':'بدون أكواد'),
   meta:meta([entry.source,entry.severity])};
  return {title,detail:entry.text,meta:''};
 }
 const api=Object.freeze({KINDS,ORDER,NOTES_MAX,NOTE_CHARS,codesOf,ecusOf,fromInspection,fromAlert,fromClear,fromNote,
  buildHistory,filterHistory,summarize,normalizeNote,addNote,describe});
 root.TablohVehicleHistory=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={vehicleId:null,entries:[],filters:{text:'',kind:'',code:''}};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const notesKey=vehicleId=>'obdHistory:notes:'+vehicleId;
 const clearsKey=vehicleId=>'obdHistory:clears:'+vehicleId;
 function readList(key,normalize){
  try{
   const raw=root.localStorage?.getItem(key);
   const parsed=raw?JSON.parse(raw):[];
   return (Array.isArray(parsed)?parsed:[]).map(normalize).filter(Boolean);
  }catch{return []}
 }
 function readNotes(vehicleId){return readList(notesKey(vehicleId),normalizeNote).slice(0,NOTES_MAX)}
 function writeNotes(vehicleId,notes){
  try{root.localStorage?.setItem(notesKey(vehicleId),JSON.stringify(notes.slice(0,NOTES_MAX)))}
  catch{/* Blocked or full storage keeps the note on screen only. */}
 }
 function readClears(vehicleId){return readList(clearsKey(vehicleId),fromClear)}
 function formatTime(at){
  try{return new Date(at).toLocaleString(doc.documentElement.lang==='en'?'en':'ar-EG',{dateStyle:'medium',timeStyle:'short'})}catch{return ''}
 }
 function render(){
  const list=doc.getElementById('obd-history-list'),empty=doc.getElementById('obd-history-empty');
  const heading=doc.getElementById('obd-history-count'),badge=doc.getElementById('obd-history-state');
  const vehicle=doc.getElementById('obd-history-vehicle');
  if(!list||!empty||!heading)return;
  const lang=doc.documentElement.lang==='en'?'en':'ar';
  const rows=filterHistory(state.entries,state.filters),summary=summarize(rows),all=summarize(state.entries);
  list.replaceChildren();
  heading.textContent=all.total?say(all.total+' سجل للمركبة النشطة',all.total+(all.total===1?' record for the active vehicle':' records for the active vehicle')):say('لا توجد سجلات','No records yet');
  if(badge)badge.textContent=all.total?say(all.total+' سجل',all.total+(all.total===1?' record':' records')):say('لا توجد سجلات','No records yet');
  if(vehicle)vehicle.textContent=state.vehicleId?say('السجل خاص بالمركبة النشطة، والبحث والتصفية على السجلات المعروضة.','The history belongs to the active vehicle; search and filters apply to the entries shown.'):say('لا توجد مركبة نشطة، فالسجل فاضي.','There is no active vehicle, so the history is empty.');
  empty.hidden=rows.length>0;
  empty.textContent=state.entries.length?say('مفيش سجلات مطابقة للبحث أو التصفية.','No records match the search or filters.'):say('لسه مفيش فحوصات أو تنبيهات أو ملاحظات مسجّلة للمركبة دي.','No inspections, alerts or notes are recorded for this vehicle yet.');
  for(const entry of rows){
   const view=describe(entry,lang);if(!view)continue;
   const item=doc.createElement('li');item.className='obd-alert-row';item.dataset.kind=entry.kind;
   const head=doc.createElement('div');head.className='obd-alert-head';
   const chip=doc.createElement('span');chip.className='obd-alert-chip';chip.textContent=view.title;
   const detail=doc.createElement('strong');detail.textContent=view.detail;
   const time=doc.createElement('time');time.dateTime=new Date(entry.at).toISOString();time.textContent=formatTime(entry.at);
   head.append(chip,detail,time);
   item.append(head);
   if(view.meta){const meta=doc.createElement('p');meta.className='obd-alert-meta';meta.textContent=view.meta;item.append(meta)}
   list.append(item);
  }
  const counter=doc.getElementById('obd-history-filtered');
  if(counter)counter.textContent=rows.length===all.total?'':say('المعروض: '+rows.length+' من '+all.total,'Showing '+rows.length+' of '+all.total);
  void summary;
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.entries=[];
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    state.vehicleId=vehicleId;
    const inspections=await store.listInspections(vehicleId);
    const alerts=typeof store.listAlerts==='function'?await store.listAlerts(vehicleId):[];
    state.entries=buildHistory({inspections,alerts,clears:readClears(vehicleId),notes:readNotes(vehicleId)});
   }catch{/* No active vehicle or no stored records: the empty state explains it. */}
  }
  render();
 }
 function addFromForm(){
  const box=doc.getElementById('obd-history-note');
  if(!box||!state.vehicleId)return;
  const next=addNote(readNotes(state.vehicleId),{text:box.value},Date.now());
  if(!next)return;
  writeNotes(state.vehicleId,next);
  box.value='';
  void load();
 }
 doc.addEventListener('DOMContentLoaded',()=>{
  const search=doc.getElementById('obd-history-search'),kind=doc.getElementById('obd-history-kind'),code=doc.getElementById('obd-history-code');
  search?.addEventListener('input',()=>{state.filters.text=search.value;render()});
  kind?.addEventListener('change',()=>{state.filters.kind=kind.value;render()});
  code?.addEventListener('input',()=>{state.filters.code=code.value;render()});
  doc.getElementById('obd-history-add')?.addEventListener('click',addFromForm);
  render();
  void load();
 });
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('hashchange',()=>{if(location.hash==='#obd-history')void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
