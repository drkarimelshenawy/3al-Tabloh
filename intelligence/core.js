/* Phase 08: isolated pure policy core; no sensor ownership, storage, or native side effects. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohIntelligenceCore=api;})(typeof globalThis==='object'?globalThis:this,function factory(){
 'use strict';
 const finite=Number.isFinite, id=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(x);
 const TYPES=Object.freeze(['app.start','drive.open','autohome.open','bluetooth.connected','bluetooth.lost','obd.connected','obd.lost','engine.running','engine.stopped','motion.sample','trip.started','trip.ended','navigation.started','navigation.ended','gps.lost','gps.restored','internet.lost','internet.restored','vehicle.changed','media.changed','prayer.due','maintenance.due','vehicle.alert','storage.low','download.completed','power.changed','clock.tick','light.changed']);
 function createBus({clock=Date.now,maxAge=30000,maxEntries=1024,maxDepth=4,onError=()=>{}}={}){
  const seen=new Map(), listeners=new Map();let dispatching=false;
  function publish(e){
   const now=clock();
   if(dispatching)return {status:'reentrant'};
   if(!e||!id(e.id)||!id(e.source)||!TYPES.includes(e.type)||!Number.isSafeInteger(e.at)||e.at>now+1000||now-e.at>maxAge||!Number.isInteger(e.depth??0)||(e.depth??0)<0||(e.depth??0)>maxDepth)return {status:'invalid'};
   for(const [key,t] of seen)if(now-t>maxAge+1000)seen.delete(key);
   const key=JSON.stringify([e.source,e.id]);
   if(seen.has(key))return {status:'duplicate'};
   if(seen.size>=maxEntries)return {status:'capacity'};
   seen.set(key,now);
   const evt=Object.freeze({id:e.id,type:e.type,source:e.source,at:e.at,depth:e.depth??0,data:Object.freeze({...e.data})});
   dispatching=true;let errors=0;
   try{for(const fn of new Set([...(listeners.get(e.type)||[]),...(listeners.get('*')||[])]))try{fn(evt)}catch{errors++;try{onError('subscriber-failed')}catch{}}}finally{dispatching=false}
   return {status:'delivered',errors};
  }
  function subscribe(type,fn){if((type!=='*'&&!TYPES.includes(type))||typeof fn!=='function')throw Error('invalid-subscription');if(!listeners.has(type))listeners.set(type,new Set());const set=listeners.get(type);set.add(fn);return ()=>set.delete(fn)}
  return Object.freeze({publish,subscribe});
 }
 function quality(fix,{now=Date.now(),purpose='trip'}={}){
  if(!fix||!finite(fix.latitude)||Math.abs(fix.latitude)>90||!finite(fix.longitude)||Math.abs(fix.longitude)>180||!finite(fix.accuracy)||fix.accuracy<=0||!finite(fix.timestamp))return 'unavailable';
  if(fix.timestamp>now+1000||now-fix.timestamp>15000)return 'stale';
  if(fix.approximate===true)return 'approximate';
  const limit=purpose==='parking'?25:purpose==='navigation'?50:35;
  return fix.accuracy<=limit?'good':'limited';
 }
 function createContext({clock=Date.now,confirmMs=8000,stopMs=120000,signalAge=15000}={}){
  let firstMoving=null,lastMoving=null,firstStopped=null,lastSample=null,lastEvidence=null,state='unknown';
  function update(sample={}){
   const now=clock(),at=sample.at,valid=finite(at)&&at<=now+1000&&now-at<=signalAge&&(lastSample===null||at>lastSample);
   if(!valid)return snapshot();
   const gap=lastSample!==null&&at-lastSample>signalAge;
   if(gap){firstMoving=null;firstStopped=null;state='unknown'}
   lastSample=at;
   const speed=sample.speedKmh,source=sample.source;
   const reliable=finite(speed)&&speed>=0&&speed<=360&&(source==='obd'&&sample.obdFresh===true||source==='gps'&&sample.locationQuality==='good');
   if(!reliable){firstMoving=null;firstStopped=null;state='unknown';return snapshot()}
   lastEvidence=at;
   const vehicle=sample.vehicleConfirmed===true;
   if(speed>=12){firstStopped=null;lastMoving=at;if(!vehicle)firstMoving=null;else if(firstMoving===null)firstMoving=at;state=vehicle&&firstMoving!==null&&at-firstMoving>=confirmMs?'driving':'possible-motion'}
   else if(speed<=2){firstMoving=null;if(firstStopped===null)firstStopped=at;state=lastMoving!==null&&at-firstStopped<stopMs?'temporary-stop':lastMoving!==null?'possible-trip-end':'stationary'}
   else{firstMoving=null;firstStopped=null;state='possible-motion'}
   return snapshot();
  }
  function snapshot(){return Object.freeze({state:lastEvidence===null||clock()-lastEvidence>signalAge?'unknown':state,at:lastEvidence,driverConfirmed:false})}
  return Object.freeze({update,snapshot});
 }
 const CONDITIONS=Object.freeze(['vehicleId','motion','gps','obd','bluetooth','internet','batteryLow','navigation','trip','media','screen','light','storageLow']);
 const ACTIONS=Object.freeze(['suggest.drive','suggest.autohome','suggest.trip.start','suggest.trip.end','suggest.parking','suggest.maps','suggest.health','notify','profile.select','theme.temporary','sync.request']);
 function createAutomation({clock=Date.now,handlers={},maxHistory=200,cooldownMs=30000}={}){
  let enabled=false,rules=[],history=[],busy=false;const executed=new Map(),lastAction=new Map();
  function setRules(input){if(!Array.isArray(input)||input.length>100)throw Error('invalid-rules');const ids=new Set();const next=input.map(r=>{
   if(!r||!id(r.id)||ids.has(r.id)||!TYPES.includes(r.when)||!ACTIONS.includes(r.action)||!Array.isArray(r.conditions)||r.conditions.length>12)throw Error('invalid-rule');ids.add(r.id);
   const conditions=r.conditions.map(c=>{if(!c||!CONDITIONS.includes(c.key)||!(typeof c.equals==='boolean'||id(c.equals))||c.equals==='unknown')throw Error('invalid-condition');return {key:c.key,equals:c.equals}});
   return {id:r.id,when:r.when,action:r.action,conditions,enabled:r.enabled===true,priority:Number.isInteger(r.priority)?Math.max(-100,Math.min(100,r.priority)):0};
  });rules=next}
  function record(rule,event,result){const entry=Object.freeze({ruleId:rule.id,eventType:event.type,action:rule.action,at:clock(),result});history.push(entry);if(history.length>maxHistory)history.shift();return entry}
  async function run(event,context={}, {dryRun=false}={}){
   if(busy)return [{result:'busy'}];
   const now=clock();
   if(!event||!id(event.id)||!id(event.source)||!TYPES.includes(event.type)||!finite(event.at)||event.at>now+1000||now-event.at>30000)return [{result:'stale-or-invalid'}];
   if(!enabled&&!dryRun)return [{result:'disabled'}];
   busy=true;
   try{
    for(const [k,t] of executed)if(now-t>31000)executed.delete(k);
    if(executed.size>=1024&&!dryRun)return [{result:'capacity'}];
    const result=[],claimed=new Set();
    for(const r of rules.filter(r=>r.enabled&&r.when===event.type).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))){
     let reason;const key=JSON.stringify([event.source,event.id,r.id]);const group=['suggest.drive','suggest.autohome'].includes(r.action)?'surface':['suggest.trip.start','suggest.trip.end'].includes(r.action)?'trip':r.action;
     if(r.conditions.some(c=>!Object.hasOwn(context,c.key)||context[c.key]==null||context[c.key]==='unknown'))reason='unknown-condition';
     else if(r.conditions.some(c=>context[c.key]!==c.equals))reason='condition-false';
     else if(executed.has(key))reason='duplicate';
     else if(claimed.has(group))reason='conflict';
     else if(lastAction.has(group)&&now-lastAction.get(group)<cooldownMs)reason='cooldown';
     else if(!Object.hasOwn(handlers,r.action)||typeof handlers[r.action]!=='function')reason='unsupported';
     else if(dryRun){claimed.add(group);reason='would-run'}
     else if(!enabled)reason='disabled';
     else{if(executed.size>=1024){reason='capacity'}else{claimed.add(group);executed.set(key,now);lastAction.set(group,now);try{const outcome=await handlers[r.action]({ruleId:r.id,eventType:event.type});reason=outcome===true?'executed':'declined'}catch{reason='failed'}}}
     result.push(dryRun?{ruleId:r.id,action:r.action,result:reason}:record(r,event,reason));
    }
    return result;
   }finally{busy=false}
  }
  return Object.freeze({setRules,setEnabled:value=>{enabled=value===true},run,history:()=>history.slice(),clearHistory:()=>{history=[]}});
 }
 return Object.freeze({TYPES,ACTIONS,createBus,quality,createContext,createAutomation});
});
