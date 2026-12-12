/* Report types from spec 36 that the inspection report did not cover yet: quick
   scan, full diagnostic, vehicle health and adapter reports, plus a short text
   share. Every value comes from a stored inspection or adapter record; anything
   the app did not measure is listed as unavailable instead of being filled in. */
(function(root){'use strict';
 const TYPES=Object.freeze({quick:{ar:'فحص سريع',en:'Quick scan'},full:{ar:'تقرير تشخيص شامل',en:'Full diagnostic report'},
  health:{ar:'تقرير حالة المركبة',en:'Vehicle health report'},adapter:{ar:'تقرير محوّل OBD',en:'OBD adapter report'}});
 const ORDER=Object.freeze(['quick','full','health','adapter']);
 const MODES=[['storedDtc',{ar:'أعطال محفوظة',en:'Stored DTCs'}],['pendingDtc',{ar:'أعطال معلقة',en:'Pending DTCs'}],['permanentDtc',{ar:'أعطال دائمة',en:'Permanent DTCs'}]];
 const clean=(value,limit=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,limit):'';
 const validAt=at=>Number.isSafeInteger(at)&&at>0&&at<=8640000000000000;
 const L=(value,en)=>value[en?'en':'ar'];
 function vehicleLabel(vehicle){
  const name=clean(vehicle?.nickname||vehicle?.name,60);
  if(name)return name;
  return [clean(vehicle?.make,40),clean(vehicle?.model,40),Number.isInteger(Number(vehicle?.year))&&Number(vehicle?.year)>1900?String(Number(vehicle.year)):''].filter(Boolean).join(' ');
 }
 function when(at,lang){
  if(!validAt(at))return '';
  try{return new Date(at).toLocaleString(lang==='en'?'en':'ar-EG',{dateStyle:'medium',timeStyle:'short'})}catch{return ''}
 }
 function adapterLabel(adapter,lang){
  if(!adapter||typeof adapter.kind!=='string')return lang==='en'?'Not recorded':'غير مسجّل';
  const kind=adapter.kind.toUpperCase(),label=clean(adapter.label,40);
  return [kind,label].filter(Boolean).join(' · ');
 }
 function codeRows(report,lang){
  const en=lang==='en',rows=[];
  for(const [key,label] of MODES){
   const codes=Array.isArray(report?.[key])?report[key]:null;
   if(!codes)continue;
   const evidence=report?.dtcEvidence?.[key];
   if(evidence?.partial)rows.push({label:L(label,en),value:en?'Partial read, not a complete answer':'قراءة جزئية، مش إجابة كاملة'});
   else rows.push({label:L(label,en),value:codes.length?codes.join(' '):(en?'None reported':'لا شيء')});
   for(const controller of Array.isArray(evidence?.controllers)?evidence.controllers:[]){
    if(!controller?.codes?.length)continue;
    rows.push({label:(en?'ECU ':'وحدة ')+String(controller.source||'?'),value:controller.codes.join(' ')});
   }
  }
  return rows;
 }
 function allCodes(report){
  return [...new Set(MODES.flatMap(([key])=>Array.isArray(report?.[key])?report[key]:[]))].sort();
 }
 const notRead=en=>en?'Not read':'لم تُقرأ';
 const incompleteScan=en=>en?'Incomplete scan':'الفحص غير مكتمل';
 function readinessSummary(report,en){
  const readiness=report?.readiness,partial=readiness?.partial===true;
  const monitors=Array.isArray(readiness?.monitors)?readiness.monitors:[];
  const known=monitors.length>0&&monitors.every(monitor=>typeof monitor?.complete==='boolean');
  const incomplete=known?monitors.filter(monitor=>monitor.complete===false).length:null;
  const mil=partial?(readiness.mil===true?(en?'On (partial response)':'مضاءة — قراءة جزئية'):
   (en?'Unverified — partial response':'غير مؤكدة — قراءة جزئية')):
   readiness?.mil===true?(en?'On':'مضاءة'):readiness?.mil===false?(en?'Off':'مطفية'):notRead(en);
  return {mil,count:partial?incompleteScan(en):incomplete===null?notRead(en):String(incomplete),
   status:partial?incompleteScan(en):incomplete===null?notRead(en):incomplete?
    (en?incomplete+' incomplete':'عدد غير مكتمل: '+incomplete):(en?'All complete':'كلها مكتملة')};
 }
 function storedCodeStatus(report,en){
  if(!report)return en?'No inspection':'لا يوجد فحص';
  const partial=report.dtcEvidence?.storedDtc?.partial===true;
  if(report.storedDtc?.length)return partial?(en?'Stored codes present (partial scan)':'توجد أكواد محفوظة — الفحص غير مكتمل'):
   (en?'Stored codes present':'توجد أكواد محفوظة');
  if(partial)return incompleteScan(en);
  return Array.isArray(report.storedDtc)?(en?'No stored codes reported':'لا توجد أكواد محفوظة'):notRead(en);
 }
 function verdict(report,lang){
  const en=lang==='en',codes=allCodes(report);
  if(!report)return en?'No inspection recorded':'لا يوجد فحص مسجّل';
  if(report.storedDtc?.length)return en?'Stored codes need inspection':'فيه أعطال محفوظة تحتاج فحص';
  if(report.pendingDtc?.length||report.permanentDtc?.length)return en?'Follow-up recommended':'يُنصح بالمتابعة';
  if(report.readiness?.mil===true)return en?'Malfunction indicator reported on':'لمبة الأعطال مضاءة حسب الفحص';
  if(!Array.isArray(report.storedDtc)||typeof report.readiness?.mil!=='boolean'||report.readiness?.partial||
   MODES.some(([key])=>report.dtcEvidence?.[key]?.partial))return incompleteScan(en);
  return codes.length?(en?'Codes reported':'توجد أكواد'):(en?'No stored codes reported':'لا توجد أعطال محفوظة');
 }
 function coverageRows(report,lang){
  const en=lang==='en',states=report?.coverage?.states;
  if(!states||typeof states!=='object')return [];
  const names={mode01:'Mode 01',readiness:'Readiness',storedCodes:'Stored codes',pendingCodes:'Pending codes',permanentCodes:'Permanent codes',
   freezeFrame:'Freeze frame',mode05:'Mode 05',mode06:'Mode 06',mode09:'Mode 09',clearCodes:'Clear codes'};
  return Object.entries(names).filter(([key])=>typeof states[key]==='string').map(([key,label])=>({label,value:states[key]}));
 }
 function missingList(report,adapter,lang){
  const en=lang==='en',missing=[];
  if(!adapter)missing.push(en?'Adapter identity is not recorded for this vehicle':'بيانات المحوّل غير مسجّلة للمركبة');
  if(!report)missing.push(en?'No stored inspection':'لا يوجد فحص محفوظ');
  if(report&&!report.coverage)missing.push(en?'Protocol and supported functions were not measured':'البروتوكول والوظائف المدعومة لم تُقس');
  if(report&&!report.readiness)missing.push(en?'Readiness monitors were not read':'مراقبات الجاهزية لم تُقرأ');
  if(report&&(!report.freezeFrame||!Object.keys(report.freezeFrame).length))missing.push(en?'No freeze frame was stored':'لا توجد لقطة وقت عطل');
  if(report&&(!Array.isArray(report.supportedPids)||!report.supportedPids.length))missing.push(en?'Supported PIDs were not listed':'قائمة الحساسات المدعومة غير متاحة');
  return missing;
 }
 const LIMITS={
  ar:['النطاق: OBD-II القياسي للمحرك والانبعاثات فقط، ولا يشمل ABS أو الوسائد الهوائية أو BCM أو TPMS إلا بعد إثبات دعم الجهاز والمركبة.',
   'عدم ظهور أكواد لا يثبت سلامة المركبة بالكامل.',
   'التقرير يعرض ما تم قياسه فقط، وما لم يُقس مكتوب إنه غير متاح.'],
  en:['Scope: standard OBD-II engine and emissions only. ABS, airbags, BCM and TPMS are not covered unless the adapter and vehicle proved support.',
   'No reported codes does not establish that the vehicle is fully healthy.',
   'The report shows what was measured; anything unmeasured is listed as unavailable.']
 };
 function section(heading,rows){return {heading,rows:rows.filter(row=>row&&row.label&&row.value!==undefined&&row.value!==null&&row.value!=='')}}
 function buildReport(type,ctx={}){
  if(!Object.hasOwn(TYPES,type))return null;
  const lang=ctx.lang==='en'?'en':'ar',en=lang==='en',report=ctx.report||null,adapter=ctx.adapter||null,vehicle=ctx.vehicle||null;
  const at=validAt(ctx.at)?ctx.at:report?.at;
  const sections=[],missing=missingList(report,adapter,lang);
  const header=section(en?'Report':'التقرير',[
   {label:en?'Vehicle':'المركبة',value:vehicleLabel(vehicle)||(en?'Not recorded':'غير مسجّلة')},
   {label:en?'Generated':'تاريخ التقرير',value:when(at,lang)},
   {label:en?'Adapter':'المحوّل',value:adapterLabel(adapter,lang)},
   {label:en?'Protocol':'البروتوكول',value:clean(report?.coverage?.protocol,40)||(en?'Not measured':'لم يُقس')},
   {label:en?'Transport':'نوع الاتصال',value:clean(report?.transport,12)?String(report.transport).toUpperCase():(en?'Not recorded':'غير مسجّل')}
  ]);
  if(type==='quick'){
   const readiness=readinessSummary(report,en);
   const codes=allCodes(report).join(' ');
   const codeText=codes||(report?.dtcEvidence?.storedDtc?.partial?incompleteScan(en):
    Array.isArray(report?.storedDtc)?(en?'None reported':'لا شيء'):notRead(en));
   sections.push(header,section(en?'Result':'النتيجة',[
    {label:en?'Verdict':'الحكم',value:verdict(report,lang)},
    {label:en?'Codes':'الأكواد',value:codeText},
    {label:en?'Malfunction indicator':'لمبة الأعطال',value:readiness.mil},
    {label:en?'Incomplete monitors':'مراقبات غير مكتملة',value:readiness.count}
   ]));
  }else if(type==='full'){
   sections.push(header,section(en?'Codes':'الأكواد',codeRows(report,lang)));
   sections.push(section(en?'Supported functions':'الوظائف المدعومة',coverageRows(report,lang)));
   const monitors=Array.isArray(report?.readiness?.monitors)?report.readiness.monitors:[];
   sections.push(section(en?'Readiness monitors':'مراقبات الجاهزية',monitors.map(monitor=>({label:clean(monitor.name,48),
    value:monitor.complete?(en?'Complete':'مكتمل'):(en?'Incomplete':'غير مكتمل')}))));
   const frame=report?.freezeFrame&&typeof report.freezeFrame==='object'?Object.entries(report.freezeFrame):[];
   sections.push(section(en?'Freeze frame':'لقطة وقت العطل',frame.map(([pid,value])=>({label:pid,
    value:Array.isArray(value?.dtc)?value.dtc.join(' '):(Number.isFinite(value?.value)?value.value+' '+(value.unit||''):'')}))));
   sections.push(section(en?'Supported PIDs':'الحساسات المدعومة',[{label:en?'Count':'العدد',value:String(Array.isArray(report?.supportedPids)?report.supportedPids.length:0)},
    {label:en?'List complete':'القائمة كاملة',value:report?.coverage?.pidDiscoveryComplete===true?(en?'Yes':'نعم'):(en?'Not established':'غير مثبت')}]));
  }else if(type==='health'){
   const readiness=readinessSummary(report,en);
   const area=(label,value)=>({label,value});
   sections.push(header,section(en?'Areas':'المحاور',[
    area(en?'Engine fault codes':'أكواد المحرك',storedCodeStatus(report,en)),
    area(en?'Malfunction indicator':'لمبة الأعطال',readiness.mil),
    area(en?'Readiness':'الجاهزية',readiness.status),
    area(en?'Battery':'البطارية',en?'Not measured by OBD-II here':'غير مقاسة عبر OBD-II هنا'),
    area(en?'Transmission':'ناقل الحركة',en?'Not measured':'غير مقاس'),
    area(en?'TPMS':'ضغط الإطارات',en?'Not measured':'غير مقاس')
   ]));
  }else{
   sections.push(header,section(en?'Adapter test':'اختبار المحوّل',[
    {label:en?'Adapter':'المحوّل',value:adapterLabel(adapter,lang)},
    {label:en?'Last measurement':'آخر قياس',value:when(report?.coverage?.at,lang)||(en?'Not measured':'لم يُقس')},
    {label:en?'Protocol':'البروتوكول',value:clean(report?.coverage?.protocol,40)||(en?'Not measured':'لم يُقس')},
    {label:en?'PIDs discovered':'الحساسات المكتشفة',value:String(Array.isArray(report?.coverage?.supportedPids)?report.coverage.supportedPids.length:(Array.isArray(report?.supportedPids)?report.supportedPids.length:0))},
    {label:en?'Discovery complete':'الاكتشاف مكتمل',value:report?.coverage?.pidDiscoveryComplete===true?(en?'Yes':'نعم'):(en?'Not established':'غير مثبت')}
   ]),section(en?'Capabilities':'القدرات',coverageRows(report,lang)));
  }
  sections.push(section(en?'Not available':'غير متاح',missing.map(text=>({label:'·',value:text}))));
  return {type,title:L(TYPES[type],en),lang,at:at||null,vehicle:vehicleLabel(vehicle),sections:sections.filter(entry=>entry.rows.length),
   missing,limits:L(LIMITS,en)};
 }
 function textShare(report,lang=report?.lang||'ar'){
  if(!report||!Array.isArray(report.sections))return '';
  const en=lang==='en';
  const pick=(heading)=>report.sections.find(entry=>entry.heading===heading);
  const lines=[report.title];
  const header=pick(en?'Report':'التقرير');
  if(header)for(const row of header.rows.slice(0,3))lines.push(row.label+': '+row.value);
  const result=pick(en?'Result':'النتيجة')||pick(en?'Areas':'المحاور')||pick(en?'Adapter test':'اختبار المحوّل');
  if(result)for(const row of result.rows.slice(0,4))lines.push(row.label+': '+row.value);
  if(report.missing.length)lines.push((en?'Not available: ':'غير متاح: ')+report.missing.slice(0,2).join(' / '));
  lines.push(report.limits[0]);
  return lines.join('\n').slice(0,900);
 }
 const api=Object.freeze({TYPES,ORDER,vehicleLabel,adapterLabel,verdict,allCodes,missingList,buildReport,textShare,when});
 root.TablohObdReportTypes=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={type:'quick',report:null,adapter:null,vehicle:null,coverage:null,busy:false};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function status(text){const badge=doc.getElementById('obd-report-types-state');if(badge)badge.textContent=text}
 function current(){
  return buildReport(state.type,{lang:doc.documentElement.lang==='en'?'en':'ar',report:state.report,adapter:state.adapter,vehicle:state.vehicle,at:state.report?.at});
 }
 function render(){
  const host=doc.getElementById('obd-report-types');
  if(!host)return;
  const controls=host.querySelector('.obd-report-type-controls');
  if(!controls)return;
  const preview=host.querySelector('#obd-report-type-preview');
  const report=current();
  if(preview){
   preview.replaceChildren();
   if(!report){status(say('لا يوجد فحص محفوظ للمركبة النشطة.','No stored inspection for the active vehicle.'));return}
   status(say('معاينة: '+report.title,'Preview: '+report.title));
   for(const section of report.sections){
    const block=node('section','obd-report-type-section');
    block.append(node('h3','',section.heading));
    const list=node('dl','obd-report-type-rows');
    for(const row of section.rows){
     const line=node('div');
     line.append(node('dt','',row.label),node('dd','',String(row.value)));
     list.append(line);
    }
    block.append(list);
    preview.append(block);
   }
  }
  for(const button of controls.querySelectorAll('[data-report-type]'))button.setAttribute('aria-pressed',button.dataset.reportType===state.type?'true':'false');
 }
 async function share(){
  const report=current();
  if(!report||state.busy)return;
  const text=textShare(report,report.lang);
  state.busy=true;
  try{
   if(typeof root.navigator?.share==='function'){await root.navigator.share({title:report.title,text});return}
   if(root.navigator?.clipboard?.writeText){await root.navigator.clipboard.writeText(text);status(say('تم نسخ النص.','Text copied.'));return}
   status(say('المشاركة غير متاحة هنا.','Sharing is unavailable here.'));
  }catch(error){if(error?.name!=='AbortError')status(say('تعذرت المشاركة.','Could not share.'))}
  finally{state.busy=false}
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.report=null;state.adapter=null;state.vehicle=null;
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    const inspections=await store.listInspections(vehicleId);
    state.report=Array.isArray(inspections)&&inspections.length?inspections[0]:null;
    state.adapter=typeof store.read==='function'?await store.read(vehicleId):null;
    const garage=root.TablohActiveVehicle;
    if(typeof garage?.open==='function'){/* the vehicle label is optional; the report prints "not recorded" without it */}
   }catch{/* Empty state below explains the missing records. */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{
  const host=doc.getElementById('obd-report-types');
  if(!host)return;
  const controls=node('div','obd-report-type-controls');
  for(const type of ORDER){
   const button=node('button','obd-button obd-quiet');
   button.type='button';
   button.dataset.reportType=type;
   button.textContent=L(TYPES[type],doc.documentElement.lang==='en');
   button.addEventListener('click',()=>{state.type=type;render()});
   controls.append(button);
  }
  const shareButton=node('button','obd-button','');
  shareButton.type='button';
  shareButton.id='obd-report-types-share';
  shareButton.textContent=say('مشاركة نصية مختصرة','Share short text');
  shareButton.addEventListener('click',()=>{void share()});
  controls.append(shareButton);
  const statusLine=node('p','obd-settings-note','');
  statusLine.id='obd-report-types-state';
  statusLine.setAttribute('role','status');
  const preview=node('div','obd-report-type-preview');
  preview.id='obd-report-type-preview';
  host.append(controls,statusLine,preview);
  render();
  void load();
 });
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
