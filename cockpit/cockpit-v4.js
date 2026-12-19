/* Android Smart Cockpit: foreground, opt-in OSM basemap using the existing GPS session. */
(function(root){'use strict';
 const PREF='3al-tabloh:cockpit-live-map:v1',MAX_AGE=15000;
 function validFix(f,now=Date.now(),maxAccuracy=50){
  return !!f&&Number.isFinite(now)&&Number.isFinite(f.timestamp)&&f.timestamp<=now+2000&&now-f.timestamp<=MAX_AGE&&
   Number.isFinite(f.lat)&&Math.abs(f.lat)<=85.05112878&&Number.isFinite(f.lon)&&Math.abs(f.lon)<=180&&
   Number.isFinite(f.accuracy)&&f.accuracy>=0&&f.accuracy<=maxAccuracy;
 }
 const mapFixValid=(f,now=Date.now())=>validFix(f,now,150);
 function tilePermission(enabled,visible,fix,agent,now=Date.now()){
  return enabled===true&&visible===true&&mapFixValid(fix,now)&&typeof agent==='string'&&agent.includes('3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)');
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
 const routeColor=(mode,theme,layout)=>mode==='drive'&&layout==='on-the-road'?'#73f1ac':mode==='drive'&&theme==='day-sport'?'#ee6209':mode==='drive'&&theme==='night-gt'?'#28c9e9':'#45dff6';
 if(typeof module==='object'&&module.exports)module.exports={validFix,mapFixValid,tilePermission,tripSummary,zoomBand,routeColor};
 const doc=root.document;if(!doc)return;
 function init(){
  if(!root.Capacitor?.isNativePlatform?.()||!['drive','autohome'].includes(doc.body.dataset.runtime))return;
  const preview=doc.querySelector('.auto-nav .nav-compass'),L=root.L,gpsStart=doc.getElementById('gpsStart');
  if(!preview||!gpsStart)return;
  const isDrive=doc.body.dataset.runtime==='drive',headingUI=isDrive?root.TablohMapHeading:null;
  const presentation=isDrive?root.TablohVehiclePresentation:null;
  const en=doc.documentElement.lang==='en',t=(ar,english)=>en?english:ar;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const svg=preview.querySelector('svg'),card=preview.parentElement;
  let enabled=false,dark=true;try{enabled=!isDrive&&root.localStorage.getItem(PREF)==='yes';dark=root.localStorage.getItem(PREF+':theme')!=='light'}catch{}
  let navigationGuiding=false,fullMapVisible=false,vectorCardVisible=false,standbyVisible=false;
  let navigationRoute=null,liveRoute=null,remainingRoute=null,routeRenderer=null,nextTurn=null,routeIndex=0,paintedIndex=0,recenter=null;
  const turnMarker=root.TablohMapTurns?.create(L);
  let lastFix=null,map=null,tiles=null,marker=null,canvas=null,follow=true,lastPan=0,disposed=false,resize=null,tileWatch=null,tilePhase='loading',tripAt=0,lastSpeed=null,lastZoom=0,band=16,manualZoom=false,adjusting=false;
  let mapVisible=false,routeDirty=false,cardFollowAfter=0,cardTouches=0;
  const routeCredit='Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a>';
  let hasRouteCredit=false,creditMap=null;
  function syncRouteCredit(){
   if(creditMap&&(!hasRouteCredit||creditMap!==map)){
    creditMap.attributionControl?.removeAttribution(routeCredit);creditMap=null;
   }
   if(hasRouteCredit&&map&&creditMap!==map&&map.attributionControl?.addAttribution){
    map.attributionControl.addAttribution(routeCredit);creditMap=map;
   }
  }
  function noteCardExploration(){if(isDrive&&navigationGuiding)cardFollowAfter=Date.now()+10000;}
  let compass=null,gpsPhase='stopped',retrying=false,lastKnown=null,drawnPoint=null,drawnAt=0,markerFrame=null,canvasOpen=null,detachFollow=null;
  function cancelMarker(){if(markerFrame!==null){root.cancelAnimationFrame?.(markerFrame);markerFrame=null}detachFollow?.()}
  function paintMarker(point,animate,target=null){
   cancelMarker();const from=drawnPoint,interval=lastFix.timestamp-drawnAt;drawnAt=lastFix.timestamp;
   const place=p=>{drawnPoint=p;marker?.setLatLng(p);paintOverlays()};
   const canAnimate=animate&&from&&interval>0&&interval<=6000&&root.requestAnimationFrame&&map.distance(from,point)<=240&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
   if(target){
    map.stop?.();
    const span=map.distance(map.getCenter(),target);
    if(!canAnimate||span<1||!map.off||!map.once){place(point);map.panTo(target,{animate:false});return;}
    const delta=((point[1]-from[1]+540)%360)-180;
    const move=()=>{const f=Math.max(0,Math.min(1,1-map.distance(map.getCenter(),target)/span));place([from[0]+(point[0]-from[0])*f,((from[1]+delta*f+540)%360)-180])};
    const finish=()=>{detachFollow?.();place(point)};
    detachFollow=()=>{map.off('move',move);map.off('moveend',finish);detachFollow=null};
    map.on('move',move);map.once('moveend',finish);map.panTo(target,{animate:true,duration:.55,easeLinearity:.35});return;
   }
   if(!canAnimate){place(point);return}
   const lonDelta=((point[1]-from[1]+540)%360)-180;let start=null;
   const tick=now=>{if(start===null)start=now;const t=Math.min(1,(now-start)/Math.max(280,Math.min(850,interval*.72)));
    place([from[0]+(point[0]-from[0])*t,((from[1]+lonDelta*t+540)%360)-180]);
    markerFrame=t<1?root.requestAnimationFrame(tick):null;
   };
   markerFrame=root.requestAnimationFrame(tick);
  }
  const hint=el('span');hint.className='cockpit-v4-map-hint';hint.id='liveMapHint';hint.setAttribute('role','status');hint.hidden=true;preview.append(hint);
  const quick=el('button');quick.type='button';quick.className='cockpit-v4-map-control cockpit-v4-quick-map';
  quick.setAttribute('aria-describedby',hint.id);
  card.classList.add('cockpit-v4-map-card');card.append(quick);
  quick.onclick=()=>{void showLocation()};
  const tripButton=doc.querySelector('.precision-trip'),vehicleLabel=doc.querySelector('.auto-vehicle small');
  const tripLabel=tripButton?.textContent,vehicleBase=vehicleLabel?.textContent;
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  const compactSlotReplaced=()=>!isDrive&&card.classList.contains('autohome-slot-custom');
  const hiddenByHomeLayout=()=>!isDrive&&!!doc.body.dataset.proHomeLayout&&doc.body.dataset.proHomeMiniMap!=='true';
  const blocked=()=>hiddenByHomeLayout()||fullMapVisible||vectorCardVisible||standbyVisible||compactSlotReplaced()||(isDrive&&doc.body.dataset.proMapVisible==='false');
  const allowed=()=>!blocked()&&!disposed&&tilePermission(enabled,!doc.hidden,lastFix,root.navigator?.userAgent);
  function message(s){if(hint.textContent!==s)hint.textContent=s;hint.hidden=!s}
  function quickState(){
   const waiting=retrying||['request','waiting','recovering'].includes(gpsPhase);
   const retry=['error','error-active','weak','denied'].includes(gpsPhase);
   // Drive uses the eye to opt in. After opt-in, keep a recovery action visible if GPS is denied or lost before a map exists.
   quick.hidden=(isDrive&&!enabled)||!!map||blocked()||!root.TablohGpsScreen||!L;
   quick.disabled=waiting||!safe();
   const label=waiting?t('جارٍ تحديد موقعك…','Finding your location…'):retry?t('إعادة محاولة تحديد الموقع','Retry location'):t('عرض خريطة موقعي','Show my location map');
   const short=doc.body.dataset.runtime==='drive'&&retry?t('إعادة المحاولة','Retry location'):label;
   if(quick.textContent!==short)quick.textContent=short;
   quick.setAttribute('aria-label',label);
  }
  function clearMapRoute(){
   liveRoute?.remove();liveRoute=null;remainingRoute?.remove();remainingRoute=null;paintedIndex=0;routeRenderer?.remove();routeRenderer=null;
  }
  function paintOverlays(){
   if(!mapVisible)return;
   turnMarker?.draw(map,nextTurn,drawnPoint);
   if(recenter&&presentation){
    const outside=!follow&&navigationGuiding&&presentation.offscreen(map,drawnPoint);
    const label=outside?t('الرجوع لموقعي','Return to my location'):t('موقعي','My location');
    recenter.setAttribute('aria-label',label);recenter.title=label;
    recenter.classList.toggle('tabloh-return-to-location',outside);
   }
  }
  function paintRemaining(){
   if(!mapVisible||!presentation||!remainingRoute||!navigationRoute||routeIndex===paintedIndex)return;
   paintedIndex=routeIndex;
   liveRoute.setStyle?.({color:routeIndex>0?'#798995':themeRouteColor(),weight:routeIndex>0?4:6,opacity:routeIndex>0?.74:.96});
   const rest=routeIndex>0?presentation.remainingLine(navigationRoute.map(([lat,lon])=>[lon,lat]),routeIndex):[];
   remainingRoute.setLatLngs?.(rest.map(([lon,lat])=>[lat,lon]));
  }
  const themeRouteColor=()=>doc.body.dataset.runtime==='drive'&&doc.body.dataset.p7Theme==='titanium-metal'?(doc.body.dataset.p7Mode==='light'?'#654d7d':'#e1c3eb'):doc.body.dataset.runtime==='drive'&&doc.body.dataset.p7Theme==='silver-light'?(doc.body.dataset.p7Mode==='light'?'#2d638d':'#91cdf6'):doc.body.dataset.runtime==='drive'&&doc.body.dataset.p7Theme==='obsidian'?(doc.body.dataset.p7Mode==='light'?'#933b20':'#f1ba90'):routeColor(doc.body.dataset.runtime,doc.body.dataset.cockpitTheme,doc.body.dataset.proLayout);
  function paintRoutePalette(){
   if(!mapVisible)return;
   const color=themeRouteColor();
   liveRoute?.setStyle?.({color:paintedIndex>0?'#798995':color});
   remainingRoute?.setStyle?.({color});
  }
  function paintRoute(){
   if(!mapVisible){routeDirty=true;return}
   routeDirty=false;clearMapRoute();
   paintOverlays();
   if(!map||!navigationRoute)return;
   // Legacy compass rules style all descendant SVGs; an isolated Leaflet canvas keeps route geometry aligned.
   routeRenderer=L.canvas({padding:.25});
   if(routeRenderer){
    const style={renderer:routeRenderer,color:themeRouteColor(),weight:6,opacity:.96,interactive:false,lineJoin:'round'};
    liveRoute=L.polyline(navigationRoute,style).addTo(map);
    if(presentation){remainingRoute=L.polyline([],style).addTo(map);paintRemaining()}
   }
  }
  function stopMap(){
   clearMapRoute();turnMarker?.clear();
   mapVisible=false;tileWatch?.dispose();tileWatch=null;
   cancelMarker();canvasOpen?.abort();canvasOpen=null;drawnAt=0;drawnPoint=null;resize?.disconnect();resize=null;compass?.destroy();compass=null;if(map){map.remove();map=null}canvas?.remove();canvas=null;tiles=null;marker=null;follow=true;cardFollowAfter=0;cardTouches=0;tilePhase='loading';lastPan=0;lastZoom=0;band=16;manualZoom=false;
   delete preview.dataset.liveMap;if(svg)svg.style.opacity='';
  }
  function status(){
   quickState();if(!navigationGuiding)compass?.update(validFix(lastFix)?lastFix.heading:null);
   if(!enabled||disposed||doc.hidden){message('');return}
   if(!root.TablohGpsScreen){message(t('خدمة الموقع غير متاحة على الجهاز ده.','Location is unavailable on this device.'));return}
   if(!L){message(t('محرك الخريطة غير متاح','Map engine unavailable'));return}
   if(!root.navigator?.userAgent?.includes('3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)')){message(t('تعذر التحقق من هوية طلبات الخريطة','Map request identity unavailable'));return}
   const roadProblem={
    offline:t('الاتصال مقطوع','Connection offline'),
    failed:t('تعذر تحميل خريطة الطرق. راجع الإنترنت.','Road map could not load. Check the connection.'),
    partial:t('بعض أجزاء الخريطة لم تتحمّل','Some map tiles did not load')
   }[tilePhase];
   if(!mapFixValid(lastFix)){
    if((map||fullMapVisible)&&lastKnown){
     const stale=t('GPS منقطع · آخر موقع معروف','GPS lost · Last known location');
     message(roadProblem?stale+' · '+roadProblem:stale);return;
    }
    const reason={
     denied:t('اسمح بالموقع الدقيق من إعدادات Android.','Allow precise location in Android settings.'),
     weak:t('إشارة الموقع ضعيفة','Weak GPS signal. Try in an open area.'),
     error:t('GPS غير متاح','Location unavailable. Check that location services are on.'),
     'error-active':t('إشارة GPS منقطعة','GPS signal lost. Try again.'),
     recovering:t('بنحاول نستعيد إشارة الموقع','Reconnecting to location')
    };
    message(reason[gpsPhase]||(['request','waiting'].includes(gpsPhase)?t('جارٍ تحديد الموقع…','Finding location…'):t('اضغط لتحديد موقعك','Tap to locate yourself')));return;
   }
   message(roadProblem||(tilePhase==='loading'?t('تحميل الخريطة…','Loading map…'):validFix(lastFix)?'':t('موقع تقريبي','Approximate location')));
  }
  function setMapVisible(value){
   if(mapVisible===value||!map)return;
   mapVisible=value;canvas.hidden=!value;tileWatch?.setVisible(value);
   compass?.setSuspended(!value);
   if(value){
    if(root.TablohMapTiles?.sized(canvas)??true)map.invalidateSize({pan:false,debounceMoveend:true});
    if(routeDirty)paintRoute();else{paintRoutePalette();paintOverlays();paintRemaining()}
   }else{cancelMarker();map.stop()}
  }
  function setInteraction(){
   if(!mapVisible)return;const allow=safe();
   for(const name of ['dragging','touchZoom','touchRotate','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'])map[name]?.[allow?'enable':'disable']();
   // Zoom controls cannot be operated while the driving safety lock is active.
   canvas?.classList.toggle('cockpit-v4-locked',!safe());
   if(!allow){follow=true;compass?.setExploring(false);manualZoom=false}
  }
  function createMap(){
   if(!allowed()||!L||map)return;
   canvas=el('div');canvas.className='cockpit-v4-map';canvas.classList.toggle('cockpit-v4-dark',dark);canvas.setAttribute('aria-label',t('خريطة الموقع الحالي','Current location map'));
   preview.prepend(canvas);preview.dataset.liveMap='true';if(svg)svg.style.opacity='0';
   try{
    map=L.map(canvas,{...headingUI?.options,trackResize:false,zoomControl:true,attributionControl:true,zoomAnimation:true,fadeAnimation:false,markerZoomAnimation:true,scrollWheelZoom:false,worldCopyJump:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1}).setView([lastFix.lat,lastFix.lon],band);
    mapVisible=true;
    map.attributionControl.setPrefix(false);syncRouteCredit();
    map.zoomControl.setPosition('topleft');
    tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{minZoom:2,maxZoom:19,keepBuffer:3,updateWhenIdle:false,updateInterval:180,updateWhenZooming:false,noWrap:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'});
    tileWatch=root.TablohMapTiles?.watch(tiles,phase=>{tilePhase=phase;status()});
    tileWatch?.setVisible(true);
    function attach(){
     if(!mapVisible||!(root.TablohMapTiles?.sized(canvas)??true))return;
     map.invalidateSize({pan:false,debounceMoveend:true});
     if(!map.hasLayer(tiles))tiles.addTo(map);
    }
    attach();
    const icon=presentation?.vehicleIcon(L)||L.divIcon({className:'cockpit-v4-position',html:'<span></span>',iconSize:[20,20],iconAnchor:[10,10]});
    marker=L.marker([lastFix.lat,lastFix.lon],{icon,interactive:false,keyboard:false,zIndexOffset:450,rotateWithView:!presentation}).addTo(map);drawnPoint=[lastFix.lat,lastFix.lon];
    map.on('dragstart rotatestart',()=>{follow=false;noteCardExploration();cancelMarker();compass?.setExploring(true);paintOverlays()});
    map.on('dragend rotateend zoomend',()=>{if(!follow)noteCardExploration()});
    canvasOpen=new AbortController();
    const cardPointers=new Set();
    canvas.addEventListener('pointerdown',e=>{cardPointers.add(e.pointerId);cardTouches=cardPointers.size},{signal:canvasOpen.signal});
    const finished=e=>{if(!cardPointers.delete(e.pointerId))return;cardTouches=cardPointers.size;if(!follow)noteCardExploration()};
    root.addEventListener('pointerup',finished,{signal:canvasOpen.signal});root.addEventListener('pointercancel',finished,{signal:canvasOpen.signal});
    map.on('moveend zoomend',paintOverlays);
    map.on('rotate',()=>{if(!navigationGuiding||!follow)presentation?.paintVehicle(marker,map,validFix(lastFix)?lastFix.heading:null);paintOverlays()});
    map.on('zoomstart',()=>{if(!adjusting)manualZoom=true});
    // Do not trigger the old preview's click/keyboard navigation when using Leaflet.
    canvas.addEventListener('click',event=>event.stopPropagation());
    const openLiveMap=event=>{
     if(!safe()||!map)return;
     const c=event?.latlng||map.getCenter(),zoom=map.getZoom();
     doc.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:event?.detail?.trigger,center:[c.lat,c.lng],zoom,cardTap:!!event?.latlng,following:event?.latlng?false:follow,fix:validFix(lastFix)?lastFix:null,mapFix:mapFixValid(lastFix)?lastFix:null,lastKnown}}));
    };
    // Leaflet suppresses click after drag/zoom. Its controls and the recenter button never reach this map event.
    map.on('click',openLiveMap);
    preview.addEventListener('tabloh-expand-live-map',openLiveMap,{signal:canvasOpen.signal});
    canvas.addEventListener('keydown',event=>event.stopPropagation());
    recenter=el('button');recenter.type='button';recenter.className='cockpit-v4-map-control cockpit-v4-map-recenter';
    recenter.title=t('موقعي','My location');recenter.setAttribute('aria-label',recenter.title);
    recenter.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>';
    recenter.onclick=event=>{event.stopPropagation();if(!safe())return;follow=true;compass?.setExploring(false);paintOverlays();if(!presentation)manualZoom=false;if(!mapFixValid(lastFix)){void showLocation();return}if(!allowed())return;band=presentation&&manualZoom?map.getZoom():zoomBand(lastSpeed,16);adjusting=true;try{if(navigationGuiding&&compass){band=map.getZoom();paintFollowFrame([lastFix.lat,lastFix.lon],lastFix.heading,true)}else map.setView([lastFix.lat,lastFix.lon],band,{animate:false})}finally{adjusting=false}};canvas.append(recenter);
    compass=headingUI?.mount(map,canvas,t,safe)||null;
    compass?.setGuidance(navigationGuiding);
    // Attribution and Leaflet controls remain native Leaflet elements. No prefetch or custom caching.
    if(root.ResizeObserver){resize=new root.ResizeObserver(()=>{if(!doc.hidden)attach()});resize.observe(canvas)}
    paintRoute();setInteraction();status();
   }catch{stopMap();quickState();message(t('تعذر عرض الخريطة؛ الملاحة الخارجية متاحة','Map unavailable; external navigation remains available'))}
  }
  function paintFollowFrame(point,heading,immediate=false){
   return compass?.track(point,heading,lastFix.timestamp,(drawn,bearing)=>{drawnPoint=drawn;drawnAt=lastFix.timestamp;marker?.setLatLng(drawn);presentation?.paintVehicle(marker,map,Number.isFinite(heading)?bearing:null);paintOverlays()},immediate);
  }
  function draw(){
   if(blocked()||doc.hidden){setMapVisible(false);status();return}
   if(map)setMapVisible(true);
   if(!allowed()||!L){
    if(map&&lastKnown&&!canvas.classList.contains('cockpit-v4-stale')){
     cancelMarker();compass?.stop();compass?.update(null);map.stop();if(!drawnPoint){drawnPoint=[lastKnown.lat,lastKnown.lon];marker.setLatLng(drawnPoint)}
     if(presentation)presentation.paintVehicle(marker,map,null);else marker.getElement()?.querySelector('span')?.classList.remove('heading');
     canvas.classList.add('cockpit-v4-stale');setInteraction();
    }
    status();return;
   }
   if(!map)createMap();
   if(!map||!marker)return;
   if(navigationGuiding&&!follow&&!cardTouches&&cardFollowAfter&&Date.now()>=cardFollowAfter&&validFix(lastFix)){
    follow=true;cardFollowAfter=0;compass?.setExploring(false);
   }
   const point=[lastFix.lat,lastFix.lon];canvas.classList.remove('cockpit-v4-stale');setInteraction();
   if(follow&&navigationGuiding&&compass){
    const now=Date.now();
    if(!manualZoom&&Number.isFinite(lastSpeed)&&now-lastZoom>=15000){const next=zoomBand(lastSpeed,band);if(next!==band){band=next;lastZoom=now;adjusting=true;try{map.setZoomAround(drawnPoint??point,band,{animate:false})}finally{adjusting=false}}}
    if(paintFollowFrame(point,lastFix.heading)){status();return}
   }
   const symbol=marker.getElement()?.querySelector('span');
   if(presentation)presentation.paintVehicle(marker,map,lastFix.heading);
   else if(symbol){symbol.classList.toggle('heading',Number.isFinite(lastFix.heading));symbol.style.transform=Number.isFinite(lastFix.heading)?'rotate('+lastFix.heading+'deg)':''}
   const now=Date.now();
   if(follow&&!manualZoom&&Number.isFinite(lastSpeed)&&now-lastZoom>=15000){const next=zoomBand(lastSpeed,band);if(next!==band){band=next;lastZoom=now;adjusting=true;try{map.setView(point,band,{animate:false})}finally{adjusting=false}}}
   const target=presentation?.followCenter(map,point,lastFix.heading,navigationGuiding&&compass?.followsHeading())||point;
   const pan=follow&&now-lastPan>=(presentation?550:1200)&&map.distance(map.getCenter(),target)>8;
   if(pan)lastPan=now;
   paintMarker(point,true,pan&&presentation?target:null);
   if(pan&&!presentation)map.panTo(point,{animate:!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,duration:.55,easeLinearity:.35});
   status();
  }
  async function showLocation(dialog){
   if(disposed||doc.hidden||!safe()||retrying||!L||!root.TablohGpsScreen)return;
   if(!enabled){
    if(!root.confirm(t('خريطة موقعك تستخدم الإنترنت وتطلب أجزاء الخريطة من OpenStreetMap. لا نحفظ موقعك هنا. هل تعرض الخريطة؟','Your location map uses the internet to request visible map tiles from OpenStreetMap. It does not save your location here. Show the map?')))return;
    enabled=true;try{root.localStorage.setItem(PREF,'yes')}catch{}
   }
   if(typeof dialog?.close==='function'&&dialog.open)dialog.close();
   if(mapFixValid(lastFix)){draw();map?.panTo([lastFix.lat,lastFix.lon],{animate:false});return}
   if(!gpsStart.disabled)gpsStart.click();
   else if(['error-active','weak','recovering'].includes(gpsPhase)){
    retrying=true;quickState();
    try{await root.TablohGpsScreen.retry()}finally{retrying=false;status()}
   }
   draw();
  }
  function toggle(dialog){
   if(!safe())return;
   if(!enabled){void showLocation(dialog);return}
   enabled=false;lastKnown=null;try{root.localStorage.setItem(PREF,'no')}catch{}stopMap();status();
  }
  root.TablohCockpitV4=Object.freeze({setDriveLive(on){
   if(!isDrive)return;
   enabled=on===true;
   if(!enabled){stopMap();status();return}
   draw();void showLocation();
  },addMapControls(dialog){
   if(isDrive)return;
   const b=el('button',enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map'));b.type='button';b.className='cockpit-v4-map-control';
   b.onclick=()=>{toggle(dialog);b.textContent=enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map')};dialog.append(b);
   const locate=el('button',t('تشغيل GPS / العودة إلى موقعي','Start GPS / recenter'));locate.type='button';locate.className='cockpit-v4-map-control';locate.hidden=!enabled;
   locate.onclick=()=>{if(enabled&&safe()){follow=true;compass?.setExploring(false);if(!presentation)manualZoom=false;void showLocation(dialog)}};dialog.append(locate);
   const theme=el('button',dark?t('خريطة فاتحة','Light map'):t('خريطة داكنة','Dark map'));theme.type='button';theme.className='cockpit-v4-map-control';theme.hidden=!enabled;
   theme.onclick=()=>{if(!safe())return;dark=!dark;try{root.localStorage.setItem(PREF+':theme',dark?'dark':'light')}catch{}canvas?.classList.toggle('cockpit-v4-dark',dark);theme.textContent=dark?t('خريطة فاتحة','Light map'):t('خريطة داكنة','Dark map')};dialog.append(theme);
   b.addEventListener('click',()=>{locate.hidden=!enabled;theme.hidden=!enabled});
   const refresh=()=>{b.textContent=enabled?t('إيقاف خريطة الموقع الحية','Disable live location map'):t('تفعيل خريطة الموقع الحية','Enable live location map');locate.hidden=!enabled;theme.hidden=!enabled};
   (dialog.closest('details')||dialog).addEventListener('toggle',refresh);
   dialog.closest('dialog')?.addEventListener('tabloh-nav-settings-opened',refresh);
  }});
  function clearTrip(){if(tripButton&&tripLabel!==undefined){tripButton.textContent=tripLabel;tripButton.removeAttribute('title')}if(vehicleLabel&&vehicleBase!==undefined)vehicleLabel.textContent=vehicleBase;tripAt=0}
  root.addEventListener('tabloh-trip-summary',event=>{
   if(doc.hidden)return;const s=tripSummary(event.detail);if(!s){clearTrip();return}
   tripAt=Date.now();const summary=s.km+' km · '+s.minutes+' min'+(s.paused?t(' · متوقفة',' · paused'):'');
   if(tripButton){tripButton.textContent=summary;tripButton.title=t('الرحلة: ','Trip: ')+summary}
   if(vehicleLabel&&doc.body.dataset.runtime==='autohome')vehicleLabel.textContent=summary;
  });
  // A replacement weather/maintenance/custom card owns this slot. Keep map
  // state and shared GPS subscriptions intact, but don't render a hidden map.
  let wasReplaced=compactSlotReplaced();
  const slotObserver=!isDrive&&typeof MutationObserver==='function'?new MutationObserver(()=>{
   const replaced=compactSlotReplaced();
   if(replaced===wasReplaced)return;
   wasReplaced=replaced;draw();
   if(!replaced&&enabled&&!hiddenByHomeLayout()&&!doc.hidden)void root.TablohGpsScreen?.startIfGranted?.();
  }):null;
  slotObserver?.observe(card,{attributes:true,attributeFilter:['class']});
  doc.addEventListener('tabloh-standby-visibility',event=>{standbyVisible=event.detail.open;draw()});
  if(isDrive){doc.addEventListener('tabloh-cockpit-theme-changed',paintRoutePalette);doc.addEventListener('tabloh-pro-layout-changed',()=>{draw();paintRoutePalette()});}
  else doc.addEventListener('tabloh-pro-home-layout-changed',()=>{draw();if(enabled&&!hiddenByHomeLayout()&&!compactSlotReplaced()&&!doc.hidden)void root.TablohGpsScreen?.startIfGranted?.()});
  doc.addEventListener('tabloh-navigation-map-visibility',event=>{
   fullMapVisible=event.detail.full;vectorCardVisible=event.detail.vector;
   draw();
  });
  if(isDrive)doc.addEventListener('tabloh-drive-marker-changed',()=>{
   if(!marker?.setIcon||!presentation)return;
   marker.setIcon(presentation.vehicleIcon(L));
   presentation.paintVehicle(marker,map,validFix(lastFix)?lastFix.heading:null);
  });
  let lastRoutePoints;
  if(doc.body.dataset.runtime==='drive')root.addEventListener('tabloh-drive-navigation-summary',event=>{
   const {phase,points,nextTurn:turn,routeIndex:index,provider}=event.detail||{};
   hasRouteCredit=phase!=='idle'&&provider==='geoapify';syncRouteCredit();
   const wasGuiding=navigationGuiding;navigationGuiding=['guidance','waiting','rerouting'].includes(phase);compass?.setGuidance(navigationGuiding);
   if(!navigationGuiding)cardFollowAfter=0;
   if(navigationGuiding&&!wasGuiding){follow=true;cancelMarker();compass?.setExploring(false);if(mapVisible&&lastFix)draw()}
   nextTurn=phase==='guidance'?turn:null;routeIndex=navigationGuiding&&Number.isFinite(index)?index:0;paintOverlays();
   const geometry=phase==='idle'?null:points;
   if(geometry===lastRoutePoints){paintRemaining();return;}
   lastRoutePoints=geometry;
   const valid=Array.isArray(geometry)&&geometry.length>=2&&geometry.length<=192&&geometry.every(p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=85.05112878&&Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180);
   const next=valid?geometry.map(p=>[p.lat,p.lon]):null;
   navigationRoute=next;paintRoute();
  });
  root.addEventListener('tabloh-gps-fix',event=>{gpsPhase=event.detail?.phase||'stopped';const candidate=event.detail?.mapFix||event.detail?.fix;lastFix=mapFixValid(candidate)?candidate:null;if(lastFix)lastKnown=lastFix;draw()});
  root.addEventListener('tabloh-speed',event=>{lastSpeed=Number.isFinite(event.detail?.kmh)?event.detail.kmh:null;setInteraction();quickState()});
  const timer=root.setInterval(()=>{if(doc.hidden)return;if(mapVisible&&!allowed()){draw()}else status();if(tripAt&&Date.now()-tripAt>7000)clearTrip()},2000);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){lastSpeed=null;lastFix=null;setMapVisible(false);message('');clearTrip()}else{draw();if(enabled&&!hiddenByHomeLayout()&&!compactSlotReplaced())void root.TablohGpsScreen?.startIfGranted?.()}});
  root.addEventListener('pagehide',()=>{disposed=true;lastFix=null;slotObserver?.disconnect();root.clearInterval(timer);stopMap();clearTrip();message('')},{once:true});
  status();if(enabled&&!hiddenByHomeLayout()&&!compactSlotReplaced())void root.TablohGpsScreen?.startIfGranted?.();
 }
 doc.addEventListener('tabloh-cockpit-ready',init,{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);

