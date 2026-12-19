/* Shared standalone driving surface; mode belongs to this document, not Garage. */
(function(root){'use strict';
 const cache={};
 root.TablohDriveNative={plugin(name){
  if(!['TablohTrip','TablohDrive','TablohNavigation','TablohOfflineTrip','TablohWidgets','Geolocation','TablohObdWifi','TablohObdSerial','TablohObdBle'].includes(name))return null;
  const cap=root.Capacitor;
  if(!cap?.isNativePlatform?.())return null;
  return cap.Plugins?.[name]||(cap.isPluginAvailable?.(name)&&typeof cap.registerPlugin==='function'?(cache[name]||(cache[name]=cap.registerPlugin(name))):null);
 }};
 let revealPending=false;
 function allowed(mode){return root.TablohManagement?.allowed(mode)!==false}
 function blocked(mode){
  const en=document.documentElement.lang==='en';
  const entry=document.getElementById('cockpitEntry');
  const status=document.getElementById('cockpitEntryStatus');
  const message=root.TablohManagement?.status(mode)==='hidden'?
   (en?'This shortcut is no longer available.':'الاختصار ده مش متاح حاليًا.'):
   (en?'This mode is temporarily unavailable.':'الوضع ده متوقف مؤقتًا.');
  document.documentElement.dataset.driveEntry='recovery';
  document.documentElement.dataset.managedCockpitBlocked='true';
  document.documentElement.dataset.cockpitEntry='blocked';
  document.dispatchEvent(new Event('tabloh-cockpit-blocked'));
  if(status)status.textContent=message;
  document.querySelector('.runtime-bar')?.remove();
  const dashboard=document.getElementById('cockpit');if(dashboard){dashboard.hidden=true;dashboard.inert=true}
  if(mode==='autohome'&&entry){
   const plugin=root.TablohDriveNative.plugin('TablohDrive');
   if(plugin?.openHomeSettings){
    const switcher=document.createElement('button');switcher.type='button';
    switcher.textContent=en?'Android home settings':'إعدادات الشاشة الرئيسية لأندرويد';
    switcher.onclick=()=>void plugin.openHomeSettings().catch(()=>{});
    entry.append(switcher);
   }
  }
 }
 async function ready(mode){
  if(revealPending)return;revealPending=true;
  if(mode&&!root.TablohManagement?.get()&&root.TablohManagement?.refresh){
   // Allow a short first-launch lookup without making offline navigation depend on a server.
   await Promise.race([root.TablohManagement.refresh(),new Promise(resolve=>setTimeout(resolve,400))]);
  }
  if(mode&&!allowed(mode)){blocked(mode);return}
  document.documentElement.removeAttribute('data-cockpit-entry');
  document.getElementById('cockpit').hidden=false;
  document.getElementById('cockpitEntry').remove();
  document.dispatchEvent(new Event('tabloh-cockpit-visible'));
 }
 root.addEventListener('load',()=>{
  const status=document.getElementById('cockpitEntryStatus');
  if(status&&!revealPending&&!document.documentElement.dataset.managedCockpitBlocked)status.textContent=document.documentElement.lang==='en'?'Driving view could not open. Go back and try again.':'تعذر فتح واجهة القيادة. ارجع للتطبيق وحاول تاني.';
 });
 document.addEventListener('DOMContentLoaded',()=>{
  const params=new URLSearchParams(location.search),mode=params.get('mode');
  const driving=['drive','autohome'].includes(mode);
  // The no-mode preview keeps its own presentation; the real modes never mount it.
  for(const template of document.querySelectorAll('template[data-cockpit-preview]')){
   if(driving)template.remove();else template.replaceWith(template.content);
  }
  if(!driving){ready();return}
  let en=false;try{en=localStorage.getItem('3at-lang')==='en'}catch{}
  const say=(ar,enText)=>en?enText:ar;
  document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';
  if(!allowed(mode)){blocked(mode);return}
  document.body.dataset.runtime=mode;
  document.getElementById('cockpitEntryStatus').textContent=say('جارٍ تجهيز واجهة القيادة…','Preparing driving view…');
  document.addEventListener('tabloh-cockpit-ready',()=>void ready(mode),{once:true});
  // Launcher personalization is display-only: never changes Android package/HOME identity.
  const PREF_KEY='3al-tabloh:autohome:display:v1';
  const getPrefs=()=>{try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}');return p&&typeof p==='object'?p:{}}catch{return {}}};
  const displayTitle=()=>{
   if(mode!=='autohome')return 'DRIVE MODE';
   const p=getPrefs(),v=String(p.title||'AutoHome');
   if(v==='custom')return String(p.custom||'AutoHome').trim().slice(0,28)||'AutoHome';
   if(v==='auto')return en?'3al-Tabloh':'عَ التابلوه';
   return ['3al-Tabloh','عَ التابلوه','AutoHome'].includes(v)?v:'AutoHome';
  };
  function writePrefs(patch){
   const next={...getPrefs(),...patch};
   try{localStorage.setItem(PREF_KEY,JSON.stringify(next))}catch{}
   root.dispatchEvent(new Event('tabloh-autohome-prefs'));
  }
  root.TablohAutoHomePrefs={read:getPrefs,write:writePrefs,title:displayTitle};
  // Native system bars remain available through system gestures and a user-visible setting.
  let visible=true, frame=0,active=false;
  function chrome(driving){
   const native=root.TablohDriveNative.plugin('TablohDrive');
   if(native?.setChrome)void native.setChrome({driving,immersive:driving&&getPrefs().showAndroidBars!==true}).catch(()=>{});
  }
  function refreshChrome(){
   if(!active || !visible || document.hidden || frame)return;
   frame=root.requestAnimationFrame(()=>{frame=0;if(visible)chrome(true)});
  }
  document.addEventListener('tabloh-cockpit-visible',()=>{active=true;chrome(true)},{once:true});
  root.addEventListener('tabloh-autohome-prefs',()=>{
   if(visible){chrome(true);document.querySelector('.runtime-bar>strong')?.replaceChildren(document.createTextNode(displayTitle()))}
  });
  root.addEventListener('pageshow',()=>{visible=true;refreshChrome()});
  root.addEventListener('resize',refreshChrome);
  root.addEventListener('focus',refreshChrome);
  document.addEventListener('visibilitychange',refreshChrome);
  root.addEventListener('pagehide',()=>{visible=false;if(frame)root.cancelAnimationFrame(frame);frame=0;chrome(false)});

  const title=mode==='autohome'?'3al-Tabloh AutoHome':'3al-Tabloh Drive Mode';
  document.title=title;
  const dashboard=document.getElementById('cockpit');
  const bar=document.createElement('header');bar.className='runtime-bar';
  const label=document.createElement('strong');label.textContent=displayTitle();bar.append(label);
  const leaveCockpit=replace=>{
   root.dispatchEvent(new Event('tabloh-cockpit-leaving'));
   const home='../index.html#/home';
   if(replace)location.replace(home);else location.assign(home);
  };
  const exit=document.createElement('button');exit.textContent=say('فتح التطبيق','Open app');exit.onclick=()=>leaveCockpit(false);bar.append(exit);
  if(mode==='drive'){exit.textContent=say('خروج من وضع القيادة','Exit Drive Mode');exit.onclick=()=>{if(root.confirm(say('إنهاء وضع القيادة؟','Exit Drive Mode?')))leaveCockpit(true)};}
  document.body.prepend(bar);
  const panels=[...dashboard.querySelectorAll(':scope>details')];
  let activePanel=null, pendingTrigger=null, triggerTime=0;
  const openers=new WeakMap(), closeButtons=new WeakMap();
  const headings=new WeakMap(), opened=new Map();
  const visibleControl=node=>node?.isConnected && !node.disabled && node.getClientRects().length>0 && !node.closest('[inert]');
  // Capture the actual trigger before card/rail handlers open a panel programmatically.
  document.addEventListener('click',event=>{
   const button=event.target.closest?.('button,a,[role="button"],summary,.nav-compass[tabindex]');
   if(!button||button.closest('dialog'))return;
   const from=panels.find(panel=>panel.contains(button));
   if(from&&!button.dataset.autoAction)return;
   pendingTrigger=from?openers.get(from):button;
   triggerTime=Date.now();
  },true);
  for(const panel of panels){
   const summary=panel.querySelector(':scope>summary');
   if(!summary)continue;
   panel.classList.add('runtime-menu');
   const header=document.createElement('header');header.className='runtime-menu-header';
   const heading=document.createElement('h2');heading.id=panel.id+'RuntimeTitle';
   const label=summary.querySelector('span[data-ar]')||summary;
   const currentLabel=()=>((en?label.dataset.en:label.dataset.ar)||label.textContent||'').trim();
   heading.textContent=currentLabel();panel.setAttribute('aria-labelledby',heading.id);
   const close=document.createElement('button');close.type='button';close.className='runtime-close';
   close.textContent=say('إغلاق','Close');close.onclick=()=>{panel.open=false};
   header.append(heading,close);summary.after(header);closeButtons.set(panel,close);
   headings.set(panel,()=>{heading.textContent=currentLabel()});
  }
  const panelsChanged=new MutationObserver(records=>{
   // A menu switch can close one panel and open the next in the same event.
   // Process the whole batch before restoring focus to avoid moving it twice.
   let next=null;
   for(const {target:panel} of records){
    if(panel.open&&!opened.get(panel))next=panel;
    opened.set(panel,panel.open);
   }
   if(next){
    const previous=activePanel;
    const opener=(Date.now()-triggerTime<1200?pendingTrigger:null) || openers.get(previous) || document.activeElement;
    pendingTrigger=null;triggerTime=0;
    if(opener&&!next.contains(opener)&&opener!==document.body)openers.set(next,opener);
    activePanel=next;headings.get(next)?.();
    panels.forEach(other=>{if(other!==next&&other.open)other.open=false});
    if(!next.classList.contains('tabloh-map-expanded')&&!next.contains(document.activeElement)){
     next.scrollTop=0;closeButtons.get(next)?.focus({preventScroll:true});
    }
   }else if(activePanel&&!activePanel.open){
    const former=activePanel;activePanel=null;
    const opener=openers.get(former);openers.delete(former);
    // A specialized map close may already have restored focus to its explicit trigger.
    const focused=document.activeElement;
    if(visibleControl(opener)&&!panels.some(other=>other.open)&&!document.querySelector('dialog[open]')&&
       (!visibleControl(focused)||focused===document.body||former.contains(focused)))opener.focus({preventScroll:true});
   }
  });
  for(const panel of panels){
   opened.set(panel,panel.open);
   panelsChanged.observe(panel,{attributes:true,attributeFilter:['open']});
  }
  document.addEventListener('keydown',event=>{
   if(event.defaultPrevented||!activePanel?.open||activePanel.classList.contains('tabloh-map-expanded')||document.querySelector('dialog[open]'))return;
   if(event.key==='Escape'){
    event.preventDefault();activePanel.open=false;
   }else if(event.key==='Tab'){
    const controls=[...activePanel.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]')].filter(node=>visibleControl(node)&&node.tabIndex>=0);
    if(!controls.length)return;
    const first=controls[0],last=controls.at(-1),current=document.activeElement;
    if(!activePanel.contains(current)||(!event.shiftKey&&current===last)||(event.shiftKey&&current===first)){
     event.preventDefault();(event.shiftKey?last:(closeButtons.get(activePanel)||first)).focus();
    }
   }
  });
  // The app's AutoHome configuration link opens the real HOME preferences panel;
  // it never silently changes Android's default launcher.
  if(mode==='autohome'&&params.get('panel')==='launcher'){
   root.requestAnimationFrame?.(()=>{
    const options=document.getElementById('driveLauncherPanel');
    if(options){options.open=true;options.querySelector('[data-drive-refresh]')?.click();}
   });
  }
  const requestedPanel=params.get('panel');
  const panelIds={obd:'obdWifi',gps:'gpsPanel',navigation:'navigationPanel',trips:'tripTrackingPanel'};
  if(panelIds[requestedPanel])root.requestAnimationFrame(()=>{const p=document.getElementById(panelIds[requestedPanel]);if(p){p.open=true;p.scrollIntoView({block:'start'})}});
  root.addEventListener('popstate',()=>{
   if(mode==='drive'&&!root.TablohCockpitStandby?.isReturning()&&!root.TablohCockpitBack?.handle())leaveCockpit(true);
  });
 });
})(globalThis);
