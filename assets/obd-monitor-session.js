/* Background OBD monitoring (reference parity): the session the Android foreground
   service drives. It is off unless the user enabled it, it only ever looks at a
   reading that actually arrived, and it raises at most one alert per rule per
   cooldown window so a hot engine cannot flood the log. It never fills a gap with
   a remembered or guessed value. */
(function(root){'use strict';
 const STALE_MS=30000,COOLDOWN_MS=600000;
 const RULES=Object.freeze({
  coolant:{pid:'05',high:105,severity:'warning',label:{ar:'حرارة التبريد مرتفعة',en:'Coolant temperature high'},unit:'°C'},
  rpm:{pid:'0C',high:6500,severity:'warning',label:{ar:'دوران المحرك مرتفع',en:'Engine speed high'},unit:'rpm'},
  voltage:{pid:'42',low:11.5,severity:'warning',label:{ar:'جهد البطارية منخفض',en:'Battery voltage low'},unit:'V'}
 });
 const L=(value,en)=>value[en?'en':'ar'];
 function enabled(flags){return flags?.backgroundMonitor===true}
 function start({flags,vehicleId,now=Date.now()}={}){
  if(!enabled(flags)||typeof vehicleId!=='string'||!vehicleId)return null;
  return {vehicleId,startedAt:now,lastSeenAt:null,lastReadingAt:null,cooldowns:{},alerts:0,ignored:0};
 }
 function ingest(session,reading,now=Date.now()){
  if(!session)return {session:null,alerts:[]};
  if(Number.isSafeInteger(session.stoppedAt))return {session,alerts:[]};
  const next={...session,cooldowns:{...session.cooldowns}};
  const rule=Object.values(RULES).find(entry=>entry.pid===reading?.pid);
  const valid=rule&&Number.isFinite(reading?.value)&&Number.isSafeInteger(reading?.at)&&reading.at>0;
  if(!valid||reading.at<now-STALE_MS){
   next.ignored=session.ignored+1;
   return {session:next,alerts:[]};
  }
  next.lastSeenAt=now;
  next.lastReadingAt=reading.at;
  const breached=Number.isFinite(rule.high)?reading.value>rule.high:Number.isFinite(rule.low)?reading.value<rule.low:false;
  const last=next.cooldowns[rule.pid]??0;
  if(!breached||now-last<COOLDOWN_MS)return {session:next,alerts:[]};
  next.cooldowns[rule.pid]=now;
  next.alerts=session.alerts+1;
  return {session:next,alerts:[{id:'threshold:'+now,at:now,type:'threshold',severity:rule.severity,source:'monitor',codes:[],
   rule:rule.pid,value:reading.value,limit:Number.isFinite(rule.high)?rule.high:rule.low,direction:Number.isFinite(rule.high)?'high':'low'}]};
 }
 function describe(alert,lang='ar'){
  const rule=Object.values(RULES).find(entry=>entry.pid===alert?.rule);
  if(!rule||!Number.isFinite(alert.value))return null;
  const en=lang==='en';
  return {title:L(rule.label,en),detail:(en?'Reading ':'القراءة ')+alert.value+rule.unit+' / '+(en?'limit ':'الحد ')+alert.limit+rule.unit};
 }
 function stop(session,now=Date.now()){
  if(!session)return null;
  return {...session,stoppedAt:now};
 }
 function active(session,now=Date.now()){
  return Boolean(session)&&!Number.isSafeInteger(session.stoppedAt)&&now-(session.lastSeenAt??session.startedAt)<=STALE_MS*4;
 }
 const api=Object.freeze({RULES,STALE_MS,COOLDOWN_MS,enabled,start,ingest,describe,stop,active});
 root.TablohObdMonitor=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={session:null};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function render(){
  const host=doc.getElementById('obd-monitor-state');
  if(!host)return;
  if(!enabled(root.TablohObdMonitorFlags)){host.textContent=say('المراقبة في الخلفية مقفولة.','Background monitoring is off.');return}
  host.textContent=state.session&&!Number.isSafeInteger(state.session.stoppedAt)?(say('المراقبة شغالة · تنبيهات: ','Monitoring on · alerts: ')+state.session.alerts):say('المراقبة متوقفة.','Monitoring is stopped.');
 }
 function receive(event){
  if(!enabled(root.TablohObdMonitorFlags)){state.session=stop(state.session);render();return}
  const {session,alerts}=ingest(state.session,event.detail);
  state.session=session;
  const store=root.TablohObdProfiles;
  if(alerts.length&&session&&typeof store?.saveAlert==='function'){
   for(const alert of alerts)void store.saveAlert(session.vehicleId,alert).catch(()=>{});
  }
  render();
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-obd-reading',receive);
 root.addEventListener('tabloh-obd-monitor-start',event=>{state.session=start({flags:root.TablohObdMonitorFlags,vehicleId:event.detail?.vehicleId});render()});
 root.addEventListener('tabloh-obd-monitor-stop',()=>{state.session=stop(state.session);render()});
})(typeof globalThis!=='undefined'?globalThis:this);
