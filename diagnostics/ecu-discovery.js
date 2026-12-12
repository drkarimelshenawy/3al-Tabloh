/* ECU discovery (spec 09): only the modules a stored inspection actually heard
   from are listed, each with the address that answered, the modes it answered
   and the codes attributed to it. Addresses without evidence are never listed,
   and the systems the adapter has not proved are named as not established. */
(function(root){'use strict';
 const MODES=[['storedDtc',{ar:'أعطال محفوظة',en:'Stored DTCs'}],['pendingDtc',{ar:'أعطال معلقة',en:'Pending DTCs'}],['permanentDtc',{ar:'أعطال دائمة',en:'Permanent DTCs'}]];
 const ADDRESS=/^(?:7E[89A-F]|18DAF1[0-9A-F]{2})$/;
 const DTC=/^[PCBU][0-3][0-9A-F]{3}$/;
 const L=(value,en)=>value[en?'en':'ar'];
 const SYSTEMS=[{ar:'نظام الفرامل المانعة للانغلاق ABS',en:'ABS'},{ar:'الوسائد الهوائية',en:'Airbags'},
  {ar:'وحدة جسم السيارة BCM',en:'Body control module'},{ar:'مراقبة ضغط الإطارات TPMS',en:'TPMS'}];
 const STANDARD={ '7E8':{ar:'رد المحرك على الطلب القياسي 7E0',en:'Engine response to the standard 7E0 request'} };
 function standardName(address,lang='ar'){
  const entry=STANDARD[address];
  return entry?L(entry,lang==='en'):'';
 }
 function discover(report){
  const rows=new Map(),unattributed=new Set(),partial=new Set();
  for(const [key,label] of MODES){
   const codes=Array.isArray(report?.[key])?report[key].filter(code=>DTC.test(code)):[];
   const evidence=report?.dtcEvidence?.[key];
   if(!evidence)continue;
   if(evidence.partial)partial.add(key);
   const attributed=new Set();
   for(const controller of Array.isArray(evidence.controllers)?evidence.controllers:[]){
    const address=controller?.source;
    if(address!==null&&!ADDRESS.test(String(address)))continue;
    const listed=(Array.isArray(controller?.codes)?controller.codes:[]).filter(code=>DTC.test(code)&&codes.includes(code));
    const verifiedEmpty=address!==null&&evidence.partial===false&&Array.isArray(report[key])&&
     Array.isArray(controller?.codes)&&controller.codes.length===0;
    if(!listed.length&&!verifiedEmpty)continue;
    const id=address===null?'unattributed':address;
    const module=rows.get(id)||{address:id,identity:address===null?null:address,identityProven:false,modes:new Map(),codes:new Set()};
    if(!module.modes.has(key))module.modes.set(key,new Set());
    for(const code of listed){module.modes.get(key).add(code);module.codes.add(code);attributed.add(code);}
    rows.set(id,module);
   }
   for(const code of codes)if(!attributed.has(code))unattributed.add(code);
  }
  const modules=[...rows.values()].sort((a,b)=>(a.address==='unattributed'?1:b.address==='unattributed'?-1:a.address<b.address?-1:a.address>b.address?1:0))
   .map(module=>({address:module.address,identity:module.identity,identityProven:false,
    standardName:module.address==='unattributed'?'':standardName(module.address,'en'),
    modes:MODES.filter(([key])=>module.modes.has(key)).map(([key])=>({mode:key,codes:[...module.modes.get(key)].sort()})),
    codes:[...module.codes].sort()}));
  return {protocol:typeof report?.coverage?.protocol==='string'?report.coverage.protocol:'',
   transport:typeof report?.transport==='string'?report.transport:'',
   modules,unattributed:[...unattributed].sort(),partial:MODES.filter(([key])=>partial.has(key)).map(([key])=>key),
   codesPerModule:modules.some(module=>module.address!=='unattributed'&&module.modes.length>1)};
 }
 function summarize(result){
  const modules=Array.isArray(result?.modules)?result.modules:[];
  const proved=modules.filter(module=>module.address!=='unattributed');
  return {modules:proved.length,codes:[...new Set(proved.flatMap(module=>module.codes))].sort(),
   unattributed:(result?.unattributed||[]).length,partial:(result?.partial||[]).length,
   multiple:proved.length>1};
 }
 function codeSources(result,code){
  if(!DTC.test(String(code)))return [];
  return (Array.isArray(result?.modules)?result.modules:[]).filter(module=>module.codes.includes(code)).map(module=>module.address);
 }
 function unavailableSystems(lang='ar'){
  const en=lang==='en';
  return SYSTEMS.map(system=>({name:L(system,en),status:'not established',
   reason:en?'The adapter and vehicle have not proved this module':'المحوّل والمركبة لم يثبتوا هذه الوحدة'}));
 }
 function describe(result,lang='ar'){
  const en=lang==='en',summary=summarize(result);
  if(!result?.modules?.length&&!summary.unattributed)return {headline:en?'No ECU response could be verified':'مفيش رد مؤكد من وحدة تحكّم',
   lines:[],modules:[]};
  const lines=[]; 
  for(const module of result.modules){
   const title=module.address==='unattributed'?(en?'Codes with no identified address':'أكواد بدون عنوان محدد'):
    (en?'Module ':'وحدة ')+module.address;
   const modes=module.modes.map(entry=>L(MODES.find(([key])=>key===entry.mode)[1],en)+': '+
    (entry.codes.length?entry.codes.join(' '):(en?'Replied, no codes':'ردّت من غير أكواد'))).join(' · ');
   lines.push({title,detail:modes,address:module.address,standard:en?module.standardName:standardName(module.address,lang)});
  }
  const headline=summary.modules?(en?summary.modules+(summary.modules===1?' module answered':' modules answered'):summary.modules+' وحدة ردّت'):
   (en?'Codes reported without a verified ECU address':'فيه أكواد من غير عنوان وحدة مؤكَّد');
  return {headline,
   lines,modules:result.modules};
 }
 const api=Object.freeze({MODES,ADDRESS,DTC,discover,summarize,codeSources,unavailableSystems,describe,standardName});
 root.TablohEcuDiscovery=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={result:null};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-ecu-discovery');
  if(!host)return;
  const lang=doc.documentElement.lang==='en'?'en':'ar',view=describe(state.result||discover(null),lang);
  host.replaceChildren();
  const status=node('p','obd-settings-note',view.headline);
  status.id='obd-ecu-discovery-state';
  status.setAttribute('role','status');
  host.append(status);
  if(view.lines.length){
   const list=node('ul','obd-alert-list');
   for(const line of view.lines){
    const item=node('li','obd-alert-row');
    item.dataset.kind='inspection';
    const head=node('div','obd-alert-head');
    head.append(node('span','obd-alert-chip',line.title),node('strong','',line.detail));
    item.append(head);
    if(line.standard){const meta=node('p','obd-alert-meta',line.standard);item.append(meta)}
    list.append(item);
   }
   host.append(list);
  }
  if((state.result?.unattributed||[]).length){
   host.append(node('p','obd-settings-note',say('أكواد بدون عنوان وحدة محدد: ','Codes with no identified module address: ')+state.result.unattributed.join(' ')));
  }
  const systems=node('ul','obd-alert-list');
  for(const system of unavailableSystems(lang)){
   const item=node('li','obd-alert-row');
   item.dataset.kind='alert';
   const head=node('div','obd-alert-head');
   head.append(node('span','obd-alert-chip',system.name),node('strong','',say('غير مثبتة كوحدة تشخيص كامل','Not established as a fully diagnosable module')));
   item.append(head);
   systems.append(item);
  }
  host.append(node('p','obd-settings-note',say('الأنظمة دي لا تظهر كوحدات متاحة إلا بعد إثبات دعم المحوّل والمركبة والبروتوكول:','These systems are not shown as available modules until the adapter, vehicle and protocol prove support:')),systems);
 }
 async function load(){
  const store=root.TablohObdProfiles;
  state.result=null;
  if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
   try{
    const vehicleId=await store.current();
    const inspections=await store.listInspections(vehicleId);
    state.result=discover(Array.isArray(inspections)&&inspections.length?inspections[0]:null);
   }catch{/* No active vehicle: the empty state explains it. */}
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render();void load()});
 root.addEventListener('tabloh-active-vehicle',()=>{void load()});
 root.addEventListener('storage',()=>{void load()});
})(typeof globalThis!=='undefined'?globalThis:this);
