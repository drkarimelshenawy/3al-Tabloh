/* Low-distraction, local notices from verified OBD state changes only. */
(function(root){'use strict';
 function nextNotice(previous,current,driving){
  if(!current||typeof current.connected!=='boolean')return null;
  if(current.connected===false&&previous?.connected===true&&driving)return 'disconnect';
  if(!current.connected||current.vehicleId!==previous?.vehicleId)return null;
  if(current.mil===true&&previous?.mil!==true)return 'mil';
  if(Number.isInteger(current.storedDtcCount)&&Number.isInteger(previous?.storedDtcCount)&&current.storedDtcCount>previous.storedDtcCount)return 'new-codes';
  return null;
 }
 function scanTransition(previous,scan){
  const last=previous?.vehicleId===scan?.vehicleId?previous:null;
  if(typeof scan?.vehicleId!=='string'||!scan.vehicleId)return {baseline:null,notice:null};
  const stored=scan.storedDtc;
  const complete=scan.storedPartial===false&&Array.isArray(stored)&&stored.length<=999&&Array.from(stored).every(code=>typeof code==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(code));
  const codes=complete?[...new Set(stored)]:last?.codes??null;
  const mil=typeof scan.mil==='boolean'?scan.mil:last?.mil??null;
  const oldCodes=Array.isArray(last?.codes)?new Set(last.codes):null;
  const newCode=complete&&oldCodes!==null&&codes.some(code=>!oldCodes.has(code));
  const notice=scan.mil===true&&last?.mil!==true?'mil':newCode?'new-codes':null;
  return {baseline:{vehicleId:scan.vehicleId,mil,codes},notice};
 }
 // What each notice means for the log: how loud it is and what produced it.
 const ALERT_TYPES=Object.freeze({mil:{severity:'warning',source:'vehicle'},'new-codes':{severity:'notice',source:'scan'},disconnect:{severity:'info',source:'connection'}});
 function audibleScanTransition(previous,result){
  return Boolean(result?.notice==='mil'&&result?.baseline?.mil===true&&previous?.mil===false&&
   previous?.vehicleId===result.baseline.vehicleId);
 }
 function alertRecord(type,vehicleId,at,detail=[]){
  const meta=ALERT_TYPES[type];
  if(!meta||typeof vehicleId!=='string'||!vehicleId||vehicleId.length>96||!Number.isSafeInteger(at)||at<=0)return null;
  const codes=Array.isArray(detail)?[...new Set(detail.filter(code=>typeof code==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(code)))].sort():[];
  return {id:type+':'+at,at,type,severity:meta.severity,source:meta.source,codes};
 }
 if(typeof module==='object'&&module.exports){module.exports={nextNotice,scanTransition,alertRecord,audibleScanTransition,ALERT_TYPES};return}
 const doc=root.document;if(!doc)return;
 let last=null,scanBaseline=null,lastByType=new Map(),timer=null,disconnect=null,mailbox=null;
 function clear(){clearTimeout(timer);clearTimeout(disconnect);timer=disconnect=null;if(mailbox){mailbox.textContent='';mailbox.hidden=true}}
 function notify(type,vehicleId,detail=[],audible=false){
  const record=alertRecord(type,vehicleId,Date.now(),detail);
  if(doc.hidden||!record)return;
  // Deduplicate before any persistent or visible effect, but keep distinct verified code sets.
  const now=record.at,key=JSON.stringify([vehicleId,type,type==='new-codes'?record.codes:[]]);
  const previous=lastByType.get(key);
  if(previous!==undefined&&now>=previous&&now-previous<90000)return;
  lastByType.delete(key);
  if(lastByType.size>=24)lastByType.delete(lastByType.keys().next().value);
  lastByType.set(key,now);
  void root.TablohObdProfiles?.saveAlert?.(vehicleId,record)?.catch?.(()=>{});
  // The local notification center consumes only an already accepted alert category.
  // No vehicle identifiers, trouble codes, or sensor values cross this boundary.
  if(typeof root.CustomEvent==='function'&&typeof root.dispatchEvent==='function')root.dispatchEvent(new root.CustomEvent('tabloh-local-notice',{detail:{kind:type,at:now}}));
  if(audible&&doc.body?.dataset.drivingSafety!=='active'){
   try{root.TablohMediaStreams?.vehicleWarning?.(record)}catch{}
  }
  if(!mailbox)return;
  const en=doc.documentElement.lang==='en';
  mailbox.textContent={
   disconnect:en?'OBD disconnected':'محول OBD اتفصل',
   mil:en?'Check-engine light · review when parked':'لمبة الأعطال مضاءة · راجع الفحص لما تقف',
   'new-codes':en?'Stored code not seen in previous scan · review when parked':'كود محفوظ ما ظهرش في الفحص السابق · راجع لما تقف'
  }[type]||'';mailbox.hidden=!mailbox.textContent;clearTimeout(timer);timer=setTimeout(()=>{mailbox.hidden=true;mailbox.textContent=''},9000);
 }
 doc.addEventListener('tabloh-cockpit-ready',()=>{
  const parent=doc.querySelector('.auto-nav');if(!parent)return;
  mailbox=doc.createElement('p');mailbox.className='smart-obd-drive-notice';mailbox.setAttribute('role','status');mailbox.hidden=true;parent.append(mailbox);
 },{once:true});
 root.addEventListener('tabloh-obd-capabilities',event=>{
  if(doc.hidden)return;
  const current=event.detail;if(!current||typeof current.connected!=='boolean')return;
  const driving=doc.body?.dataset.drivingSafety==='active';
  const previous=last;last=current;
  if(current.connected!==true||previous?.vehicleId!==current.vehicleId)scanBaseline=null;
  if(current.connected){
   clearTimeout(disconnect);disconnect=null;
   if(previous?.vehicleId!==current.vehicleId)clear();
  }
  if(previous?.connected===true&&current.connected===false)clear();
  if(previous?.connected===true&&current.connected===false&&driving){
   disconnect=setTimeout(()=>{
    if(last?.connected===false&&doc.body?.dataset.drivingSafety==='active')notify('disconnect',previous.vehicleId||'');
   },2200);
  }
 });
 root.addEventListener('tabloh-active-vehicle',event=>{
  if(last?.vehicleId&&event.detail?.vehicleId===last.vehicleId)return;
  clear();last=null;scanBaseline=null;
 });
 root.addEventListener('tabloh-obd-scan-complete',event=>{
  const scan=event.detail;
  if(doc.hidden||last?.connected!==true||scan?.vehicleId!==last.vehicleId)return;
  const previous=scanBaseline;
  const previousCodes=Array.isArray(previous?.codes)?previous.codes:[];
  const result=scanTransition(previous,scan);
  scanBaseline=result.baseline;
  if(!result.notice)return;
  // The log records what triggered the notice, not just that it happened.
  const added=result.notice==='new-codes'&&Array.isArray(scan.storedDtc)?scan.storedDtc.filter(code=>!previousCodes.includes(code)):[];
  notify(result.notice,scan.vehicleId,added,audibleScanTransition(previous,result));
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){clear();last=null;scanBaseline=null}});
 root.addEventListener('pagehide',clear,{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
