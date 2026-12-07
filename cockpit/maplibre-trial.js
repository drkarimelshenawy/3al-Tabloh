/* Optional base-map experiment. GPS, route choice, rerouting and voice stay in the existing session. */
(function(root){'use strict';
const host='https://tiles.openfreemap.org';
const base='../assets/vendor/maplibre/';
const cameraEvents='move moveend zoom zoomend rotate resize';
const VALID_LAT=85.05112878;
const finite=Number.isFinite;
const point=(lon,lat)=>finite(lon)&&Math.abs(lon)<=180&&finite(lat)&&Math.abs(lat)<=VALID_LAT;
const leafletCamera=(center,zoom,rotation)=>({center:[center.lng,center.lat],zoom:Math.max(0,zoom-1),bearing:finite(rotation)?-rotation:0,pitch:0});
const shortAngle=(from,to)=>((to-from+540)%360)-180;
function guardRequest(url){
 const u=new URL(url,root.location.href);
 if(u.origin!==host)throw Error('unsupported-map-resource');
 return {url:u.href,credentials:'omit',referrerPolicy:'no-referrer'};
}
let library;
function load(){
 if(library)return library;
 library=new Promise((resolve,reject)=>{
  const doc=root.document,css=doc.createElement('link'),script=doc.createElement('script');
  css.rel='stylesheet';css.href=base+'maplibre-gl.css?v=5.24.1';doc.head.append(css);
  const fail=()=>{script.remove();css.remove();reject(Error('maplibre-unavailable'))};
  script.src=base+'maplibre-gl-csp.js?v=5.24.1';
  script.onload=()=>{const lib=root.maplibregl;if(!lib?.Map||!lib.setWorkerUrl){fail();return}lib.setWorkerUrl(base+'maplibre-gl-csp-worker.js?v=5.24.1');resolve(lib)};
  script.onerror=fail;doc.head.append(script);
 }).catch(error=>{library=null;throw error});
 return library;
}
const credits='© OpenStreetMap · OpenMapTiles · OpenFreeMap';
function surface(container,mode,first,{ready,unavailable}){
 const doc=container.ownerDocument,view=doc.createElement('div'),art=doc.createElement('div'),credit=doc.createElement('small');
 view.className='tabloh-vector-trial';view.setAttribute('aria-hidden','true');
 art.className='tabloh-vector-canvas';credit.className='tabloh-vector-credit';credit.textContent=credits;
 view.append(art,credit);container.prepend(view);
 let map,alive=true,loaded=false,observer,last=first,resizeFrame=0;
 const timeout=root.setTimeout(fail,20000);
 function dispose(){
  if(!alive)return;alive=false;root.clearTimeout(timeout);
  if(resizeFrame)root.cancelAnimationFrame(resizeFrame);
  observer?.disconnect();map?.remove();view.remove();map=null;
 }
 function fail(){if(!alive)return;dispose();unavailable?.()}
 const kickResize=()=>{
  if(resizeFrame)return;
  resizeFrame=root.requestAnimationFrame(()=>{resizeFrame=0;if(!alive||!map)return;map.resize();map.jumpTo(last)});
 };
 load().then(lib=>{
  if(!alive)return;
  map=new lib.Map({container:art,style:host+'/styles/'+mode,...last,transformRequest:guardRequest,interactive:false,
   attributionControl:false,trackResize:false,maxTileCacheSize:48,fadeDuration:150,renderWorldCopies:false,validateStyle:true});
  map.once('load',()=>{
   if(!alive)return;
   try{ready?.(map);loaded=true;root.clearTimeout(timeout);view.classList.add('is-ready')}catch{fail()}
  });
  map.on('error',event=>{if(!loaded&&!event.sourceId&&!event.tile)fail()});
  map.getCanvas().addEventListener('webglcontextlost',()=>queueMicrotask(fail),{once:true});
  if(root.ResizeObserver){observer=new root.ResizeObserver(kickResize);observer.observe(container)}
 }).catch(fail);
 return {dispose,jump(camera){last=camera;if(map)map.jumpTo(camera)},resize:kickResize};
}
function mountLeaflet(map,container,{mode,ready,unavailable}){
 const read=()=>leafletCamera(map.getCenter(),map.getZoom(),map.getBearing?.());
 let raf=0,disposed=false;
 let renderer=surface(container,mode,read(),{ready,unavailable:()=>{dispose();unavailable?.()}});
 function sync(){if(raf||disposed)return;raf=root.requestAnimationFrame(()=>{raf=0;if(!disposed)renderer.jump(read())})}
 function dispose(){if(disposed)return;disposed=true;map.off(cameraEvents,sync);if(raf)root.cancelAnimationFrame(raf);renderer.dispose()}
 map.on(cameraEvents,sync);
 return {dispose,resize(){renderer.resize();sync()}};
}
function mountCard(container,{mode,ready,unavailable}){
 const initial={center:[31.2357,30.0444],zoom:10,bearing:0,pitch:0};
 let map=null,fix=null,summary=null,painted=null,raf=0,lastPoints='';
 const indicator=container.ownerDocument.createElement('span');indicator.className='tabloh-vector-current';indicator.hidden=true;indicator.setAttribute('aria-hidden','true');
 const collection=()=>({type:'FeatureCollection',features:[]});
 function syncRoute(){
  if(!map)return;
  const points=Array.isArray(summary?.points)?summary.points.filter(p=>point(p.lon,p.lat)).map(p=>[p.lon,p.lat]):[];
  const key=JSON.stringify(points);
  if(key===lastPoints)return;
  lastPoints=key;
  const data=collection();
  if(points.length>1)data.features.push({type:'Feature',geometry:{type:'LineString',coordinates:points},properties:{}});
  map.getSource('trial-route').setData(data);
  if(!fix&&points.length>1){const bounds=points.reduce((a,p)=>[[Math.min(a[0][0],p[0]),Math.min(a[0][1],p[1])],[Math.max(a[1][0],p[0]),Math.max(a[1][1],p[1])]], [points[0],points[0]]);map.fitBounds(bounds,{padding:30,maxZoom:15,duration:0})}
 }
 const renderer=surface(container,mode,initial,{
  unavailable(){indicator.remove();if(raf)root.cancelAnimationFrame(raf);map=null;unavailable?.()},
  ready(gl){
   map=gl;
   map.addSource('trial-route',{type:'geojson',data:collection()});container.append(indicator);
   map.addLayer({id:'trial-route-outline',type:'line',source:'trial-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-width':8,'line-color':'#112c44'}});
   map.addLayer({id:'trial-route-line',type:'line',source:'trial-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-width':5,'line-color':'#24cbe8'}});
   syncRoute();if(fix)go(true);ready?.();
  }
 });
 function go(jump=false){
  if(!map||!fix)return;
  if(raf)root.cancelAnimationFrame(raf);
  const to=fix,from=painted||to;
  const finish=(p)=>{
   painted=p;
   renderer.jump({center:[p.lon,p.lat],zoom:15,bearing:p.heading,pitch:0});
   indicator.hidden=false;indicator.classList.toggle('has-heading',fix.knownHeading);
  };
  if(jump||!painted||to.timestamp-from.timestamp>6000||Math.hypot(to.lat-from.lat,shortAngle(from.lon,to.lon))>.0025||root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){finish(to);raf=0;return}
  const ms=Math.max(350,Math.min(900,(to.timestamp-from.timestamp)*.8));
  let start=null;
  const next=t=>{
   if(!map)return;
   if(start===null)start=t;
   const progress=Math.min(1,(t-start)/ms);
   finish({lon:((from.lon+shortAngle(from.lon,to.lon)*progress+540)%360)-180,lat:from.lat+(to.lat-from.lat)*progress,heading:from.heading+shortAngle(from.heading,to.heading)*progress,timestamp:to.timestamp});
   raf=progress<1?root.requestAnimationFrame(next):0;
  };
  raf=root.requestAnimationFrame(next);
 }
 return {
  updateFix(value){
   if(!point(value?.lon,value?.lat)||!finite(value.timestamp)||Date.now()-value.timestamp>15000||value.timestamp>Date.now()+2000||value.timestamp<=(fix?.timestamp||0))return;
   const known=finite(value.heading)&&value.heading>=0&&value.heading<360;
   fix={...value,knownHeading:known||fix?.knownHeading===true,heading:known?value.heading:fix?.heading||0};go();
  },
  updateRoute(value){summary=value;syncRoute()},
  clearFix(){if(raf)root.cancelAnimationFrame(raf);raf=0;fix=null;painted=null;indicator.hidden=true},
  dispose(){indicator.remove();if(raf)root.cancelAnimationFrame(raf);map=null;renderer.dispose()}
 };
}
const api={mountLeaflet,mountCard,leafletCamera,shortAngle,point};
if(typeof module==='object'&&module.exports)module.exports=api;
root.TablohMapLibreTrial=api;
})(typeof globalThis!=='undefined'?globalThis:this);
