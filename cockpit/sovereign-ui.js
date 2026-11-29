/* Original Sovereign Automotive presentation. Existing sensor and media controllers own data. */
(function(root){'use strict';
const paths={nav:'M12 3 3 21l9-5 9 5Z',media:'M9 18V5l12-2v13M9 8l12-2M9 18a3 3 0 1 1-3-3c2 0 3 1 3 3Zm12-2a3 3 0 1 1-3-3c2 0 3 1 3 3Z',apps:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',gps:'M12 3v3m0 12v3M3 12h3m12 0h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',obd:'M7 5h10v4h3v10H4V9h3Zm1 8h8m-4-3v6',settings:'M4 7h16M4 17h16M8 4v6m8 4v6',back:'m14 5-7 7 7 7M7 12h14',phone:'M22 16.9v3a2 2 0 0 1-2.2 2A19 19 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.6l.5 3a2 2 0 0 1-.6 1.8l-1.6 1.5a15 15 0 0 0 6.8 6.8l1.5-1.6a2 2 0 0 1 1.8-.6l3 .5a2 2 0 0 1 1.6 1.9Z',car:'m4 11 2-6h12l2 6M3 11h18v8H3Zm3 8v2m12-2v2M6 14h2m8 0h2',play:'m9 5 11 7-11 7Z',trip:'m7 3-4 18M17 3l4 18M12 3v3m0 4v4m0 4v3',home:'m3 11 9-8 9 8M6 9v12h12V9'};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[n]||paths.settings)+'"/></svg>';
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>{
 if(!document.body.dataset.runtime)return;
 const mode=document.body.dataset.runtime,en=document.documentElement.lang==='en',say=(ar,english)=>en?english:ar,doc=document;
 if(!doc.body.dataset.driveSkin)doc.body.dataset.driveSkin='sovereign';
 if(!doc.body.dataset.driveScene)doc.body.dataset.driveScene=mode==='autohome'?'city':'horizon';
 doc.body.classList.add('sovereign-ui');
 const main=doc.getElementById('cockpit'),hero=main.querySelector('.hero-tile'),clock=doc.getElementById('time'),date=doc.getElementById('today'),panels=[...main.querySelectorAll(':scope>details')];
 const source=doc.createElement('div');source.hidden=true;while(main.firstChild)source.append(main.firstChild);main.append(source);main.className='automotive';
 const button=(a,n,label)=>'<button type="button" data-auto-action="'+a+'" aria-label="'+label+'">'+icon(n)+'<span>'+label+'</span></button>';
 main.insertAdjacentHTML('beforeend','<section class="auto-stage"><article class="auto-nav auto-surface"><header>'+icon('nav')+'<b>'+say('الملاحة','NAVIGATION')+'</b></header><div class="nav-compass">'+icon('nav')+'</div><h2>'+say('إلى أين تتجه؟','Where to next?')+'</h2><p>'+say('حدد الوجهة وافتح تطبيق الخرائط','Set your destination and open Maps')+'</p>'+button('navigation','nav',say('اختيار الوجهة','Choose destination'))+'</article><section class="auto-cluster" id="autoCluster"></section><article class="auto-media auto-surface"><header>'+icon('media')+'<b>'+say('الوسائط','MEDIA')+'</b></header><div class="media-art">'+icon('media')+'</div><h2 id="autoTrack">'+say('لا توجد وسائط مختارة','No media selected')+'</h2><p id="autoPlayback">'+say('تشغيل محلي من جهازك','Local playback from your device')+'</p><div class="auto-transport">'+button('media','media',say('اختيار ملف','Choose file'))+button('play','play',say('تشغيل / إيقاف','Play / pause'))+'</div></article><article class="auto-vehicle auto-surface">'+icon('car')+'<div><small>'+say('المركبة والرحلة','VEHICLE & TRIP')+'</small><b>'+say('بياناتك متاحة داخل الجراج','Your details are available in Garage')+'</b></div>'+button('vehicle','car',say('الجراج','Garage'))+button('trips','trip',say('الرحلات','Trips'))+'</article><section class="auto-favorites auto-surface" id="autoFavorites"></section></section><nav class="auto-dock">'+[['navigation','nav',say('الملاحة','Navigate')],['media','media',say('الوسائط','Media')],['apps','apps',say('التطبيقات','Apps')],['gps','gps','GPS'],['obd','obd','OBD'],['design','settings',say('التصميم','Design')],['launcher','home','Home']].map(x=>button(...x)).join('')+'</nav>');
 const bar=doc.querySelector('.runtime-bar');bar.classList.add('auto-status');const clockBox=doc.createElement('div');clockBox.className='auto-clock';clockBox.append(clock,date);bar.insertBefore(clockBox,bar.lastElementChild);
 const signals=doc.createElement('div');signals.className='auto-signals';bar.insertBefore(signals,bar.lastElementChild);
 for(const [id,label] of [['gpsStatus','GPS'],['obdStatus','OBD']]){const source=doc.getElementById(id),b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>open(label.toLowerCase());signals.append(b);if(source){const sync=()=>{b.title=source.textContent||say('غير نشط','Inactive');b.setAttribute('aria-label',label+': '+b.title)};const observer=new MutationObserver(sync);observer.observe(source,{childList:true,subtree:true,characterData:true});sync();root.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}}
 doc.getElementById('autoCluster').append(hero);hero.querySelector('.eyebrow').textContent=say('السرعة الفعلية','LIVE SPEED');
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
 const ids={navigation:'navigationPanel',media:'localMediaPanel',apps:'driveAppsPanel',gps:'gpsPanel',obd:'obdWifi',design:'driveStudio',launcher:'driveLauncherPanel'};
 const closeAll=()=>panels.forEach(p=>p.open=false);
 const open=action=>{const p=doc.getElementById(ids[action]);if(p){closeAll();p.open=true;p.querySelector('button:not([disabled]),input:not([disabled])')?.focus()}};
 panels.forEach(p=>main.append(p));
 main.addEventListener('click',e=>{const b=e.target.closest('[data-auto-action]');if(!b)return;const a=b.dataset.autoAction;if(ids[a])return open(a);if(a==='phone'){
   const native=root.TablohDriveNative?.plugin('TablohDrive');
   if(native?.openDialer)void native.openDialer().catch(()=>root.alert(say('لا يوجد تطبيق هاتف متاح على هذا الجهاز.','No dialer available on this device.')));
   else root.alert(say('فتح الهاتف متاح على أجهزة Android المدعومة.','Phone shortcut requires compatible Android.'));
  }if(a==='vehicle')location.assign('../index.html#/cars');if(a==='trips')location.assign('../trips/index.html');if(a==='play'){const p=doc.getElementById('mediaPlayer');if(!p?.getAttribute('src'))return open('media');if(p.paused)void p.play().catch(()=>open('media'));else p.pause()}});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape')closeAll()});
 const player=doc.getElementById('mediaPlayer'),picker=doc.getElementById('mediaLocalFile');
 const sync=()=>{doc.getElementById('autoTrack').textContent=picker?.files?.[0]?.name||say('لا توجد وسائط مختارة','No media selected');doc.getElementById('autoPlayback').textContent=player?.getAttribute('src')?(player.paused?say('متوقف مؤقتًا','Paused'):say('قيد التشغيل','Playing')):say('تشغيل محلي من جهازك','Local playback from your device')};
 ['play','pause','ended','emptied','loadedmetadata'].forEach(e=>player?.addEventListener(e,sync));picker?.addEventListener('change',sync);
 let favorites=[];try{favorites=JSON.parse(localStorage.getItem('3al-tabloh:drive:favorites:v1')||'[]');if(!Array.isArray(favorites))favorites=[]}catch{}
 function draw(){const box=doc.getElementById('autoFavorites');box.replaceChildren();const title=doc.createElement('small');title.textContent=say('المفضلة','FAVORITES');box.append(title);const list=doc.createElement('div');list.className='precision-favorite-list';box.append(list);favorites.slice(0,24).forEach(app=>{if(typeof app?.packageName!=='string'||typeof app.label!=='string')return;const b=doc.createElement('button');
 const badge=doc.createElement('span');badge.className='auto-fav-icon';badge.innerHTML=icon('apps');
 b.append(badge);
 const plugin=root.TablohDriveNative?.plugin('TablohDrive');
 if(plugin?.getAppIcon)void plugin.getAppIcon({packageName:app.packageName}).then(result=>{
  const src=result?.dataUrl;
  if(b.isConnected&&typeof src==='string'&&src.startsWith('data:image/png;base64,')&&src.length<=70000){
   const image=doc.createElement('img');image.src=src;image.alt='';image.decoding='async';
   badge.replaceChildren(image);
  }
 }).catch(()=>{});
 const label=doc.createElement('span');label.textContent=app.label;label.dir='auto';b.title=app.label;b.append(label);b.onclick=async()=>{try{const plugin=root.TablohDriveNative.plugin('TablohDrive');if(!plugin)return open('apps');await plugin.launchApp({packageName:app.packageName})}catch{open('apps')}};list.append(b)});const add=doc.createElement('button');add.innerHTML=icon('apps');const label=doc.createElement('span');label.textContent=say('إضافة تطبيق','Add app');add.append(label);add.onclick=()=>open('apps');list.append(add)}
 async function vehicleSummary(){try{if(!root.indexedDB?.databases)return;const names=await indexedDB.databases();if(!names.some(x=>x.name==='3alTablohDB'))return;const request=indexedDB.open('3alTablohDB');request.onupgradeneeded=()=>request.transaction.abort();request.onsuccess=()=>{const db=request.result;if(!db.objectStoreNames.contains('vehicles')||!db.objectStoreNames.contains('settings')){db.close();return}const tx=db.transaction(['vehicles','settings'],'readonly'),vs=tx.objectStore('vehicles').getAll(),selected=tx.objectStore('settings').get('activeVehicleId');tx.oncomplete=()=>{const rows=vs.result||[],v=rows.find(x=>x.id===selected.result?.value)||rows.find(x=>x.status==='active')||rows[0];if(v){const label=doc.querySelector('.auto-vehicle b');const year=/^[0-9]{4}$/.test(String(v.year))?new Intl.NumberFormat(en?'en-GB':'ar-EG',{useGrouping:false}).format(Number(v.year)):v.year;
 label.textContent=[v.make,v.model,year].filter(Boolean).join(' ');
 label.dir='auto';
 // Only local packaged manufacturer artwork; keep its transparent PNG untouched.
 // Missing logos fail closed to the original vector car, never an external URL.
 const slug=String(v.make||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 if(slug&&slug.length<=35){
  const logo=doc.createElement('img');logo.className='auto-brand-logo';
  logo.alt=String(v.make);logo.decoding='async';logo.loading='lazy';
  logo.src='../assets/garaj/Brand-Logos/'+slug+'.png';
  logo.onerror=()=>logo.remove();
  const old=doc.querySelector('.auto-vehicle .auto-brand-logo');old?.remove();
  doc.querySelector('.auto-vehicle > div')?.prepend(logo);
 }
 bar.querySelector('strong').title=label.textContent}db.close()};tx.onabort=()=>db.close()}}catch{}}
 void vehicleSummary();
 root.addEventListener('tabloh-favorite',e=>{const app=e.detail;if(typeof app?.packageName!=='string'||typeof app.label!=='string')return;const exists=favorites.some(x=>x.packageName===app.packageName);favorites=favorites.filter(x=>x.packageName!==app.packageName);if(!exists)favorites.push({packageName:app.packageName,label:app.label});favorites=favorites.slice(-24);try{localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify(favorites))}catch{}draw()});draw();
}));
})(globalThis);
