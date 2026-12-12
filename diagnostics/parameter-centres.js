/* Engine, fuel and transmission centres (specs 26, 28, 29). Each centre shows only
   parameters that were actually read; a parameter with no reading is listed as
   not read, and transmission says plainly that live transmission data is not
   available from this adapter while it still lists the transmission codes that
   were stored. */
(function(root){'use strict';
 const ENGINE=[['05',{ar:'حرارة التبريد',en:'Coolant temperature'},'°C'],['0C',{ar:'دوران المحرك',en:'Engine speed'},'rpm'],
  ['04',{ar:'حمل المحرك',en:'Calculated load'},'%'],['0B',{ar:'ضغط السحب',en:'Intake pressure'},'kPa'],
  ['11',{ar:'فتحة الخانق',en:'Throttle position'},'%'],['0F',{ar:'حرارة هواء السحب',en:'Intake air temperature'},'°C'],
  ['42',{ar:'جهد الوحدة',en:'Module voltage'},'V']];
 const FUEL=[['2F',{ar:'مستوى الوقود',en:'Fuel level'},'%'],['10',{ar:'تدفق الهواء',en:'MAF air flow'},'g/s'],
  ['5E',{ar:'معدل استهلاك الوقود',en:'Fuel rate'},'L/h'],['0D',{ar:'السرعة',en:'Vehicle speed'},'km/h'],
  ['06',{ar:'تصحيح الوقود قصير المدى',en:'Short term fuel trim'},'%'],['07',{ar:'تصحيح الوقود طويل المدى',en:'Long term fuel trim'},'%']];
 const L=(value,en)=>value[en?'en':'ar'];
 const valid=value=>Number.isFinite(value);
 function rowsFor(table,readings,lang='ar'){
  const en=lang==='en',source=readings&&typeof readings==='object'?readings:{};
  const rows=table.map(([pid,label,unit])=>{
   const value=valid(source[pid])?source[pid]:null;
   return {pid,label:L(label,en),unit,value,text:value===null?(en?'Not read':'غير مقروء'):String(Math.round(value*100)/100)+' '+unit};
  });
  return {rows,read:(rows.filter(row=>row.value!==null).length),missing:rows.filter(row=>row.value===null).map(row=>row.label)};
 }
 function engineView(readings,lang='ar'){return rowsFor(ENGINE,readings,lang)}
 function fuelView(readings,lang='ar'){
  const view=rowsFor(FUEL,readings,lang);
  const speed=Number.isFinite(readings?.['0D'])?readings['0D']:null;
  const rate=Number.isFinite(readings?.['5E'])?readings['5E']:null;
  return {...view,consumptionPer100:speed>0&&rate!==null?Number(((rate/speed)*100).toFixed(2)):null};
 }
 const TRANSMISSION_CODE=/^P07[0-9A-F]{2}$/;
 function transmissionView(report,lang='ar'){
  const en=lang==='en';
  const codes=[...new Set(['storedDtc','pendingDtc','permanentDtc'].flatMap(key=>Array.isArray(report?.[key])?report[key]:[]))]
   .filter(code=>TRANSMISSION_CODE.test(code)).sort();
  return {codes,live:false,
   statement:en?'This adapter does not expose live transmission data, so only stored transmission codes are shown.':'المحوّل ده مش بيوفّر بيانات ناقل حركة حية، فبيتعرض بس أكواد ناقل الحركة المسجّلة.',
   empty:en?'No transmission codes are stored.':'مفيش أكواد ناقل حركة مسجّلة.'};
 }
 const api={ENGINE,FUEL,engineView,fuelView,transmissionView,TRANSMISSION_CODE};
 root.TablohParameterCentres=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function drawRows(host,view){
  const list=node('dl','obd-report-type-rows');
  for(const row of view.rows){
   const line=node('div');
   line.dataset.state=row.value===null?'missing':'read';
   line.append(node('dt','',row.label),node('dd','',row.text));
   list.append(line);
  }
  host.append(list);
  if(view.missing.length)host.append(node('p','obd-settings-note',say('مش مقروء: ','Not read: ')+view.missing.join(' · ')));
 }
 function render(){
  const readings=root.TablohObdReadOnly?.lastReadings;
  const engineHost=doc.getElementById('obd-engine-centre');
  if(engineHost){
   engineHost.replaceChildren();
   const view=engineView(readings,lang());
   const line=node('p','obd-settings-note',say(view.read+' من '+view.rows.length+' معامل مقروء',view.read+' of '+view.rows.length+' parameters read'));
   line.id='obd-engine-centre-state';line.setAttribute('role','status');
   engineHost.append(line);drawRows(engineHost,view);
  }
  const fuelHost=doc.getElementById('obd-fuel-centre');
  if(fuelHost){
   fuelHost.replaceChildren();
   const view=fuelView(readings,lang());
   const line=node('p','obd-settings-note',view.consumptionPer100===null?say(view.read+' من '+view.rows.length+' معامل مقروء',view.read+' of '+view.rows.length+' parameters read'):say('الاستهلاك التقديري: ','Estimated consumption: ')+view.consumptionPer100+' L/100km');
   line.id='obd-fuel-centre-state';line.setAttribute('role','status');
   fuelHost.append(line);drawRows(fuelHost,view);
  }
  const transHost=doc.getElementById('obd-transmission-centre');
  if(transHost){
   transHost.replaceChildren();
   const report=state.report,view=transmissionView(report,lang());
   const line=node('p','obd-settings-note',view.statement);
   line.id='obd-transmission-centre-state';line.setAttribute('role','status');
   transHost.append(line);
   transHost.append(node('p','obd-settings-note',view.codes.length?view.codes.join(' '):view.empty));
  }
 }
 const state={report:null};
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
 root.addEventListener('tabloh-obd-reading',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
