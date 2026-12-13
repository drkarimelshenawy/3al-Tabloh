/* Our own audio streams: adhan and alerts get a real path of their own, at the
   level the media settings set, and never above a higher priority stream. The
   phone's media stream is not touched. */
(function(root){'use strict';
 const STREAMS=['music','guidance','adhan','alerts'];
 const PRIORITY={music:0,guidance:1,adhan:2,alerts:3};
 const L=(value,en)=>value[en?'en':'ar'];
 const MUSIC_DUCK=0.30,ADHAN_DUCK=0.25,ADHAN_LIMIT=360000,ALERT_LIMIT=2000;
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
  const ducksMusic=playing===true&&ours!=='music'&&volume>0;
  return {channel:ours,volume,ducksMusic,
   duckedVolume:ducksMusic?channelVolume(levels,'music')*MUSIC_DUCK:null,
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
  if(!name||!type.startsWith('audio/')||!Number.isFinite(file.size)||file.size<=0||file.size>100*1024*1024)return null;
  return {name,type:type.startsWith('audio/')?type:'audio/*',size:Number.isFinite(file.size)?file.size:0};
 }
 function createMix(apply,now=Date.now,applyNative=()=>{}){
  const active=new Map();let before='',nativeBefore='';
  function sync(){
   const adhan=active.has('adhan'),alert=active.has('alerts'),guide=active.has('guidance');
   const state={music:adhan||alert||guide?MUSIC_DUCK:1,adhan:alert||guide?ADHAN_DUCK:1,
    maxMs:active.size?Math.max(1,Math.max(...active.values())-now()):0};
   const key=JSON.stringify(state);
   if(key!==before){before=key;apply(state)}
   // Web guidance never sends custom gain to the Android service: native TTS already owns its focus.
   const nativeDeadline=Math.max(active.get('adhan')||0,active.get('alerts')||0);
   const nativeKey=String(nativeDeadline);
   if(nativeKey!==nativeBefore&&(nativeBefore!==''||nativeDeadline)){
    nativeBefore=nativeKey;
    applyNative(nativeDeadline?MUSIC_DUCK:1,nativeDeadline?Math.max(1,nativeDeadline-now()):0);
   }
  }
  function begin(channel,maxMs){
   if(!['guidance','adhan','alerts'].includes(channel)||active.has(channel)||!Number.isFinite(maxMs)||maxMs<=0)return null;
   active.set(channel,now()+maxMs);sync();
   let ended=false;
   return ()=>{if(!ended){ended=true;active.delete(channel);sync()}};
  }
  return {begin};
 }
 const api={STREAMS,PRIORITY,channelVolume,plan,tone,adhanFile,createMix};
 root.TablohMediaStreams=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function levels(){return root.TablohMediaLevels?.read?.(root.localStorage)||null}
 let adhan=null,activeAdhan=null,adhanFactor=1,vehicleAudio=false,reminderFile=null;
 // One short tone per channel. An alert can coexist with and duck a prayer chime.
 const activeTones=new Map();
 function syncToneGain(channel){
  const node=activeTones.get(channel)?.gain;
  if(!node)return;
  const level=channelVolume(levels(),channel)*100;
  node.gain.value=tone(level).gain*(channel==='adhan'?adhanFactor:1);
 }
 function stopTone(channel){activeTones.get(channel)?.stop()}
 const mix=createMix(({music,adhan:factor})=>{
  adhanFactor=factor;
  if(adhan)adhan.volume=channelVolume(levels(),'adhan')*adhanFactor;
  syncToneGain('adhan');
  root.TablohMediaLevels?.setMusicFactor?.(music);
 },Date.now,(factor,maxMs)=>{
  void root.TablohNativeLocal?.interruptionGain?.(factor,maxMs)?.catch(()=>{});
 });
 root.TablohMediaStreams={...api,beginGuidance:maxMs=>mix.begin('guidance',maxMs),vehicleWarning:record=>vehicleWarning(record),
  prayerReminder:()=>reminderFile?playAdhan(reminderFile):alert('adhan'),cancelPrayerReminder:()=>{stopAdhan();stopTone('adhan')}};
 const parked=()=>!doc.hidden&&doc.body.dataset.drivingSafety!=='active';
 const failed=(ar,en)=>({played:false,reason:say(ar,en)});
 const unavailable=()=>failed('التجربة متاحة وإنت واقف بس.','This preview is available only while parked.');
 function adhanPlayer(){
  if(adhan&&adhan.isConnected)return adhan;
  adhan=doc.getElementById('mediaAdhan')||node('audio');
  adhan.id='mediaAdhan';adhan.preload='none';adhan.hidden=true;
  if(!adhan.isConnected)doc.body.append(adhan);
  return adhan;
 }
 async function playAdhan(file){
  if(!parked())return unavailable();
  if(activeAdhan||activeTones.has('adhan'))return failed('صوت الصلاة شغّال بالفعل.','Prayer audio is already playing.');
  const chosen=adhanFile(file);
  if(!chosen)return failed('اختار ملف صوت من جهازك (لحد 100 ميجابايت).','Choose an audio file up to 100 MB.');
  const decision=plan({channel:'adhan',playing:true,levels:levels()});
  if(decision.silent)return failed('مستوى الأذان صفر.','The adhan level is zero.');
  const player=adhanPlayer();let url,release,timeout,closed=false;
  const cleanup=()=>{
   if(closed)return;
   closed=true;activeAdhan=null;root.clearTimeout(timeout);
   for(const event of ['ended','error','pause'])player.removeEventListener(event,cleanup);
   player.pause();player.removeAttribute('src');player.load();
   if(url)root.URL.revokeObjectURL(url);
   release?.();
  };
  try{
   activeAdhan=cleanup;
   url=root.URL.createObjectURL(file);
   player.volume=decision.volume*adhanFactor;
   player.src=url;
   for(const event of ['ended','error','pause'])player.addEventListener(event,cleanup,{once:true});
   release=mix.begin('adhan',ADHAN_LIMIT);
   timeout=root.setTimeout(cleanup,ADHAN_LIMIT);
   await player.play();
  }catch{cleanup();return failed('تعذر تشغيل ملف الأذان.','Could not play the adhan audio file.')}
  if(closed)return failed('الأذان اتوقف.','Adhan was stopped.');
  root.dispatchEvent(new CustomEvent('tabloh-media-stream',{detail:{channel:'adhan',played:true}}));
  return {played:true,volume:decision.volume};
 }
 function stopAdhan(){activeAdhan?.()}
 async function alert(channel='alerts'){
  if(!parked())return unavailable();
  if(activeTones.has(channel)||channel==='adhan'&&activeAdhan)return failed('الصوت شغّال بالفعل.','An app tone is already playing.');
  const silent=()=>channel==='adhan'?failed('مستوى صوت الصلاة صفر.','The prayer audio level is zero.'):
   failed('مستوى التنبيهات صفر.','The alerts level is zero.');
  if(channelVolume(levels(),channel)===0)return silent();
  const Context=root.AudioContext||root.webkitAudioContext;
  if(!Context)return failed('الجهاز مش بيدعم توليد النغمة.','This device cannot generate the tone.');
  let context,release,timeout,closed=false,playedVolume=0;
  const slot={gain:null,stop:cleanup};
  function cleanup(){
   if(closed)return;
   closed=true;activeTones.delete(channel);root.clearTimeout(timeout);release?.();
   if(context)void context.close().catch(()=>{});
  }
  try{
   activeTones.set(channel,slot);context=new Context();timeout=root.setTimeout(cleanup,ALERT_LIMIT);
   if(context.state==='suspended')await context.resume();
   if(closed||!parked()||context.state!=='running'){cleanup();return failed('النغمة اتوقفت.','The tone stopped.')}
   playedVolume=channelVolume(levels(),channel); // A suspended WebView may resume after the user changed levels.
   if(playedVolume===0){cleanup();return silent()}
   const spec=channel==='adhan'?tone(playedVolume*100,{frequency:520,durationMs:260}):tone(playedVolume*100);
   const oscillator=context.createOscillator(),gain=context.createGain();
   slot.gain=gain;syncToneGain(channel);
   oscillator.frequency.value=spec.frequency;
   oscillator.connect(gain);gain.connect(context.destination);
   oscillator.onended=cleanup;
   release=mix.begin(channel,ALERT_LIMIT);
   oscillator.start();oscillator.stop(context.currentTime+spec.durationMs/1000);
  }catch{cleanup();return failed('تعذر تشغيل نغمة التنبيه.','Could not play the alert tone.')}
  root.dispatchEvent(new CustomEvent('tabloh-media-stream',{detail:{channel,played:true}}));
  return {played:true,volume:playedVolume};
 }
 function vehicleWarning(record){
  // The OBD subscriber has already verified an off-to-on transition in the current scan.
  if(!vehicleAudio||!parked()||record?.type!=='mil'||record?.severity!=='warning'||record?.source!=='vehicle')return;
  // No focus requests or device-volume changes: this short in-app tone may be blocked by Android or the browser.
  void alert().catch(()=>{});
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
  play.addEventListener('click',async()=>{const result=await playAdhan(picker.files?.[0]);status.textContent=result.played?say('بيشتغل على مستوى '+Math.round(result.volume*100)+'%.','Playing at '+Math.round(result.volume*100)+'%.'):result.reason});
  stop.addEventListener('click',()=>{stopAdhan();status.textContent=say('اتوقف.','Stopped.')});
  test.addEventListener('click',async()=>{const result=await alert();status.textContent=result.played?say('النغمة اشتغلت على مستوى التنبيهات.','The tone played at the alerts level.'):result.reason});
  const vehicleToggle=node('input');vehicleToggle.type='checkbox';vehicleToggle.id='media-vehicle-warning';
  vehicleToggle.checked=vehicleAudio;
  vehicleToggle.addEventListener('change',()=>{vehicleAudio=parked()&&vehicleToggle.checked;vehicleToggle.checked=vehicleAudio});
  const vehicleLabel=node('label','obd-settings-note');vehicleLabel.append(vehicleToggle,node('span','',say(
   ' نغمة خفيفة لو فحص السيارة أكد إن لمبة الأعطال نورت بعد ما كانت مطفية (اختياري، وإنت واقف، للجلسة دي بس).',
   ' Soft chime if a scan confirms the check-engine light changed from off to on (optional, parked, this session only).')));
  const scheduled=node('input');scheduled.type='checkbox';scheduled.id='media-adhan-reminder-file';
  scheduled.addEventListener('change',()=>{
   const file=picker.files?.[0];
   reminderFile=scheduled.checked&&parked()&&adhanFile(file)?file:null;
   scheduled.checked=!!reminderFile;
   status.textContent=reminderFile?say('ملف الأذان جاهز لتذكير الصلاة لو فعلته في بطاقة المواقيت.','Selected adhan is ready if the prayer card reminder is enabled.'):say('التذكير يستخدم النغمة القصيرة.','Reminder uses the short chime.');
  });
  picker.addEventListener('change',()=>{reminderFile=null;scheduled.checked=false});
  const scheduledLabel=node('label','obd-settings-note');scheduledLabel.append(scheduled,node('span','',say(' استخدم الملف المختار بدل النغمة القصيرة في تذكير الصلاة (الجلسة الحالية فقط، أثناء ظهور البطاقة وإنت واقف).',' Use the selected file instead of the short prayer chime (current session only, card visible and parked).')));
  const row=node('div','obd-row');row.append(picker,play,stop,test);
  host.append(row,scheduledLabel,status,vehicleLabel);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-levels-change',()=>{
  if(adhan&&activeAdhan){const volume=channelVolume(levels(),'adhan');if(volume===0)stopAdhan();else adhan.volume=volume*adhanFactor}
  for(const channel of activeTones.keys()){
   if(channelVolume(levels(),channel)===0)stopTone(channel);
   else syncToneGain(channel);
  }
 });
 const stopPreviews=()=>{stopAdhan();stopTone('adhan');stopTone('alerts')};
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stopPreviews()});
 if(root.MutationObserver){
  doc.addEventListener('DOMContentLoaded',()=>new root.MutationObserver(()=>{
   if(!parked())stopPreviews();
  }).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']}));
 }
 root.addEventListener('pagehide',stopPreviews);
})(typeof globalThis!=='undefined'?globalThis:this);
