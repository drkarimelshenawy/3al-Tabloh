/* AutoHome demand gates. Drive Mode retains its normal startup order. */
(function(root){
'use strict';
const doc=root.document;
if(!doc)return;
function mountOnDemand({panel,events=[],visibleCard,watchAttributes=[],start}){
 if(!panel)return;
 const lifetime=new AbortController(),options={signal:lifetime.signal};
 let started=false,painted=doc.documentElement.getAttribute('data-cockpit-entry')===null,observer;
 function stop(){lifetime.abort();observer?.disconnect();}
 function boot(){
  if(started||doc.documentElement.hasAttribute('data-managed-cockpit-blocked'))return false;
  started=true;observer?.disconnect();
  try{
   if(start()===false){panel.open=true;return false}
   stop();return true;
  }
  catch{
   const notice=doc.createElement('p');notice.setAttribute('role','status');
   notice.textContent=doc.documentElement.lang==='en'
    ?'This feature could not open. Return to AutoHome and try again.'
    :'تعذّر فتح الميزة. ارجع إلى AutoHome وحاول تاني.';
   panel.append(notice);panel.open=true;return false;
  }
 }
 function inspect(){
  if(panel.open||(painted&&!doc.hidden&&visibleCard?.()))boot();
 }
 panel.addEventListener('toggle',inspect,options);
 doc.addEventListener('tabloh-cockpit-visible',()=>{painted=true;inspect()},options);
 root.addEventListener('pageshow',inspect,options);
 if(visibleCard){
  doc.addEventListener('visibilitychange',inspect,options);
  root.addEventListener('resize',inspect,options);
  observer=new MutationObserver(inspect);
  const stage=doc.getElementById('cockpit');
  if(stage)observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:watchAttributes});
  observer.observe(doc.body,{attributes:true,attributeFilter:watchAttributes});
 }
 for(const name of events)doc.addEventListener(name,event=>{
  // Consume only the first user action so the new controller handles it once.
  event.stopImmediatePropagation();
  if(boot())doc.dispatchEvent(new CustomEvent(name,{detail:event.detail}));
 },{...options,capture:true});
 doc.addEventListener('tabloh-cockpit-blocked',stop,options);
 root.addEventListener('tabloh-cockpit-leaving',stop,options);
 // A page can return from bfcache, so do not remove an unstarted gate then.
 root.addEventListener('pagehide',event=>{if(!event.persisted)stop()},options);
 inspect();
}
root.TablohSurfaceStartup=Object.freeze({mountOnDemand});
})(globalThis);
