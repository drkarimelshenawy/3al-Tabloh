/* Android Smart Cockpit: foreground, opt-in OSM basemap using the existing GPS session. */
(function(root){'use strict';
 const PREF='3al-tabloh:cockpit-live-map:v1',MAX_AGE=15000;
 function validFix(f,now=Date.now()){
  return !!f&&Number.isFinite(now)&&Number.isFinite(f.timestamp)&&f.timestamp<=now+2000&&now-f.timestamp<=MAX_AGE&&
   Number.isFinite(f.lat)&&Math.abs(f.lat)<=85.05112878&&Number.isFinite(f.lon)&&Math.abs(f.lon)<=180&&
   Number.isFinite(f.accuracy)&&f.accuracy>=0&&f.accuracy<=50;
 }
 function tilePermission(enabled,visible,fix,agent,now=Date.now()){
  return enabled===true&&visible===true&&validFix(fix,now)&&typeof agent==='string'&&agent.includes('3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)');
 }
 // Speed-dependent zoom with hysteresis; manual gestures suspend follow/auto zoom.
 function zoomBand(kmh,current=16){
  if(!Number.isFinite(kmh)||kmh<0||kmh>360)return current;
  if(current===15)return kmh>=85?14:kmh<=32?16:15;
  if(current===14)return kmh<=70?(kmh<=32?16:15):14;
  return kmh>=85?14:kmh>=45?15:16;
 }
 function tripSummary(s){
  if(!s||s.error||s.statistics!==true||!['running','paused'].includes(s.phase)||!Number.isFinite(s.distanceM)||s.distanceM<0||!Number.isFinite(s.durationMs)||s.durationMs<0)return null;
  return {km:(s.distanceM/1000).toFixed(1),minutes:Math.floor(s.durationMs/60000),paused:s.phase==='paused'};
 }
 if(typeof module==='object'&&module.exports)module.exports={validFix,tilePermission,tripSummary,zoomBand};
 const doc=root.document;if(!doc)return;
 function init(){
  if(!root.Capacitor?.isNativePlatform?.()||!['drive','autohome'].includes(doc.body.dataset.runtime))return;
  const preview=doc.querySelector('.auto-nav .nav-compass'),L=root.L,gpsStart=doc.getElementById('gpsStart');
  if(!preview||!gpsStart)return;
  const en=doc.documentElement.lang==='en',t=(ar,english)=>en?english:ar;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const svg=preview.querySelector('svg'),card=preview.parentElement;
  let enabled=false,dark=true;try{enabled=root.localStorage.getItem(PREF)==='yes';dark=root.localStorage.getItem(PREF+':theme')!=='light'}catch{}
  let lastFix=null,map=null,tiles=null,marker=null,canvas=null,follow=true,lastPan=0,disposed=false,resize=null,tileFailed=false,tileReady=false,tripAt=0,lastSpeed=null,lastZoom=0,band=16,manualZoom=false,adjusting=false;
  let gpsPhase='stopped',retrying=false;
  const hint=el('span');hint.className='cockpit-v4-map-hint';hint.id='liveMapHint';hint.setAttribute('role','status');hint.hidden=true;preview.append(hint);
  const quick=el('button');quick.type='button';quick.className='cockpit-v4-map-control cockpit-v4-quick-map';
  quick.setAttribute('aria-describedby',hint.id);
  card.classList.add('cockpit-v4-map-card');card.append(quick);
  quick.onclick=()=>{void showLocation()};
  const tripButton=doc.querySelector('.precision-trip'),vehicleLabel=doc.querySelector('.auto-vehicle small');
  const tripLabel=tripButton?.textContent,vehicleBase=vehicleLabel?.textContent;
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  const allowed=()=>!disposed&&tilePermission(enabled,!doc.hidden,lastFix,root.navigator?.userAgent);
  function message(s){if(hint.textContent!==s)hint.textContent=s;hint.hidden=!s}
  function quickState(){
   const waiting=retrying||['request','waiting'].includes(gpsPhase);
   const retry=['error','error-active','weak','denied'].includes(gpsPhase);
   quick.hidden=!!map||!root.TablohGpsScreen||!L;
   quick.disabled=waiting||!safe();
   const label=waiting?t('جارٍ تحديد موقعك…','Finding your location…'):retry?t('إعادة محاولة تحديد الموقع','Retry location'):t('عرض خريطة موقعي','Show my location map');
   if(quick.textContent!==label)quick.textContent=label;
  }
  function stopMap(){
   resize?.disconnect();resize=null;if(map){map.remove();map=null}canvas?.remove();canvas=null;tiles=null;marker=null;follow=true;tileFailed=false;tileReady=false;lastPan=0;lastZoom=0;band=16;manualZoom=false;
   delete preview.dataset.liveMap;if(svg)svg.style.opacity='';
  }
  function status(){
   quickState();
   if(!enabled||disposed||doc.hidden){message('');return}
   if(!root.TablohGpsScreen){message(t('خدمة الموقع غير متاحة على الجهاز ده.','Location is unavailable on this device.'));return}
   if(!L){message(t('محرك الخريطة غير متاح','Map engine unavailable'));return}
   if(!root.navigator?.userAgent?.includes('3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)')){message(t('تعذر التحقق من هوية طلبات الخريطة','Map request identity unavailable'));return}
   if(!validFix(lastFix)){
    const reason={
     denied:t('اسمح بالموقع الدقيق من إعدادات Android.','Allow precise location in Android settings.'),
     weak:t('إشارة الموقع ضعيفة. جرّب في مكان مفتوح.','Weak GPS signal. Try in an open area.'),
     error:t('تعذر تحديد الموقع. تأكد إن خدمة الموقع شغالة.','Location unavailable. Check that location services are on.'),
     'error-active':t('انقطعت إشارة الموقع. أعد المحاولة.','GPS signal lost. Try again.')
    };
    message(reason[gpsPhase]||(['request','waiting'].includes(gpsPhase)?'':t('اضغط الزر لتحديد موقعك.','Tap the button to locate yourself.')));return;
   }
   message(tileFailed?t('تعذر تحميل خريطة الطرق. تحقق من الإنترنت أو اختر وجهة.','Road map could not load. Check internet or choose a destination.'):tileReady?'':t('تحميل الخريطة…','Loading map…'));
  }
  function setInteraction(){
   if(!map)return;const allow=safe();
   for(const name of ['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'])map[name]?.[allow?'enable':'disable']();
   // Zoom controls cannot be operated while the driving safety lock is active.
   canvas?.classList.toggle('cockpit-v4-locked',!allow);
   if(!allow){follow=true;manualZoom=false}
  }
  function createMap(){
   if(!allowed()||!L||map)return;
   canvas=el('div');canvas.className='cockpit-v4-map';canvas.classList.toggle('cockpit-v4-dark',dark);canvas.setAttribute('aria-label',t('خريطة الموقع الحالي','Current location map'));
   preview.prepend(canvas);preview.dataset.liveMap='true';if(svg)svg.style.opacity='0';
   try{
    map=L.map(canvas,{zoomControl:true,attributionControl:true,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,scrollWheelZoom:false,worldCopyJump:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1}).setView([lastFix.lat,lastFix.lon],16);
    map.attributionControl.setPrefix(false);
    map.zoomControl.setPosition('bottomleft');
    tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{minZoom:2,maxZoom:19,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false,noWrap:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'});
    tiles.on('tileerror',()=>{tileFailed=true;status()});
    tiles.on('tileload',()=>{tileReady=true;status()});
    tiles.addTo(map);
    const icon=L.divIcon({className:'cockpit-v4-position',html:'<span></span>',iconSize:[20,20],iconAnchor:[10,10]});
    marker=L.marker([lastFix.lat,lastFix.lon],{icon,interactive:false,keyboard:false}).addTo(map);
    map.on('dragstart',()=>{follow=false});
    map.on('zoomstart',()=>{if(!adjusting)manualZoom=true});
    // Do not trigger the old preview's click/keyboard navigation when using Leaflet.
    canvas.addEventListener('click',event=>event.stopPropagation());
    canvas.addEventListener('keydown',event=>event.stopPropagation());
    const recenter=el('button',t('موقعي','My location'));recenter.type='button';recenter.className='cockpit-v4-map-control';
    recenter.onclick=event=>{event.stopPropagation();if(!allowed()||!safe())return;follow=true;manualZoom=false;band=zoomBand(lastSpeed,16);adjusting=true;try{map.setView([lastFix.lat,lastFix.lon],band,{animate:false})}finally{adjusting=false}};canvas.append(recenter);
    // Attribution and Leaflet controls remain native Leaflet elements. No prefetch or custom caching.
    if(root.ResizeObserver){resize=new root.ResizeObserver(()=>{if(map&&!doc.hidden)map.invalidateSize({pan:false,debounceMoveend:true})});resize.observe(canvas)}
    setInteraction();status();
   }catch{stopMap();quickState();message(t('تعذر عرض الخريطة؛ الملاحة الخارجية متاحة','Map unavailable; external navigation remains available'))}
  }
  function draw(){
   if(!allowed()||!L){if(map||canvas)stopMap();status();return}
   if(!map)createMap();
   if(!map||!marker)return;
   const point=[lastFix.lat,lastFix.lon];marker.setLatLng(point);
   const symbol=marker.getElement()?.querySelector('span');
   if(symbol){symbol.classList.toggle('heading',Number.isFinite(lastFix.heading));symbol.style.transform=Number.isFinite(lastFix.heading)?'rotate('+lastFix.heading+'deg)':''}
   const now=Date.now();
   if(follow&&!manualZoom&&Number.isFinite(lastSpeed)&&now-lastZoom>=15000){const next=zoomBand(lastSpeed,band);if(next!==band){band=next;lastZoom=now;adjusting=true;try{map.setView(point,band,{animate:false})}finally{adjusting=false}}}
   if(follow&&now-lastPan>=5000&&map.distance(map.getCenter(),point)>20){lastPan=now;map.panTo(point,{animate:false})}
   status();
  }
  async function showLocation(dialog){
   if(disposed||doc.hidden||!safe()||retrying||!L||!root.TablohGpsScreen)return;
   if(!enabled){
    if(!root.confirm(t('خريطة موقعك تستخدم الإنترنت وتطلب أجزاء الخريطة من OpenStreetMap. لا نحفظ موقعك هنا. هل تعرض الخريطة؟','Your location map uses the internet to request visible map tiles from OpenStreetMap. It does not save your location here. Show the map?')))return;
    enabled=true;try{root.localStorage.setItem(PREF,'yes')}catch{}
   }
   if(typeof dialog?.close==='function'&&dialog.open)dialog.close();
   if(validFix(lastFix)){draw();map?.panTo([lastFix.lat,lastFix.lon],{animate:false});return}
   if(!gpsStart.disabled)gpsStart.click();
   else if(['error-active','weak'].includes(gpsPhase)){
    retrying=true;quickState();
    try{await root.TablohGpsScreen.retry()}finally{retrying=false;status()}
   }
   draw();
  }
  function toggle(dialog){
   if(!safe())return;
   if(!enabled){void showLocation(dialog);return}
   enabled=false;try{root.localStorage.setItem(PREF,'no')}catch{}stopMap();status();
  }
  root.TablohCockpitV4=Object.freeze({addMapControls(dialog){
   const b=el('button',enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map'));b.type='button';b.className='cockpit-v4-map-control';
   b.onclick=()=>{toggle(dialog);b.textContent=enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map')};dialog.append(b);
   const locate=el('button',t('تشغيل GPS / العودة إلى موقعي','Start GPS / recenter'));locate.type='button';locate.className='cockpit-v4-map-control';locate.hidden=!enabled;
   locate.onclick=()=>{if(enabled&&safe()){follow=true;manualZoom=false;void showLocation(dialog)}};dialog.append(locate);
   const theme=el('button',dark?t('خريطة فاتحة','Light map'):t('خريطة داكنة','Dark map'));theme.type='button';theme.className='cockpit-v4-map-control';theme.hidden=!enabled;
   theme.onclick=()=>{if(!safe())return;dark=!dark;try{root.localStorage.setItem(PREF+':theme',dark?'dark':'light')}catch{}canvas?.classList.toggle('cockpit-v4-dark',dark);theme.textContent=dark?t('خريطة فاتحة','Light map'):t('خريطة داكنة','Dark map')};dialog.append(theme);
   b.addEventListener('click',()=>{locate.hidden=!enabled;theme.hidden=!enabled});
   const refresh=()=>{b.textContent=enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map');locate.hidden=!enabled;theme.hidden=!enabled};
   (dialog.closest('details')||dialog).addEventListener('toggle',refresh);
  }});
  function clearTrip(){if(tripButton&&tripLabel!==undefined){tripButton.textContent=tripLabel;tripButton.removeAttribute('title')}if(vehicleLabel&&vehicleBase!==undefined)vehicleLabel.textContent=vehicleBase;tripAt=0}
  root.addEventListener('tabloh-trip-summary',event=>{
   if(doc.hidden)return;const s=tripSummary(event.detail);if(!s){clearTrip();return}
   tripAt=Date.now();const summary=s.km+' km · '+s.minutes+' min'+(s.paused?t(' · متوقفة',' · paused'):'');
   if(tripButton){tripButton.textContent=summary;tripButton.title=t('الرحلة: ','Trip: ')+summary}
   if(vehicleLabel&&doc.body.dataset.runtime==='autohome')vehicleLabel.textContent=summary;
  });
  root.addEventListener('tabloh-gps-fix',event=>{gpsPhase=event.detail?.phase||'stopped';lastFix=validFix(event.detail?.fix)?event.detail.fix:null;draw()});
  root.addEventListener('tabloh-speed',event=>{lastSpeed=Number.isFinite(event.detail?.kmh)?event.detail.kmh:null;setInteraction();quickState()});
  const timer=root.setInterval(()=>{if(doc.hidden)return;if(!allowed()&&map)stopMap();status();if(tripAt&&Date.now()-tripAt>7000)clearTrip()},2000);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){lastSpeed=null;lastFix=null;stopMap();message('');clearTrip()}else status()});
  root.addEventListener('pagehide',()=>{disposed=true;lastFix=null;root.clearInterval(timer);stopMap();clearTrip();message('')},{once:true});
  status();
 }
 doc.addEventListener('tabloh-cockpit-ready',init,{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
