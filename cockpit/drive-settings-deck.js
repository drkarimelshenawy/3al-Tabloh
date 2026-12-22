/* Settings deck: one entry point per runtime, reusing the original controls and handlers. */
(function(root){
'use strict';
const d=root.document;if(!d)return;
function init(){
 const mode=d.body?.dataset.runtime, panel=d.getElementById('driveLauncherPanel'),inner=panel?.querySelector(':scope > .config-inside');
 if(!inner||!['drive','autohome'].includes(mode)||panel.dataset.settingsDeck)return;
 panel.dataset.settingsDeck=mode;
 const drive=mode==='drive',en=d.documentElement.lang==='en',t=(ar,label)=>en?label:ar;
 const el=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;if(tag==='button')n.type='button';return n};
 const title=drive?t('إعدادات Drive Mode','Drive Mode settings'):t('إعدادات AutoHome','AutoHome settings');
 const summary=panel.querySelector(':scope > summary > span[data-ar]');
 if(summary){summary.dataset.ar=drive?'إعدادات Drive Mode':'إعدادات AutoHome';summary.dataset.en=drive?'Drive Mode settings':'AutoHome settings';summary.textContent=title}
 const heading=panel.querySelector(':scope > .runtime-menu-header h2');
 if(heading)heading.textContent=title;
 const close=panel.querySelector(':scope > .runtime-menu-header .runtime-close');
 if(close){close.textContent='×';close.setAttribute('aria-label',t('إغلاق الإعدادات','Close settings'))}
 const dockTitle=t('الإعدادات','Settings');
 for(const b of d.querySelectorAll('[data-auto-action="settings"]')){
  b.setAttribute('aria-label',dockTitle);b.title=dockTitle;
 }
 for(const p of inner.querySelectorAll(':scope > p[data-ar]'))p.hidden=true;
 const shell=el('div','settings-deck-shell'),rail=el('nav','settings-deck-rail'),content=el('div','settings-deck-content');
 rail.setAttribute('aria-label',t('أقسام الإعدادات','Settings categories'));
 shell.append(rail,content);inner.prepend(shell);
 const svgPath={
  vehicle:'M3 17v-5l3-7h12l3 7v5H3Zm0-6h18M6 14h2m8 0h2M5 17v2m14-2v2',
  visual:'M4 5h16v14H4zM4 9h16M9 9v10', map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  media:'M9 18V5l11-2v13M9 8l11-2M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0Zm11-2a3 2 0 1 1-6 0 3 2 0 0 1 6 0Z',
  speed:'M4 18a8 8 0 1 1 16 0H4Zm8-4 4-4',safety:'m12 3 7 3v5a10 10 0 0 1-7 9 10 10 0 0 1-7-9V6l7-3Zm-3 9 2 2 4-4',
  shortcut:'M5 12h8m-3-3 3 3-3 3M4 4h16v16H4z',standby:'M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11Z',
  hidden:'M3 3l18 18M11 5l1-.1c4 0 7 3 9 7.1l-2 3M7 7c-2 1-3 3-4 5 2 4 5 7 9 7 1 0 3-.4 4-1',
  theme:'M12 3C7 3 3 7 3 12a8 8 0 0 0 8 8h1a2 2 0 0 0 0-4c-1 0-2-1-2-2s1-2 2-2h5a3 3 0 0 0 3-3c0-4-4-6-8-6zM7 9h.1m4-3h.1m4 1h.1',
  home:'m3 11 9-7 9 7m-2-1v10H5V10m5 10v-6h4v6'
 };
 function icon(key){
  const ns='http://www.w3.org/2000/svg',s=d.createElementNS(ns,'svg'),p=d.createElementNS(ns,'path');
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');p.setAttribute('d',svgPath[key]);s.append(p);return s;
 }
 const specs=drive?[
  ['visual','المظهر والتصميم','Appearance and design'],['vehicle','المركبة والجراج','Vehicle and Garage'],
  ['map','الخريطة والتوجيه','Map and guidance'],
  ['media','الميديا','Media'],['speed','السرعة والاتصال','Speed and connections'],
  ['performance','الأداء','Performance'],['safety','سلامة القيادة','Driving safety'],['shortcut','الاختصار والجولة','Shortcut and setup guide'],['theme','أدوات التصميم السابقة','Legacy design tools']
 ]:[
  ['visual','المظهر والتصميم','Appearance and design'],['vehicle','المركبة والجراج','Vehicle and Garage'],['theme','أدوات التصميم السابقة','Legacy design tools'],['standby','شاشة الاستعداد','Standby screen'],
  ['media','الميديا','Media'],['hidden','التطبيقات المخفية','Hidden apps'],
  ['home','الواجهة الرئيسية','Home screen'],['performance','الأداء','Performance'],['safety','سلامة القيادة','Driving safety'],['shortcut','الاختصار والجولة','Shortcut and setup guide']
 ];
 const descriptions={
  visual:['الثيم والتوزيع والبطاقات والعدادات','Themes, layout, cards and gauges'],
  vehicle:['اختيار المركبة وبيانات الجراج','Vehicle selection and garage'],
  map:['البحث والخرائط وإرشادات الطريق','Search, maps and route guidance'],
  media:['المشغّل ومصادر الصوت','Player and audio sources'],
  speed:['GPS وOBD وتسجيل الرحلة','GPS, OBD and trip recording'],
  performance:['جودة المؤثرات وتقليل الحركة','Effects quality and reduced motion'],
  safety:['التحكم الآمن أثناء الحركة','Safe controls while moving'],
  shortcut:['الاختصارات ودليل الاستخدام','Shortcuts and setup guide'],
  theme:['خيارات المظهر والعدادات المتقدمة','Advanced appearance and gauges'],
  standby:['الساعة ومحتوى شاشة الانتظار','Clock and standby content'],
  hidden:['إدارة ظهور التطبيقات','Manage app visibility'],
  home:['تعيين اللانشر وأذونات التشغيل','Launcher and startup permissions']
 };
 const sections=new Map();let selected=specs[0][0],inside=false,external=null,entry=null;
 for(const [name,ar,enLabel] of specs){
  const label=t(ar,enLabel),item=el('button','settings-deck-item'),text=el('span','settings-deck-copy');
  text.append(el('strong','',label),el('small','',t(...descriptions[name])));
  item.dataset.settingsSection=name;item.setAttribute('aria-controls','cockpit-settings-'+mode+'-'+name);
  item.append(icon(name),text,el('span','settings-deck-arrow'));
  const part=el('section','settings-deck-part');part.id='cockpit-settings-'+mode+'-'+name;part.setAttribute('aria-labelledby',part.id+'-title');
  const header=el('header','settings-deck-sectionhead'),back=el('button','settings-deck-subback',t('الأقسام','Categories'));
  const subTitle=el('h3','',label);subTitle.id=part.id+'-title';subTitle.tabIndex=-1;
  const body=el('div','settings-deck-rows');header.append(back,subTitle);part.append(header,body);content.append(part);rail.append(item);
  if(name==='theme')body.append(el('p','settings-deck-empty',t('مفيش ثيمات متاحة دلوقتي.','No themes available yet.')));
  sections.set(name,{item,part,body,subTitle});
  item.onclick=()=>select(name,true,true);back.onclick=()=>index(true);
 }
 function select(name,explicit,focus){
  if(!sections.has(name))return false;
  selected=name;inside=explicit;
  shell.dataset.sectionOpen=String(inside);
  for(const [id,{item,part}] of sections){
   part.hidden=id!==name;
   if(id===name)item.setAttribute('aria-current','true');else item.removeAttribute('aria-current');
  }
  if(focus){panel.scrollTop=0;content.scrollTop=0;sections.get(name).subTitle.focus({preventScroll:true})}
  return true;
 }
 function index(focus){
  const previous=sections.get(selected)?.item;
  select(specs[0][0],false,false);
  if(focus){panel.scrollTop=0;previous?.focus({preventScroll:true})}
 }
 const safe=()=>d.body.dataset.drivingSafety!=='active';
 const otherDetails=()=>[...d.querySelectorAll('#cockpit > details.runtime-menu[open],.automotive > details.runtime-menu[open]')].filter(n=>n!==panel);
 function restoreExternal(){
  if(!external||external.open)return;
  external=null;
  if(d.querySelector('dialog[open]')||otherDetails().length)return;
  panel.open=true;select(selected,inside,true);
 }
 const tracked=new WeakSet();
 function openExternal(id){
  const dest=d.getElementById(id);if(!dest||!safe())return;
  external=dest;
  panel.open=false;dest.open=true;
  if(!tracked.has(dest)){
   tracked.add(dest);
   dest.addEventListener('toggle',()=>{if(external===dest&&!dest.open)restoreExternal()});
  }
 }
 function back(){
  if(root.TablohLiveDesign?.close())return true;
  if(d.querySelector('dialog[open]'))return false;
  if(external?.open){external.open=false;restoreExternal();return true}
  if(!panel.open||otherDetails().length)return false;
  const nested=panel.querySelector('.settings-deck-rows details[open]');
  if(nested){nested.open=false;nested.querySelector('summary')?.focus({preventScroll:true});return true}
  if(inside){index(true);return true}
  panel.open=false;
  if(entry?.isConnected){const origin=entry;entry=null;origin.focus({preventScroll:true})}
  return true;
 }
 function row(section,ar,label,onClick){
  const host=sections.get(section)?.body;if(!host)return null;
  const b=el('button','settings-deck-row'),name=el('span','',t(ar,label));b.append(name,el('span','settings-deck-arrow'));b.onclick=()=>onClick(b);host.append(b);return b;
 }
 root.TablohLiveDesign?.install({mode,panel,rail,shell,sections,select,index,t,icon,el});
 // Native foundation is a parked-only opt-in. AutoHome and browser builds never see it.
 const cap=root.Capacitor;
 if(drive&&cap?.getPlatform?.()==='android'&&cap.isPluginAvailable?.('DriveNativePreview')){
  const nativeWidgets=root.TablohDriveNativeWidgets?.install(root);
  const options=el('div','settings-deck-original');
  const field=(ar,label,choices)=>{
   const wrap=el('label','settings-deck-labeled',t(ar,label)),selector=el('select');
   for(const [value,a,e] of choices){const opt=el('option','',t(a,e));opt.value=value;selector.append(opt)}
   wrap.append(selector);options.append(wrap);return selector;
  };
  const fullscreen=field('عرض المعاينة','Preview display',[['full','ملء الشاشة','Fullscreen'],['bars','شريط النظام','System bars']]);
  const side=field('تعويض فتحة الكاميرا','Camera cutout offset',[['0','تلقائي','Automatic'],['1','يسار','Left'],['2','يمين','Right']]);
  const width=field('عرض التعويض','Offset width',[['32','32 dp','32 dp'],['16','16 dp','16 dp'],['48','48 dp','48 dp'],['64','64 dp','64 dp'],['96','96 dp','96 dp']]);
  const status=el('p','',t('واجهة Native التجريبية؛ خريطة وملاحة وخدمات مشتركة، والتعديل عند التوقف.','Experimental Native dashboard; shared navigation and services, edit while parked.'));
  status.setAttribute('role','status');options.append(status);
  sections.get('visual').body.append(options);
  const openNativeDashboard=async(trigger)=>{
   if(!safe()){
    status.textContent=t('توقف بأمان أولاً.','Park safely first.');return;
   }
   if(trigger)trigger.disabled=true;
   try{
    const plugin=cap.Plugins?.DriveNativePreview||cap.registerPlugin?.('DriveNativePreview');
    if(!plugin?.open||!nativeWidgets)throw Error('unavailable');
    await nativeWidgets.open(plugin,{themeId:root.TablohAppearanceRuntime?.current('drive')?.appearance?.theme||'',language:en?'en':'ar',immersive:fullscreen.value==='full',cutoutSide:Number(side.value),cutoutDp:Number(width.value)});
   }catch{status.textContent=t('تعذّر فتح المعاينة. الوضع الأصلي ما زال متاحًا.','Preview could not open. Original mode remains available.')}
   finally{if(trigger)trigger.disabled=false}
  };
  root.TablohOpenDriveNative=openNativeDashboard;
  row('visual','فتح Drive Mode Native (تجريبي)','Open Drive Mode Native (experimental)',openNativeDashboard);
 }
 row('vehicle','اختيار المركبة من الجراج','Select Garage vehicle',trigger=>{
  if(!safe()||!(drive?root.TablohCockpitLayout:root.TablohProHomeAppearance)?.canEdit?.())return;
  if(root.TablohServiceWindows?.openGarage(trigger))panel.open=false;
 });
 row('vehicle','الصيانة القادمة','Upcoming maintenance',()=>{if(safe()&&root.TablohServiceWindows?.openMaintenance())panel.open=false});
 row('vehicle','التشخيص وصحة المركبة','Diagnostics and vehicle health',()=>{if(safe()){openExternal('obdWifi');root.TablohServiceWindows?.openObd('live')}});
 if(drive&&root.TablohProLayoutEditor?.open){
  const layoutTool=row('visual','ترتيب كروت القيادة','Arrange Drive Mode cards',trigger=>root.TablohProLayoutEditor.open(trigger));
  if(layoutTool)layoutTool.dataset.appearanceLayoutTool='true';
 }
 row('map','إعدادات الملاحة','Navigation settings',trigger=>{
  d.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings',{detail:{trigger}}));
 });
 const media=row('media','المشغّل الافتراضي','Default player',trigger=>{
  if(!safe())return;
  if(root.TablohUnifiedChrome?.openMusic)void root.TablohUnifiedChrome.openMusic();
  else if(drive&&root.TablohDriveMediaDock?.open)root.TablohDriveMediaDock.open(trigger);
  else d.querySelector('.precision-media-source')?.click();
 });
 const mediaValue=el('small','settings-deck-value');
 media?.insertBefore(mediaValue,media.lastElementChild);
 const updateMedia=()=>{
  let prior='';try{prior=JSON.parse(root.localStorage.getItem('3al-tabloh:smart-media:v1')||'{}').defaultApp||''}catch{}
  mediaValue.textContent=root.TablohUnifiedChrome?.musicLabel?.()||(drive&&root.TablohDriveMediaDock?.currentLabel?.())|| (prior==='com.spotify.music'?'Spotify':prior)||t('تلقائي','Auto');
  mediaValue.dir='auto';
 };
 d.addEventListener('tabloh-drive-media-default-changed',updateMedia);
 d.addEventListener('tabloh-unified-dock-changed',updateMedia);
 const speed=d.querySelector('#gpsPanel > label select');
 if(drive&&speed){
  const wrap=el('label','settings-deck-labeled',t('مصدر السرعة','Speed source')),picker=el('select');
  for(const option of speed.options)picker.append(option.cloneNode(true));
  picker.value=speed.value;
  const syncSpeed=()=>{picker.value=speed.value};
  speed.addEventListener('change',syncSpeed);
  picker.addEventListener('change',()=>{if(!safe()){syncSpeed();return}speed.value=picker.value;speed.dispatchEvent(new Event('change',{bubbles:true}))});
  wrap.append(picker);sections.get('speed').body.append(wrap);
 }
 row('speed','قراءة GPS والأذونات','GPS reading and permissions',()=>openExternal('gpsPanel'));
 row('speed','اتصال OBD','OBD connection',()=>openExternal('obdWifi'));
 if(d.getElementById('tripTrackingPanel'))row('speed','خيارات تسجيل الرحلة','Trip recording options',()=>openExternal('tripTrackingPanel'));
 const managed=node=>node?.parentElement?.closest('.settings-deck-shell');
 function hide(node){if(node){node.classList.add('settings-deck-retired');node.setAttribute('aria-hidden','true')}}
 function move(section,node){
  if(!node||managed(node))return;
  const host=sections.get(section)?.body;
  if(!host){hide(node);return}
  node.classList.add('settings-deck-original');host.append(node);
 }
 function organize(){
  for(const n of panel.querySelectorAll('[data-auto-action="design"],.autohome-card-config,.favorite-arc-toggle'))move('visual',n);
  if(!drive){
   move('visual',panel.querySelector('.pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])'));
   move('visual',panel.querySelector('.pro-home-feedback'));
   move('visual',panel.querySelector('[data-home-grid-editor]'));
   move('safety',panel.querySelector('[data-touch-lock]'));
  }
  if(!drive)move('visual',d.querySelector('[data-autohome-display-settings],#driveLauncherPanel .config-inside > .precision-pref-open,#driveStudio .config-inside > .precision-pref-open'));
  move('vehicle',panel.querySelector('[data-vehicle-studio]'));
  move('standby',panel.querySelector('.standby-config'));
  const actions=panel.querySelector('[data-drive-open]')?.closest('.settings-actions');
  const state=panel.querySelector('[data-drive-status]');
  move('home',actions);move('home',state);
  const refresh=panel.querySelector('[data-drive-refresh]');hide(refresh);
  const homeAction=panel.querySelector('[data-drive-open]');
  if(homeAction){homeAction.dataset.ar='تعيين AutoHome كواجهة رئيسية';homeAction.dataset.en='Make AutoHome the home screen';const label=t(homeAction.dataset.ar,homeAction.dataset.en);if(homeAction.textContent!==label)homeAction.textContent=label}
  move('home',panel.querySelector('[data-drive-setup-details]'));
  const direct=[...panel.children];
  const apps=direct.find(n=>n.tagName==='DETAILS'&&n.querySelector('summary')?.textContent.trim()===t('إدارة التطبيقات المخفية','Manage hidden apps'));
  if(apps){const protection=apps.nextElementSibling,protectionStatus=protection?.nextElementSibling;move('hidden',apps);if(protection?.tagName==='BUTTON'){move('hidden',protection);if(protectionStatus?.matches('p[role=status]'))move('hidden',protectionStatus)}}
  const safety=direct.find(n=>n.tagName==='SECTION'&&n.querySelectorAll(':scope > label > input[type=checkbox]').length===2);
  if(safety){
   const labels=[...safety.querySelectorAll(':scope > label')];
   const copy=[t('تفعيل يدوي','Manual activation'),t('تفعيل تلقائي عند الحركة','Activate automatically while moving')];
   labels.forEach((label,i)=>{const last=label.lastChild;if(last?.nodeType===Node.TEXT_NODE&&last.textContent!==copy[i])last.textContent=copy[i]});
   move('safety',safety);
  }
  const pin=panel.querySelector('[data-drive-pin-shortcut]');
  if(pin&&!managed(pin)){
   const pinStatus=pin.nextElementSibling?.matches('p[role=status]')?pin.nextElementSibling:panel.querySelector('[data-drive-setup-details]')?.nextElementSibling;
   move('shortcut',pin);if(pinStatus?.matches('p[role=status]'))move('shortcut',pinStatus);
  }
  move('shortcut',panel.querySelector('.cockpit-guide-replay'));
  hide(panel.querySelector('[data-auto-action="trips"]'));
  hide(panel.querySelector('#integration-lab-entry'));
 }
 // Other modules add their controls at startup. Group them once each without replacing listeners.
 let queued=false;
 const observers=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;organize()})}});
 observers.observe(panel,{childList:true,subtree:true});
 organize();select(selected,false,false);updateMedia();
 panel.addEventListener('toggle',()=>{
  if(panel.open){updateMedia();return}
  root.TablohLiveDesign?.clearSearch();
  if(!external)index(false);
 });
 d.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&panel.open&&inside&&!d.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();back()}
 },true);
 d.addEventListener('tabloh-open-cockpit-settings',e=>{
  const {section,trigger}=e.detail||{};
  entry=trigger||d.activeElement;external=null;
  panel.open=true;
  if(!select(section,true,true))index(false);
 });
 root.TablohCockpitSettings={back,owns(panel){return panel?.id==='driveLauncherPanel'||panel===external}};
}
d.addEventListener('tabloh-cockpit-ready',init,{once:true});
if(d.readyState!=='loading'&&d.body?.dataset.runtime&&d.querySelector('.auto-stage'))init();
})(globalThis);

