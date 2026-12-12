/* Our own audio streams: adhan and alerts get a real path of their own, at the
   level the media settings set, and never above a higher priority stream. The
   phone's media stream is not touched. */
(function(root){'use strict';
 const STREAMS=['music','guidance','adhan','alerts'];
 const PRIORITY={music:0,guidance:1,adhan:2,alerts:3};
 const L=(value,en)=>value[en?'en':'ar'];
 function channelVolume(levels,name){
  const levelsApi=root.TablohMediaLevels;
  const normalized=levelsApi&&typeof levelsApi.normalize==='function'?levelsApi.normalize(levels):levels;
  const raw=normalized&&Number.isFinite(normalized[name])?normalized[name]:100;
  return Math.max(0,Math.min(1,raw/100));
 }
 // Music steps back for anything above it; nothing steps back for music.
 function plan({channel='music',playing=false,levels=null}={}){
  const ours=STREAMS.includes(channel)?channel:'music';
  const volume=channelVolume(levels,ours);
  const ducksMusic=playing===true&&ours!=='music';
  return {channel:ours,volume,ducksMusic,
   duckedVolume:ducksMusic?Math.round(channelVolume(levels,'music')*100)/100:null,
   silent:volume===0,
   reason:volume===0?L({ar:'المستوى صفر، فالصوت مقفول.',en:'The level is zero, so this stays silent.'},false)
    :L({ar:'بيتشغّل على مستواه إحنا، مش مستوى الموبايل.',en:'Plays at our own level, not the phone stream.'},false)};
 }
 function tone(level,{frequency=880,durationMs=180}={}){
  const volume=Math.max(0,Math.min(1,Number.isFinite(level)?level/100:1));
  return {frequency,durationMs,gain:Math.round(volume*0.35*1000)/1000,silent:volume===0};
 }
 function adhanFile(file){
  const name=typeof file?.name==='string'?file.name.trim().slice(0,120):'';
  const type=typeof file?.type==='string'?file.type:'';
  if(!name)return null;
  return {name,type:type.startsWith('audio/')?type:'audio/*',size:Number.isFinite(file.size)?file.size:0};
 }
 const api={STREAMS,PRIORITY,channelVolume,plan,tone,adhanFile};
 root.TablohMediaStreams=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function levels(){return root.TablohMediaLevels?.read?.(root.localStorage)||null}
 let adhan=null;
 function adhanPlayer(){
  if(adhan&&adhan.isConnected)return adhan;
  adhan=doc.getElementById('mediaAdhan')||node('audio');
  adhan.id='mediaAdhan';adhan.preload='none';adhan.hidden=true;
  if(!adhan.isConnected)doc.body.append(adhan);
  return adhan;
 }
 function playAdhan(file){
  const chosen=adhanFile(file);
  if(!chosen)return {played:false,reason:say('اختار ملف أذان من جهازك الأول.','Choose an adhan audio file from your device first.')};
  const player=adhanPlayer(),decision=plan({channel:'adhan',playing:true,levels:levels()});
  player.volume=decision.volume;
  if(!player.getAttribute('src')){player.src=root.URL.createObjectURL(file);player.dataset.local='true'}
  const duck=doc.getElementById('mediaPlayer'),before=duck?duck.volume:null;
  if(duck&&!duck.paused)duck.volume=Math.round(duck.volume*0.3*100)/100;
  const restore=()=>{if(duck&&Number.isFinite(before))duck.volume=before};
  player.addEventListener('ended',restore,{once:true});
  const started=player.play?.();
  if(started&&typeof started.catch==='function')started.catch(()=>restore());
  root.dispatchEvent(new CustomEvent('tabloh-media-stream',{detail:{channel:'adhan',played:true,name:chosen.name}}));
  return {played:true,volume:decision.volume,name:chosen.name};
 }
 function stopAdhan(){
  if(adhan&&!adhan.paused)adhan.pause();
  return {stopped:true};
 }
 function alert(){
  const decision=plan({channel:'alerts',playing:true,levels:levels()});
  if(decision.silent)return {played:false,reason:decision.reason};
  const Context=root.AudioContext||root.webkitAudioContext;
  if(!Context)return {played:false,reason:say('الجهاز مش بيدعم توليد النغمة.','This device cannot generate the tone.')};
  try{
   const context=new Context(),spec=tone(levels()?.alerts??100),oscillator=context.createOscillator(),gain=context.createGain();
   oscillator.frequency.value=spec.frequency;gain.gain.value=spec.gain;
   oscillator.connect(gain);gain.connect(context.destination);
   oscillator.start();oscillator.stop(context.currentTime+spec.durationMs/1000);
   oscillator.onended=()=>{try{context.close()}catch{}};
   if(context.state==='suspended')context.resume?.().catch?.(()=>{});
  }catch{return {played:false,reason:say('النغمة اتقفلت من المتصفح.','The browser blocked the tone.')}}
  root.dispatchEvent(new CustomEvent('tabloh-media-stream',{detail:{channel:'alerts',played:true}}));
  return {played:true,volume:decision.volume};
 }
 function render(){
  const host=doc.getElementById('media-streams');
  if(!host)return;
  host.replaceChildren();
  host.append(node('p','obd-settings-note',say('الأذان والتنبيهات ليهم مسار صوت خاص بينا، وبيشتغلوا على مستواهم من غير ما يلمسوا صوت الموبايل.',
   'Adhan and alerts have their own audio path here and play at their own level without touching the phone stream.')));
  const picker=node('input','obd-input');picker.type='file';picker.accept='audio/*';picker.id='media-adhan-file';
  picker.setAttribute('aria-label',say('ملف الأذان','Adhan audio file'));
  const play=node('button','obd-button obd-quiet',say('شغّل الأذان','Play adhan'));play.type='button';play.id='media-adhan-play';
  const stop=node('button','obd-button obd-quiet',say('وقّف الأذان','Stop adhan'));stop.type='button';stop.id='media-adhan-stop';
  const test=node('button','obd-button obd-quiet',say('جرّب نغمة التنبيه','Test the alert tone'));test.type='button';test.id='media-alert-test';
  const status=node('p','obd-settings-note','');status.id='media-streams-status';status.setAttribute('role','status');
  play.addEventListener('click',()=>{const result=playAdhan(picker.files?.[0]);status.textContent=result.played?say('بيشتغل على مستوى '+Math.round(result.volume*100)+'%.','Playing at '+Math.round(result.volume*100)+'%.'):result.reason});
  stop.addEventListener('click',()=>{stopAdhan();status.textContent=say('اتوقف.','Stopped.')});
  test.addEventListener('click',()=>{const result=alert();status.textContent=result.played?say('النغمة اشتغلت على مستوى التنبيهات.','The tone played at the alerts level.'):result.reason});
  const row=node('div','obd-row');row.append(picker,play,stop,test);
  host.append(row,status);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-levels-change',()=>{if(adhan&&!adhan.paused)adhan.volume=channelVolume(levels(),'adhan')});
})(typeof globalThis!=='undefined'?globalThis:this);
