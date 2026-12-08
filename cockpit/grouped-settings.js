/* Keep the real settings controls and their listeners; group by what the driver is trying to do. */
(function(root){
'use strict';
const doc=root.document;
if(!doc)return;
function init(){
 const panel=doc.getElementById('driveLauncherPanel'),inner=panel?.querySelector('.config-inside');
 if(!inner||panel.dataset.groupedSettings==='true'||!doc.body?.dataset.runtime)return;
 panel.dataset.groupedSettings='true';
 const en=doc.documentElement.lang==='en',t=(a,b)=>en?b:a;
 const manual=inner.querySelector('[data-drive-open]')?.closest('.settings-actions');
 const area=doc.createElement('div');area.className='cockpit-settings-groups';
 inner.prepend(area);
 const section=(ar,label)=>{
  const node=doc.createElement('section'),head=doc.createElement('h3'),buttons=doc.createElement('div');
  node.className='cockpit-settings-group';head.textContent=t(ar,label);buttons.className='cockpit-settings-controls';
  node.append(head,buttons);area.append(node);return {node,buttons};
 };
 const visual=section('الشكل والكروت','Appearance and cards');
 const media=section('الصوت والتحكم','Audio and controls');
 const connect=section('الاتصال والأذونات','Connections and permissions');
 const help=section('الجولة والمساعدة','Setup guide and help');
 const routes=[
  [media,'تشغيل ملف صوتي','Play an audio file','localMediaPanel'],
  [connect,'اتصال OBD','OBD connection','obdWifi'],
  [connect,'الموقع والملاحة','Location and navigation','navigationPanel']
 ];
 for(const [group,ar,label,id] of routes){
  const dest=doc.getElementById(id);if(!dest)continue;
  const b=doc.createElement('button');b.type='button';b.dataset.settingsDestination=id;b.textContent=t(ar,label);
  b.addEventListener('click',()=>{
   if(doc.body.dataset.drivingSafety==='active')return;
   panel.open=false;
   dest.open=true;
  });
  group.buttons.append(b);
 }
 const move=(host,selector)=>{
  for(const el of panel.querySelectorAll(selector))if(el.parentElement!==host)host.append(el);
 };
 let queued=false;
 const sort=()=>{
  queued=false;
  move(visual.buttons,'.autohome-card-config,.standby-config,[data-auto-action="design"],.approved-favorite-arc-settings,[data-favorite-arc-setting]');
  if(manual&&manual.parentElement!==connect.buttons)connect.buttons.append(manual);
  move(connect.buttons,'[data-drive-pin-shortcut],[data-drive-status],[data-drive-setup-details]');
  move(help.buttons,'.cockpit-guide-replay,[data-auto-action="trips"]');
  for(const g of [visual,media,connect,help])g.node.hidden=!g.buttons.childElementCount;
 };
 const request=()=>{if(!queued){queued=true;queueMicrotask(sort);}};
 const observer=new MutationObserver(request);observer.observe(panel,{childList:true,subtree:true});
 sort();
}
doc.addEventListener('tabloh-cockpit-ready',init,{once:true});
if(doc.readyState!=='loading'&&doc.body?.dataset.runtime)init();
})(globalThis);
