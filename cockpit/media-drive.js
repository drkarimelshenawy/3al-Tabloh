/* Drive Mode, AutoHome and standby (spec 39, 40, 41). One controller feeds the
   media card on all three surfaces. While the car is moving the driving lock
   keeps the transport to what can be pressed without reading: play/pause and
   next. Scrubbing and queue edits wait until the car stops. */
(function(root){'use strict';
 const L=(value,en)=>value[en?'en':'ar'];
 const SURFACES=['drive','autohome','standby'];
 const MOVING=['driving','moving','drive'];
 function lock({phase='parked',speedKph=0}={}){
  const moving=MOVING.includes(phase)||(Number.isFinite(speedKph)&&speedKph>=8);
  return {locked:moving,
   allowed:moving?['play','pause','next']:['play','pause','next','previous','seek','queue'],
   blocked:moving?['previous','seek','queue']:[],
   reason:moving?L({ar:'العربية بتتحرك، فالأزرار الكبيرة بس.','en':'The car is moving, so only the large controls.'},false)
    :L({ar:'العربية واقفة، كل التحكم متاح.','en':'The car is parked, so every control is available.'},false)};
 }
 function phase(flags){return flags?.drivingSafety==='active'?'driving':'parked'}
 function view({surface='drive',track=null,playing=false,phase='parked',speedKph=0,sourceLabel='',capabilities=null,lang='ar'}={}){
  const en=lang==='en',policy=lock({phase,speedKph});
  const name=track&&typeof track==='object'?String(track.name||track.title||'').trim():'';
  const empty=!name;
  const key={play:'canPlay',pause:'canPause',next:'canNext',previous:'canPrevious',seek:'canSeek'};
  const allowed=action=>!empty&&(!capabilities||action==='queue'||capabilities[key[action]]===true);
  return {surface:SURFACES.includes(surface)?surface:'drive',
   title:empty?L({ar:'مفيش حاجة شغالة',en:'Nothing is playing'},en):name,
   subtitle:empty?L({ar:'اختار حاجة من المكتبة على التابلوه.',en:'Pick something from the library on the tablet.'},en):(sourceLabel||''),
   playing:!empty&&playing===true,
   empty,lock:policy,
   controls:policy.allowed.map(action=>({action,disabled:!allowed(action),
    label:{play:L({ar:'شغّل',en:'Play'},en),pause:L({ar:'وقّف',en:'Pause'},en),next:L({ar:'التالي',en:'Next'},en),previous:L({ar:'السابق',en:'Previous'},en),seek:L({ar:'تقديم/تأخير',en:'Seek'},en),queue:L({ar:'قائمة التشغيل',en:'Queue'},en)}[action]})),
   hiddenControls:policy.blocked};
 }
 function act(viewState,action){
  if(!viewState||viewState.empty)return {allowed:false,reason:L({ar:'مفيش حاجة شغالة.',en:'Nothing is playing.'},false)};
  if(!viewState.lock.allowed.includes(action))return {allowed:false,reason:viewState.lock.reason};
  if(viewState.controls.find(control=>control.action===action)?.disabled)return {allowed:false,reason:'Source does not support this action'};
  return {allowed:true};
 }
 const api={SURFACES,lock,phase,view,act};
 root.TablohMediaDrive=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={surface:'autohome',track:null,playing:false,phase:'parked',speedKph:0,sourceLabel:'',capabilities:null};
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 // One controller, three places: the Media Center panel, the AutoHome stage and
 // the standby widgets. Each mount creates its own container and never moves a
 // card the user arranged.
 function targets(){
  const list=[];
  const center=doc.getElementById('media-transport');
  if(center)list.push({host:center,surface:'autohome',id:null});
  const stage=doc.querySelector('.auto-stage');
  if(stage)list.push({host:stage,surface:'autohome',id:'media-transport-autohome'});
  const widgets=doc.querySelector('dialog.tabloh-standby .standby-widgets');
  if(widgets)list.push({host:widgets,surface:'standby',id:'media-transport-standby'});
  return list;
 }
 function draw(host,surface,prefix){
  const lang=doc.documentElement.lang==='en'?'en':'ar';
  const card=view({...state,surface,lang});
  host.replaceChildren();
  const title=node('p','obd-settings-note',card.title);title.id=prefix+'-title';host.append(title);
  if(card.subtitle){const sub=node('p','obd-settings-note',card.subtitle);sub.id=prefix+'-subtitle';host.append(sub)}
  if(card.lock.locked){const note=node('p','obd-settings-note',card.lock.reason);note.id=prefix+'-lock';host.append(note)}
  const bar=node('div','obd-row');
  for(const control of card.controls){
   const button=node('button','obd-button obd-quiet',control.label);
   button.type='button';button.id=prefix+'-'+control.action;button.disabled=control.disabled;
   button.setAttribute('aria-label',control.label);
   button.addEventListener('click',()=>{
    const verdict=act(card,control.action);
    if(!verdict.allowed){const note=doc.getElementById(prefix+'-lock')||node('p','obd-settings-note');note.id=prefix+'-lock';note.textContent=verdict.reason;host.append(note);return}
    root.dispatchEvent(new CustomEvent('tabloh-media-transport',{detail:{action:control.action,surface:card.surface}}));
   });
   bar.append(button);
  }
  host.append(bar);
 }
 function render(){
  for(const target of targets()){
   if(!target.id){draw(target.host,target.surface,'media-transport');continue}
   let mount=doc.getElementById(target.id);
   if(!mount||mount.parentElement!==target.host){mount=node('section','media-surface-card');mount.id=target.id;target.host.append(mount)}
   draw(mount,target.surface,target.id);
  }
 }
 doc.addEventListener('DOMContentLoaded',()=>{
  const body=doc.body;
  if(body){state.phase=phase(body.dataset);if(typeof root.MutationObserver==='function'){const observer=new root.MutationObserver(()=>{const next=phase(body.dataset);if(next!==state.phase){state.phase=next;render()}});observer.observe(body,{attributes:true,attributeFilter:['data-driving-safety']})}}
  render();
 });
 root.addEventListener('tabloh-speed',event=>{const detail=event.detail||{};if(Number.isFinite(detail.kmh)){state.speedKph=detail.kmh;render()}});
 root.addEventListener('tabloh-media-session',event=>{const detail=event.detail||{};state.track=detail.id?{id:detail.id,name:detail.title}:null;state.playing=detail.playing===true;state.capabilities=detail.id?detail:null;render()});
 root.addEventListener('tabloh-media-drive-state',event=>{const detail=event.detail||{};if(detail.phase)state.phase=detail.phase;if(Number.isFinite(detail.speedKph))state.speedKph=detail.speedKph;render()});
})(typeof globalThis!=='undefined'?globalThis:this);
