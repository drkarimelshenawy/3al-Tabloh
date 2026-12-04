/* Shared standalone driving surface; mode belongs to this document, not Garage. */
(function(root){'use strict';
 const cache={};
 root.TablohDriveNative={plugin(name){
  if(!['TablohTrip','TablohDrive','TablohNavigation','Geolocation','TablohObdWifi','TablohObdSerial','TablohObdBle'].includes(name))return null;
  const cap=root.Capacitor;
  if(!cap?.isNativePlatform?.())return null;
  return cap.Plugins?.[name]||(cap.isPluginAvailable?.(name)&&typeof cap.registerPlugin==='function'?(cache[name]||(cache[name]=cap.registerPlugin(name))):null);
 }};
 function ready(){
  document.documentElement.removeAttribute('data-cockpit-entry');
  document.getElementById('cockpit').hidden=false;
  document.getElementById('cockpitEntry').remove();
 }
 root.addEventListener('load',()=>{
  const status=document.getElementById('cockpitEntryStatus');
  if(status)status.textContent=document.documentElement.lang==='en'?'Driving view could not open. Go back and try again.':'تعذر فتح واجهة القيادة. ارجع للتطبيق وحاول تاني.';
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
  document.body.dataset.runtime=mode;
  document.getElementById('cockpitEntryStatus').textContent=say('جارٍ تجهيز واجهة القيادة…','Preparing driving view…');
  document.addEventListener('tabloh-cockpit-ready',ready,{once:true});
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
  document.addEventListener('tabloh-cockpit-ready',()=>{active=true;chrome(true)},{once:true});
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
  const exit=document.createElement('button');exit.textContent=say('فتح التطبيق','Open app');exit.onclick=()=>location.assign('../index.html#/home');bar.append(exit);
  if(mode==='drive'){exit.textContent=say('خروج من وضع القيادة','Exit Drive Mode');exit.onclick=()=>{if(root.confirm(say('إنهاء وضع القيادة؟','Exit Drive Mode?')))location.replace('../index.html#/home')};}
  document.body.prepend(bar);
  dashboard.querySelectorAll(':scope>details').forEach(panel=>{
   const close=document.createElement('button');close.type='button';close.className='runtime-close';close.textContent=say('إغلاق','Close');
   close.onclick=()=>{panel.open=false};panel.prepend(close);
   panel.addEventListener('toggle',()=>{if(panel.open)dashboard.querySelectorAll(':scope>details').forEach(other=>{if(other!==panel)other.open=false})});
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
  root.addEventListener('popstate',()=>{if(mode==='drive')location.replace('../index.html#/home')});
 });
})(globalThis);
