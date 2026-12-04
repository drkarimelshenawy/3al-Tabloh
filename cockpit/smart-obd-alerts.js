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
 if(typeof module==='object'&&module.exports){module.exports={nextNotice};return}
 const doc=root.document;if(!doc)return;
 let last=null,lastByType=new Map(),timer=null,disconnect=null,mailbox=null;
 function clear(){clearTimeout(timer);clearTimeout(disconnect);timer=disconnect=null;if(mailbox){mailbox.textContent='';mailbox.hidden=true}}
 function notify(type){
  if(doc.hidden||!mailbox)return;
  const now=Date.now(),key=(last?.vehicleId||'')+':'+type;
  if(lastByType.has(key)&&now-lastByType.get(key)<90000)return;
  if(lastByType.size>=24)lastByType.delete(lastByType.keys().next().value);
  lastByType.set(key,now);const en=doc.documentElement.lang==='en';
  mailbox.textContent={
   disconnect:en?'OBD disconnected':'محول OBD اتفصل',
   mil:en?'Check-engine light · review when parked':'لمبة الأعطال مضاءة · راجع الفحص لما تقف',
   'new-codes':en?'New stored findings · review when parked':'نتائج أعطال جديدة · راجع الفحص لما تقف'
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
  const type=nextNotice(last,current,driving);
  last=current;
  if(current.connected){clearTimeout(disconnect);disconnect=null;}
  if(type==='disconnect'){clearTimeout(disconnect);disconnect=setTimeout(()=>{if(last?.connected===false)notify(type)},2200)}
  else if(type)notify(type);
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){clear();last=null}});
 root.addEventListener('pagehide',clear,{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
