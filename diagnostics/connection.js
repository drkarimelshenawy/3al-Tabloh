/* OBD inspection is a view in this document, never a cockpit navigation. */
(function(root){
 'use strict';
 const overview=document.getElementById('smart-obd');
 const views=[
  {hash:'#connection',view:document.getElementById('obd-connection-view'),title:document.getElementById('obd-connection-title'),open:document.getElementById('obd-open-connection'),back:document.getElementById('obd-back-overview')},
  {hash:'#obd-settings',view:document.getElementById('obd-settings-view'),title:document.getElementById('obd-settings-title'),open:document.getElementById('obd-open-settings'),back:document.getElementById('obd-settings-back')},
  {hash:'#obd-alerts',view:document.getElementById('obd-alerts-view'),title:document.getElementById('obd-alerts-title'),open:document.getElementById('obd-open-alerts'),back:document.getElementById('obd-alerts-back')},
  {hash:'#obd-history',view:document.getElementById('obd-history-view'),title:document.getElementById('obd-history-title'),open:document.getElementById('obd-open-history'),back:document.getElementById('obd-history-back')}
 ].filter(entry=>entry.view&&entry.open);
 if(!overview||!views.length)return;
 const initialScan=document.getElementById('obd-scan-state');
 if(initialScan&&document.documentElement.lang==='en')initialScan.textContent='Not scanned';
 let showing=null,overviewScroll=0,lastOpen=null;
 function localize(){
  const en=document.documentElement.lang==='en';
  for(const {view} of views)for(const label of view.querySelectorAll('[data-ar][data-en]'))label.textContent=label.dataset[en?'en':'ar'];
 }
 function target(){return views.find(entry=>entry.hash===location.hash)||null}
 function sync(){
  const next=target();
  if((next?.hash||'')===(showing?.hash||'')&&overview.hidden===Boolean(next))return;
  if(next&&!showing)overviewScroll=root.scrollY;
  // Leaving the OBD area closes the session; moving between its views does not.
  if(showing&&!next)root.dispatchEvent(new Event('tabloh-obd-view-leave'));
  showing=next;
  for(const entry of views)entry.view.hidden=entry!==next;
  overview.hidden=Boolean(next);
  if(next){root.scrollTo(0,0);next.title?.focus({preventScroll:true})}
  else{root.scrollTo(0,overviewScroll);(lastOpen||views[0].open).focus({preventScroll:true})}
 }
 function openView(entry,event){
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  lastOpen=entry.open;
  if(location.hash!==entry.hash)history.pushState({tablohObdView:entry.hash},'',entry.hash);
  sync();
 }
 function goBack(entry,event){
  event.preventDefault();
  if(history.state?.tablohObdView===entry.hash)history.back();
  else{history.replaceState(null,'','#overview');sync()}
 }
 for(const entry of views){
  entry.open.addEventListener('click',event=>openView(entry,event));
  entry.back?.addEventListener('click',event=>goBack(entry,event));
 }
 root.addEventListener('hashchange',sync);
 root.addEventListener('popstate',sync);
 root.addEventListener('storage',localize);
 document.addEventListener('DOMContentLoaded',()=>{localize();sync()});
})(globalThis);
