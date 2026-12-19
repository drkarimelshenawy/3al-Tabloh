/* Shared Drive Mode / AutoHome chrome. Theme, routing and accessory state remain independent. */
(function(root){'use strict';
const positions=['bottom','right','left','compact','hidden'];
const masarDefault=Object.freeze(['drive','map','phone','radio','apps']);
const masarBuiltins=Object.freeze([...masarDefault,'music']),masarLimit=5;
const appId=app=>'app:'+app.packageName;
function normalizeMasarDock(raw){
 const picked=apps(raw?.apps,masarLimit);
 const catalog=[...masarBuiltins,...picked.map(appId)];
 const previous=Array.isArray(raw?.order)?raw.order:[];
 const ranked=raw?.version===1?previous:['drive',...previous.filter(id=>id!=='drive')];
 const order=[...new Set([...ranked,...catalog].filter(id=>catalog.includes(id)))];
 const hidden=new Set((Array.isArray(raw?.hidden)?raw.hidden:[]).filter(id=>catalog.includes(id)));
 if(raw?.version!==1)hidden.add('music');
 let visible=0;
 for(const id of order)if(!hidden.has(id)&&++visible>masarLimit)hidden.add(id);
 return {version:1,order,hidden:[...hidden],apps:picked,
  ...(positions.includes(raw?.position)?{position:raw.position}:{})};
}
const key=mode=>'3al-tabloh:unified-dock:v1:'+mode;
const validPackage=x=>typeof x==='string'&&x.length<=180&&/^[\w]+(?:\.[\w]+)+$/.test(x)&&!['com.altabloh.app','com.altabloh.app.qa'].includes(x);
function apps(raw,max=2000){
 const ids=new Set(), out=[];
 for(const x of Array.isArray(raw)?raw:[]){
  if(out.length>=max)break;
  if(!validPackage(x?.packageName)||ids.has(x.packageName)||typeof x.label!=='string'||!x.label.trim())continue;
  ids.add(x.packageName);out.push({packageName:x.packageName,label:x.label.trim().slice(0,100)});
 }
 return out;
}
function normalize(raw){return {position:positions.includes(raw?.position)?raw.position:'bottom',music:validPackage(raw?.music)?raw.music:'',musicLabel:typeof raw?.musicLabel==='string'?raw.musicLabel.trim().slice(0,100):'',apps:apps(raw?.apps,10)}}
function mergeLegacyFavorites(saved,favorites,order){
 const pins=apps(favorites,32),byId=new Map(pins.map(pin=>['app:'+pin.packageName,pin]));
 const ranked=(Array.isArray(order)?order:[]).map(id=>byId.get(id)).filter(Boolean);
 return normalize({...saved,apps:[...apps(saved?.apps,10),...ranked,...pins]});
}
function connectionIcon(state){
 if(state==='wifi'||state==='noInternet')return 'wifi';
 if(state==='cellular'||state==='cellularNoInternet')return 'cellular';
 return 'internet';
}
if(typeof module==='object'&&module.exports)module.exports={key,normalize,validPackage,mergeLegacyFavorites,connectionIcon,normalizeMasarDock};
const d=root.document;if(!d)return;
const icons={
 settings:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
 wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.01',
 cellular:'M4 19v-3m5 3v-6m5 6V9m5 10V5',
 internet:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z',
 sleep:'M20 15.1A8.3 8.3 0 0 1 8.9 4 8.3 8.3 0 1 0 20 15.1Z',
 bluetooth:'M7 7l10 10-5 4V3l5 4L7 17',
 gps:'M12 21S5 14 5 9a7 7 0 0 1 14 0c0 5-7 12-7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
 edit:'M4 20l5-1L20 8l-4-4L5 15l-1 5Zm10-14 4 4',
 exit:'M11 4H5v16h6m-1-8h11m-4-4 4 4-4 4',
 apps:'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
 drive:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM4 9l5 2m11-2-5 2m-3 4v6m3-9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 music:'M9 18V5l11-2v13M9 8l11-2M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0Zm11-2a3 2 0 1 1-6 0 3 2 0 1 1 6 0Z',
 phone:'M6 3h4l2 5-2 2c1 3 3 4 5 5l2-2 5 2v4c0 2-2 3-3 3C10 21 3 14 3 7c0-2 1-4 3-4Z',
 map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3Zm7-3v15m6-12v15',
 radio:'M5 8l13-5M3 8h18v12H3zM12 12h6m-6 4h4M8 14a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z',
 add:'M12 5v14M5 12h14'
};
function init(){
 const mode=d.body.dataset.runtime,drive=mode==='drive';
 if(!drive&&mode!=='autohome')return;
 const bar=d.querySelector('.runtime-bar'),main=d.getElementById('cockpit');
 if(!bar||!main||d.getElementById('unifiedStatusBar'))return;
 const t=(ar,en)=>d.documentElement.lang==='en'?en:ar;
 const make=(tag,text)=>{const n=d.createElement(tag);if(text)n.textContent=text;return n};
 const button=(id,label,action)=>{const b=make('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.dataset.chromeAction=id;const path=icons[id];if(path)b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';b.onclick=action;return b};
 const plugin=()=>root.TablohDriveNative?.plugin('TablohDrive');
 const safety=()=>!d.hidden&&d.body.dataset.drivingSafety!=='active';
 const parked=()=>safety()&&(drive?root.TablohCockpitLayout:root.TablohProHomeAppearance)?.canEdit?.()===true;
 const canEditCards=()=>drive?safety()&&root.TablohCockpitLayout?.canEditBoard?.()===true:parked();
 const allowed=pkg=>validPackage(pkg)&&!root.TablohHiddenApps?.has?.(pkg);
 const settings=trigger=>{
  const panel=d.getElementById('driveLauncherPanel');if(!panel)return;
  if(root.TablohCockpitSettings)d.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{trigger}}));
  else panel.open=true;
 };
 const openPanel=(id,trigger)=>{
  const panel=d.getElementById(id);if(!panel)return;
  if(!safety())return;
  main.querySelectorAll(':scope > details[open]').forEach(p=>{if(p!==panel)p.open=false});
  panel.open=true;
  queueMicrotask(()=>panel.querySelector('button:not([disabled]),input:not([disabled])')?.focus({preventScroll:true}));
 };
 const openSystem=async(kind,trigger)=>{
  if(!parked())return;
  try{if(plugin()){await plugin().openCockpitSystemSettings({kind});return}}catch{}
  if(kind==='location')openPanel('gpsPanel',trigger);
  else {
   settings(trigger);
   tell(t('إعدادات النظام دي متاحة من نسخة Android.','These system settings require the Android app.'));
  }
 };
 const tell=value=>{notice.textContent=value;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{notice.hidden=true},3600)};
 let noticeTimer;
 const notice=make('output');notice.className='unified-chrome-notice';notice.hidden=true;notice.setAttribute('role','status');d.body.append(notice);
 const previousExit=bar.querySelector(':scope > button');
 const header=make('div');header.id='unifiedStatusBar';header.dir='ltr';
 const brand=make('img');brand.className='unified-status-logo';brand.alt=drive?'Drive Mode':'AutoHome';brand.src='../assets/studio/'+(drive?'drive-mode':'autohome')+'.png';
 const gear=button('settings',t('الإعدادات','Settings'),e=>settings(e.currentTarget));
 const wifi=button('wifi',t('الاتصال بالإنترنت','Internet connection'),e=>void openSystem('network',e.currentTarget));
 const sleep=button('sleep',t('وضع الاستعداد','Standby'),()=>{
  if(safety()&&root.TablohCockpitStandby?.canOpen())root.TablohCockpitStandby.open();
 });
 const bt=button('bluetooth','Bluetooth',e=>void openSystem('bluetooth',e.currentTarget));
 const gps=button('gps','GPS',e=>void openSystem('location',e.currentTarget));
 const edit=button('edit',t('تعديل الكروت','Edit cards'),e=>{
  if(!canEditCards())return;
  if(root.TablohThemeBoard?.close?.()||root.TablohThemeBoard?.open?.(e.currentTarget))return;
  if(drive)root.TablohProLayoutEditor?.open?.(e.currentTarget);
  else if(!root.TablohProHomeAppearance?.editCards?.())tell(t('ترتيب الكروت مش متاح في التوزيع ده.','Card editing is unavailable in this layout.'));
 });
 const isCircuit=()=>d.body.dataset.p7Theme==='circuit';
 const isMasar=()=>!drive&&d.body.dataset.p7Theme==='masar';
 const wideMasar=root.matchMedia('(orientation:landscape)');
 const masarKey=()=>key('autohome')+':masar:'+(wideMasar.matches?'wide':'tall');
 const masarDock=()=>{try{return normalizeMasarDock(JSON.parse(root.localStorage.getItem(masarKey())||'null'))}catch{return normalizeMasarDock(null)}};
 const masarLabels=()=>({drive:t('وضع القيادة','Drive Mode'),map:t('الخرائط','Maps'),phone:t('الهاتف','Phone'),music:t('الموسيقى','Music'),radio:t('الراديو','Radio'),apps:t('التطبيقات','Apps')});
 const masarCount=current=>current.order.filter(id=>!current.hidden.includes(id)).length;
 const fullMasar=()=>tell(t('اخفِ اختصار الأول؛ الشريط يشيل خمسة.','Hide a shortcut first; the dock fits five.'));
 const positionNow=()=>isMasar()?masarDock().position||'bottom':state.position;
 function changeMasarDock(next){
  if(!parked()||!isMasar())return false;
  try{root.localStorage.setItem(masarKey(),JSON.stringify(normalizeMasarDock(next)));render();if(dialog.open)renderPicker();return true;}catch{tell(t('تعذّر حفظ الشريط.','Could not save dock.'));return false;}
 }
 const spacer=make('span');spacer.className='unified-status-spacer';
 const circuitTitle=make('span');circuitTitle.className='circuit-status-title';
 circuitTitle.append(make('strong',drive?t('الحلبة','The Circuit'):t('ع التابلوه','3al Tabloh')),make('em',drive?'Drive':t('الحلبة','The Circuit')));
 circuitTitle.dir=drive?'ltr':(d.documentElement.lang==='en'?'ltr':'rtl');
 spacer.append(circuitTitle);
 const masarTitle=make('span');masarTitle.className='masar-status-title';
 masarTitle.append(make('strong',t('ع التابلوه','3al Tabloh')),make('small','AUTOHOME'));
 spacer.append(masarTitle);
 const clockHint=t('الساعة، اضغط مطولًا لإعدادات الوقت','Clock, hold for time settings');
 const clock=button('clock',clockHint,()=>{});
 let hold=null;
 const cancelHold=()=>{clearTimeout(hold);hold=null};
 clock.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;cancelHold();const trigger=e.currentTarget;hold=setTimeout(()=>void openSystem('date',trigger),550)};
 clock.onpointerup=clock.onpointercancel=clock.onpointerleave=cancelHold;
 clock.oncontextmenu=e=>{e.preventDefault();if(e.detail===0&&hold===null)void openSystem('date',clock)};
 clock.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();void openSystem('date',clock)}};
 let clockKey='',fmt;
 const tick=()=>{
  if(d.hidden)return;
  const p=root.TablohAppearanceRuntime?.current(mode)?.appearance;
  const locale=d.documentElement.lang||'ar';
  const showSeconds=p?.seconds===true&&header.clientWidth>=(drive?500:450);
  const key=[locale,p?.clockFormat,p?.digits,showSeconds].join(':');
  if(key!==clockKey){
   clockKey=key;fmt=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',
    ...(p?{hourCycle:p.clockFormat==='12'?'h12':'h23',numberingSystem:p.digits==='arabic'?'arab':'latn'}:{}),
    ...(showSeconds?{second:'2-digit'}:{})});
  }
  const next=fmt.format(new Date());if(clock.textContent!==next){clock.textContent=next;clock.setAttribute('aria-label',clockHint+': '+next);}
 };
 d.addEventListener('tabloh-p7-appearance-changed',tick);
 header.append(brand,gear,wifi,bt,gps,edit,sleep,spacer,clock);
 if(drive)header.append(button('exit',t('خروج من وضع القيادة','Exit Drive Mode'),()=>previousExit?.click()));
 bar.append(header);
 const clockWidthObserver=typeof root.ResizeObserver==='function'?new root.ResizeObserver(tick):null;
 clockWidthObserver?.observe(header);
 const rail=make('nav');rail.id='unifiedAppDock';rail.setAttribute('aria-label',t('شريط الاختصارات','App shortcuts'));main.append(rail);
 const dialog=make('dialog');dialog.className='unified-dock-dialog precision-action-dialog';
 const heading=make('h2',t('شريط الاختصارات','App dock'));heading.id='unifiedDockTitle';dialog.setAttribute('aria-labelledby',heading.id);
 const close=make('button',t('إغلاق','Close'));close.type='button';close.onclick=()=>dialog.close();
 const picker=make('div');const list=make('div');dialog.append(heading,close,picker,list);d.body.append(dialog);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 let state=normalize(null),token=0,view='manage',currentItems=[],readout={},drag=null,iconCache=new Map();
 try{
  const stored=root.localStorage.getItem(key(mode));
  const raw=stored?JSON.parse(stored):null;
  state=normalize(raw|| (drive?{music:JSON.parse(root.localStorage.getItem('3al-tabloh:smart-media:v1')||'{}')?.defaultApp}:null));
  if(mode==='autohome'&&!raw?.legacyFavoritesImported){
   const read=(k)=>{try{return JSON.parse(root.localStorage.getItem(k)||'[]')}catch{return []}};
   state=mergeLegacyFavorites(state,read('3al-tabloh:drive:favorites:v1'),read('3al-tabloh:autohome:favorite-order:v1'));
   root.localStorage.setItem(key(mode),JSON.stringify({...state,legacyFavoritesImported:true}));
  }
 }catch{}
 const persist=next=>{
  if(!parked())return false;
  const saved=normalize(next);
  try{root.localStorage.setItem(key(mode),JSON.stringify(mode==='autohome'?{...saved,legacyFavoritesImported:true}:saved))}catch{tell(t('تعذّر حفظ الشريط.','Could not save dock.'));return false}
  state=saved;render();d.dispatchEvent(new Event('tabloh-unified-dock-changed'));return true;
 };
 if(mode==='autohome')root.addEventListener('tabloh-favorite',e=>{
  const app=apps([e.detail],1)[0];
  if(isMasar()){
   const current=masarDock();if(!app||!allowed(app.packageName)||current.apps.some(x=>x.packageName===app.packageName))return;
   if(masarCount(current)>=masarLimit||current.apps.length>=masarLimit){fullMasar();return;}
   changeMasarDock({...current,apps:[...current.apps,app],order:[...current.order,appId(app)]});return;
  }
  if(app&&allowed(app.packageName)&&state.apps.length<10&&!state.apps.some(x=>x.packageName===app.packageName))
   persist({...state,apps:[...state.apps,app]});
 });
 const launch=async(id,trigger)=>{
  if(!safety()||!allowed(id))return;
  try{const api=plugin();if(!api)throw Error();await api.launchApp({packageName:id})}
  catch{tell(t('التطبيق مش متاح.','App is unavailable.'));trigger?.focus()}
 };
 function iconApp(b,app){
  const put=value=>{if(!b.isConnected||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value||''))return;const img=make('img');img.alt='';img.src=value;const old=b.querySelector(':scope > :is(svg,img)');if(old)old.replaceWith(img);else b.prepend(img)};
  if(iconCache.has(app.packageName)){queueMicrotask(()=>put(iconCache.get(app.packageName)));return}
  const api=plugin();if(!api||!allowed(app.packageName))return;
  Promise.resolve().then(()=>api.getAppIcon({packageName:app.packageName})).then(r=>{if(r?.dataUrl){iconCache.set(app.packageName,r.dataUrl);put(r.dataUrl)}}).catch(()=>{});
 }
 function move(from,to){
  if(!parked()||from===to||from<0||to<0||from>=state.apps.length||to>=state.apps.length)return;
  const next=state.apps.slice();next.splice(to,0,next.splice(from,1)[0]);persist({...state,apps:next});if(dialog.open)renderPicker();
 }
 function longPress(b,action){
  let timeout,done=false;
  const stop=()=>clearTimeout(timeout);
  b.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;stop();done=false;timeout=setTimeout(()=>{if(parked()){done=true;action()}},550)});
  for(const e of ['pointerup','pointercancel','pointerleave','dragstart'])b.addEventListener(e,stop);
  b.addEventListener('contextmenu',e=>{e.preventDefault();if(parked()&&!done){done=true;action()}});
  b.addEventListener('click',e=>{if(done&&e.detail){e.stopImmediatePropagation();done=false}},true);
 }
 function render(){
  const position=positionNow();
  d.body.dataset.unifiedDock=position;
  rail.hidden=position==='hidden';rail.replaceChildren();
  if(rail.hidden)return;
  const all=button('apps',t('كل التطبيقات','All apps'),e=>openPanel('driveAppsPanel',e.currentTarget));rail.append(all);
  longPress(all,()=>void openEditor('manage'));
  if(position==='compact')return;
  const music=button('music',t('مشغّل الموسيقى','Music player'),e=>{
   if(allowed(state.music))void launch(state.music,e.currentTarget);else openPanel('localMediaPanel',e.currentTarget)
  });rail.append(music);if(allowed(state.music))iconApp(music,{packageName:state.music});
  longPress(music,()=>void openEditor('music'));
  if(isMasar()){
   const phone=button('phone',t('الهاتف','Phone'),()=>{if(parked())main.querySelector('.auto-home-actions [data-auto-action=phone]')?.click()});
   const map=button('map',t('الخرائط','Maps'),e=>{if(safety())d.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:e.currentTarget}}));});
   const radio=button('radio',t('الراديو','Radio'),()=>{if(parked())root.TablohRadio?.board?.open?.()});
   const openDrive=button('drive',t('وضع القيادة','Drive Mode'),()=>root.TablohDriveModeWidget?.open());
   const built={drive:openDrive,map,phone,music,radio,apps:all},labels=masarLabels();
   const {order,hidden,apps:custom}=masarDock();rail.replaceChildren();
   for(const id of order){
    if(hidden.includes(id))continue;
    const app=custom.find(x=>appId(x)===id);
    if(app){
     if(!allowed(app.packageName))continue;
     const b=button('apps',app.label,e=>void launch(app.packageName,e.currentTarget));b.dataset.chromeAction='launch';
     if(position==='bottom')b.append(make('span',app.label));rail.append(b);iconApp(b,app);
     longPress(b,()=>void openEditor('remove',app));
    }else if(built[id]){
     if(position==='bottom')built[id].append(make('span',labels[id]));
     rail.append(built[id]);
    }
   }
   syncSafety();return;
  }
  if(!drive&&isCircuit()&&position==='bottom'){
   const phone=button('phone',t('الهاتف','Phone'),()=>{if(parked())main.querySelector('.auto-home-actions [data-auto-action=phone]')?.click()});
   const map=button('map',t('الخرائط','Maps'),e=>{if(!safety())return;
    d.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:e.currentTarget}}));
   });
   for(const [node,label] of [[all,t('التطبيقات','Apps')],[music,t('الموسيقى','Music')],[phone,t('الهاتف','Phone')],[map,t('الخرائط','Maps')]])node.append(make('span',label));
   rail.append(phone,map);
   if(!state.apps.length){syncSafety();return}
  }
  for(const app of state.apps){
   if(!allowed(app.packageName))continue;
   const i=state.apps.indexOf(app),b=button('apps',app.label,e=>void launch(app.packageName,e.currentTarget));
   b.dataset.chromeAction="launch";
   b.draggable=parked();b.ondragstart=e=>{if(!parked()){e.preventDefault();return}drag=i;e.dataTransfer?.setData('text/plain',String(i))};
   b.ondragover=e=>{if(drag!==null&&parked())e.preventDefault()};
   b.ondrop=e=>{e.preventDefault();const from=drag;drag=null;if(from!==null)move(from,i)};
   b.ondragend=()=>{drag=null};
   longPress(b,()=>void openEditor('remove',app));rail.append(b);iconApp(b,app);
  }
  rail.append(button('add',t('إضافة تطبيق','Add app'),()=>void openEditor('add')));
  syncSafety();
 }
 function renderPicker(selected=null){
  picker.replaceChildren();list.replaceChildren();
  const action=(host,label,fn)=>{const b=make('button',label);b.type='button';b.onclick=()=>{if(parked())fn()};host.append(b);return b};
  if(view==='remove'&&selected){
   picker.append(make('p',selected.label));
   action(picker,t('حذف الاختصار','Remove shortcut'),()=>{
    if(isMasar()){
     const current=masarDock(),id=appId(selected);
     if(changeMasarDock({...current,apps:current.apps.filter(x=>appId(x)!==id),order:current.order.filter(x=>x!==id)}))dialog.close();
    }else if(persist({...state,apps:state.apps.filter(x=>x.packageName!==selected.packageName)}))dialog.close()
   });
   return;
  }
  const names=[t('أسفل','Bottom'),t('يمين','Right'),t('يسار','Left'),t('أيقونة فقط','Compact'),t('مخفي','Hidden')];
  if(view==='manage'){
   picker.append(make('p',t('مكان الشريط','Dock position')));
   positions.forEach((p,i)=>{
    const b=action(picker,names[i],()=>{if(isMasar())changeMasarDock({...masarDock(),position:p});else{persist({...state,position:p});renderPicker()}});
    b.setAttribute('aria-pressed',String(p===positionNow()));b.dataset.dockPlacement=p;
   });
   action(picker,t('المشغّل الافتراضي','Default music player'),()=>void openEditor('music'));
   action(picker,t('إضافة تطبيق','Add app'),()=>{if(isMasar()&&masarCount(masarDock())>=masarLimit){fullMasar();return;}void openEditor('add');});
   if(isMasar()){
    const current=masarDock(),labels=masarLabels();
    picker.append(make('p',t('اختصارات مسار للاتجاه الحالي (حتى ٥ ظاهرة)','Masar shortcuts for this orientation (up to five visible)')));
    action(picker,t('استعادة اختصارات الاتجاه','Reset shortcuts for this orientation'),()=>changeMasarDock(null));
    current.order.forEach((id,index)=>{
     const app=current.apps.find(x=>appId(x)===id);
     const row=make('div');row.className='unified-dock-app-row';row.dataset.shortcutId=id;
     row.append(make('span',app?.label||labels[id]));
     const moveBy=step=>{const order=current.order.slice(),to=index+step;if(to<0||to>=order.length)return;[order[index],order[to]]=[order[to],order[index]];changeMasarDock({...current,order});};
     action(row,t('لأعلى','Move up'),()=>moveBy(-1)).disabled=index===0;
     action(row,t('لأسفل','Move down'),()=>moveBy(1)).disabled=index===current.order.length-1;
     const hidden=current.hidden.includes(id);
     action(row,hidden?t('إظهار','Show'):t('إخفاء','Hide'),()=>{
      if(hidden&&masarCount(current)>=masarLimit){fullMasar();return;}
      changeMasarDock({...current,hidden:hidden?current.hidden.filter(x=>x!==id):[...current.hidden,id]});
     });
     if(app)action(row,t('حذف','Remove'),()=>void openEditor('remove',app));
     list.append(row);
    });
    return;
   }
   state.apps.forEach((app,index)=>{
    const row=make('div');row.className='unified-dock-app-row';row.append(make('span',app.label));
    const up=action(row,t('لأعلى','Move up'),()=>move(index,index-1));up.disabled=index===0;
    const down=action(row,t('لأسفل','Move down'),()=>move(index,index+1));down.disabled=index===state.apps.length-1;
    action(row,t('حذف','Remove'),()=>void openEditor('remove',app));list.append(row);
   });
   return;
  }
  action(picker,t('رجوع','Back'),()=>void openEditor('manage'));
  if(view==='music')action(picker,t('مركز الوسائط الداخلي','Built-in Media Center'),()=>{if(persist({...state,music:'',musicLabel:''}))dialog.close()});
  const search=make('input');search.type='search';search.placeholder=t('ابحث عن تطبيق','Search apps');search.setAttribute('aria-label',search.placeholder);picker.append(search);
  const populate=()=>{
   list.replaceChildren();
   const rows=currentItems.filter(x=>allowed(x.packageName)&&x.label.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())&&(view==='music'||!(isMasar()?masarDock().apps:state.apps).some(y=>y.packageName===x.packageName))).slice(0,50);
   if(!rows.length){list.append(make('p',t('مفيش تطبيقات متاحة هنا.','No apps available here.')));return}
   for(const app of rows)action(list,app.label,()=>{
    if(view==='add'&&isMasar()){
     const current=masarDock();
     if(masarCount(current)>=masarLimit||current.apps.length>=masarLimit){fullMasar();return;}
     view='manage';changeMasarDock({...current,apps:[...current.apps,app],order:[...current.order,appId(app)]});return;
    }
    if(view!=='music'&&state.apps.length>=10){tell(t('الحد الأقصى ١٠ اختصارات.','Up to 10 shortcuts.'));return}
    if(persist(view==='music'?{...state,music:app.packageName,musicLabel:app.label}:{...state,apps:[...state.apps,app]}))dialog.close();
   });
  };
  search.oninput=populate;populate();
 }
 async function openEditor(kind,selected){
  if(!parked())return;
  view=kind;currentItems=[];const id=++token;
  if(!dialog.open)dialog.showModal();
  renderPicker(selected);
  if(kind!=='add'&&kind!=='music')return;
  const api=plugin();if(!api)return;
  try{
   const result=await (kind==='music'?api.listMediaApps():api.listApps());
   if(id!==token||!dialog.open||!parked())return;
   currentItems=apps(result?.apps);renderPicker();
  }catch{}
 }
 const links=make('div');links.className='unified-dock-settings';
 const allSettings=button('apps',t('كل التطبيقات','All apps'),e=>openPanel('driveAppsPanel',e.currentTarget));allSettings.append(make('span',t('كل التطبيقات','All apps')));
 const customize=button('edit',t('تخصيص شريط الاختصارات','Customize app dock'),()=>void openEditor('manage'));customize.append(make('span',t('تخصيص شريط الاختصارات','Customize app dock')));
 links.append(allSettings,customize);
 if(!drive){
  const driveMode=make('a',t('فتح وضع القيادة','Open Drive Mode'));driveMode.href='index.html?mode=drive';
  const home=make('a',t('فتح عَ التابلوه','Open 3al-Tabloh'));home.href='../index.html#/home';links.append(driveMode,home);
 }
 const settingsHost=d.querySelector('#cockpit-settings-'+mode+'-shortcut>.settings-deck-rows')||d.getElementById('driveLauncherPanel');
 settingsHost?.append(links);
 function syncSafety(){
  const can=parked();edit.disabled=!canEditCards();customize.disabled=!can;sleep.disabled=!safety()||root.TablohCockpitStandby?.canOpen()!==true;
  for(const b of [wifi,bt,gps])b.disabled=!can;
  for(const control of rail.querySelectorAll('[data-chrome-action=phone],[data-chrome-action=radio]'))control.disabled=!can;
  const add=rail.querySelector('[data-chrome-action="add"]');if(add)add.disabled=!can;
  for(const b of rail.querySelectorAll('[draggable]'))b.draggable=can;
  if(!can&&dialog.open)dialog.close();
 }
 let pending=false,gpsExpiry=0;
 function signal(b,state,name){
  const words={online:t('إنترنت متاح','Internet available'),wifi:t('Wi-Fi متصل بالإنترنت','Wi-Fi with internet'),noInternet:t('Wi-Fi بدون إنترنت','Wi-Fi without internet'),cellular:t('داتا الموبايل متصلة','Mobile data with internet'),cellularNoInternet:t('شبكة موبايل بدون إنترنت متحقق','Mobile network without verified internet'),offline:t('لا يوجد إنترنت','No internet'),connected:t('متصل','Connected'),enabled:b===gps?t('الموقع مفعّل، لا يوجد تحديد حديث','Location enabled, no recent fix'):t('مفعّل، الاتصال غير مؤكد','Enabled, connection not verified'),disabled:t('متوقف','Off'),unknown:t('غير متحقق','Not verified'),unsupported:t('غير مدعوم','Unsupported'),fix:t('موقع حديث','Recent location fix')};
  const value=Object.hasOwn(words,state)?state:'unknown';
  b.dataset.signal=value;
  if(b===wifi){
   const kind=connectionIcon(value);
   if(b.dataset.networkIcon!==kind){b.dataset.networkIcon=kind;b.querySelector('path')?.setAttribute('d',icons[kind]);}
   b.title=words[value];b.setAttribute('aria-label',words[value]);
  }else{b.title=name+': '+words[value];b.setAttribute('aria-label',b.title);}

 }
 async function refresh(){
  if(d.hidden||pending)return;
  pending=true;
  try{
   const api=plugin();
   try{readout=api?await api.cockpitSignals():{network:navigator.onLine?'unknown':'offline'}}catch{readout={}}
   signal(wifi,readout.network,t('الإنترنت','Internet'));signal(bt,readout.bluetooth,'Bluetooth');
   signal(gps,readout.location==='disabled'?'disabled':Date.now()<gpsExpiry?'fix':readout.location,'GPS');
  }finally{pending=false}
 }
 root.TablohUnifiedChrome=Object.freeze({
  openMusic:()=>openEditor('music'),
  openManage:()=>openEditor('manage'),
  musicLabel:()=>allowed(state.music)?(state.musicLabel||state.music):t('مركز الوسائط الداخلي','Built-in Media Center')
 });
 sleep.disabled=true;signal(wifi,'unknown',t('الإنترنت','Internet'));
 d.addEventListener('tabloh-p7-appearance-changed',render);
 wideMasar.addEventListener?.('change',()=>{if(isMasar())render()});
 d.body.dataset.unifiedChrome='true';render();tick();void refresh();d.dispatchEvent(new Event('tabloh-unified-dock-changed'));
 const clockPoll=setInterval(tick,1000);
 const poll=setInterval(()=>{void refresh();syncSafety()},6000);
 root.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(poll);clearInterval(clockPoll);clockWidthObserver?.disconnect();lock.disconnect()}});
 for(const event of ['online','offline','focus','pageshow'])root.addEventListener(event,()=>void refresh());
 d.addEventListener('visibilitychange',()=>{tick();syncSafety();void refresh()});
 root.addEventListener('tabloh-speed-reading',e=>{
  if(e.detail?.source==='gps'&&Number.isFinite(e.detail.kmh)&&Math.abs(Date.now()-e.detail.timestamp)<5500){gpsExpiry=Date.now()+7000;signal(gps,'fix','GPS')}
  queueMicrotask(syncSafety);
 });
 root.addEventListener('tabloh-speed',()=>queueMicrotask(syncSafety));
 root.addEventListener('tabloh-hidden-apps',render);
 d.addEventListener('tabloh-pro-layout-editability',syncSafety);
 d.addEventListener('tabloh-cockpit-standby-safety',syncSafety);
 syncSafety();
 const lock=new MutationObserver(syncSafety);lock.observe(d.body,{attributes:true,attributeFilter:['data-driving-safety']});
}
d.addEventListener('tabloh-cockpit-ready',init,{once:true});
})(globalThis);
