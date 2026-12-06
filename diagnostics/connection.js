/* OBD inspection is a view in this document, never a cockpit navigation. */
(function(root){
 'use strict';
 const overview=document.getElementById('smart-obd'),view=document.getElementById('obd-connection-view');
 if(!overview||!view)return;
 const open=document.getElementById('obd-open-connection'),back=document.getElementById('obd-back-overview');
 const title=document.getElementById('obd-connection-title');
 const initialScan=document.getElementById('obd-scan-state');
 if(initialScan&&document.documentElement.lang==='en')initialScan.textContent='Not scanned';
 let showing=false,overviewScroll=0;
 function localize(){
  const en=document.documentElement.lang==='en';
  for(const label of view.querySelectorAll('[data-ar][data-en]'))label.textContent=label.dataset[en?'en':'ar'];
 }
 function sync(){
  const next=location.hash==='#connection';
  if(next===showing&&view.hidden===!next)return;
  if(next)overviewScroll=root.scrollY;
  if(showing&&!next)root.dispatchEvent(new Event('tabloh-obd-view-leave'));
  showing=next;overview.hidden=next;view.hidden=!next;
  if(next){root.scrollTo(0,0);title.focus({preventScroll:true})}
  else{root.scrollTo(0,overviewScroll);open.focus({preventScroll:true})}
 }
 open.addEventListener('click',event=>{
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(location.hash!=='#connection')history.pushState({tablohObdConnection:true},'','#connection');
  sync();
 });
 back.addEventListener('click',event=>{
  event.preventDefault();
  if(history.state?.tablohObdConnection===true)history.back();
  else{history.replaceState(null,'','#overview');sync()}
 });
 root.addEventListener('hashchange',sync);
 root.addEventListener('popstate',sync);
 root.addEventListener('storage',localize);
 document.addEventListener('DOMContentLoaded',()=>{localize();sync()});
})(globalThis);
