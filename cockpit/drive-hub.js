/* 3al-Tabloh Drive Mode Hub: accessible shortcuts into pre-existing modules.
 * No synthetic sensor readings, permissions or background polling.
 */
(function(root){
'use strict';
const PANELS=Object.freeze({
 navigation:'navigationPanel',apps:'driveAppsPanel',media:'localMediaPanel',obd:'obdWifi',gps:'gpsPanel',design:'driveStudio',legacyDesign:'config',launcher:'driveLauncherPanel'
});
function init(){
 const doc=root.document;
 const hub=doc?.getElementById('driveHub');
 if(!hub||doc.body.dataset.runtime)return;
 const en=doc.documentElement.lang==='en';
 const say=(ar,english)=>en?english:ar;
 const icons=root.TablohGarajProUI?.semanticIcon;
 if(icons)hub.querySelectorAll('[data-drive-icon]').forEach(element=>{
  element.innerHTML=icons(element.dataset.driveIcon);
 });
 const open=id=>{
  const panel=doc.getElementById(PANELS[id]);
  if(!panel)return;
  panel.open=true;
  panel.scrollIntoView({behavior:'auto',block:'start'});
  const focus=panel.querySelector('button:not([disabled]),input:not([disabled]),select:not([disabled])');
  focus?.focus({preventScroll:true});
 };
 hub.querySelectorAll('[data-drive-panel]').forEach(button=>{
  button.addEventListener('click',()=>open(button.dataset.drivePanel));
 });
 const pairs=[
  {source:'gpsStatus',target:'driveGpsState',fallback:say('غير نشط','Inactive')},
  {source:'obdStatus',target:'driveObdState',fallback:say('غير متصل','Not connected')}
 ];
 for(const item of pairs){
  const source=doc.getElementById(item.source),target=doc.getElementById(item.target);
  if(!target)continue;
  const update=()=>{
   const value=source?.textContent?.trim();
   target.textContent=value?value.slice(0,100):item.fallback;
  };
  update();
  if(source&&typeof root.MutationObserver==='function'){
   const observer=new root.MutationObserver(update);
   observer.observe(source,{childList:true,subtree:true,characterData:true});
   root.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  }
 }
 const time=doc.getElementById('time'),headerTime=doc.getElementById('driveHubTime');
 if(time&&headerTime){
  const sync=()=>{headerTime.textContent=time.textContent||'--:--'};
  sync();
  if(typeof root.MutationObserver==='function'){
   const observer=new root.MutationObserver(sync);
   observer.observe(time,{childList:true,subtree:true,characterData:true});
   root.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  }
 }
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
