/* Shared Leaflet camera: a single frame moves the vehicle and the following view. */
(function(root){'use strict';
 const KEY='3al-tabloh:map-orientation:v1',EVENT='tabloh-map-orientation';
 const valid=value=>Number.isFinite(value)&&value>=0&&value<360;
 const wrap=value=>((value%360)+360)%360;
 const turn=(from,to)=>wrap(to-from+180)-180;
 const options=Object.freeze({rotate:true,dragRotate:false,touchRotate:true,shiftKeyRotate:false,preventPageGestures:false});
 const preference=()=>{try{const value=root.localStorage.getItem(KEY);return value==='heading'||value==='north'?value:'auto'}catch{return 'auto'}};
 let preferenceMode=preference();
 function courseLatch(){
  let prior=null,candidate=null,candidateAt=0;
  return {
   read(next,at){
    if(!valid(next))return null;
    if(prior===null||Math.abs(turn(prior,next))<115){prior=next;candidate=null;return prior}
    if(candidate!==null&&at>candidateAt&&at-candidateAt<=5000&&Math.abs(turn(candidate,next))<=35){prior=next;candidate=null;return prior}
    if(candidate===null||Math.abs(turn(candidate,next))>35||at-candidateAt>5000){candidate=next;candidateAt=at}
    return prior;
   },
   reset(){prior=null;candidate=null;candidateAt=0}
  };
 }
 function anchor(size){
  return {x:size.x/2,y:size.y<230?size.y*.59:size.y*.65};
 }
 function mount(map,container,say,canToggle){
  if(typeof map.setHeading!=='function'||typeof map.setBearing!=='function')return null;
  const doc=container.ownerDocument,button=doc.createElement('button'),needle=doc.createElement('span');
  button.type='button';button.className='tabloh-map-compass leaflet-control';
  needle.className='tabloh-map-compass-needle';needle.setAttribute('aria-hidden','true');button.append(needle);
  let heading=null,guiding=false,suspended=false,exploring=false;
  let shown=null,shownHeading=null,target=null,frame=null,gestureZoom=false,lastFlush=0,lastStamp=0;
  const course=courseLatch();
  const mode=()=>guiding?'heading':preferenceMode==='heading'?'heading':'north';
  const followActive=()=>guiding&&!suspended&&!exploring&&!!shown;
  const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function label(){
   const modeNow=mode(),active=modeNow==='heading'&&valid(heading),waiting=modeNow==='heading'&&!active;
   button.dataset.orientation=active?'heading':waiting?'waiting':'north';
   button.setAttribute('aria-pressed',String(modeNow==='heading'));
   button.title=guiding?(exploring?say('استكشاف الخريطة','Exploring map'):
    waiting?say('بانتظار اتجاه موثوق','Waiting for reliable course'):say('اتجاه السير لأعلى','Direction of travel up')):
    active?say('اتجاه السير لأعلى. اضغط للشمال.','Direction of travel up. Tap for north.'):
     waiting?say('اتجاه السير: في انتظار قراءة موثوقة.','Heading-up: waiting for a reliable heading.'):
      say('الشمال لأعلى. اضغط لاتجاه السير.','North up. Tap for direction of travel.');
   button.setAttribute('aria-label',button.title);
   button.disabled=guiding||(typeof canToggle==='function'&&!canToggle());
  }
  function applyPreview(){
   label();
   if(guiding||suspended||exploring)return;
   if(mode()==='heading'&&valid(heading)){
    if(reduced()){map.stopHeadingUp();map.setBearing(-heading)}
    else map.setHeading(heading,{ease:.25,deadzone:1.2});
   }else{map.stopHeadingUp();map.setBearing(0)}
  }
  const originalCommit=map._commitRotatePan;
  let trackingFrame=false;
  // The pinned rotation plugin otherwise resets the entire view on every rotate-after-pan.
  // Our followed frame positions the pane explicitly, so let manual gestures retain its normal reset.
  if(originalCommit)map._commitRotatePan=function(){if(!trackingFrame)return originalCommit.apply(this,arguments)};
  function position(latlng,bearing){
   trackingFrame=true;
   try{if(valid(bearing))map.setBearing(wrap(-bearing));}finally{trackingFrame=false}
   const p=map.latLngToContainerPoint(latlng),a=anchor(map.getSize());
   const dx=Math.round(p.x-a.x),dy=Math.round(p.y-a.y);
   if(dx||dy){
    if(map._rawPanBy&&p.subtract)map._rawPanBy(p.subtract([a.x,a.y]).round());
    else map.panBy?.([dx,dy],{animate:false});
   }
  }
  function cancelFrame(){if(frame!==null){root.cancelAnimationFrame?.(frame);frame=null}}
  function settle(clear=false){
   cancelFrame();target=null;
   if(clear){shown=null;shownHeading=null;lastStamp=0;course.reset()}
  }
  function render(point,bearing,paint,now,done){
   shown=point;shownHeading=bearing;
   position(point,bearing);
   paint(point,bearing);
   if(done||now-lastFlush>=180){lastFlush=now;map.fire?.('moveend',{tablohFollow:true})}
  }
  function track(point,nextHeading,stamp,paint,immediate=false){
   if(!guiding||suspended||exploring)return false;
   nextHeading=course.read(nextHeading,stamp);heading=nextHeading;label();
   if(gestureZoom){target={point,bearing:nextHeading,stamp,paint};return true}
   const from=shown??point,fromHeading=shownHeading??wrap(-map.getBearing());
   const delta=valid(nextHeading)?turn(fromHeading,nextHeading):0;
   const distance=map.distance?.(from,point)??0;
   const dt=lastStamp?stamp-lastStamp:0;
   // Hold any already rendered position when updates stall; never extrapolate an unobserved fix.
   // A large true fix is re-centered in one operation rather than animating across unobserved roads.
   const immediateFix=immediate||reduced()||!root.requestAnimationFrame||!lastStamp||dt<0||dt>6500||distance>320;
   const stable=shown&&from[0]===point[0]&&from[1]===point[1]&&Math.abs(delta)<.05;
   const duration=immediateFix||stable?0:Math.max(400,Math.min(2600,(dt||900)*1.06,2100+Math.abs(delta)*3));
   cancelFrame();
   lastStamp=stamp;
   const lonDelta=turn(wrap(from[1]),wrap(point[1]));let start=null;
   if(!duration){render(point,wrap(fromHeading+delta),paint,0,true);return true}
   const tick=now=>{
    if(start===null)start=now;
    const still=Math.min(1,(now-start)/duration);
    render(still===1?point:[from[0]+(point[0]-from[0])*still,wrap(from[1]+lonDelta*still+180)-180],wrap(fromHeading+delta*(.8*still+.2*still*still*(3-2*still))),paint,now,still===1);
    frame=still<1?root.requestAnimationFrame(tick):null;
   };
   frame=root.requestAnimationFrame(tick);
   return true;
  }
  function resumeZoom(){
   if(!gestureZoom)return;
   gestureZoom=false;
   const queued=target;target=null;
   if(followActive()){
    position(shown,shownHeading);
    map.fire?.('moveend',{tablohFollow:true});
    if(queued)track(queued.point,queued.bearing,queued.stamp,queued.paint);
   }
  }
  const onZoomStart=()=>{if(followActive()){gestureZoom=true;cancelFrame()}};
  const onZoomEnd=()=>{if(gestureZoom)root.requestAnimationFrame?root.requestAnimationFrame(resumeZoom):root.setTimeout(resumeZoom,0)};
  const zoomIn=map.zoomIn,zoomOut=map.zoomOut;
  function zoomBy(delta,fallback,step,zoomOptions){
   if(typeof canToggle==='function'&&!canToggle())return map;
   if(!followActive()||!map.setZoomAround)return fallback?.call(map,step,zoomOptions);
   const zoom=map.getZoom()+delta*(step??map.options.zoomDelta);
   return map.setZoomAround(shown,zoom,{animate:false});
  }
  map.zoomIn=function(step,opts){return zoomBy(1,zoomIn,step,opts)};
  map.zoomOut=function(step,opts){return zoomBy(-1,zoomOut,step,opts)};
  map._tablohPinchAnchor=()=>followActive()?shown:null;
  map.on('zoomstart',onZoomStart);map.on('zoomend',onZoomEnd);
  const rotate=()=>{needle.style.transform='rotate('+map.getBearing()+'deg)'};
  button.addEventListener('pointerdown',e=>e.stopPropagation());
  button.addEventListener('dblclick',e=>e.stopPropagation());
  button.addEventListener('keydown',e=>e.stopPropagation());
  button.onclick=e=>{e.stopPropagation();if(guiding||button.disabled||(typeof canToggle==='function'&&!canToggle()))return;preferenceMode=mode()==='north'?'heading':'north';try{root.localStorage.setItem(KEY,preferenceMode)}catch{}root.dispatchEvent(new Event(EVENT))};
  root.addEventListener(EVENT,applyPreview);map.on('rotate',rotate);container.append(button);applyPreview();rotate();
  function clearTrack(clear=false){settle(clear);gestureZoom=false}
  return {
   track,
   update(value){heading=valid(value)?value:null;applyPreview()},
   setGuidance(value){const yes=value===true;if(yes!==guiding){guiding=yes;clearTrack(true);map.stopHeadingUp();applyPreview();}},
   setSuspended(value){if(suspended!==value){suspended=value;clearTrack(true);map.stopHeadingUp();applyPreview()}},
   setExploring(value){if(exploring!==value){exploring=value;clearTrack(true);map.stopHeadingUp();applyPreview()}},
   stop:()=>clearTrack(),
   followsHeading:()=>mode()==='heading',
   refresh:label,
   destroy(){clearTrack();map._commitRotatePan=originalCommit;map.zoomIn=zoomIn;map.zoomOut=zoomOut;delete map._tablohPinchAnchor;root.removeEventListener(EVENT,applyPreview);map.off('rotate',rotate);map.off('zoomstart',onZoomStart);map.off('zoomend',onZoomEnd);map.stopHeadingUp();button.remove()}
  };
 }
 const api=Object.freeze({mount,options,valid,wrap,turn,anchor,courseLatch});
 root.TablohMapHeading=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
