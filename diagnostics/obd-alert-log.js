/* Technical alert log: the notices the app already raised, kept per vehicle with
   their time, cause and source. This screen only reads and clears that log. */
(function(root){'use strict';
 const TYPES=Object.freeze({mil:{ar:'لمبة الأعطال',en:'Check-engine light'},'new-codes':{ar:'كود عطل جديد',en:'New fault code'},disconnect:{ar:'انقطاع اتصال المحوّل',en:'Adapter disconnected'},threshold:{ar:'قراءة خارج الحد',en:'Reading past its limit'}});
 const SOURCES=Object.freeze({vehicle:{ar:'المركبة',en:'Vehicle'},scan:{ar:'فحص الأكواد',en:'Code scan'},connection:{ar:'الاتصال',en:'Connection'}});
 const SEVERITIES=Object.freeze({warning:{ar:'تحذير',en:'Warning'},notice:{ar:'تنبيه',en:'Notice'},info:{ar:'معلومة',en:'Info'}});
 const ORDER=Object.freeze(['warning','notice','info']);
 function describeAlert(alert,lang='ar'){
  const type=TYPES[alert?.type];
  if(!type||!Number.isSafeInteger(alert?.at)||alert.at<=0)return null;
  const en=lang==='en',severity=Object.hasOwn(SEVERITIES,alert.severity)?alert.severity:'info';
  return {id:typeof alert.id==='string'?alert.id:'',type:alert.type,at:alert.at,severity,
   title:type[en?'en':'ar'],
   severityLabel:SEVERITIES[severity][en?'en':'ar'],
   source:(SOURCES[alert.source]||{ar:'غير محدد',en:'Unspecified'})[en?'en':'ar'],
   codes:Array.isArray(alert.codes)?alert.codes.filter(code=>typeof code==='string'):[]};
 }
 function summarize(alerts){
  const rows=Array.isArray(alerts)?alerts.filter(row=>row&&typeof row==='object'):[];
  const count=severity=>rows.filter(row=>row.severity===severity).length;
  return {total:rows.length,warning:count('warning'),notice:count('notice'),info:count('info')};
 }
 function formatTime(at,lang='ar'){
  if(!Number.isSafeInteger(at)||at<=0)return '';
  try{return new Date(at).toLocaleString(lang==='en'?'en':'ar-EG',{dateStyle:'medium',timeStyle:'short'})}catch{return ''}
 }
 function sortNewest(alerts){
  return (Array.isArray(alerts)?alerts:[]).filter(row=>row&&Number.isSafeInteger(row.at)&&row.at>0).sort((a,b)=>b.at-a.at);
 }
 const api=Object.freeze({TYPES,SOURCES,SEVERITIES,ORDER,describeAlert,summarize,formatTime,sortNewest});
 root.TablohObdAlertLog=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={vehicleId:null,alerts:[],busy:false};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function status(text){
  const badge=doc.getElementById('obd-alerts-state');
  if(badge)badge.textContent=text;
 }
 function render(){
  const list=doc.getElementById('obd-alerts-list'),empty=doc.getElementById('obd-alerts-empty');
  const heading=doc.getElementById('obd-alerts-count'),vehicle=doc.getElementById('obd-alerts-vehicle');
  const clear=doc.getElementById('obd-alerts-clear');
  if(!list||!empty||!heading)return;
  const rows=sortNewest(state.alerts),counts=summarize(rows),lang=doc.documentElement.lang==='en'?'en':'ar';
  list.replaceChildren();
  heading.textContent=counts.total?say(counts.total+' تنبيه مسجّل',counts.total+(counts.total===1?' alert logged':' alerts logged')):say('لا توجد تنبيهات','No alerts yet');
  if(vehicle)vehicle.textContent=state.vehicleId?say('السجل خاص بالمركبة النشطة.','The log belongs to the active vehicle.'):say('لا توجد مركبة نشطة، فالسجل فاضي.','There is no active vehicle, so the log is empty.');
  status(counts.total?say(counts.total+' تنبيه',counts.total+(counts.total===1?' alert':' alerts')):say('لا توجد تنبيهات','No alerts yet'));
  if(clear)clear.disabled=!counts.total||state.busy;
  empty.hidden=counts.total>0;
  for(const row of rows){
   const view=describeAlert(row,lang);if(!view)continue;
   const item=doc.createElement('li');item.className='obd-alert-row';item.dataset.severity=view.severity;
   const head=doc.createElement('div');head.className='obd-alert-head';
   const chip=doc.createElement('span');chip.className='obd-alert-chip';chip.textContent=view.severityLabel;
   const title=doc.createElement('strong');title.textContent=view.title;
   const time=doc.createElement('time');time.dateTime=new Date(view.at).toISOString();time.textContent=formatTime(view.at,lang);
   head.append(chip,title,time);
   const meta=doc.createElement('p');meta.className='obd-alert-meta';meta.textContent=say('المصدر: ','Source: ')+view.source;
   item.append(head,meta);
   if(view.codes.length){
    const codes=doc.createElement('p');codes.className='obd-alert-codes';
    for(const code of view.codes){const bdi=doc.createElement('bdi');bdi.textContent=code;codes.append(bdi)}
    item.append(codes);
   }
   list.append(item);
  }
 }
 async function reload(){
  const store=root.TablohObdProfiles;
  state.alerts=[];
  if(typeof store?.current==='function'&&typeof store?.listAlerts==='function'){
   try{
    const id=await store.current();state.vehicleId=id;
    state.alerts=await store.listAlerts(id);
   }catch{/* No active vehicle or no log yet: the empty state explains it. */}
  }
  render();
 }
 async function clear(){
  const store=root.TablohObdProfiles;
  if(!state.vehicleId||typeof store?.clearAlerts!=='function'||state.busy)return;
  if(!root.confirm?.(say('هيتحذف سجل التنبيهات للمركبة النشطة. متأكد؟','This clears the alert log for the active vehicle. Continue?')))return;
  state.busy=true;render();
  try{await store.clearAlerts(state.vehicleId);state.alerts=[]}
  catch{/* Leave the log as it was when the store refuses. */}
  finally{state.busy=false;render()}
 }
 root.addEventListener('tabloh-active-vehicle',()=>{void reload()});
 root.addEventListener('hashchange',()=>{if(location.hash==='#obd-alerts')void reload()});
 root.addEventListener('storage',()=>{void reload()});
 doc.addEventListener('DOMContentLoaded',()=>{
  doc.getElementById('obd-alerts-clear')?.addEventListener('click',()=>{void clear()});
  void reload();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
