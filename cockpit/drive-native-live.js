/* Drive-only adapter to already-owned foreground service events. No sensor or media polling. */
(function(root){
'use strict';
const finite=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
const fresh=(at,now,max)=>Number.isFinite(at)&&at>0&&at<=now&&now-at<=max;
const text=(s,n)=>typeof s==='string'?s.slice(0,n):'';
function speedSample(d){return d&&['gps','obd'].includes(d.source)&&finite(d.kmh,360)&&Number.isFinite(d.timestamp)?{value:d.kmh,source:d.source,at:d.timestamp}:null}
function rpmSample(d){const r=d?.connected===true&&d.live===true&&Array.isArray(d.rows)?d.rows.find(x=>x.pid==='0C'):null;return r&&finite(r.reading?.value,20000)&&Number.isFinite(r.timestamp)?{value:r.reading.value,at:r.timestamp}:null}
function mediaSample(d,now){return d&&typeof d.id==='string'&&d.id?{id:text(d.id,80),title:text(d.title,120),playing:d.playing===true,canPlay:d.canPlay===true,canPause:d.canPause===true,canNext:d.canNext===true,at:now}:null}
function tripSample(d,now){
 if(!d||d.error||!['idle','running','paused','finished'].includes(d.phase))return null;
 return {phase:d.phase,at:now,...(d.statistics!==false&&finite(d.distanceM,1e9)&&finite(d.durationMs,1e12)?{distanceM:d.distanceM,durationMs:d.durationMs}:{})};
}
function snapshot(cache,now,guard){
 const {speed,rpm,media,trip}=cache;
 return {guard:guard===true,speed:speed&&fresh(speed.at,now,speed.source==='obd'?3500:5000)?speed:null,
  rpm:rpm&&fresh(rpm.at,now,5000)?rpm:null,media:media&&fresh(media.at,now,6000)?media:null,trip:trip&&fresh(trip.at,now,6000)?trip:null};
}
function commandAllowed(media,e,now){
 return !!(media&&fresh(media.at,now,6000)&&e?.id===media.id&&(
  e.action==='play'&&!media.playing&&media.canPlay||e.action==='pause'&&media.playing&&media.canPause||e.action==='next'&&media.canNext));
}
function install(win){
 const doc=win.document,cache={speed:null,rpm:null,media:null,trip:null};
 let plugin=null,active=false,timer=null,pending=false,handles=[],generation=0;
 const available=()=>doc.body?.dataset.runtime==='drive'&&!doc.hidden;
 const guard=()=>available()&&doc.body.dataset.drivingSafety!=='active'&&win.TablohCockpitLayout?.canEditBoard?.()===true;
 const bind=(type,fn)=>win.addEventListener(type,e=>fn(e.detail));
 bind('tabloh-speed',d=>{cache.speed=speedSample(d)});
 bind('tabloh-obd-readings',d=>{cache.rpm=rpmSample(d)});
 bind('tabloh-native-widget-media',d=>{cache.media=mediaSample(d,Date.now())});
 bind('tabloh-trip-summary',d=>{cache.trip=tripSample(d,Date.now())});
 function stop(close){
  generation++;active=false;pending=false;win.TablohNativeWidgetMediaActive=false;clearInterval(timer);timer=null;cache.media=null;
  const old=handles;handles=[];for(const h of old)void Promise.resolve(h.remove()).catch(()=>{});
  if(close&&plugin)void plugin.close().catch(()=>{});
 }
 async function push(){
  if(!active||pending)return;
  if(!available()){stop(true);return}
  pending=true;const mark=generation;
  try{await plugin.update(snapshot(cache,Date.now(),guard()))}catch{if(mark===generation)stop(true)}
  finally{if(mark===generation)pending=false}
 }
 async function open(p,options){
  if(!guard()||active)throw Error('drive-preview-unavailable');
  plugin=p;active=true;win.TablohNativeWidgetMediaActive=true;
  const mark=++generation;
  try{
   const action=await p.addListener('nativeWidgetAction',e=>{
    if(active&&available()&&commandAllowed(cache.media,e,Date.now()))
     win.dispatchEvent(new CustomEvent('tabloh-media-transport',{detail:{action:e.action,surface:'drive'}}));
   });
   if(mark!==generation){await action.remove();throw Error('preview-closed')}handles.push(action);
   const closed=await p.addListener('nativeWidgetClosed',()=>{if(mark===generation)stop(false)});
   if(mark!==generation){await closed.remove();throw Error('preview-closed')}handles.push(closed);
   if(!guard())throw Error('not-parked');
   await p.open(options);
   if(mark!==generation){await p.close();throw Error('preview-closed')}
   timer=setInterval(push,750);void push();
  }catch(e){if(mark===generation)stop(true);throw e}
 }
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){cache.speed=null;cache.rpm=null;cache.trip=null;stop(true)}});
 win.addEventListener('pagehide',()=>stop(true));
 return {open};
}
if(typeof module==='object'&&module.exports){module.exports={speedSample,rpmSample,mediaSample,tripSample,snapshot,commandAllowed};return}
if(root.document)root.TablohDriveNativeWidgets={install};
})(typeof globalThis!=='undefined'?globalThis:this);
