/* Original Sovereign Automotive presentation. Existing sensor and media controllers own data. */
(function(root){'use strict';
const paths={nav:'M12 3 3 21l9-5 9 5Z',media:'M9 18V5l12-2v13M9 8l12-2M9 18a3 3 0 1 1-3-3c2 0 3 1 3 3Zm12-2a3 3 0 1 1-3-3c2 0 3 1 3 3Z',apps:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',gps:'M12 3v3m0 12v3M3 12h3m12 0h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',obd:'M7 5h10v4h3v10H4V9h3Zm1 8h8m-4-3v6',settings:'M4 7h16M4 17h16M8 4v6m8 4v6',back:'m14 5-7 7 7 7M7 12h14',phone:'M22 16.9v3a2 2 0 0 1-2.2 2A19 19 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.6l.5 3a2 2 0 0 1-.6 1.8l-1.6 1.5a15 15 0 0 0 6.8 6.8l1.5-1.6a2 2 0 0 1 1.8-.6l3 .5a2 2 0 0 1 1.6 1.9Z',car:'m4 11 2-6h12l2 6M3 11h18v8H3Zm3 8v2m12-2v2M6 14h2m8 0h2',play:'m9 5 11 7-11 7Z',trip:'m7 3-4 18M17 3l4 18M12 3v3m0 4v4m0 4v3',home:'m3 11 9-8 9 8M6 9v12h12V9'};
const family={nav:'map',media:'music',apps:'apps',gps:'map',obd:'diagnostics',settings:'settings',back:'back',phone:'phone',car:'car',play:'play',trip:'trip',home:'home'};
const icon=n=>(root.TablohGarajProUI?.semanticIcon(family[n]||n))||'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[n]||paths.settings)+'"/></svg>';
// Generic, project-owned silhouettes; the stored vehicle kind is the only
// input, and no model-specific detail or manufacturer artwork is inferred.
const twoWheelerArt={
 motorcycle:'<path d="M14 24h7l5-7h9l5-5h5m-17 11-6-8h-7m20 10 6-13 7 12m-35 2h10m9 0h9"/><path d="M11 29a6 6 0 1 0 0-.1m33 .1a6 6 0 1 0 0-.1"/>',
 scooter:'<path d="M13 25l4-9h12l3 9h7l5-13-3-5m1 3h6M17 15h12m-9 11h20m5-7 6 7"/><path d="M11 29a6 6 0 1 0 0-.1m33 .1a6 6 0 1 0 0-.1"/>'
};
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>{
 if(!document.body.dataset.runtime)return;
 const mode=document.body.dataset.runtime,en=document.documentElement.lang==='en',say=(ar,english)=>en?english:ar,doc=document;
 if(!doc.body.dataset.driveSkin)doc.body.dataset.driveSkin='sovereign';
 if(!doc.body.dataset.driveScene)doc.body.dataset.driveScene=mode==='autohome'?'city':'horizon';
 doc.body.classList.add('sovereign-ui');
 const main=doc.getElementById('cockpit'),hero=main.querySelector('.hero-tile'),clock=doc.getElementById('time'),date=doc.getElementById('today'),seed=main.querySelector('.cockpit-grid'),panels=[...main.querySelectorAll(':scope>details')];
 main.className='automotive';
 const button=(a,n,label)=>'<button type="button" data-auto-action="'+a+'" aria-label="'+label+'">'+icon(n)+'<span>'+label+'</span></button>';
 main.insertAdjacentHTML('beforeend','<section class="auto-stage"><article class="auto-nav auto-surface"><header>'+icon('nav')+'<b>'+say('الملاحة','NAVIGATION')+'</b></header><div class="nav-compass">'+icon('nav')+'</div><h2>'+say('إلى أين تتجه؟','Where to next?')+'</h2><p>'+say('حدد الوجهة لعرض المسار وبدء التوجيه','Choose a destination to preview the route and start guidance')+'</p>'+button('navigation','nav',say('اختيار الوجهة','Choose destination'))+'</article><section class="auto-cluster" id="autoCluster"></section><article class="auto-media auto-surface"><header>'+icon('media')+'<b>'+say('الوسائط','MEDIA')+'</b></header><div class="media-art">'+icon('media')+'</div><h2 id="autoTrack">'+say('لا توجد وسائط مختارة','No media selected')+'</h2><p id="autoPlayback">'+say('تشغيل محلي من جهازك','Local playback from your device')+'</p><div class="auto-transport">'+button('media','media',say('اختيار ملف','Choose file'))+button('play','play',say('تشغيل / إيقاف','Play / pause'))+'</div></article><article class="auto-vehicle auto-surface">'+icon('car')+'<span class="pro-reference-vehicle-art" hidden aria-hidden="true"></span><div><small>'+say('المركبة والرحلة','VEHICLE & TRIP')+'</small><b>'+say('فتح الجراج','Open Garage')+'</b></div>'+button('vehicle','car',say('الجراج','Garage'))+button('trips','trip',say('الرحلات','Trips'))+'</article><section class="auto-favorites auto-surface" id="autoFavorites" hidden></section></section><nav class="auto-dock">'+[['navigation','nav',say('الملاحة','Navigate')],['media','media',say('الوسائط','Media')],['apps','apps',say('التطبيقات','Apps')],['gps','gps','GPS'],['obd','obd','OBD'],['design','settings',say('التصميم','Design')],['launcher','home','Home']].filter(([action])=>mode!=='drive'||!['navigation','gps'].includes(action)).map(x=>button(...x)).join('')+'</nav>');
 const bar=doc.querySelector('.runtime-bar');bar.classList.add('auto-status');const clockBox=doc.createElement('div');clockBox.className='auto-clock';clockBox.append(clock,date);bar.insertBefore(clockBox,bar.lastElementChild);
 const signals=doc.createElement('div');signals.className='auto-signals';bar.insertBefore(signals,bar.lastElementChild);
 for(const [id,label] of [['gpsStatus','GPS'],['obdStatus','OBD']]){const source=doc.getElementById(id),b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{if(mode==='drive'&&label==='GPS'){if(doc.body.dataset.drivingSafety!=='active')doc.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'speed',trigger:b}}));}else open(label.toLowerCase());};signals.append(b);if(label==='OBD')b.dataset.obdSignal='true';if(source&&label!=='OBD'){const sync=()=>{b.title=source.textContent||say('غير نشط','Inactive');b.setAttribute('aria-label',label+': '+b.title)};const observer=new MutationObserver(sync);observer.observe(source,{childList:true,subtree:true,characterData:true});sync();root.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}}
 doc.getElementById('autoCluster').append(hero);seed.remove();hero.querySelector('.eyebrow').textContent=say('السرعة الفعلية','LIVE SPEED');
 // AutoHome is a HOME launcher, not a speedometer-first Drive Mode clone.
 // HOME actions invoke the SAME real controllers as the original Dock.
 if(mode==='autohome'){
  const welcome=doc.createElement('section');welcome.className='auto-home-welcome';
  welcome.setAttribute('aria-label',say('3al-Tabloh AutoHome — الوصول السريع','3al-Tabloh AutoHome — quick access'));
  welcome.innerHTML=icon('car').replace('<svg ','<svg class="auto-home-glyph" ')+
   '<h2>3al-Tabloh AutoHome</h2>'+
   '<p>'+say('تطبيقاتك وملاحتك ووسائطك في مكان واحد','Apps, directions and media within reach')+'</p>'+
   '<div class="auto-home-actions">'+
   button('apps','apps',say('التطبيقات','Apps'))+
   button('navigation','nav',say('الملاحة','Navigation'))+
   button('media','media',say('الوسائط','Media'))+
   button('phone','phone',say('الهاتف','Phone'))+
   '</div>';
  doc.getElementById('autoCluster').append(welcome);
  const appsButton=doc.querySelector('.auto-dock [data-auto-action="apps"]');
  if(appsButton)appsButton.parentElement.prepend(appsButton);
 }
 hero.querySelector('.dial').insertAdjacentHTML('beforeend','<svg class="auto-scale" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray=".4 4.2"/></svg>');
 const ids={navigation:'navigationPanel',media:'localMediaPanel',apps:'driveAppsPanel',gps:'gpsPanel',obd:'obdWifi',launcher:'driveLauncherPanel',settings:'driveLauncherPanel',trips:'tripTrackingPanel'};
 const closeAll=()=>main.querySelectorAll(':scope > details[open]').forEach(p=>p.open=false);
 const open=action=>{const p=doc.getElementById(ids[action]);if(p){closeAll();p.open=true;p.querySelector('button:not([disabled]),input:not([disabled])')?.focus()}};
 panels.forEach(p=>main.append(p));
 main.addEventListener('click',e=>{const b=e.target.closest('[data-auto-action]');if(!b||b.dataset.navExpandMap==='true')return;const a=b.dataset.autoAction;if(ids[a])return open(a);if(a==='phone'){
   const native=root.TablohDriveNative?.plugin('TablohDrive');
   if(native?.openDialer)void native.openDialer().catch(()=>root.alert(say('لا يوجد تطبيق هاتف متاح على هذا الجهاز.','No dialer available on this device.')));
   else root.alert(say('فتح الهاتف متاح على أجهزة Android المدعومة.','Phone shortcut requires compatible Android.'));
  }if(a==='vehicle'){if(root.TablohServiceWindows)return root.TablohServiceWindows.openGarage(b);location.assign('../index.html#/cars'+(b.dataset.vehicleId?'/'+encodeURIComponent(b.dataset.vehicleId):''));}if(a==='trips')location.assign('../trips/index.html');if(a==='play'){const p=doc.getElementById('mediaPlayer');if(!p?.getAttribute('src'))return open('media');if(p.paused)void p.play().catch(()=>open('media'));else p.pause()}});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape')closeAll()});
 if(mode==='drive'){
  const status=doc.getElementById('gpsDescription');
  if(status){
   const sourceButton=doc.createElement('button');
   sourceButton.type='button';sourceButton.className='drive-speed-source-shortcut';
   sourceButton.setAttribute('aria-label',say('تغيير مصدر السرعة','Change speed source'));
   const text=doc.createElement('span');
   for(const attr of status.attributes)text.setAttribute(attr.name,attr.value);
   text.textContent=status.textContent;
   sourceButton.append(text);status.replaceWith(sourceButton);
   sourceButton.addEventListener('click',()=>{
    if(doc.body.dataset.drivingSafety==='active')return;
    doc.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'speed',trigger:sourceButton}}));
   });
  }
 }
 const player=doc.getElementById('mediaPlayer'),picker=doc.getElementById('mediaLocalFile');
 const sync=()=>{if(doc.querySelector('.auto-media .precision-seek')?.dataset.external==='true')return;doc.getElementById('autoTrack').textContent=picker?.files?.[0]?.name||say('لا توجد وسائط مختارة','No media selected');doc.getElementById('autoPlayback').textContent=player?.getAttribute('src')?(player.paused?say('متوقف مؤقتًا','Paused'):say('قيد التشغيل','Playing')):say('تشغيل محلي من جهازك','Local playback from your device')};
 ['play','pause','ended','emptied','loadedmetadata'].forEach(e=>player?.addEventListener(e,sync));picker?.addEventListener('change',sync);

 const FAVORITES_KEY='3al-tabloh:drive:favorites:v1';
 const ORDER_KEY='3al-tabloh:autohome:favorite-order:v1';
 const readFavorites=()=>{try{
  const stored=JSON.parse(localStorage.getItem(FAVORITES_KEY)||'[]');
  return Array.isArray(stored)?stored.filter(a=>typeof a?.packageName==='string'&&a.packageName&&typeof a.label==='string'):[];
 }catch{return []}};
 let favorites=readFavorites();
 let orderedIds=[];
 try{const saved=JSON.parse(localStorage.getItem(ORDER_KEY)||'null');
  // Existing app order is retained; legacy built-in action IDs no longer render.
  if(Array.isArray(saved))orderedIds=saved.filter(v=>typeof v==='string'&&v.startsWith('app:')).slice(0,32);
 }catch{}
 const isVisible=app=>!root.TablohHiddenApps?.has(app.packageName);
 function entries(){
  const pins=new Map(favorites.filter(isVisible).map(app=>['app:'+app.packageName,app]));
  const out=[];
  for(const id of orderedIds){if(pins.has(id)){out.push([id,pins.get(id)]);pins.delete(id)}}
  return [...out,...pins].map(([id,app])=>({id,app,label:app.label}));
 }
 function saveOrder(items){
  // Reordering visible favorites must not discard the places of hidden apps.
  const visible=items.map(v=>v.id);
  const hidden=new Set(favorites.filter(app=>!isVisible(app)).map(app=>'app:'+app.packageName));
  orderedIds=orderedIds.map(id=>hidden.has(id)?id:visible.shift()).filter(Boolean).concat(visible).slice(0,32);
  try{localStorage.setItem(ORDER_KEY,JSON.stringify(orderedIds))}catch{}
  draw();
 }
 const manager=doc.createElement('dialog');
 manager.className='precision-action-dialog precision-favorites-dialog';
 manager.setAttribute('aria-label',say('ترتيب المفضلة','Reorder favorites'));
 doc.body.append(manager);
 function manageFavorites(){
  manager.replaceChildren();
  const heading=doc.createElement('h2');heading.textContent=say('تخصيص المفضلة','Customize favorites');manager.append(heading);
  const items=entries();
  items.forEach((entry,i)=>{
   const line=doc.createElement('div');line.className='precision-favorite-editor';
   const name=doc.createElement('span');name.textContent=entry.label;name.dir='auto';line.append(name);
   for(const [arrow,label,delta] of [['↑',say('تحريك لأعلى','Move up'),-1],['↓',say('تحريك لأسفل','Move down'),1]]){
    const b=doc.createElement('button');b.type='button';b.textContent=arrow;b.setAttribute('aria-label',label+' '+entry.label);
    b.disabled=i+delta<0||i+delta>=items.length;
    b.onclick=()=>{const target=i+delta;[items[i],items[target]]=[items[target],items[i]];saveOrder(items);manageFavorites()};
    line.append(b);
   }
   const remove=doc.createElement('button');remove.type='button';remove.textContent='×';
   remove.setAttribute('aria-label',say('إزالة ','Remove ')+entry.label);
   remove.onclick=()=>{
    favorites=favorites.filter(a=>a.packageName!==entry.app.packageName);
    try{localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites))}catch{}
    saveOrder(items.filter(x=>x.id!==entry.id));manageFavorites();
   };line.append(remove);manager.append(line);
  });
  const close=doc.createElement('button');close.type='button';close.className='precision-action-close';
  close.textContent=say('تم','Done');close.onclick=()=>manager.close();manager.append(close);
 }
 manager.addEventListener('close',()=>root.dispatchEvent(new Event('tabloh-favorite-manager-closed')));
 manager.addEventListener('click',e=>{if(e.target===manager)manager.close()});
 const box=doc.getElementById('autoFavorites');
 box.setAttribute('aria-label',say('المفضلة','Favorites'));
 const list=doc.createElement('div');list.className='precision-favorite-list';box.append(list);
 const edit=doc.createElement('button');edit.type='button';edit.className='precision-fav-edit';
 edit.textContent=say('ترتيب المفضلة','Reorder favorites');edit.hidden=true;
 const drawer=doc.querySelector('#driveAppsPanel .drive-apps-inner');
 drawer?.insertBefore(edit,drawer.querySelector(':scope>.drive-app-scroll, :scope>#driveAppsList'));
 edit.onclick=()=>{if(doc.body.dataset.drivingSafety==='active')return;manageFavorites();manager.showModal()};
 const iconCache=new Map();
 function draw(){
  if(mode!=='autohome')return;
  const items=entries().slice(0,24);
  box.hidden=doc.body.dataset.unifiedChrome==='true'||!items.length;
  edit.hidden=!items.length;
  const offset=list.scrollLeft;
  list.replaceChildren();
  for(const {app,label} of items){
   const b=doc.createElement('button');b.type='button';
   const badge=doc.createElement('span');badge.className='auto-fav-icon';badge.innerHTML=icon('apps');
   b.append(badge);
   const plugin=root.TablohDriveNative?.plugin('TablohDrive');
   if(plugin?.getAppIcon){
    if(!iconCache.has(app.packageName)){
     if(iconCache.size>=48)iconCache.clear();
     iconCache.set(app.packageName,plugin.getAppIcon({packageName:app.packageName}).catch(()=>null));
    }
    void iconCache.get(app.packageName).then(result=>{
     const src=result?.dataUrl;
     if(b.isConnected&&typeof src==='string'&&src.startsWith('data:image/png;base64,')&&src.length<=70000){
      const image=doc.createElement('img');image.src=src;image.alt='';image.decoding='async';image.loading='lazy';
      badge.replaceChildren(image);
     }
    });
   }
   b.onclick=async()=>{try{
    if(!plugin?.launchApp)return open('apps');
    await plugin.launchApp({packageName:app.packageName});
   }catch{open('apps')}};
   const name=doc.createElement('span');name.textContent=label;name.dir='auto';
   b.title=label;b.append(name);list.append(b);
  }
  list.scrollLeft=offset;
 }
 doc.addEventListener('tabloh-unified-dock-changed',()=>{if(mode==='autohome'&&doc.body.dataset.unifiedChrome==='true')box.hidden=true});
 root.addEventListener('storage',event=>{if(event.key===FAVORITES_KEY){favorites=readFavorites();draw()}});
 doc.getElementById('driveAppsPanel')?.addEventListener('toggle',e=>{
  if(e.currentTarget.open){favorites=readFavorites();draw()}
 });
 let vehicleGeneration=0;
 async function vehicleSummary(){
  const generation=++vehicleGeneration;
  const api=root.TablohActiveVehicle,card=doc.querySelector('.auto-vehicle');
  if(!api||!card)return;
  let db;
  try{
   // A standalone first launch precedes Garage database creation.
   try{db=await api.open()}catch(error){if(!error?.garageNotInitialized)throw error}
   const {vehicles,active}=db?await api.list(db):{vehicles:[],active:null};
   if(generation!==vehicleGeneration)return;
   card.querySelector('[data-vehicle-notice]')?.remove();
   const oldPicker=card.querySelector('[data-active-vehicle]');
   const picker=oldPicker||doc.createElement('select');
   picker.dataset.activeVehicle='';
   picker.setAttribute('aria-label',say('المركبة النشطة','Active vehicle'));
   picker.replaceChildren();
   for(const v of vehicles){
    const option=doc.createElement('option');option.value=v.id;
    option.textContent=[v.make,v.model,v.year].filter(Boolean).join(' ')||v.id;
    picker.append(option);
   }
   if(!oldPicker){
    card.querySelector('div')?.append(picker);
    picker.addEventListener('change',async()=>{
     let notice=card.querySelector('[data-vehicle-notice]');if(!notice){notice=doc.createElement('small');notice.dataset.vehicleNotice='';notice.setAttribute('role','status');card.querySelector('div')?.append(notice)}notice.textContent='';
     const next=picker.value,prior=picker.dataset.current;
     if(next===prior)return;
     // OBD sessions carry vehicle-specific data; the transport cancels a live switch.
     const event=new CustomEvent('tabloh-before-vehicle-change',{cancelable:true,detail:{from:prior,to:next}});
     if(!root.dispatchEvent(event)){
      picker.value=prior;notice.textContent=say('افصل OBD قبل تبديل المركبة.','Disconnect OBD before switching vehicle.');
      return;
     }
     picker.disabled=true;
     let connection;
     try{
      connection=await api.open();
      await api.select(connection,next);
      picker.dataset.current=next;
      await vehicleSummary();
     }catch(error){
      notice.textContent=error.message==='active-trip-vehicle-locked'?say('أنهِ الرحلة النشطة قبل تبديل المركبة.','Finish the active trip before changing vehicle.'):error.message==='active-obd-vehicle-locked'?say('افصل OBD قبل تبديل المركبة.','Disconnect OBD before changing vehicle.'):say('تعذر حفظ المركبة النشطة.','Could not save active vehicle.');
      picker.value=prior;
      picker.dataset.current=prior;
     }finally{connection?.close();picker.disabled=false}
    });
   }
   const garageButton=card.querySelector('[data-auto-action=vehicle]');
   if(!active||active.vehicleKind==='car'||!active.vehicleKind)card.dataset.proGenericVehicle='';
   else delete card.dataset.proGenericVehicle;
   const category=mode==='autohome'?(active?.vehicleKind==='motorcycle'?'motorcycle':
    ['scooter_petrol','scooter_electric'].includes(active?.vehicleKind)?'scooter':'generic'):'generic';
   const resetPhoto=()=>{
    const prior=card.querySelector('.garage-photo,.vehicle-fallback')||card.querySelector(':scope > svg:not(.appearance-vehicle-art)');
    if(prior?.dataset?.vehicleArt===category||category==='generic'&&!prior?.matches('.garage-photo,.vehicle-fallback'))return;
    const fallback=doc.createElement('span');fallback.className='vehicle-fallback';fallback.dataset.vehicleArt=category;
    fallback.innerHTML=category==='generic'?icon('car'):
     '<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+twoWheelerArt[category]+'</svg>';
    if(prior)prior.replaceWith(fallback);else card.prepend(fallback);
   };
   // An active-vehicle change invalidates the visible photo synchronously.
   // A failed or pending new image must not be attributed to the next vehicle.
   if(!active||garageButton.dataset.vehicleId!==active.id)resetPhoto();
   if(!active){
    picker.disabled=true;card.querySelector('b').textContent=say('اختر مركبة من الجراج','Choose a Garage vehicle');
    delete garageButton.dataset.vehicleId;card.querySelector('.auto-brand-logo')?.remove();return;
   }
   picker.disabled=false;
   picker.value=active.id;picker.dataset.current=active.id;
   const label=card.querySelector('b');
   label.textContent=[active.make,active.model,active.year].filter(Boolean).join(' ');
   label.dir='auto';
   garageButton.dataset.vehicleId=active.id;
   const appearance=root.TablohGarajCore?.imageFor(active);
   const photoData=typeof active.photoData==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(active.photoData)?active.photoData:null;
   let original=null;
   if(!photoData&&root.TablohModels?.preview){
    original=await root.TablohModels.preview(active,{ar:!en}).catch(()=>null);
    if(generation!==vehicleGeneration||garageButton.dataset.vehicleId!==active.id)return;
   }
   if(photoData||original||appearance){
    const photo=doc.createElement('img');photo.className='garage-photo';photo.alt=original?.label||'';photo.title=original?.label||'';photo.decoding='async';
    photo.onload=()=>{if(generation!==vehicleGeneration)return;const prior=card.querySelector('.garage-photo,.vehicle-fallback')||card.querySelector(':scope > svg:not(.appearance-vehicle-art)');if(prior)prior.replaceWith(photo);else card.prepend(photo)};
    photo.onerror=()=>{if(generation===vehicleGeneration)resetPhoto()};
    if(photoData||original||!root.TablohCompactGaraj)photo.src=photoData||original?.src||'../'+appearance;else root.TablohCompactGaraj.bind(photo,'../'+appearance);
   }else resetPhoto();
   card.querySelector('.auto-brand-logo')?.remove();
   const catalog=root.TablohGarajData,garaj=root.TablohGarajCore;
   const brand=garaj?.brandFor?.(catalog?.brands,active,catalog?.aliases);
   const path=garaj?.brandLogoFile?.(brand);
   const showFallbackBrand=()=>{
    const alias=[brand?.english,...(brand?.aliases||[]),brand?.name,active.make].find(name=>name&&root.TablohBrand?.hasLogo?.(name));
    if(!alias)return;
    const logo=root.TablohBrand.makeElement(alias);
    logo.setAttribute('aria-label',String(active.make));
    if(logo.style.backgroundImage)logo.style.backgroundImage=logo.style.backgroundImage.replace(/(["'])?assets\//g,'$1../assets/');
    logo.classList.add('auto-brand-logo');card.querySelector('div')?.prepend(logo);
   };
   if(path){
    const logo=doc.createElement('img');logo.className='auto-brand-logo';logo.alt=String(active.make);logo.decoding='async';logo.loading='lazy';
    logo.onerror=()=>{logo.remove();if(generation===vehicleGeneration&&garageButton.dataset.vehicleId===active.id)showFallbackBrand()};
    logo.src='../'+path;card.querySelector('div')?.prepend(logo);
   }else showFallbackBrand();
   bar.querySelector('strong').title=label.textContent;
  }catch{if(generation===vehicleGeneration){card.querySelector('.garage-photo')?.remove();delete card.dataset.proGenericVehicle;let notice=card.querySelector('[data-vehicle-notice]');if(!notice){notice=doc.createElement('small');notice.dataset.vehicleNotice='';notice.setAttribute('role','status');card.querySelector('div')?.append(notice)}notice.textContent=say('تعذرت قراءة الجراج؛ افتح الجراج وحاول مجددًا.','Garage could not be read; open Garage and retry.')}}
  finally{db?.close()}
 }
 root.addEventListener('tabloh-hidden-apps',draw);
 void vehicleSummary();
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void vehicleSummary()});
 root.addEventListener('tabloh-active-vehicle',()=>{void vehicleSummary()});
 root.addEventListener('tabloh-vehicle-paint',()=>{void vehicleSummary()});
 root.addEventListener('storage',e=>{if(e.key?.startsWith('tabloh:original-paint:v1:'))void vehicleSummary()});
 root.addEventListener('tabloh-favorite',e=>{const app=e.detail;if(typeof app?.packageName!=='string'||typeof app.label!=='string')return;favorites=readFavorites();const exists=favorites.some(x=>x.packageName===app.packageName);favorites=favorites.filter(x=>x.packageName!==app.packageName);if(!exists)favorites.push({packageName:app.packageName,label:app.label});favorites=favorites.slice(-24);try{localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites))}catch{}draw()});draw();
}));
})(globalThis);
