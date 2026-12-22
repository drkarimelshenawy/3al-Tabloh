/* Drive-only adapter to already-owned foreground service events. No sensor or media polling. */
(function(root){
'use strict';
const finite=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
const fresh=(at,now,max)=>Number.isFinite(at)&&at>0&&at<=now&&now-at<=max;
const text=(s,n)=>typeof s==='string'?s.slice(0,n):'';
function speedSample(d){return d&&['gps','obd'].includes(d.source)&&finite(d.kmh,360)&&Number.isFinite(d.timestamp)?{value:d.kmh,source:d.source,at:d.timestamp}:null}
function rpmSample(d){const r=d?.connected===true&&d.live===true&&Array.isArray(d.rows)?d.rows.find(x=>x.pid==='0C'):null;return r&&finite(r.reading?.value,20000)&&Number.isFinite(r.timestamp)?{value:r.reading.value,at:r.timestamp}:null}
function mediaSample(d,now){return d&&typeof d.id==='string'&&d.id?{id:text(d.id,80),title:text(d.title,120),artist:text(d.artist,80),playing:d.playing===true,canPlay:d.canPlay===true,canPause:d.canPause===true,canNext:d.canNext===true,canPrevious:d.canPrevious===true,at:now}:null}
function tripSample(d,now){
 if(!d||d.error||!['idle','running','paused','finished'].includes(d.phase))return null;
 return {phase:d.phase,at:now,...(d.statistics!==false&&finite(d.distanceM,1e9)&&finite(d.durationMs,1e12)?{distanceM:d.distanceM,durationMs:d.durationMs}:{})};
}
function navigationSample(d,now){
 if(!d||!['idle','preview','guidance','waiting','rerouting','arrived'].includes(d.phase)||typeof d.revision!=='string')return null;
 return {at:now,phase:d.phase,revision:text(d.revision,32),mapReady:d.mapReady===true,
  destination:text(d.destination,160),instruction:text(d.instruction,500),distanceLabel:text(d.distanceLabel,80),tripLabel:text(d.tripLabel,120),
  canSearch:d.canSearch===true,canStart:d.canStart===true,canStop:d.canStop===true};
}
function snapshot(cache,now,guard){
 const {speed,rpm,media,trip}=cache;
 return {guard:guard===true,speed:speed&&fresh(speed.at,now,speed.source==='obd'?3500:5000)?speed:null,
  rpm:rpm&&fresh(rpm.at,now,5000)?rpm:null,media:media&&fresh(media.at,now,6000)?media:null,trip:trip&&fresh(trip.at,now,6000)?trip:null};
}
function commandAllowed(media,e,now){
 return !!(media&&fresh(media.at,now,6000)&&e?.id===media.id&&(
  e.action==='play'&&!media.playing&&media.canPlay||e.action==='pause'&&media.playing&&media.canPause||e.action==='next'&&media.canNext||e.action==='previous'&&media.canPrevious));
}
function install(win){
 const doc=win.document,cache={speed:null,rpm:null,media:null,trip:null};
 let plugin=null,active=false,timer=null,pending=false,handles=[],generation=0;
 const available=()=>doc.body?.dataset.runtime==='drive'&&!doc.hidden;
 const parked=()=>available()&&doc.body.dataset.drivingSafety!=='active'&&cache.speed?.value===0&&fresh(cache.speed.at,Date.now(),cache.speed.source==='obd'?3500:5000);
 const guard=()=>available()&&doc.body.dataset.drivingSafety!=='active'&&win.TablohCockpitLayout?.canEditBoard?.()===true;
 const openAllowed=()=>guard()||parked();
 const navigation=()=>win.TablohDriveNativeNavigation;
 let handoffAfterClose=null;
 const canManage=()=>parked()||guard();
 const bind=(type,fn)=>win.addEventListener(type,e=>fn(e.detail));
 bind('tabloh-speed',d=>{cache.speed=speedSample(d)});
 bind('tabloh-obd-readings',d=>{cache.rpm=rpmSample(d)});
 bind('tabloh-native-widget-media',d=>{cache.media=mediaSample(d,Date.now())});
 bind('tabloh-trip-summary',d=>{cache.trip=tripSample(d,Date.now())});
 function stop(close){
  generation++;active=false;pending=false;handoffAfterClose=null;navigation()?.end();win.TablohNativeWidgetMediaActive=false;clearInterval(timer);timer=null;cache.media=null;
  const old=handles;handles=[];for(const h of old)void Promise.resolve(h.remove()).catch(()=>{});
  if(close&&plugin)void plugin.close().catch(()=>{});
 }
 async function push(){
  if(!active||pending)return;
  if(!available()){stop(true);return}
  pending=true;const mark=generation;
  try{const now=Date.now();await plugin.update({...snapshot(cache,now,guard()),navigation:navigationSample(navigation()?.state(),now),canManage:canManage()})}catch{if(mark===generation)stop(true)}
  finally{if(mark===generation)pending=false}
 }
 async function open(p,options){
  if(!openAllowed()||active)throw Error('drive-preview-unavailable');
  plugin=p;active=true;win.TablohNativeWidgetMediaActive=true;
  const mark=++generation;
  try{
   const action=await p.addListener('nativeWidgetAction',e=>{
    if(!active||!available())return;
    if(e?.action==='theme-map'){navigation()?.appearance?.(e.id);return;}
    if(commandAllowed(cache.media,e,Date.now())&&(e.action!=='previous'||doc.body.dataset.drivingSafety!=='active'))
     win.dispatchEvent(new CustomEvent('tabloh-media-transport',{detail:{action:e.action,surface:'drive'}}));
    else if(e?.action==='nav-search'&&navigation()?.state()?.canSearch&&navigation()?.state()?.revision===e.id){
     handoffAfterClose={kind:'search',id:e.id};void p.close().catch(()=>{handoffAfterClose=null});
    }else if(['trip-manage','obd-manage'].includes(e?.action)&&canManage()){
     handoffAfterClose={kind:e.action};void p.close().catch(()=>{handoffAfterClose=null});
    }else if(['nav-start','nav-stop'].includes(e?.action))navigation()?.command(e.action,e.id);
   });
   if(mark!==generation){await action.remove();throw Error('preview-closed')}handles.push(action);
   const closed=await p.addListener('nativeWidgetClosed',()=>{if(mark===generation){
      const handoff=handoffAfterClose;stop(false);
      if(!handoff||!available())return;
      if(handoff.kind==='search')navigation()?.search(handoff.id);
      else if(canManage()){
       // Open the existing trip/OBD UI; those owners handle permissions, confirmation and storage.
       if(handoff.kind==='trip-manage')doc.querySelector('.precision-trip')?.click();
       else if(handoff.kind==='obd-manage'){
        const panel=doc.getElementById('obdWifi');
        if(panel){doc.querySelectorAll('#cockpit > details[open],.automotive > details[open]').forEach(p=>{if(p!==panel)p.open=false});panel.open=true;}
        win.TablohServiceWindows?.openObd?.('live');
       }
      }
    }});
   if(mark!==generation){await closed.remove();throw Error('preview-closed')}handles.push(closed);
   if(!openAllowed())throw Error('not-parked');
   await p.open(options);
   if(mark!==generation){await p.close();throw Error('preview-closed')}
   navigation()?.begin();timer=setInterval(push,750);void push();
  }catch(e){if(mark===generation)stop(true);throw e}
 }
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){cache.speed=null;cache.rpm=null;cache.trip=null;stop(true)}});
 win.addEventListener('pagehide',()=>stop(true));
 return {open};
}
if(typeof module==='object'&&module.exports){module.exports={speedSample,rpmSample,mediaSample,tripSample,navigationSample,snapshot,commandAllowed,install};return}
if(root.document)root.TablohDriveNativeWidgets={install};
})(typeof globalThis!=='undefined'?globalThis:this);
