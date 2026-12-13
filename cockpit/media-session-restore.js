/* Saved session summaries are inert. Only the still-live matching queue can seek explicitly. */
(function(root){'use strict';
 const KEY='3al-tabloh:media-session:v1';
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function snapshot({source='local',track=null,positionMs=0,repeat='off',shuffle=false,playing=false,queue=null}={},now=Date.now()){
  const position=Number.isFinite(positionMs)?Math.max(0,Math.min(24*3600*1000,Math.round(positionMs))):0;
  return {version:1,source:['local','app'].includes(source)?source:'local',
   track:track&&typeof track==='object'?{id:forgetUris(track.id),name:clean(track.name,120)}:null,
   positionMs:position,repeat:['off','one','all'].includes(repeat)?repeat:'off',
   shuffle:shuffle===true,playing:playing===true,at:validAt(now)?now:Date.now(),
   ...(source==='local'&&Array.isArray(queue)?{queue:queue.slice(0,30).map(item=>({id:forgetUris(item?.id),title:clean(item?.title,120)})).filter(item=>/^[a-zA-Z0-9-]{1,48}$/.test(item.id))}:{})};
 }
 function normalize(value){return value&&typeof value==='object'?snapshot(value,value.at):null}
 function forgetUris(value){const id=clean(value,80);return /^[a-z][a-z0-9+.-]*:\/\//i.test(id)||id.startsWith('blob:')?'':id}
 function nativeTrack(saved){
  const id=saved?.source==='local'?saved?.track?.id:'';
  return typeof id==='string'&&/^android-[a-zA-Z0-9-]{1,48}$/.test(id)?id.slice(8):'';
 }
 function restore(saved,{native=null,parked=true}={}){
  const value=normalize(saved);
  if(!value)return {state:null,action:'nothing'};
  const state={...value,playing:false},id=nativeTrack(state);
  if(!id)return {state,action:'summary'};
  if(native?.error==='LOCAL_PLAYER_UNAVAILABLE')return {state,action:'connection-unavailable'};
  if(!native?.loaded||native.id!==id||native.error)return {state,action:'reselect'};
  if(native.playing||native.playWhenReady)return {state,action:'already-playing'};
  if(!native.canSeek||!(native.durationMs>0)||state.positionMs<=0)return {state,action:'manual-play'};
  if(!parked)return {state,action:'park-first'};
  return {state,action:'seek-paused',id,positionMs:Math.min(state.positionMs,Math.max(0,native.durationMs-1))};
 }
 function shouldAutoplay(){return false}
 function fromEvent(event,native,now){
  const id=forgetUris(event?.id);
  if(!id)return null;
  const active=native?.loaded===true&&event?.source==='local'&&id==='android-'+native.id;
  return snapshot({source:event?.source,track:{id,name:event?.title},positionMs:event?.positionMs,
   repeat:active&&native.repeat?'all':'off',shuffle:active&&native.shuffle===true,playing:event?.playing===true,queue:active?native.queue:null},now);
 }
 const api={KEY,snapshot,normalize,restore,shouldAutoplay,fromEvent};
 root.TablohMediaRestore=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 let motion=null,lastSample=null,expiry=null;
 const parked=()=>!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&
  motion?.motion==='stationary'&&Date.now()>=motion.at&&Date.now()-motion.at<=5000;
 function clearMotion(){
  if(expiry!==null)root.clearTimeout(expiry);
  expiry=null;motion=null;
 }
 root.addEventListener('tabloh-speed',event=>{
  const before=parked(),next=doc.hidden?null:root.TablohIntelligenceCore?.selectedSpeed(event.detail,Date.now());
  if(next&&lastSample!==null&&next.at<=lastSample)return;
  clearMotion();
  if(next){
   lastSample=next.at;motion=next;
   if(next.motion==='stationary')expiry=root.setTimeout(()=>{expiry=null;motion=null;render()},Math.max(1,next.at+5001-Date.now()));
  }
  if(parked()!==before)render();
 });
 root.addEventListener('pagehide',clearMotion);
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function read(){try{return normalize(JSON.parse(root.localStorage?.getItem(KEY)||'null'))}catch{return null}}
 function displayPosition(ms){
  const seconds=Math.floor(ms/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 }
 let busy=false,notice='',forgottenId='',lastObservedId='';
 function render(){
  const host=doc.getElementById('media-restore');
  if(!host)return;
  const saved=read(),native=root.TablohNativeLocal;
  const result=restore(saved,{native:native?.read?.(),parked:parked()});
  const details={
   nothing:say('مفيش جلسة محفوظة لسه.','No saved session yet.'),
   summary:say('ده سجل بس. اختار المصدر بنفسك عشان تشغّله.','History only. Choose the source yourself to play it.'),
   'connection-unavailable':say('الاتصال بالمشغّل غير متاح دلوقتي. الجلسة المحفوظة لسه موجودة.','The player connection is unavailable. The saved session is retained.'),
   reselect:say('الملف المحفوظ مش في الطابور الحالي أو مش قابل للقراءة. اختاره من جديد.','The saved file is not in the current queue or is unreadable. Select it again.'),
   'already-playing':say('الجلسة دي شغّالة بالفعل. مش هنرجّعها لموضع أقدم.','This session is already playing. It will not be rewound.'),
   'manual-play':say('الملف موجود. التشغيل يدوي والموضع المحفوظ مش متاح للتقديم.','The file is loaded. Play is manual; the saved position is not seekable.'),
   'park-first':say('قف الأول عشان ترجع للموضع المحفوظ.','Park first to return to the saved position.'),
   'seek-paused':say('الملف لسه متاح في الطابور. تقدر ترجع للموضع من غير تشغيل.','The file is still in the queue. You can return to the saved position without playing.')
  };
  host.replaceChildren();
  const heading=saved?(saved.track?.name||saved.source)+' · '+displayPosition(saved.positionMs)+' · ':'';
  const line=node('p','obd-settings-note',heading+(notice||details[result.action]));
  line.id='media-restore-state';line.setAttribute('role','status');host.append(line);
  if(saved?.queue?.length)host.append(node('p','obd-settings-note',say('قائمة الجلسة المحفوظة (سجل فقط): ','Saved queue (history only): ')+saved.queue.length+' · '+saved.queue.map(item=>item.title||'—').join(' · ')));
  if(result.action==='seek-paused'&&native?.command){
   const seek=node('button','obd-button obd-quiet',say('ارجع للموضع بدون تشغيل','Return to position without playing'));
   seek.type='button';seek.id='media-restore-position';seek.disabled=busy;
   seek.addEventListener('click',async()=>{
    if(!parked()||busy)return;
    const latest=restore(read(),{native:native.read(),parked:parked()});
    if(latest.action!=='seek-paused'||latest.id!==result.id||latest.positionMs!==result.positionMs){render();return}
    busy=true;notice='';render();
    try{
     await native.command('restorePosition',{expectedId:latest.id,positionMs:latest.positionMs});
     notice=say('اتبعت طلب الرجوع للموضع. التشغيل لسه يدوي.','Position request sent. Playback remains manual.');
    }catch{notice=say('تعذر الرجوع للموضع. اختار الملف مرة تانية لو مش متاح.','Could not return to the position. Reselect the file if unavailable.')}
    finally{busy=false;render()}
   });
   host.append(seek);
  }
  const clear=node('button','obd-button obd-quiet',say('امسح الجلسة المحفوظة','Forget the saved session'));
  clear.type='button';clear.id='media-restore-clear';clear.disabled=busy;
  clear.addEventListener('click',()=>{forgottenId=lastObservedId||saved?.track?.id||'';notice='';try{root.localStorage?.removeItem(KEY)}catch{}render()});
  host.append(clear);
 }
 doc.addEventListener('DOMContentLoaded',()=>{
  render();
  if(root.MutationObserver&&doc.body)new root.MutationObserver(()=>{notice='';render()})
   .observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearMotion();notice='';render()});
 root.addEventListener('tabloh-native-local-media',()=>{if(!busy){notice='';render()}});
 root.addEventListener('tabloh-media-deleted',()=>{forgottenId=lastObservedId;notice='';render()});
 root.addEventListener('tabloh-media-session',event=>{
  const value=fromEvent(event.detail,root.TablohNativeLocal?.read?.());
  if(!value)return;
  lastObservedId=value.track.id;
  if(value.track.id===forgottenId)return;
  forgottenId='';
  try{root.localStorage?.setItem(KEY,JSON.stringify(value))}catch{}
  if(!busy){notice='';render()}
 });
})(typeof globalThis!=='undefined'?globalThis:this);
