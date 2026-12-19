/* Smart Auto Media: no fabricated playback. Native sessions require explicit Android access. */
(function(root){'use strict';
const KEY='3al-tabloh:smart-media:v1';
function safePrefs(store){
 try{const obj=JSON.parse(store.getItem(KEY)||'{}');return obj&&typeof obj==='object'?obj:{}}catch{return {}}
}
function selectSession(sessions,mode,defaultApp){
 if(!Array.isArray(sessions))return null;
 const valid=sessions.filter(s=>s&&typeof s.packageName==='string'&&
  s.packageName!=='com.altabloh.app'&&s.packageName!=='com.altabloh.app.qa');
 if(mode==='local')return null;
 if(mode==='fixed')return valid.find(s=>s.packageName===defaultApp)||null;
 return valid.find(s=>s.playing)||valid.find(s=>s.packageName===defaultApp)||null;
}
function selectLiveSession(sessions,prefs,previous){
 const valid=Array.isArray(sessions)?sessions.filter(s=>s&&typeof s.id==='string'&&s.id&&typeof s.packageName==='string'&&!['com.altabloh.app','com.altabloh.app.qa'].includes(s.packageName)):[];
 if(prefs?.mode==='local'&&prefs.localOnly===true)return null;
 if(prefs?.mode==='fixed')return valid.find(s=>s.packageName===prefs.defaultApp&&s.playing)||valid.find(s=>s.packageName===prefs.defaultApp)||null;
 const active=valid.filter(s=>s.playing);
 const prior=active.find(s=>s.id===previous);
 const newest=active.reduce((best,s)=>Number.isFinite(s.startedAt)&&s.startedAt>(best?.startedAt||0)?s:best,null);
 return (newest&&(!prior||newest.startedAt>(prior.startedAt||0))?newest:prior)||active[0]||valid.find(s=>s.id===previous)||valid.find(s=>s.packageName===prefs?.defaultApp)||valid.find(s=>s.paused)||valid[0]||null;
}
// Resolve one action from the visible source. Opening another app is never a
// substitute for Pause and is intentionally unavailable while driving.
function primaryAction({source,session,prefs,lastPackage,canResume,driving,blocked}){
 if(blocked)return {kind:'disabled'};
 if(source==='local')return {kind:'local'};
 if(source==='remote'&&session){
  if(session.playing?session.canPause:session.canPlay)return {kind:'control'};
  if(!session.playing&&canResume&&!driving)return {kind:'resume',packageName:session.packageName};
  return {kind:'disabled'};
 }
 const packageName=prefs?.defaultApp||(prefs?.mode==='fixed'?'':lastPackage);
 if(driving)return {kind:'disabled'};
 return packageName&&canResume?{kind:'resume',packageName}:{kind:'picker'};
}
function seekTarget(percent,duration){
 const n=Number(percent);
 if(percent===''||!Number.isFinite(n)||n<0||n>100||!Number.isFinite(duration)||duration<=0)return null;
 return Math.round(n/100*duration);
}
function useLocal(prefs,hasFile,wasLocal,paused){
 if(prefs.mode==='fixed')return false;
 return (prefs.mode==='local'&&(prefs.localOnly===true||hasFile))||
  (hasFile&&(wasLocal||!paused));
}
// Confirm from a fresh provider snapshot, not from an accepted Android command.
function commandConfirmed(before,after,action,position){
 if(!before||!after||before.id!==after.id)return false;
 if(action==='playPause')return before.playing?after.paused===true:after.playing===true;
 if(action==='seek')return !(before.mediaId&&after.mediaId&&before.mediaId!==after.mediaId)&&Number.isFinite(position)&&Number.isFinite(after.position)&&Math.abs(after.position-position)<=2500;
 if(action==='next'||action==='previous'){
  if(before.mediaId&&after.mediaId&&before.mediaId!==after.mediaId)return true;
  // Many music apps interpret Previous as restart once the song is underway.
  if(action==='previous'&&Number.isFinite(before.position)&&Number.isFinite(after.position)&&after.position>=0&&
    after.position<=2500&&before.position-after.position>=3000)return true;
  return !!before.title&&!!after.title&&(before.title!==after.title||before.artist!==after.artist);
 }
 return false;
}
function init(){
 const doc=root.document,media=doc.querySelector('.auto-media'),main=doc.querySelector('.automotive');
 const play=media?.querySelector('[data-auto-action="play"]'),pick=media?.querySelector('.precision-media-source');
 const seek=media?.querySelector('.precision-seek'),player=doc.getElementById('mediaPlayer');
 if(!media||!main||!play||!pick||!seek||!player)return;
 const en=doc.documentElement.lang==='en',say=(ar,english)=>en?english:ar;
 const drive=doc.body.dataset.runtime==='drive';
 if(drive)media.classList.add('drive-media-card');
 const volume=drive?media.querySelector('.portrait-media-volume'):null;
 let lastSessions=[],published=null,lastSourcesKey='';
 const native=()=>root.TablohDriveNative?.plugin('TablohDrive');
 const localNative=root.TablohNativeLocal, nativeState=()=>localNative?.read();
 const supported=()=>!!(root.Capacitor?.isNativePlatform?.()&&native()?.mediaSessions&&native()?.controlMedia);
 const title=doc.getElementById('autoTrack'),detail=doc.getElementById('autoPlayback');
 if(!drive&&title?.parentElement?.classList.contains('precision-media-metadata')){
  const chooseMusic=doc.createElement('button');
  chooseMusic.type='button';
  chooseMusic.className='circuit-choose-music';
  chooseMusic.textContent=say('اختار موسيقى','Choose music');
  chooseMusic.addEventListener('click',event=>{
   event.stopPropagation();
   if(!doc.hidden&&doc.body.dataset.drivingSafety!=='active'&&!doc.body.hasAttribute('data-theme-board-editing'))openDialog();
  });
  title.parentElement.append(chooseMusic);
 }
 const live=root.TablohIntegrationLive?.available()?root.TablohIntegrationLive:null;
 const stateBadge=drive?doc.createElement('span'):null;
 if(stateBadge){stateBadge.className='drive-media-state';stateBadge.hidden=true;detail?.before(stateBadge);}
 function setDriveState(state){
  if(!stateBadge)return;
  if(media.dataset.playbackState===state){updateDriveSheet();return}
  media.dataset.playbackState=state;
  const labels={
   playing:say('يعمل الآن','Playing'),paused:say('متوقف مؤقتًا','Paused'),
   reconnecting:say('جارٍ الاتصال','Reconnecting'),idle:say('لا يوجد تشغيل','No playback'),
   unavailable:say('التحكم غير متاح','Controls unavailable')
  };
  stateBadge.textContent=labels[state]||'';
  stateBadge.hidden=!labels[state];
  updateDriveSheet();
 }
 function controlAvailability(b,enabled,reason){
  if(!b)return;
  b.disabled=!enabled;
  if(!drive)return;
  const description=enabled?'':reason||say('المصدر الحالي لا يدعم هذا الأمر','Current source does not support this control');
  b.title=description||b.getAttribute('aria-label')||'';
  if(description)b.setAttribute('aria-description',description);else b.removeAttribute('aria-description');
 }
 let artKey='',artSeq=0;
 const art=media.querySelector('.media-art'),artSvg=art?.querySelector('svg');
 let artImg=null;
 function clearArt(){artKey='';artSeq++;if(artImg){artImg.removeAttribute('src');artImg.hidden=true}if(artSvg)artSvg.style.visibility='';art?.removeAttribute('role');art?.removeAttribute('tabindex');art?.removeAttribute('aria-label')}
 function updateArt(session){if(!live||!art)return;const key=JSON.stringify([session.id,session.mediaId,session.title,session.artist]);if(key===artKey)return;clearArt();artKey=key;const mark=artSeq;void live.artwork(session.id).then(r=>{if(mark!==artSeq||disposed||doc.hidden||!selected||selected.id!==session.id)return;const src=r?.dataUrl;if(typeof src!=='string'||!src.startsWith('data:image/jpeg;base64,')||src.length>90000)return;if(!artImg){artImg=doc.createElement('img');artImg.alt='';artImg.className='integration-live-art';art.append(artImg)}artImg.src=src;artImg.hidden=false;if(artSvg)artSvg.style.visibility='hidden'}).catch(()=>{})}
 let localArtRetryAt=0,localArtPending=false;
 function updateLocalArt(state){
  if(!art||!state.id||!localNative?.artwork)return;
  const key='local:'+state.id;
  if(artKey!==key){clearArt();artKey=key;localArtRetryAt=0;localArtPending=false}
  if(localArtPending||artImg&&!artImg.hidden||Date.now()<localArtRetryAt)return;
  const mark=artSeq;
  localArtPending=true;localArtRetryAt=Date.now()+15000;
  void localNative.artwork(state.id).then(src=>{
   if(mark!==artSeq||disposed||doc.hidden||nativeState()?.id!==state.id||!src)return;
   if(!artImg){artImg=doc.createElement('img');artImg.alt='';artImg.className='integration-live-art';art.append(artImg)}
   artImg.src=src;artImg.hidden=false;if(artSvg)artSvg.style.visibility='hidden';
  }).catch(()=>{}).finally(()=>{if(mark===artSeq)localArtPending=false});
 }
 function chooseLive(sessions){return selectLiveSession(sessions,prefs,selected?.id)}
 let prefs=safePrefs(root.localStorage),selected=null,access=null,ticking=false,labels=new Map();
 if(drive&&prefs.driveLocalMuted===true)player.muted=true;
 if(volume){
  volume.setAttribute('role','group');
  volume.setAttribute('aria-label',say('صوت الوسائط، منفصل عن التوجيه','Media volume, separate from navigation guidance'));
  volume.title=say('صوت الوسائط فقط، مش صوت الملاحة','Media volume only, not navigation guidance');
 }
 let source=live?'fallback':'local',resuming=false,feedback='',feedbackUntil=0,commandBusy=false,queued=false,lastGoodAt=0,lastPackage='',stale=false,prefsRevision=0,pendingResumePackage='',seekEditing=false;
 const radioSeparated=()=>player.dataset.kind==='radio'&&[...main.querySelectorAll('.auto-stage > .board-radio-widget')]
  .some(card=>!card.hidden&&card.getClientRects().length>0);
 const prefersLocal=()=>player.dataset.kind==='radio'||useLocal(prefs,!!player.getAttribute('src'),source==='local',player.paused);
 function feedbackMessage(text){
  feedback=text;feedbackUntil=Date.now()+15000;
  if(detail)detail.textContent=text;
 }
 let disposed=false;
 function actionForPlay(){
  if(source==='local'&&radioSeparated())return {kind:doc.hidden||commandBusy||doc.body.dataset.drivingSafety==='active'?'disabled':'picker'};
  if(source==='native-local')return {kind:doc.hidden||commandBusy?'disabled':'native-local'};
  return primaryAction({source,session:selected,prefs,lastPackage,canResume:supported()&&!!native()?.resumeMedia,
   driving:doc.body.dataset.drivingSafety==='active',blocked:doc.hidden||resuming||commandBusy||stale});
 }
 function syncPlay(){controlAvailability(play,actionForPlay().kind!=='disabled',
   stale?say('جارٍ إعادة الاتصال بالمشغّل','Reconnecting to player'):
   (commandBusy||resuming)?say('مستني تأكيد المشغّل','Waiting for the player to confirm'):
   say('التشغيل غير متاح من المصدر الحالي','Playback is unavailable for this source'))}
 function save(){prefsRevision++;pendingResumePackage='';try{root.localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
 function describeSession(session){
  delete media.dataset.noSelectedMedia;
  source='remote';stale=false;lastGoodAt=Date.now();lastPackage=session.packageName;
  if((session.playing&&session.packageName===pendingResumePackage)||!live){feedback='';feedbackUntil=0;pendingResumePackage=''}
  if(live){labels.set(session.packageName,session.label||session.packageName);updateArt(session)}
  title.textContent=(session.title&&session.title.trim())||labels.get(session.packageName)||session.packageName;
  const metadata=[session.artist,labels.get(session.packageName)||session.packageName].filter(Boolean).join(' • ');
  detail.textContent=metadata;detail.hidden=false;title.dataset.source=metadata;
  setDriveState(session.playing?'playing':session.paused?'paused':'idle');
  if(live){title.dir='auto';title.title=title.textContent;detail.title=metadata;art?.setAttribute('role','button');art?.setAttribute('tabindex','0');art?.setAttribute('aria-label',say('فتح المشغل النشط','Open active player'));}
  seek.dataset.external='true';
  const duration=live?(Number.isFinite(session.duration)?session.duration:-1):Number(session.duration),position=live?(Number.isFinite(session.position)?session.position:-1):Number(session.position);
  if(live){const fmt=ms=>{if(!Number.isFinite(ms)||ms<0)return '—';const sec=Math.floor(ms/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')};const line=doc.createElement('span');line.className='cockpit-v4-media-line';const text=doc.createElement('span');text.className='cockpit-v4-media-text';text.dir='auto';text.textContent=metadata;const time=doc.createElement('span');time.className='cockpit-v4-media-time';time.textContent=fmt(position)+' / '+fmt(duration);line.append(text,time);detail.replaceChildren(line);detail.title=metadata+' · '+time.textContent;
   if(Date.now()<feedbackUntil&&feedback){text.textContent=feedback;detail.title=feedback+' · '+metadata+' · '+time.textContent}}
  const canSeek=session.canSeek&&Number.isFinite(duration)&&duration>0&&(!live||(Number.isFinite(position)&&position>=0));
  seek.disabled=commandBusy||resuming||!canSeek;
  if(!seekEditing)seek.value=Number.isFinite(duration)&&duration>0&&Number.isFinite(position)&&position>=0?String(Math.min(100,position/duration*100)): '0';
  for(const [name,can] of [['previous',session.canPrevious],['next',session.canNext]]){
   const button=media.querySelector('.precision-media-'+name);
   controlAvailability(button,can===true&&!commandBusy&&!resuming,(commandBusy||resuming)?say('مستني تأكيد المشغّل','Waiting for the player to confirm'):'');
  }
  for(const name of ['shuffle','repeat']){
   const button=media.querySelector('.precision-media-'+name);if(button)button.disabled=true;
  }
  syncPlay();
  play.setAttribute('aria-pressed',String(session.playing));
  play.setAttribute('aria-label',session.playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play'));
  play.querySelector('path')?.setAttribute('d',session.playing?'M8 5v14M16 5v14':'m9 5 11 7-11 7Z');
 }
 function showNativeLocal(state){
  if(!state?.loaded)return false;
  delete media.dataset.noSelectedMedia;
  stale=false;selected=null;source='native-local';seek.dataset.external='true';updateLocalArt(state);
  title.dir='auto';title.textContent=state.title||say('ملف صوتي','Audio file');
  detail.hidden=false;detail.textContent=state.error?say('تعذر تشغيل الملف','Cannot play this file'):
   state.playing?say('تشغيل من أندرويد','Playing on Android'):state.playWhenReady?say('جارٍ التحميل','Buffering'):say('متوقف مؤقتًا','Paused');
  title.dataset.source=detail.textContent;setDriveState(state.playing?'playing':state.playWhenReady?'reconnecting':'paused');
  play.setAttribute('aria-pressed',String(state.playing));play.setAttribute('aria-label',state.playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play'));
  play.querySelector('path')?.setAttribute('d',state.playing?'M8 5v14M16 5v14':'m9 5 11 7-11 7Z');
  seek.disabled=!state.canSeek||!state.durationMs||doc.body.dataset.drivingSafety==='active';
  if(!seekEditing)seek.value=state.durationMs?String(Math.min(100,state.positionMs/state.durationMs*100)):'0';
  for(const [action,enabled] of [['previous',state.canPrevious],['next',state.canNext],['repeat',true],['shuffle',state.queue.length>1]]){
   const b=media.querySelector('.precision-media-'+action);controlAvailability(b,enabled&&!commandBusy);
   if(action==='repeat'||action==='shuffle')b?.setAttribute('aria-pressed',String(state[action]));
  }
  syncPlay();return true;
 }
 async function controlLocal(action,args){
  if(doc.hidden||commandBusy)return;
  commandBusy=true;syncPlay();
  try{await localNative.command(action,args)}catch{feedbackMessage(say('تعذر تنفيذ أمر تشغيل الملف','Local player could not complete the command'))}
  finally{commandBusy=false;void refresh()}
 }
 function showLocal(){
  stale=false;seekEditing=false;clearArt();title.removeAttribute('dir');title.removeAttribute('title');detail.removeAttribute('title');source='local';selected=null;seek.dataset.external='false';
  const file=doc.getElementById('mediaLocalFile')?.files?.[0],available=!!player.getAttribute('src');
  const radio=player.dataset.kind==='radio';
  if(available&&radioSeparated()){
   showFallback();
   source='local';
   title.textContent=say('اختار موسيقى','Choose music');detail.textContent='';
   play.setAttribute('aria-label',title.textContent);
   syncPlay();
   return;
  }
  if(available)delete media.dataset.noSelectedMedia;else media.dataset.noSelectedMedia='true';
  title.textContent=(radio?player.dataset.name:file?.name)||say('لا توجد وسائط مختارة','No media selected');
  if(drive)title.dir='auto';
  detail.textContent=radio?(player.error?say('البث غير متاح','Stream unavailable'):say('راديو إنترنت','Internet radio')):available?(player.paused?say('متوقف مؤقتًا • الجهاز','Paused • local'):say('تشغيل محلي','Local playback')):
   say('تشغيل محلي من جهازك','Local playback from device');
  detail.hidden=false;syncPlay();
  const playing=available&&!player.paused;
  setDriveState(!available?'idle':playing?'playing':'paused');
  play.setAttribute('aria-pressed',String(playing));
  play.setAttribute('aria-label',playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play'));
  play.querySelector('path')?.setAttribute('d',playing?'M8 5v14M16 5v14':'m9 5 11 7-11 7Z');
  const valid=!radio&&Number.isFinite(player.duration)&&player.duration>0;
  seek.disabled=!valid;seek.value=valid?String(player.currentTime/player.duration*100):'0';
  for(const name of ['previous','next','shuffle']){
   const b=media.querySelector('.precision-media-'+name);
   controlAvailability(b,false,say('الملف المحلي المفرد ليس قائمة تشغيل','A single local file is not a playlist'));
  }
  const rep=media.querySelector('.precision-media-repeat');
  if(rep){rep.disabled=!available||radio;rep.setAttribute('aria-pressed',String(player.loop))}
 }
 function showFallback(){
  media.dataset.noSelectedMedia='true';
  stale=false;seekEditing=false;clearArt();title.removeAttribute('dir');title.removeAttribute('title');detail.removeAttribute('title');source='fallback';selected=null;seek.dataset.external='true';seek.disabled=true;seek.value='0';
  setDriveState(access===false?'unavailable':'idle');
  play.setAttribute('aria-pressed','false');play.querySelector('path')?.setAttribute('d','m9 5 11 7-11 7Z');
  const fallbackPackage=prefs.defaultApp||(prefs.mode==='fixed'?'':lastPackage);
  if(drive)title.dir='auto';
  title.textContent=labels.get(fallbackPackage)||say('لا يوجد تشغيل نشط','No active media');
  detail.hidden=false;detail.textContent=Date.now()<feedbackUntil?feedback:(fallbackPackage&&supported()&&native()?.resumeMedia?
   say('اضغط تشغيل لاستئناف المشغّل أو فتحه','Tap Play to resume or open the player'):live&&access===false?say('فعّل صلاحية الميديا من زر المصدر','Enable media access via source button'):live?say('شغّل الميديا في تطبيقك المفضل','Start media in your preferred app'):say('اختر مشغّل موسيقى أو ملفًا صوتيًا','Choose a music player or local audio'));
  syncPlay(); // Empty Play opens the source picker while parked.
  play.setAttribute('aria-label',say('تشغيل من المشغّل الافتراضي','Resume default player'));
  for(const name of ['previous','next','shuffle','repeat']){
   const b=media.querySelector('.precision-media-'+name);
   controlAvailability(b,false,say('شغّل مقطعًا في مشغّل يدعم التحكم','Start a track in a player that supports playback control'));
  }
 }
 async function refresh(){
  if(disposed||doc.hidden)return;
  if(ticking){queued=true;return}
  ticking=true;const revision=prefsRevision;
  try{
   // Older WebViews saved local mode merely by opening the file picker. Honor
   // an explicit new local-only selection without misreading that legacy state.
   if(showNativeLocal(nativeState()))return;
   if(prefs.mode==='local'&&(!live||player.getAttribute('src'))){showLocal();return}
   if(prefersLocal()){showLocal();return}
   if(!supported()){access=false;lastSessions=[];player.getAttribute('src')&&prefs.mode!=='fixed'?showLocal():showFallback();return}
   const response=live?await live.snapshot():await native().mediaSessions();
   if(disposed||doc.hidden||revision!==prefsRevision)return;
   if(showNativeLocal(nativeState()))return;
   if(prefersLocal()){showLocal();return}
   access=response?.access===true;
   lastSessions=access&&Array.isArray(response?.sessions)?response.sessions:[];
   const session=access?(live?chooseLive(response?.sessions):selectSession(response?.sessions,prefs.mode||'auto',prefs.defaultApp)):null;
   if(session){
    selected=session;describeSession(session);
   }else if(player.getAttribute('src')&&prefs.mode!=='fixed'){
    showLocal();
   }else{showFallback()}
  }catch{
   if(disposed||doc.hidden||revision!==prefsRevision)return;
   lastSessions=[];
   if(live&&selected&&Date.now()-lastGoodAt<6000){stale=true;setDriveState('reconnecting');detail.textContent=say('جارٍ إعادة الاتصال بالمشغّل…','Reconnecting to player…');seek.disabled=true;play.disabled=true;for(const name of ['previous','next']){const b=media.querySelector('.precision-media-'+name);if(b)b.disabled=true}}
   else{if(!live)access=false;if(player.getAttribute('src')&&prefs.mode!=='fixed')showLocal();else showFallback()}
  }
  finally{ticking=false;publish();if(queued&&!disposed&&!doc.hidden){queued=false;queueMicrotask(refresh)}}
 }
 async function send(action,position){
  if(!selected||!supported()||resuming||commandBusy||stale||doc.hidden)return;
  if((action==='next'&&!selected.canNext)||(action==='previous'&&!selected.canPrevious)||
    (action==='seek'&&(!selected.canSeek||!Number.isFinite(position))))return;
  commandBusy=true;const target=selected,revision=prefsRevision;play.disabled=true;seek.disabled=true;for(const name of ['previous','next']){const b=media.querySelector('.precision-media-'+name);if(b)b.disabled=true}
  const pkg=target.packageName;const args={packageName:pkg,action};
  if(action==='seek')args.position=position;
  try{if(live&&target.id){
   await live.control({id:target.id,action:action==='playPause'?(target.playing?'pause':'play'):action,...(action==='seek'?{position}:{})});
   let confirmed=false;
   for(const delay of [0,250,500,800,1200]){
    if(delay)await new Promise(resolve=>root.setTimeout(resolve,delay));
    if(disposed||doc.hidden||revision!==prefsRevision)break;
    try{const result=await live.snapshot(true);if(result?.access!==true)break;const observed=result.sessions?.find(s=>s.id===target.id);if(!observed)break;if(commandConfirmed(target,observed,action,position)){confirmed=true;break}}catch{/* Read retry only: never resend a transport command. */}
   }
   if(!confirmed&&!doc.hidden&&!disposed&&revision===prefsRevision)feedbackMessage(say('لم يؤكد المشغّل تنفيذ الأمر','Player has not confirmed the command'));
  }else await native().controlMedia(args);await refresh()}
  catch{
   const message=say('هذا المشغّل لا يدعم الأمر، أو انتهت جلسة تشغيله.','Player rejected this command or its media session ended.');
   if(!disposed&&revision===prefsRevision){status.textContent=message;feedbackMessage(message)}
  }finally{commandBusy=false;void refresh()}
 }
 async function resumePackage(packageName){
  if(!packageName||!supported()||!native()?.resumeMedia||resuming||doc.hidden||doc.body.dataset.drivingSafety==='active')return;
  resuming=true;pendingResumePackage=packageName;const revision=prefsRevision;syncPlay();
  try{
   const result=await native().resumeMedia({packageName});
   if(disposed||revision!==prefsRevision)return;
   if(result?.status==='opened')feedbackMessage(say(
    'فتحنا مشغّل الموسيقى. اختر مقطعًا داخله ثم ارجع للتابلوه للتحكم إن كان مدعومًا.',
    'Music player opened. Start a track there, then return to control it if supported.'));
   else if(result?.status==='already-playing')feedbackMessage(say('المشغّل يعمل بالفعل؛ ننتظر تحديث الجلسة.','Player already playing; waiting for session refresh.'));
   else if(result?.status==='play-requested')feedbackMessage(say(
    'تم إرسال أمر التشغيل؛ ننتظر تأكيد جلسة الميديا.',
    'Play requested; waiting for media session confirmation.'));
   else feedbackMessage(say('لا يوجد مقطع قيد التشغيل في المصدر المختار.','No active playback in selected source.'));
  }catch{
   if(disposed||revision!==prefsRevision)return;
   feedbackMessage(say('تعذر تشغيل المصدر. افتح المشغّل وشغّل مقطعًا منه أولًا.',
     'Could not resume this player. Open it and start a track first.'));
  }finally{resuming=false;if(!disposed)syncPlay();void refresh()}
 }
 // Album art opens only the currently selected native session, on explicit action.
 if(live&&art){const openActive=()=>{if(selected?.id&&!doc.hidden&&doc.body.dataset.drivingSafety!=='active')void live.control({id:selected.id,action:'open'}).catch(()=>feedbackMessage(say('تعذر فتح المشغل','Could not open player')))};art.addEventListener('click',e=>{if(selected?.id){e.preventDefault();e.stopPropagation();openActive()}});art.addEventListener('keydown',e=>{if(selected?.id&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openActive()}})}
 // Keep the local player independent from remote Android sessions.
 main.addEventListener('click',event=>{
  const b=event.target.closest('.auto-media [data-auto-action="play"]');
  if(!b)return;
  const action=actionForPlay();
  if(action.kind==='local')return; // The local audio element keeps its own handlers.
  event.preventDefault();event.stopImmediatePropagation();
  if(action.kind==='native-local')void controlLocal(nativeState()?.playWhenReady?'pause':'play');
  else if(action.kind==='control')void send('playPause');
  else if(action.kind==='resume')void resumePackage(action.packageName);
  else if(action.kind==='picker')openDialog();
 },true);
 for(const action of ['previous','next','repeat','shuffle']){
  media.querySelector('.precision-media-'+action)?.addEventListener('click',event=>{
   if(source==='native-local'){
    event.preventDefault();event.stopImmediatePropagation();void controlLocal(action);return;
   }
   if(selected&&(action==='previous'||action==='next'))void send(action);
  },true);
 }
 // Focus may remain on a range after the gesture; only an actual edit
 // temporarily holds the thumb. Resume provider updates after commit/cancel.
 seek.addEventListener('input',()=>{if((selected||source==='native-local')&&!seek.disabled)seekEditing=true;});
 for(const event of ['blur','pointercancel'])seek.addEventListener(event,()=>{seekEditing=false;void refresh();});
 seek.addEventListener('change',()=>{
  seekEditing=false;
  if(source==='native-local'){const ms=seekTarget(seek.value,nativeState()?.durationMs);if(ms!==null&&!seek.disabled)void controlLocal('seek',{positionMs:ms});return}
  const position=seekTarget(seek.value,selected?.duration);
  if(selected?.canSeek&&position!==null&&!seek.disabled)void send('seek',position);
  else void refresh();
 });
 const status=doc.createElement('p');status.className='smart-media-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const dialog=doc.createElement('dialog');dialog.className='precision-action-dialog smart-media-dialog';
 const header=doc.createElement('header');header.className='cockpit-dialog-heading';dialog.append(header);
 const heading=doc.createElement('h2');heading.id='smart-media-title';heading.textContent=say('مصدر الوسائط','Media source');dialog.setAttribute('aria-labelledby',heading.id);header.append(heading);
 const sheetTrack=drive?doc.createElement('strong'):null, sheetDetail=drive?doc.createElement('span'):null;
 if(sheetTrack){
  const sheet=doc.createElement('div');sheet.className='drive-media-sheet';
  sheetTrack.dir='auto';sheetDetail.dir='auto';
  sheet.append(sheetTrack,sheetDetail);dialog.append(sheet);
 }
 function updateDriveSheet(){
  if(!sheetTrack||!dialog.open)return;
  const name=title.textContent||'';
  const info=[stateBadge?.textContent,source==='remote'?title.dataset.source:detail.textContent]
   .filter(Boolean).filter((value,index,values)=>values.indexOf(value)===index).join(' · ');
  if(sheetTrack.textContent!==name)sheetTrack.textContent=name;
  if(sheetDetail.textContent!==info)sheetDetail.textContent=info;
 }
 const explanation=doc.createElement('p');explanation.textContent=say(
  'المصدر الذكي يختار جلسة تشغيل نشطة، ثم تطبيقك الافتراضي. وصول الإشعارات صلاحية واسعة اختيارية؛ تُقرأ جلسات الميديا وإشعارات الملاحة المتوافقة محليًا فقط دون رفعها.',
  'Auto selects an active session then your default app. Optional notification access reads media sessions and supported navigation notifications locally, without upload.');
 dialog.append(explanation);
 const modeLabel=doc.createElement('label');modeLabel.textContent=say('طريقة اختيار المصدر','Source selection');dialog.append(modeLabel);
 const mode=doc.createElement('select');mode.className='precision-pref-select';
 for(const [value,text] of [['auto',say('تلقائي ذكي','Smart auto')],['fixed',say('التطبيق الافتراضي فقط','Default app only')],['local',say('ملفات الجهاز فقط','Local files only')]]){
  const option=doc.createElement('option');option.value=value;option.textContent=text;mode.append(option);
 }
 dialog.append(mode);
 const appLabel=doc.createElement('label');appLabel.textContent=say('التطبيق الافتراضي الاحتياطي','Fallback default application');dialog.append(appLabel);
 const apps=doc.createElement('select');apps.className='precision-pref-select';const blank=doc.createElement('option');blank.value='';blank.textContent=say('بدون تطبيق افتراضي','No default');apps.append(blank);dialog.append(apps);
 const openApp=doc.createElement('button');openApp.type='button';openApp.className='precision-pref-open';
 openApp.textContent=say('فتح التطبيق المختار','Open selected application');dialog.append(openApp);
 const local=doc.createElement('button');local.type='button';local.className='precision-pref-open';
 const openDefault=drive?doc.createElement('button'):null;
 const muteLocal=drive?doc.createElement('button'):null;
 local.textContent=say('اختيار ملف صوتي من الجهاز','Choose a local audio file');const quick=doc.createElement('div');quick.className='smart-media-quick';dialog.append(quick);
 const currentChoice=(label,pressed,action)=>{const b=doc.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(pressed));b.onclick=()=>{if(!doc.hidden&&doc.body.dataset.drivingSafety!=='active')action()};return b};
 const validDefault=()=>typeof prefs.defaultApp==='string'&&prefs.defaultApp.length<=180&&
   /^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/.test(prefs.defaultApp)&&
   !['com.altabloh.app','com.altabloh.app.qa'].includes(prefs.defaultApp)?prefs.defaultApp:'';
 let installedQuick=[];
 if(openDefault){
  openDefault.type='button';
  openDefault.onclick=async()=>{
   const app=validDefault(),bridge=native();
   if(!app||!bridge?.launchApp||doc.hidden||doc.body.dataset.drivingSafety==='active'||openDefault.disabled)return;
   openDefault.disabled=true;
   try{await bridge.launchApp({packageName:app});if(dialog.open)dialog.close();}
   catch{feedbackMessage(say('تعذر فتح المشغّل الافتراضي','Could not open the default player'));quickNote.textContent=feedback;}
   finally{openDefault.disabled=false;}
  };
 }
 if(muteLocal){
  muteLocal.type='button';
  muteLocal.onclick=()=>{
   // This controls only the HTML audio element. External players' mute state
   // is not exposed by MediaSession and must not be simulated.
   if(source!=='local'||!player.getAttribute('src'))return;
   player.muted=!player.muted;prefs={...prefs,driveLocalMuted:player.muted};save();drawQuick();
  };
 }
 const quickNote=drive?doc.createElement('p'):null;
 if(quickNote){quickNote.className='drive-media-quick-note';quickNote.setAttribute('role','status');}
 const originalVolumeParent=volume?.parentNode;
 dialog.addEventListener('close',()=>{if(originalVolumeParent&&volume?.parentNode!==originalVolumeParent)originalVolumeParent.append(volume)});
 function drawQuick(){
  const detected=installedQuick.find(a=>a.packageName===prefs.defaultApp)||installedQuick.find(a=>a.packageName==='com.spotify.music')||installedQuick[0];
  quick.replaceChildren(currentChoice(say('تلقائي','Auto'),prefs.mode==='auto',()=>applySource('auto',prefs.defaultApp||'')));
  if(detected)quick.append(currentChoice(detected.label,prefs.mode==='fixed'&&prefs.defaultApp===detected.packageName,()=>applySource('fixed',detected.packageName)));
  local.setAttribute('aria-pressed',String(prefs.mode==='local'));
  quick.append(local);
  if(openDefault){
   const saved=validDefault(),name=labels.get(saved)||(prefs.driveDockDefaultPackage===saved?prefs.driveDockDefaultLabel:'');
   openDefault.textContent=say('فتح المشغّل الافتراضي','Open default player')+(saved&&name?' · '+name:'');
   const canOpen=!!saved&&!!native()?.launchApp&&doc.body.dataset.drivingSafety!=='active';
   controlAvailability(openDefault,canOpen,say('اختار مشغّلًا افتراضيًا متاحًا أولًا','Set an available default player first'));
   quick.append(openDefault);
   if(source==='local'&&player.getAttribute('src')){
    muteLocal.textContent=player.muted?say('إلغاء كتم الملف المحلي','Unmute local audio'):say('كتم الملف المحلي','Mute local audio');
    muteLocal.setAttribute('aria-pressed',String(player.muted));quick.append(muteLocal);
   }
   quickNote.textContent=say('التحكم حسب إمكانيات المشغّل. الصوت هنا للوسائط فقط.','Controls depend on the player. Volume here is for media only.');
   quick.append(quickNote);
  }
 }
 const advanced=doc.createElement('details');advanced.className='smart-media-advanced';
 const advancedTitle=doc.createElement('summary');advancedTitle.textContent=say('مشغّلات التطبيقات والصلاحيات','External players and permissions');
 advanced.append(advancedTitle);
 mode.id='smart-media-mode';modeLabel.htmlFor=mode.id;
 apps.id='smart-media-app';appLabel.htmlFor=apps.id;
 dialog.append(advanced);
 advanced.append(explanation,modeLabel,mode,appLabel,apps,openApp);
 const permission=doc.createElement('button');permission.type='button';permission.className='precision-pref-open';
 permission.textContent=say('صلاحية الميديا في Android','Android media access');advanced.append(permission);
 advanced.append(status);
 const saveButton=doc.createElement('button');saveButton.type='button';saveButton.className='precision-pref-save';
 saveButton.textContent=say('حفظ','Save');advanced.append(saveButton);
 const close=doc.createElement('button');close.type='button';close.className='precision-action-close';
 close.textContent=say('إغلاق','Close');close.onclick=()=>dialog.close();header.append(close);
 doc.body.append(dialog);
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 async function loadApps(){
  if(!native()?.listMediaApps||!supported()){
   status.textContent=say('اختيار المشغّلات متاح في نسخة Android المحدثة فقط.',
    'Music-player discovery requires the updated Android app.');
   return;
  }
  try{
   const result=await native().listMediaApps();
   const entries=Array.isArray(result?.apps)?result.apps:[];
   const seen=new Set(['']);installedQuick=[];
   apps.replaceChildren(blank);
   for(const app of entries){
    if(typeof app?.packageName!=='string'||typeof app?.label!=='string'||
      !/^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/.test(app.packageName)||
      seen.has(app.packageName))continue;
    seen.add(app.packageName);labels.set(app.packageName,app.label);
    if(app.kind!=='launch-only')installedQuick.push(app);
    const kind=app.kind;
    const suffix=kind==='active-session'?say(' — يعمل الآن',' — active'):
      kind==='media-library'?say(' — يدعم مكتبة الميديا',' — media library'):
      kind==='launch-only'?say(' — فتح التطبيق فقط',' — launch only'):'';
    const option=doc.createElement('option');option.value=app.packageName;
    option.textContent=app.label+suffix;apps.append(option);
   }
   if(prefs.defaultApp&&!seen.has(prefs.defaultApp)){
    const option=doc.createElement('option');option.value=prefs.defaultApp;
    option.textContent=(labels.get(prefs.defaultApp)||prefs.defaultApp)+
       say(' — محفوظ؛ غير مكتشف الآن',' — saved, not currently discovered');
    apps.append(option);
   }
   status.textContent=entries.length?say(
    'القائمة تعرض مشغّلات الموسيقى فقط؛ التحكم يعتمد على دعم كل تطبيق.',
    'Only music-player candidates are listed; playback control depends on each app.')
    :say('لم يُكتشف مشغّل متوافق. ما زالت ملفات الجهاز متاحة.',
      'No compatible player discovered. Local audio remains available.');
   if(result?.mediaAccess===false)status.textContent+=' '+say(
    'للتحكم في جلسات التطبيقات الخارجية، فعّل صلاحية الميديا الاختيارية من إعدادات Android.',
    'Enable optional Android media access to control external playback sessions.');
  }catch{status.textContent=say('تعذر اكتشاف مشغّلات الموسيقى.','Could not discover music players.')}
  apps.value=prefs.defaultApp||'';drawQuick();
 }
 const placeMediaDialog=()=>{
  const card=media.getBoundingClientRect(),width=root.innerWidth,height=root.innerHeight;
  const widthLimit=Math.min(310,width-20),maxHeight=Math.max(96,Math.min(236,Math.floor(height*.72)));
  const side=card.right+widthLimit+18<=width?card.right+8:card.left-widthLimit-8;
  const left=Math.max(10,Math.min(width-widthLimit-10,side>=10?side:card.right-widthLimit));
  const top=Math.max(8,Math.min(height-maxHeight-8,card.top));
  dialog.style.setProperty('--media-menu-left',left+'px');
  dialog.style.setProperty('--media-menu-top',top+'px');
  dialog.style.setProperty('--media-menu-width',widthLimit+'px');
  dialog.style.setProperty('--media-menu-height',maxHeight+'px');
 };
 root.addEventListener('resize',()=>{if(dialog.open)placeMediaDialog()});
 function openDialog(){
  mode.value=live&&prefs.mode==='local'&&!prefs.localOnly&&!player.getAttribute('src')?'auto':prefs.mode||'auto';status.textContent='';
  if(live){heading.textContent=say('مشغّل الميديا','Media player');modeLabel.textContent=say('وضع التشغيل (اختياري)','Playback mode (optional)');}
  apps.value=prefs.defaultApp||'';
  drawQuick();
  if(volume&&volume.parentNode!==dialog)dialog.insertBefore(volume,advanced);
  if(!dialog.open){advanced.open=false;placeMediaDialog();dialog.showModal()}updateDriveSheet();void loadApps();
 }
 pick.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();openDialog();
 },true);
 // Prevent original "open local picker" handler when choosing a source.
 main.addEventListener('click',event=>{
  if(!event.target.closest('[data-auto-action="media"]'))return;
  event.preventDefault();event.stopImmediatePropagation();openDialog();
 },true);
 function applySource(nextMode,nextApp){
  if(doc.hidden||doc.body.dataset.drivingSafety==='active')return;
  const keepLocal=source==='local'&&prefs.mode==='auto'&&nextMode==='auto'&&!!player.getAttribute('src');
  prefs={...prefs,mode:nextMode,defaultApp:nextApp};
  if(nextMode==='local')prefs.localOnly=true;else delete prefs.localOnly;
  feedback='';feedbackUntil=0;save();dialog.close();
  selected=null;seekEditing=false;source=prefs.mode==='local'||keepLocal?'local':'fallback';
  if(nextMode==='fixed'&&player.dataset.kind==='radio')root.TablohLocalMedia?.clearRadio?.();
  if(source!=='local'&&player.getAttribute('src')&&!player.paused)player.pause();
  if(nextMode==='fixed'&&nativeState()?.loaded){void controlLocal('stop');return}
  void refresh();
 }
 saveButton.onclick=()=>applySource(mode.value,apps.value||'');
 openApp.onclick=async()=>{
  const app=apps.value;if(!app||!native()?.launchApp||doc.hidden||doc.body.dataset.drivingSafety==='active')return;
  try{await native().launchApp({packageName:app})}
  catch{status.textContent=say('تعذر فتح التطبيق.','Cannot open the selected app.')}
 };
 local.onclick=()=>{
  if(doc.hidden||doc.body.dataset.drivingSafety==='active')return;
  if(localNative?.available()){
   void localNative.choose().then(result=>{if(result.cancelled)return;if(!player.paused)player.pause();dialog.close();void refresh()})
    .catch(()=>{status.textContent=say('تعذر فتح ملف الصوت المحلي','Could not open local audio')});return;
  }
  prefs={...prefs,mode:'local'};prefs.localOnly=true;save();showLocal();
  dialog.close();const panel=doc.getElementById('localMediaPanel');
  if(panel){main.querySelectorAll(':scope > details[open]').forEach(p=>{if(p!==panel)p.open=false});panel.open=true;panel.querySelector('input[type=file]')?.focus()}
 };
 permission.disabled=!supported()||!native()?.openMediaAccessSettings;
 permission.onclick=async()=>{
  if(!supported())return;
  if(!root.confirm(say(
   'Android يمنح صلاحية واسعة للوصول للإشعارات. تُقرأ جلسات الميديا وإشعارات الملاحة المتوافقة محليًا فقط. هل تريد فتح إعدادات Android؟',
   'Android notification access is broad. Media sessions and supported navigation notifications are read locally only. Open Android Settings?'
  )))return;
  try{await native().openMediaAccessSettings()}
  catch{status.textContent=say('تعذر فتح إعدادات Android.','Cannot open Android settings.')}
 };
 // Avoid background polling while in another app; cleanly release callbacks.
 let timer=null;
 function emit(name,detail){
  if(typeof root.CustomEvent!=='function'||typeof root.dispatchEvent!=='function')return;
  root.dispatchEvent(new root.CustomEvent(name,{detail}));
 }
 // Publish the observed session so the restore and fallback panels read the
 // same controller instead of guessing.
 function publish(){
  if(disposed)return;
  const file=doc.getElementById('mediaLocalFile')?.files?.[0];
  const observed=nativeState();
  const current=source==='native-local'&&observed?.loaded
   ?{source:'local',id:'android-'+observed.id,title:observed.title,artist:'',playing:observed.playing,canPlay:!observed.error,canPause:!observed.error,canNext:observed.canNext===true,canPrevious:observed.canPrevious===true,canSeek:observed.canSeek===true,positionMs:observed.positionMs}
   :source==='remote'&&selected&&!stale
   ?{source:'app',id:selected.id,title:selected.title||labels.get(selected.packageName)||'',artist:selected.artist||'',playing:selected.playing===true,canPlay:selected.canPlay===true,canPause:selected.canPause===true,canNext:selected.canNext===true,canPrevious:selected.canPrevious===true,canSeek:selected.canSeek===true,positionMs:Number.isFinite(selected.position)?selected.position:0}
   :source==='local'&&player.getAttribute('src')
    ?{source:'local',id:'local',title:(player.dataset.kind==='radio'?player.dataset.name:file?.name)||'',artist:player.dataset.kind==='radio'?say('راديو إنترنت','Internet radio'):'',playing:!!player.getAttribute('src')&&!player.paused,canPlay:true,canPause:true,canNext:false,canPrevious:false,canSeek:player.dataset.kind!=='radio'&&Number.isFinite(player.duration)&&player.duration>0,positionMs:Math.round((player.currentTime||0)*1000)}
    :null;
  const decision=sessionEvent(published,current,Date.now());
  if(decision.emit){published=decision.detail;emit('tabloh-media-session',decision.detail)}
  const available=[{id:'local',label:say('المكتبة المحلية','Local library'),playing:observed?.playing===true||!!player.getAttribute('src')&&!player.paused}].concat(sourcesEvent(lastSessions));
  const key=JSON.stringify(available);
  if(key!==lastSourcesKey){lastSourcesKey=key;emit('tabloh-media-sources',{available})}
 }
 function stopPoll(){if(timer!==null){root.clearInterval(timer);timer=null}}
 function startPoll(){
  if(disposed||doc.hidden||timer!==null)return;
  timer=root.setInterval(()=>{
   // Media3 does not emit events for normal position progression. Sample only
   // on the existing foreground poll; never refresh recursively from a state event.
   if(localNative?.read()?.loaded)void localNative.refresh();
   void refresh();
  },live?2000:3000);
  void refresh();
 }
 // Read back the existing player after connectivity returns; never issue play.
 root.TablohServiceRecovery?.online.register('media',{allowed:()=>!disposed&&!doc.hidden&&!ticking&&!commandBusy&&!resuming&&!!live&&(stale||source==='fallback')&&prefs.mode!=='local',run:refresh});
 const onMediaChanged=()=>{if(live&&!doc.hidden)void refresh()};
 doc.addEventListener('tabloh-drive-media-default-changed',()=>{
  prefs=safePrefs(root.localStorage);prefsRevision++;pendingResumePackage='';
  if(!doc.hidden&&!disposed)void refresh();
 });
 root.addEventListener('tabloh-media-changed',onMediaChanged);
 const onNativeLocal=()=>{if(!doc.hidden){if(nativeState()?.playWhenReady&&!player.paused)player.pause();void refresh()}};
 root.addEventListener('tabloh-native-local-media',onNativeLocal);
 const onRadio=()=>{void refresh()};
 root.addEventListener('tabloh-radio-source',onRadio);
 root.addEventListener('tabloh-radio-widget-presence',onRadio);
 const onSurfaceTransport=event=>{
  const action=event.detail?.action;
  if(doc.hidden||disposed||!['play','pause','previous','next','seek','queue'].includes(action))return;
  const moving=doc.body.dataset.drivingSafety==='active';
  if(moving&&['previous','seek','queue'].includes(action))return;
  if(action==='queue'){
   const panel=doc.getElementById('media-center-panel');
   panel?.scrollIntoView({block:'nearest'});
   return;
  }
  if(action==='seek'){if(!seek.disabled)seek.focus();return}
  if(source==='native-local'){
   if(action==='next'&&!nativeState()?.canNext||action==='previous'&&!nativeState()?.canPrevious)return;
   void controlLocal(action);return;
  }
  if(source==='local'&&player.getAttribute('src')){
   if(action==='play')void player.play().catch(()=>{});
   else if(action==='pause')player.pause();
   return;
  }
  if(!selected)return;
  if(action==='play'||action==='pause'){
   if((action==='play')!==selected.playing)void send('playPause');
  }else void send(action);
 };
 root.addEventListener('tabloh-media-transport',onSurfaceTransport);
 root.addEventListener('tabloh-speed',syncPlay);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopPoll();queued=false;if(live)clearArt()}else startPoll()});
 for(const evt of ['play','pause','ended','loadedmetadata','emptied','error']){
  player.addEventListener(evt,()=>{
   if(evt==='play'&&nativeState()?.playWhenReady)void localNative.command('pause').catch(()=>{});
   void refresh();
  });
 }
 root.addEventListener('pagehide',()=>{disposed=true;stopPoll();root.removeEventListener('tabloh-media-changed',onMediaChanged);root.removeEventListener('tabloh-native-local-media',onNativeLocal);root.removeEventListener('tabloh-radio-source',onRadio);root.removeEventListener('tabloh-radio-widget-presence',onRadio);root.removeEventListener('tabloh-media-transport',onSurfaceTransport);root.removeEventListener('tabloh-speed',syncPlay);clearArt()},{once:true});
 startPoll();
}
// One honest session event for the surfaces that read it. The payload is built
// from the session we actually observe, never from an accepted command.
function cleanText(value,limit){
 return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
}
function sessionDetail(state){
 const input=state&&typeof state==='object'?state:{};
 const position=Number.isFinite(input.positionMs)?Math.max(0,Math.min(24*3600*1000,Math.round(input.positionMs))):0;
 return {source:['local','app'].includes(input.source)?input.source:'app',
  id:cleanText(input.id,80),title:cleanText(input.title,120),artist:cleanText(input.artist,80),
  playing:input.playing===true,positionMs:position,
  ...(['local','app'].includes(input.source)&&['canPlay','canPause','canNext','canPrevious','canSeek'].some(k=>Object.hasOwn(input,k))?Object.fromEntries(['canPlay','canPause','canNext','canPrevious','canSeek'].map(k=>[k,input[k]===true])):{})};
}
// Emit on a real change, and on a coarse position step while playing. A tick
// that changed nothing must not publish anything.
function sessionEvent(previous,next,now){
 const detail=sessionDetail(next);
 if(!detail.id)return previous?{emit:true,detail:null,reason:'cleared'}:{emit:false,detail:null};
 if(!previous)return {emit:true,detail,reason:'first'};
 const changed=previous.id!==detail.id||previous.playing!==detail.playing||previous.source!==detail.source||previous.title!==detail.title||['canPlay','canPause','canNext','canPrevious','canSeek'].some(k=>previous[k]!==detail[k]);
 const moved=Math.abs((detail.positionMs||0)-(previous.positionMs||0))>=5000;
 return {emit:Boolean(changed||moved),detail,reason:changed?'changed':moved?'position':'none',at:Number.isFinite(now)?now:null};
}
function sourcesEvent(sessions){
 const list=Array.isArray(sessions)?sessions:[];
 return list.filter(s=>s&&typeof s.id==='string'&&s.id&&typeof s.packageName==='string'&&
  !['com.altabloh.app','com.altabloh.app.qa'].includes(s.packageName))
  .map(s=>({id:cleanText(s.id,80),label:cleanText(s.appName||s.label||s.packageName,60),playing:s.playing===true}));
}
if(typeof module==='object'&&module.exports)module.exports={sessionDetail,sessionEvent,sourcesEvent,safePrefs,selectSession,selectLiveSession,commandConfirmed,primaryAction,seekTarget,useLocal};
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
 root.requestAnimationFrame(()=>root.requestAnimationFrame(init));
});
})(typeof globalThis!=='undefined'?globalThis:this);

