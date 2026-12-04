(function(root){'use strict';
 const SAVED_KEY='3al-tabloh:nav-places:v1';
 const validPoint=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Math.abs(p[0])<=180&&Number.isFinite(p[1])&&Math.abs(p[1])<=85.05112878;
 function parsePlaces(value){
  let saved;try{saved=JSON.parse(value||'{}')}catch{return {}}
  return Object.fromEntries(['home','work'].filter(k=>validPoint(saved?.[k])).map(k=>[k,saved[k]]));
 }
 function zoomForSpeed(kmh,current=16){
  if(!Number.isFinite(kmh)||kmh<0||kmh>360)return current;
  if(current===17)return kmh>=82?15:kmh>=40?16:17;
  if(current===15)return kmh<=30?17:kmh<=69?16:15;
  return kmh>=82?15:kmh<=30?17:16;
 }
 const crossedHoldRadius=(x,y,px,py)=>Math.hypot(x-px,y-py)>10;
 if(typeof module==='object'&&module.exports)module.exports={parsePlaces,zoomForSpeed,crossedHoldRadius};
 root.document?.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,panel=doc.getElementById('navigationPanel'),core=root.TablohNavigationCore,L=root.L;
  if(!panel)return;
  if(!core||!L){const notice=doc.createElement('p');notice.setAttribute('role','alert');notice.textContent=doc.documentElement.lang==='en'?'Internal map is unavailable. External directions remain available.':'الخريطة الداخلية غير متاحة؛ يمكنك استخدام الملاحة الخارجية.';panel.append(notice);return}
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  let map,tiles,position,destination,marker,positionMarker,routeLayer,route,watch=null,geo=null,lastRoute=0,generation=0,stepIndex=1,offRoute=0,enabled=false,requesting=false,voice=true,guiding=false,following=false,matched=null,matchedFix=null,lastReroute=0,routeRequest=null,offlineMode=false,region=null,positionAt=0,locationGeneration=0,selectedText='';
  const spoken=new Set();
  const stage=doc.getElementById('navJourney'),settings=doc.getElementById('navSettings'),input=doc.getElementById('navDestination');
  if(!stage||!settings||!input)return;
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  let previewAfterFix=false,retryAction=null,mapZoom=16,lastZoomAt=0,manualZoom=false,autoZoom=false;
  const controls=doc.createElement('div');controls.className='tabloh-nav-tools';const mapBox=doc.createElement('div');mapBox.className='tabloh-map';mapBox.setAttribute('aria-label',say('خريطة الملاحة','Navigation map'));
  const status=doc.createElement('p'),guidance=doc.createElement('section'),cue=doc.createElement('p'),distanceLabel=doc.createElement('strong'),progress=doc.createElement('p'),results=doc.createElement('div'),alternatives=doc.createElement('div');status.setAttribute('role','status');guidance.className='tabloh-nav-guidance';guidance.hidden=true;cue.className='tabloh-nav-cue';cue.setAttribute('aria-live','polite');distanceLabel.className='tabloh-nav-distance';guidance.append(distanceLabel,cue,progress);progress.className='tabloh-nav-progress';results.className='tabloh-nav-results';
  const privacy=doc.createElement('p');privacy.textContent=say('الملاحة عبر خدمات خرائط عامة مجانية دون ضمان توافرها. بعد التفعيل تُرسل مناطق الخريطة وطلبات البحث ونقطتا المسار إلى OSM وPhoton وOSRM. الخرائط ليست للاستخدام كمرجع قيادة وحيد.','Navigation uses free public map services without availability guarantees. Enabling sends map areas, searches and route endpoints to OSM, Photon and OSRM. Do not use this as your only driving reference.');
  function button(text,action,parent=controls){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=action;parent.append(b);return b}
  function enable(){
   if(enabled)return true;
   if(!safe()||!root.confirm(privacy.textContent))return false;
   enabled=true;activate.hidden=true;mapBox.hidden=false;initMap();return true;
  }
  async function previewRoute(){
   if(!safe()||!destination)return;
   if(isFresh()){clearRetry();await calculateRoute();return}
   previewAfterFix=true;if(watch===null&&!permissionPending)await startLocation();
   else status.textContent=say('بانتظار موقع دقيق لمعاينة المسار…','Waiting for precise location to preview the route…');
  }
  const search=button(say('بحث عن الوجهة','Search destination'),()=>{if(safe()&&input.value.trim()&&enable()){clearRetry();void find()}});
  const retry=button(say('حاول تاني','Try again'),()=>{if(safe()&&retryAction)void retryAction()});retry.id='navRouteRetry';retry.hidden=true;
  function showRetry(action){retryAction=action;retry.hidden=false}
  function clearRetry(){retryAction=null;retry.hidden=true}
  const calculate=button(say('معاينة المسار','Preview route'),()=>void previewRoute());calculate.disabled=true;
  const start=button(say('بدء التوجيه','Start guidance'),beginGuidance);start.hidden=true;start.disabled=true;
  const stopButton=button(say('إيقاف التوجيه','Stop guidance'),()=>void stop());stopButton.hidden=true;
  const mapTools=doc.createElement('div');mapTools.className='tabloh-nav-map-tools';
  const activate=button(say('اختيار من الخريطة','Choose on map'),()=>{if(enable())status.textContent=say('اضغط على الخريطة لاختيار الوجهة.','Tap the map to choose a destination.')},mapTools);
  const follow=button(say('موقعي','My location'),()=>{if(!safe()||!enable())return;following=true;if(isFresh()&&positionMarker){map.panTo([position[1],position[0]]);return}void startLocation()},mapTools);
  const settingsTools=doc.createElement('div');settingsTools.className='tabloh-nav-tools';
  const voiceButton=button(say('الإرشاد الصوتي','Voice guidance'),()=>{if(!safe())return;voice=!voice;voiceButton.setAttribute('aria-pressed',String(voice));if(!voice)cancelVoice();else if(guiding){spoken.clear();updateProgress(false)}},settingsTools);voiceButton.setAttribute('aria-pressed','true');
  button(say('تسجيل رحلة','Record a trip'),()=>{if(!safe())return;const b=doc.querySelector('[data-trip-command="start"]');if(b){const trip=doc.getElementById('tripTrackingPanel');if(trip){panel.open=false;trip.open=true}b.click()}else location.assign('../trips/index.html')},settingsTools);
  let places={};try{places=parsePlaces(root.localStorage?.getItem(SAVED_KEY))}catch{}
  const shortcuts=doc.createElement('div');shortcuts.className='tabloh-nav-places';
  const managePlaces=doc.createElement('div');managePlaces.className='tabloh-nav-tools';
  function changePlace(key,point){
   const next={...places};if(point)next[key]=[...point];else delete next[key];
   try{root.localStorage.setItem(SAVED_KEY,JSON.stringify(next));places=next;renderPlaces()}
   catch{status.textContent=say('تعذر حفظ المكان على الجهاز.','Could not save this place on the device.')}
  }
  function renderPlaces(){
   shortcuts.replaceChildren();managePlaces.replaceChildren();
   for(const [key,label] of [['home',say('البيت','Home')],['work',say('الشغل','Work')]]){
    if(places[key])button(label,()=>{
     if(!safe()||!enable())return;const point=places[key];select(point,'');map.setView([point[1],point[0]],15);
     status.textContent=say('اتحدد المكان المحفوظ. اعرض المسار لما تكون جاهز.','Saved place selected. Preview when ready.');
    },shortcuts);
    const save=button(say('حفظ الوجهة كـ ','Save destination as ')+label,()=>{
     if(!safe()||!destination)return;
     if(places[key]&&!root.confirm(say('تستبدل المكان المحفوظ؟','Replace the saved place?')))return;
     changePlace(key,destination);
    },managePlaces);save.disabled=!destination;
    if(places[key])button(say('حذف ','Remove ')+label,()=>{
     if(safe()&&root.confirm(say('تحذف المكان المحفوظ؟','Remove the saved place?')))changePlace(key,null);
    },managePlaces);
   }
   shortcuts.hidden=!shortcuts.childElementCount;
  }
  const back=button(say('رجوع','Back to cockpit'),()=>{panel.classList.remove('tabloh-map-expanded');panel.open=false},mapTools);
  back.className='tabloh-map-back';follow.className='tabloh-map-recenter';
  const mapExpand=button(say('خريطة كبيرة','Expand map'),()=>openBigMap(),mapTools);
  function openBigMap(){
   if(!safe())return;
   if(!panel.open){doc.querySelectorAll('.automotive>details[open]').forEach(p=>{if(p!==panel)p.open=false});panel.open=true}
   if(!enable())return;
   panel.classList.add('tabloh-map-expanded');
   if(map)setTimeout(()=>map.invalidateSize(),50);
  }
  doc.addEventListener('tabloh-open-navigation-map',openBigMap);
  panel.addEventListener('toggle',()=>{if(!panel.open)panel.classList.remove('tabloh-map-expanded')});
  settings.append(settingsTools,managePlaces,privacy);renderPlaces();
  mapBox.hidden=true;status.className='tabloh-nav-status';
  input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();search.click()}});
  stage.append(shortcuts,controls,results,alternatives,guidance,mapTools,mapBox,status);
  const regions=doc.createElement('details'),regionTitle=doc.createElement('summary'),regionList=doc.createElement('select'),regionInfo=doc.createElement('p'),file=doc.createElement('input');
  regionTitle.textContent=say('مناطق الطرق Offline','Offline road regions');file.type='file';file.accept='.json,.roads,application/json,application/octet-stream';regionList.setAttribute('aria-label',say('المنطقة','Region'));regions.append(regionTitle,regionInfo,regionList,file);settings.append(regions);
  const offlineButton=doc.createElement('button');offlineButton.type='button';offlineButton.textContent=say('استخدام المنطقة دون شبكة','Use region offline');regions.append(offlineButton);
  const onlineButton=doc.createElement('button');onlineButton.type='button';onlineButton.textContent=say('العودة للملاحة Online','Return online');regions.append(onlineButton);
  const removeRegion=doc.createElement('button');removeRegion.type='button';removeRegion.textContent=say('حذف المنطقة المختارة','Delete selected region');regions.append(removeRegion);
  const packs=new Map();
  regionInfo.textContent=say('اختر منطقة منشورة للتنزيل، أو استورد حزمة طرق مرخّصة. مناطق QA محدودة وليست محافظات كاملة. مربعات OSM لا تُنزّل للأوفلاين.','Download a published region or import a licensed road bundle. QA regions are limited areas, not entire governorates. OSM tiles are not downloaded for offline use.');
  async function regionDB(){if(!root.TablohActiveVehicle)throw Error('storage-unavailable');return root.TablohActiveVehicle.open()}
  async function refreshRegions(){let db;try{db=await regionDB();const rows=await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readonly'),req=tx.objectStore('settings').getAll();tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)});packs.clear();regionList.replaceChildren();for(const row of rows){if(!String(row.id).startsWith('offlineRoads:'))continue;try{const p=root.TablohOfflineRouting.validate(row.value);packs.set(p.id,p);const opt=doc.createElement('option');opt.value=p.id;opt.textContent=p.name+' · '+p.updated;regionList.append(opt)}catch{}}}catch(error){regionInfo.textContent=error.message}finally{db?.close()}}
  async function installRegion(pack,bytes){root.TablohOfflineRouting.validate(pack);const storageBytes=new Blob([JSON.stringify(pack)]).size;const estimate=await root.navigator.storage?.estimate?.();if(estimate&&estimate.quota-estimate.usage<storageBytes*2)throw Error('insufficient-storage');let db;try{db=await regionDB();await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').put({id:'offlineRoads:'+pack.id,value:pack,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('storage-failed'))});await refreshRegions();regionList.value=pack.id;regionInfo.textContent=pack.attribution+' · '+pack.license+' · '+(storageBytes/1048576).toFixed(2)+' MB '+say('تخزين','storage')+' · '+String(pack.coverage||'')}finally{db?.close()}}
  file.onchange=async()=>{try{const f=file.files?.[0];if(!f||f.size>20*1048576)throw Error('region-file-limit-20MB');await installRegion(await root.TablohRegionDownload.decode(new Uint8Array(await f.arrayBuffer()),f.name.endsWith('.roads')?'gzip':'none'),f.size)}catch(error){regionInfo.textContent=error.message}finally{file.value=''}};
  offlineButton.onclick=()=>{region=packs.get(regionList.value);if(!region){regionInfo.textContent=say('استورد منطقة صالحة أولًا','Import a valid region first');return}invalidateRoute();offlineMode=true;enabled=true;activate.disabled=true;activate.hidden=true;mapBox.hidden=false;initMap();tiles?.remove();regionInfo.textContent=region.attribution+' · '+region.license+' · '+String(region.coverage||'')+' · '+JSON.stringify(region.limits||{});const roads={type:'MultiLineString',coordinates:[...new Map(region.edges.map(e=>{const points=[region.nodes[e[0]],region.nodes[e[1]]];return [JSON.stringify(points),points]})).values()]};offlineRoadLayer?.remove();offlineRoadLayer=L.geoJSON(roads,{renderer:(offlineRenderer||=L.canvas()),style:{color:'#777',weight:2}}).addTo(map);map.fitBounds(offlineRoadLayer.getBounds());map.attributionControl.addAttribution(region.attribution.replace(/[<>]/g,''))};
  onlineButton.onclick=()=>{if(!offlineMode||!safe()||!root.confirm(privacy.textContent))return;invalidateRoute();offlineMode=false;offlineRoadLayer?.remove();if(map&&tiles)tiles.addTo(map)};
  removeRegion.onclick=async()=>{const id=regionList.value;if(!id||!root.confirm(say('حذف بيانات المنطقة؟','Delete region data?')))return;let db;try{db=await regionDB();await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').delete('offlineRoads:'+id);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});if(region?.id===id){invalidateRoute();region=null;offlineRoadLayer?.remove()}await refreshRegions()}catch(error){regionInfo.textContent=error.message}finally{db?.close()}};
  let offlineRoadLayer,offlineRenderer;void refreshRegions();
  const availableRegions=doc.createElement('select'),downloadButton=doc.createElement('button'),pauseDownload=doc.createElement('button');
  availableRegions.setAttribute('aria-label',say('مناطق متاحة للتنزيل','Available region downloads'));downloadButton.type=pauseDownload.type='button';downloadButton.textContent=say('تنزيل / استئناف / تحديث المنطقة','Download / resume / update region');pauseDownload.textContent=say('إيقاف التنزيل مؤقتًا','Pause download');regions.append(availableRegions,downloadButton,pauseDownload);
  let catalog=[],downloadController=null;
  fetch('../assets/offline-regions.json',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('catalog-unavailable');return r.json()}).then(data=>{
   if(data.schema!=='tabloh-offline-catalog/1'||!Array.isArray(data.regions)||data.regions.length>1000)throw Error('invalid-catalog');catalog=data.regions.map(row=>root.TablohRegionDownload.metadata(row));
   for(const row of catalog){const option=doc.createElement('option');option.value=row.id;option.textContent=row.name+' · '+(row.bytes/1048576).toFixed(2)+' MB '+say('تنزيل','download')+' / '+((row.expandedBytes||row.bytes)/1048576).toFixed(2)+' MB '+say('تخزين تقريبي','estimated storage')+' · '+String(row.updated||'');availableRegions.append(option)}
   if(!catalog.length){const option=doc.createElement('option');option.textContent=say('لا توجد حزم منشورة للتنزيل بعد','No region packages published yet');availableRegions.append(option);downloadButton.disabled=true}
  }).catch(()=>{downloadButton.disabled=true;regionInfo.textContent=say('كتالوج التنزيل غير متاح؛ الاستيراد المحلي ما زال متاحًا.','Download catalog unavailable; local bundle import remains available.')});
  downloadButton.onclick=async()=>{if(downloadController)return;const row=catalog.find(x=>x.id===availableRegions.value);if(!row)return;downloadController=new AbortController();downloadButton.disabled=true;
   try{const result=await root.TablohRegionDownload.download(row,{signal:downloadController.signal,onProgress:p=>regionInfo.textContent=(p.received/1048576).toFixed(2)+' / '+(p.total/1048576).toFixed(2)+' MB'});await installRegion(result.pack,result.bytes);await result.complete()}
   catch(error){regionInfo.textContent=error.name==='AbortError'?say('توقف التنزيل؛ يمكن استئنافه إذا سمح الخادم.','Download paused; resume is possible when supported by the server.'):error.message}
   finally{downloadController=null;downloadButton.disabled=false}
  };
  pauseDownload.onclick=()=>downloadController?.abort();root.addEventListener('pagehide',()=>downloadController?.abort());
  function initMap(){if(map)return;map=L.map(mapBox).setView([30.0444,31.2357],11);
   tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · OSRM · Photon'});if(!offlineMode)tiles.addTo(map);
   let held=null,timer=null,ignoreTapUntil=0;
   const clearHold=()=>{clearTimeout(timer);timer=null;held=null};
   mapBox.addEventListener('pointerdown',e=>{
    if(!safe()||guiding||!e.isPrimary||e.button!==0||e.target.closest('.leaflet-control'))return;
    clearHold();const point={x:e.clientX,y:e.clientY,id:e.pointerId,event:e};held=point;
    timer=setTimeout(()=>{
     if(held!==point||!safe()||guiding||!panel.open)return;
     const fix=map.mouseEventToLatLng(point.event);
     ignoreTapUntil=Date.now()+650;select([fix.lng,fix.lat]);clearHold();
    },550);
   });
   mapBox.addEventListener('pointermove',e=>{if(held?.id===e.pointerId&&crossedHoldRadius(e.clientX,e.clientY,held.x,held.y))clearHold()});
   for(const name of ['pointerup','pointercancel','pointerleave'])mapBox.addEventListener(name,clearHold);
   mapBox.addEventListener('contextmenu',e=>{if(guiding||!safe()||held||Date.now()<ignoreTapUntil)e.preventDefault()});
   map.on('click',event=>{if(Date.now()<ignoreTapUntil||guiding||!safe())return;select([event.latlng.lng,event.latlng.lat])});
   map.on('dragstart',()=>{clearHold();following=false});
   map.on('zoomstart',()=>{if(!autoZoom)manualZoom=true});
   setTimeout(()=>map.invalidateSize(),50);
  }
  panel.addEventListener('toggle',()=>{if(panel.open&&map)setTimeout(()=>map.invalidateSize(),50)});
  function select(point,label){if(!core.valid(point))return;destination=point;invalidateRoute();renderPlaces();
   marker?.remove();marker=L.circleMarker([point[1],point[0]],{radius:8,color:'#ff515d',fillOpacity:.8}).addTo(map);
   const input=doc.getElementById('navDestination');input.value=label||point[1].toFixed(6)+','+point[0].toFixed(6);selectedText=input.value;input.dispatchEvent(new Event('input'));
   calculate.disabled=false;status.textContent=say('تم اختيار الوجهة. اضغط «معاينة المسار».','Destination selected. Choose Preview route.');
  }
  doc.getElementById('navDestination').addEventListener('input',()=>{const value=doc.getElementById('navDestination').value;if(value===selectedText)return;destination=null;selectedText='';invalidateRoute();marker?.remove();calculate.disabled=true;renderPlaces();results.replaceChildren();searchGeneration++;status.textContent=''});
  async function fetchJSON(url,controller=new AbortController()){const timer=setTimeout(()=>controller.abort(),20000);try{const response=await fetch(url,{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error('service-http-'+response.status);return await response.json()}finally{clearTimeout(timer)}}
  let lastSearch=0,searchGeneration=0;const cache=new Map();
  async function find(){
   const m=input.value.trim().match(/^(-?\d+(?:\.\d+)?) *, *(-?\d+(?:\.\d+)?)$/);
   if(m&&core.valid([+m[2],+m[1]])){select([+m[2],+m[1]],'');map.setView([+m[1],+m[2]],15);results.replaceChildren();return}
   if(offlineMode){
   results.replaceChildren();const normalize=x=>String(x||'').normalize('NFKD').toLowerCase().replace(/[\u064b-\u065f]/g,'').replace(/[أإآ]/g,'ا'),term=normalize(doc.getElementById('navDestination').value.trim());
   if(!term)return;const matches=(region?.places||[]).filter(p=>normalize(p.name+' '+(p.nameEn||'')).includes(term)).slice(0,20);
   for(const place of matches){const b=doc.createElement('button');b.type='button';b.textContent=place.name+(place.nameEn?' · '+place.nameEn:'');b.onclick=()=>{select(place.location,place.name);map.setView([place.location[1],place.location[0]],16);results.replaceChildren()};results.append(b)}
   status.textContent=matches.length?say('بحث محلي في أسماء الطرق المحمّلة؛ لا يشمل كل العناوين أو الأماكن.','Local search of loaded road names; not all addresses or places.'):say('لا يوجد اسم طريق مطابق في المنطقة؛ اختر من الخريطة.','No matching road name in this region; select on map.');return}
if(!enabled){status.textContent=say('فعّل الملاحة أولًا','Enable navigation first');return}const q=doc.getElementById('navDestination').value.trim();if(!q||q.length>160||Date.now()-lastSearch<1500)return;lastSearch=Date.now();const searchMark=++searchGeneration;search.disabled=true;results.replaceChildren();
   try{let data=cache.get(q);if(!data){data=await fetchJSON('https://photon.komoot.io/api/?limit=5&q='+encodeURIComponent(q));if(cache.size>=30)cache.delete(cache.keys().next().value);cache.set(q,data)}
    if(searchMark!==searchGeneration||doc.getElementById('navDestination').value.trim()!==q||offlineMode)return;
    for(const feature of data.features||[]){const point=feature.geometry?.coordinates;if(!core.valid(point))continue;const p=feature.properties||{},label=[p.name,p.city,p.country].filter(Boolean).join(' · '),b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{select(point,label);map.setView([point[1],point[0]],14);results.replaceChildren()};results.append(b)}
    if(!results.childElementCount)status.textContent=say('لا توجد نتائج؛ اختر من الخريطة.','No results. Select on map.');else clearRetry();
   }catch(error){if(searchMark===searchGeneration&&input.value.trim()===q){status.textContent=say('البحث غير متاح حاليًا. حاول تاني أو اختر من الخريطة.','Search unavailable. Try again or choose on the map.');showRetry(find)}}finally{search.disabled=false}
  }
  let summaryPoints=[],summarySignature='';
  function emitSummary(phase){
   const summary={phase,destination:route?selectedText.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,160):'',instruction:cue.textContent,distanceLabel:distanceLabel.textContent,points:route?summaryPoints:[]};
   const signature=JSON.stringify(summary);
   if(signature!==summarySignature){summarySignature=signature;root.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:summary}))}
  }
  const format=new Intl.NumberFormat(en?'en':'ar-EG',{maximumFractionDigits:1});
  const fmtDistance=m=>format.format(m>=1000?m/1000:Math.ceil(m/5)*5)+' '+(m>=1000?say('كم','km'):say('م','m'));
  const fmtMinutes=m=>format.format(Math.max(0,Math.ceil(m/60)))+' '+say('دقيقة','min');
  function setText(element,value){if(element.textContent!==value)element.textContent=value}
  function cancelVoice(){nativeVoice?.stop?.().catch(()=>{});root.speechSynthesis?.cancel()}
  function resetJourney(){matched=null;matchedFix=null;stepIndex=1;spoken.clear();offRoute=0}
  function showPreview(){
   start.hidden=!route;stopButton.hidden=true;guidance.hidden=!route;guidance.dataset.mode='preview';distanceLabel.textContent=route?fmtDistance(route.distance):'';
   setText(cue,route?say('معاينة المسار • الإرشاد لم يبدأ','Route preview • guidance not started'):'');
   progress.textContent=route?fmtMinutes(route.duration):'';start.disabled=!route||!isFresh()||requesting;emitSummary(route?'preview':'idle');
  }
  function stopGuidance(){calculate.hidden=false;guiding=false;following=false;resetJourney();cancelVoice();showPreview()}
  function invalidateRoute(){clearRetry();previewAfterFix=false;generation++;routeRequest?.abort();routeRequest=null;route=null;summaryPoints=[];routeLayer?.remove();routeLayer=null;alternatives.replaceChildren();stopGuidance()}
  function isFresh(){return position&&Date.now()-positionAt<=15000}
  async function calculateRoute(recalculate=false){
   if(doc.getElementById('navDestination').value!==selectedText){status.textContent=say('ابحث عن الوجهة الجديدة أو اخترها من الخريطة أولًا.','Search or select the new destination on the map first.');return}
   if(!enabled||!isFresh()||!destination){status.textContent=say('يلزم موقع فعلي ووجهة مختارة','An actual location and destination are required');return}
   if(requesting)return;
   if(!offlineMode&&!recalculate&&Date.now()-lastRoute<5000){status.textContent=say('استنى ثواني قبل إعادة المحاولة.','Wait a few seconds before trying again.');showRetry(previewRoute);return}
   clearRetry();
   if(!recalculate){stopGuidance();start.disabled=true;alternatives.replaceChildren()}
   if(recalculate)lastReroute=Date.now();
   const mark=++generation,origin=[...position],target=[...destination],controller=new AbortController();
   if(!offlineMode)lastRoute=Date.now();routeRequest=controller;requesting=true;calculate.disabled=true;
   try{
    let routes;
    if(offlineMode){if(!region)throw Error('offline-region-required');routes=[root.TablohOfflineRouting.route(region,origin,target)]}
    else{
     const data=await fetchJSON('https://router.project-osrm.org/route/v1/driving/'+origin.join(',')+';'+target.join(',')+'?overview=full&geometries=geojson&steps=true&alternatives='+String(!recalculate),controller);
     if(mark!==generation)return;if(data.code!=='Ok'||!data.routes?.length)throw Error('no-route');routes=data.routes.map(core.route);
    }
    if(mark!==generation)return;
    if(recalculate&&(!guiding||!isFresh()))return;
    alternatives.replaceChildren();routes.forEach((r,i)=>{if(routes.length<2)return;const b=doc.createElement('button');b.type='button';b.textContent=(i+1)+' · '+fmtDistance(r.distance)+' · '+fmtMinutes(r.duration);b.onclick=()=>{if(mark===generation&&destination&&!guiding)useRoute(r,true)};alternatives.append(b)});
    useRoute(routes[0],!recalculate);
   }catch(error){
    if(mark!==generation)return;
    status.textContent=recalculate?say('إعادة التوجيه غير متاحة الآن. لا تتبع إرشادًا قديمًا.','Reroute unavailable. Do not follow stale directions.'):say('تعذر حساب المسار؛ الملاحة الخارجية متاحة.','Route unavailable; external navigation remains available.');
    if(recalculate)showWaiting(status.textContent);
    else{route=null;routeLayer?.remove();showPreview();showRetry(previewRoute)}
   }finally{if(routeRequest===controller)routeRequest=null;requesting=false;calculate.disabled=!destination;if(!guiding&&guidance.dataset.mode==='preview')start.disabled=!route||!isFresh()}
  }
  function useRoute(r,preview){
   route=r;const coords=r.geometry.coordinates,count=Math.min(192,coords.length);summaryPoints=Array.from({length:count},(_,i)=>{const [lon,lat]=coords[Math.round(i*(coords.length-1)/(count-1))];return {lat,lon}});resetJourney();routeLayer?.remove();routeLayer=L.geoJSON(r.geometry,{style:{color:'#1572ef',weight:7,opacity:.95,lineCap:'round',lineJoin:'round'}}).addTo(map);
   root.dispatchEvent(new CustomEvent('tabloh-navigation-route',{detail:{destination:[...destination],distance:r.distance,duration:r.duration}}));
   if(preview){showPreview();map.fitBounds(routeLayer.getBounds(),{padding:[20,20]});status.textContent=offlineMode?say('مسار محلي من بيانات الطرق المحمّلة.','Local route from downloaded roads.'):say('اختَر «بدء التوجيه» عند الاستعداد.','Choose Start guidance when ready.')}
   else updateProgress(false);
  }
  function beginGuidance(){
   if(!safe())return;
   if(!route||!isFresh()||requesting){start.disabled=!route||!isFresh();return}
   if(core.progress(route,position).away>70){status.textContent=say('موقعك بعيد عن المعاينة. احسب المسار من موقعك الحالي.','You are away from the preview route. Calculate from your current location.');return}
   guiding=true;following=true;start.hidden=true;calculate.hidden=true;stopButton.hidden=false;start.disabled=true;alternatives.replaceChildren();resetJourney();lastReroute=0;
   if(core.meters(route.geometry.coordinates[0],position)<=70){matched=0;matchedFix=route.geometry.coordinates[0]}
   mapZoom=16;lastZoomAt=Date.now();manualZoom=false;autoZoom=true;
   try{map.setView([position[1],position[0]],16,{animate:true})}finally{autoZoom=false}
   updateProgress(false);
  }
  function showWaiting(text,phase='waiting'){guidance.dataset.mode='waiting';distanceLabel.textContent='';setText(cue,text);progress.textContent='';cancelVoice();emitSummary(phase)}
  function updateProgress(isNewFix=true){
   if(!route)return;
   if(!guiding){start.disabled=!isFresh();return}
   if(!isFresh()){showWaiting(say('في انتظار إشارة موقع حديثة','Waiting for a fresh location fix'));return}
   const p=core.upcoming(route,position,{along:matched,lastPoint:matchedFix,stepIndex});
   if(p.offRoute){
    if(isNewFix)offRoute++;
    if((offRoute>=3&&Date.now()-lastReroute>=30000)||requesting){showWaiting(say('جارٍ إعادة حساب المسار…','Recalculating route…'),'rerouting');status.textContent=cue.textContent;if(!requesting)void calculateRoute(true)}
    else showWaiting(say('خارج المسار • في انتظار إعادة التوجيه','Off route • waiting for reroute'));
    return
   }
   matched=Math.max(matched??0,p.along);matchedFix=position;offRoute=0;stepIndex=p.index;
   const words=p.step.maneuver.type==='arrive'&&!p.arrived?say('استمر إلى الوجهة','Continue to destination'):core.instruction(p.step,en?'en':'ar');
   guidance.hidden=false;guidance.dataset.mode=p.arrived?'arrived':'live';
   distanceLabel.textContent=p.arrived?'':fmtDistance(p.metersToTurn);
   setText(cue,words);
   progress.textContent=p.arrived?'':fmtDistance(p.remaining)+' · '+fmtMinutes(p.seconds)+' · '+say('الوصول','ETA')+' '+new Date(Date.now()+p.seconds*1000).toLocaleTimeString(en?'en':'ar-EG',{hour:'2-digit',minute:'2-digit'});
   status.textContent=say('الوقت تقديري ولا يشمل الزحام اللحظي.','Estimated time without live traffic.');
   emitSummary(p.arrived?'arrived':'guidance');
   const key=p.index+':'+p.stage;
   if(voice&&p.stage&&!spoken.has(key)){
    spoken.add(key);if(p.stage==='now')spoken.add(p.index+':advance');
    const spokenDistance=format.format(Math.max(5,Math.round(p.metersToTurn/10)*10));
    const voiceLine=p.stage==='advance'?say('بعد '+spokenDistance+' متر، ','In '+spokenDistance+' meters, ')+words:p.stage==='now'?say('الآن، ','Now, ')+words:words;
    void speak(voiceLine);
   }
   // Keep the arrival result visible; background noise cannot restart directions.
   if(p.arrived){guiding=false;following=false;calculate.hidden=false;start.disabled=true;stopButton.hidden=false}
  }
  let nativeVoice,permissionPending=false,resumeAfterPermission=false;
  async function speak(words){try{const cap=root.Capacitor;if(cap?.isNativePlatform?.()&&cap.isPluginAvailable?.('TablohNavigation')){nativeVoice=nativeVoice||root.TablohDriveNative?.plugin('TablohNavigation')||cap.registerPlugin('TablohNavigation');await nativeVoice.speak({text:words,lang:en?'en':'ar'})}else if(root.speechSynthesis){const msg=new SpeechSynthesisUtterance(words);msg.onerror=()=>{status.textContent=say('الصوت غير متاح؛ استخدم الإرشادات المكتوبة.','Voice unavailable; use written guidance.')};msg.lang=en?'en':'ar';root.speechSynthesis.cancel();root.speechSynthesis.speak(msg)}else throw Error('voice-unavailable')}catch{status.textContent=say('الصوت غير متاح؛ التعليمات المكتوبة مستمرة.','Voice unavailable; written guidance remains active.')}}
  async function startLocation(){if(!enabled){status.textContent=say('فعّل الملاحة الداخلية أولًا.','Enable internal navigation first.');return;}const token=locationGeneration+1;await stop(false);if(token!==locationGeneration)return;following=true;status.textContent=say('انتظار قراءة موقع موثوقة…','Waiting for a reliable location fix…');
   const update=(p,error)=>{
    if(token!==locationGeneration||doc.hidden)return;
    if(error){previewAfterFix=false;clearFix();status.textContent=say('الموقع غير متاح؛ لن نحدّث الإرشاد بقراءة قديمة.','Location unavailable; stale readings will not advance guidance.');return}
    if(!p?.coords||!Number.isFinite(p.timestamp)||p.timestamp<=positionAt||Date.now()-p.timestamp>15000||p.timestamp>Date.now()+2000||!Number.isFinite(p.coords.accuracy)||p.coords.accuracy<0||p.coords.accuracy>50)return;
    const point=[p.coords.longitude,p.coords.latitude];if(!core.valid(point))return;position=point;positionAt=p.timestamp;
    const speed=p.coords.speed,kmh=typeof speed==='number'&&Number.isFinite(speed)&&speed>=0&&speed<=100?Math.round(speed*3.6):null;
    root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'navigation',kmh,timestamp:p.timestamp}}));
    const latlng=[point[1],point[0]],heading=p.coords.heading,validHeading=typeof heading==='number'&&Number.isFinite(heading)&&heading>=0&&heading<360&&kmh>=5;
    if(validHeading){
     const arrow=doc.createElement('span');arrow.className='tabloh-nav-car-arrow';arrow.style.transform='rotate('+heading+'deg)';arrow.setAttribute('aria-hidden','true');arrow.textContent='▲';
     if(!positionMarker?.setIcon){positionMarker?.remove();positionMarker=L.marker(latlng,{interactive:false,icon:L.divIcon({className:'tabloh-nav-car',html:arrow,iconSize:[32,32],iconAnchor:[16,16]})}).addTo(map)}
     else{positionMarker.setLatLng(latlng);const liveArrow=positionMarker.getElement()?.firstElementChild;if(liveArrow)liveArrow.style.transform=arrow.style.transform}
    }else{
     if(positionMarker?.setIcon){positionMarker.remove();positionMarker=null}
     if(positionMarker)positionMarker.setLatLng(latlng);else positionMarker=L.circleMarker(latlng,{radius:7,color:'#fff',fillColor:'#1166da',fillOpacity:1,weight:2,interactive:false}).addTo(map)
    }
    if(following){
     const next=zoomForSpeed(kmh,mapZoom);
     if(guiding&&!manualZoom&&next!==mapZoom&&Date.now()-lastZoomAt>=8000){
      autoZoom=true;mapZoom=next;lastZoomAt=Date.now();try{map.setView(latlng,mapZoom,{animate:true})}finally{autoZoom=false}
     }else map.panTo(latlng,{animate:true,duration:.45,easeLinearity:.3});
    }
    if(previewAfterFix&&destination&&!guiding){previewAfterFix=false;if(safe())void calculateRoute();return}
    if(!route)status.textContent=say('تم تحديد موقعك. اختَر وجهة لمعاينة المسار.','Location ready. Choose a destination to preview a route.');
    if(guidance.dataset.mode==='arrived')return;updateProgress();
   };
   try{const cap=root.Capacitor;if(cap?.isNativePlatform?.()){geo=root.TablohDriveNative?.plugin('Geolocation')||cap.Plugins?.Geolocation||cap.registerPlugin('Geolocation');permissionPending=true;let permission;try{permission=await geo.requestPermissions({permissions:['location']})}finally{permissionPending=false}if(token!==locationGeneration)return;if(permission.location!=='granted')throw Error('location-permission-denied');if(doc.hidden){resumeAfterPermission=true;return}const id=await geo.watchPosition({enableHighAccuracy:true,maximumAge:0,timeout:20000},update);if(token!==locationGeneration||doc.hidden){await geo.clearWatch({id});return}watch=id}else{if(!root.navigator.geolocation)throw Error('location-unavailable');geo=null;watch=root.navigator.geolocation.watchPosition(p=>update(p),e=>update(null,e),{enableHighAccuracy:true,maximumAge:0,timeout:20000})}}catch(error){if(token===locationGeneration){previewAfterFix=false;status.textContent=say('لم نستطع الوصول للموقع؛ راجع إذن الموقع والإشارة.','Unable to access location; check permissions and signal.')}}
  }
  function clearFix(){
   root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'navigation',kmh:null,timestamp:0}}));
   position=null;positionMarker?.remove();positionMarker=null;if(guiding)showWaiting(say('في انتظار إشارة موقع حديثة','Waiting for a fresh location fix'));else start.disabled=true;
  }
  async function stop(report=true){
   resumeAfterPermission=false;generation++;locationGeneration++;routeRequest?.abort();
   const id=watch;watch=null;const provider=geo;stopGuidance();clearFix();positionAt=0;
   if(report){previewAfterFix=false;status.textContent=say('تم إيقاف الإرشاد؛ المسار المعروض للمعاينة.','Guidance stopped; displayed route is a preview.');}
   if(id!==null){if(provider)await provider.clearWatch({id}).catch(()=>{});else root.navigator.geolocation.clearWatch(id)}
  }
  const freshnessTimer=setInterval(()=>{if(position&&Date.now()-positionAt>15000){clearFix();status.textContent=say('إشارة الموقع قديمة؛ الإرشاد ينتظر قراءة موثوقة.','Location is stale; guidance waits for a reliable fix.')}},3000);
  root.addEventListener('pagehide',()=>clearInterval(freshnessTimer));
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){if(!permissionPending&&!resumeAfterPermission){previewAfterFix=false;void stop()}}else if(resumeAfterPermission){resumeAfterPermission=false;void startLocation()}});root.addEventListener('pagehide',()=>{previewAfterFix=false;void stop()});
 });
})(typeof globalThis!=='undefined'?globalThis:this);
