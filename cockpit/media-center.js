/* Media Center screen (specs 07, 21, 22): sources, now playing, transport and
   queue. It reads the same session the smart-media controller already reads and
   drives the same buttons, so there is one controller and one truth. Anything the
   platform cannot give is named as unavailable instead of being faked. */
(function(root){'use strict';
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=80)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 function build({session=null,local=null,nativeLocal=null,supported=false,queue=null,lang='ar'}={}){
  const en=lang==='en';
  const activeNative=nativeLocal?.loaded===true?nativeLocal:null;
  const radio=local?.src&&local.kind==='radio'?local:null;
  const deviceFile=radio?null:local;
  const radioState=radio?.state||(radio?.paused?'paused':'playing');
  const sources=[
   {id:'local',label:en?'Local file':'ملف محلي',state:activeNative?(activeNative.playing?'playing':'paused'):deviceFile?.src?(deviceFile.paused?'paused':'playing'):'idle',
    note:activeNative?(en?'Android background player':'مشغّل أندرويد في الخلفية'):deviceFile?.src?(en?'Playing from this device':'بيتشغّل من الجهاز ده'):(en?'No local file loaded':'مفيش ملف محلي محمّل')},
   {id:'apps',label:en?'Other app sessions':'جلسات تطبيقات تانية',state:session?'available':'idle',
    note:session?clean(session.packageName,60):(en?'No session reported by the system':'النظام لم يبلّغ عن أي جلسة')},
   {id:'bluetooth',label:en?'Bluetooth audio':'صوت البلوتوث',state:'unsupported',
    note:en?'Routed by the system, not a source here':'النظام بيتولى توجيهه، ومش مصدر هنا'},
   {id:'internet-radio',label:'Tabloh Radio',state:radio&&!activeNative?radioState:'idle',note:en?'User-supplied internet streams, not FM':'بث إنترنت من الروابط اللي بتضيفها، مش FM'},
   {id:'fm',label:en?'FM radio':'راديو FM',state:'unsupported',note:en?'Not supported':'غير مدعوم'}
  ];
  const nowPlaying=activeNative?{title:clean(activeNative.title)||(en?'Local file':'ملف محلي'),artist:en?'On this device':'على الجهاز ده',app:'',playing:activeNative.playing===true}:radio?{title:clean(radio.name)||'Tabloh Radio',artist:en?'Internet radio':'راديو إنترنت',app:'',playing:radioState==='playing'}:session?{title:clean(session.title)||(en?'Unknown title':'عنوان غير معروف'),
    artist:clean(session.artist)||(en?'Unknown artist':'فنان غير معروف'),
    app:clean(session.packageName,60)||'',playing:session.playing===true}
   :local?.src?{title:clean(local.name)||(en?'Local file':'ملف محلي'),artist:en?'On this device':'على الجهاز ده',app:'',playing:local.paused!==true}
   :null;
  const external=Boolean(supported&&session),reason=supported?'':(en?'No native media control in this build':'مفيش تحكم أصلي في الوسائط في الإصدار ده');
  const transport=[
   {action:'previous',label:en?'Previous':'السابق',enabled:activeNative?activeNative.canPrevious===true:!radio&&external&&session.canPrevious===true,reason},
   {action:'play',label:en?'Play or pause':'تشغيل أو إيقاف',enabled:!!activeNative||Boolean(local?.src)||external&&(session.playing?session.canPause===true:session.canPlay===true),reason:activeNative||local?.src||external&&(session.playing?session.canPause===true:session.canPlay===true)?'':reason|| (en?'Current session does not expose this action':'الجلسة الحالية لا تدعم الأمر')},
   {action:'next',label:en?'Next':'التالي',enabled:activeNative?activeNative.canNext===true:!radio&&external&&session.canNext===true,reason}
  ];
  if(activeNative)queue=activeNative.queue;
  const items=Array.isArray(queue)?queue.filter(entry=>entry&&typeof entry.title==='string'):[];
  return {sources,nowPlaying,transport,
   queue:{items,empty:!items.length,
    note:items.length?'':(en?'No queue source: the local player plays one file at a time and the system reports no queue.':'مفيش مصدر للطابور: المشغّل المحلي بيشغّل ملف واحد، والنظام لم يبلّغ عن أي طابور.')},
   empty:!nowPlaying};
 }
 function sourceStateLabel(state,lang='ar'){
  const states={playing:['يعمل','Playing'],paused:['متوقف مؤقتًا','Paused'],available:['متاح','Available'],idle:['غير نشط','Idle'],unsupported:['غير مدعوم','Not supported'],buffering:['جارٍ التحميل','Buffering'],unavailable:['غير متاح','Unavailable']};
  return (Object.hasOwn(states,state)?states[state]:states.unavailable)[lang==='en'?1:0];
 }
 const api={build,sourceStateLabel};
 root.TablohMediaCenter=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function snapshot(){
  const player=doc.getElementById('mediaPlayer');
  const live=root.TablohIntegrationLive;
  const supported=Boolean(root.Capacitor?.isNativePlatform?.()&&root.TablohDriveNative?.plugin?.('TablohDrive')?.mediaSessions);
  const session=root.TablohMediaCenterSession?.source==='app'?root.TablohMediaCenterSession:null;
  return build({session,nativeLocal:root.TablohNativeLocal?.read(),local:player?.getAttribute('src')?{src:true,paused:player.paused,name:player.dataset.name||'',kind:player.dataset.kind||'',state:player.error?'unavailable':player.paused?'paused':player.readyState<3?'buffering':'playing'}:null,supported,lang:lang()});
 }
 function transportAction(action,status){
  const native=root.TablohNativeLocal,current=native?.read();
  if(current?.loaded){
   if(action==='previous'&&doc.body.dataset.drivingSafety==='active')return false;
   const command=action==='play'?(current.playWhenReady?'pause':'play'):action;
   void native.command(command).catch(()=>{if(status)status.textContent=say('تعذر تنفيذ أمر التشغيل','Could not complete playback action')});
   return true;
  }
  const target=doc.querySelector('[data-auto-action="'+action+'"]');
  if(target){if(target.disabled)return false;target.click();return true}
  const player=doc.getElementById('mediaPlayer');
  if(action==='play'&&player?.getAttribute('src')){
   if(player.paused)void player.play().catch(()=>{});else player.pause();
   return true;
  }
  return false;
 }
 api.readRoad=function(kind){
  if(kind!=='music'&&kind!=='radio')return null;
  const view=snapshot(),radio=view.sources.find(s=>s.id==='internet-radio');
  if(!view.nowPlaying||(kind==='radio')!==(radio?.state!=='idle'))return null;
  return {title:view.nowPlaying.title,artist:view.nowPlaying.artist,playing:view.nowPlaying.playing,canPlay:view.transport.some(x=>x.action==='play'&&x.enabled)};
 };
 api.toggleRoad=function(kind){
  if(doc.hidden||doc.body.dataset.runtime!=='drive'||doc.body.dataset.proLayout!=='on-the-road'||!api.readRoad(kind)?.canPlay)return false;
  return transportAction('play',null);
 };
 let rememberChoice=false;
 function render(){
  const host=doc.getElementById('media-center');
  if(!host)return;
  const view=snapshot();
  const opened=new Set([...host.querySelectorAll('details[open][data-media-section]')].map(x=>x.dataset.mediaSection));
  host.replaceChildren();
  const group=(key,title,fold=false)=>{const panel=node(fold?'details':'section','media-center-group');panel.dataset.mediaSection=key;panel.append(node(fold?'summary':'h3','media-center-heading',title));if(fold)panel.open=opened.has(key);return panel};
  const now=group('now',say('التشغيل الحالي','Now playing')),files=group('files',say('الملفات الصوتية','Audio files')),sourceGroup=group('sources',say('مصادر الصوت','Audio sources'),true),outputGroup=group('outputs',say('مخارج الصوت','Audio outputs'),true);
  now.dataset.playing=String(view.nowPlaying?.playing===true);
  const status=node('p','obd-settings-note',view.nowPlaying
   ?view.nowPlaying.title+' · '+view.nowPlaying.artist+(view.nowPlaying.app?' · '+view.nowPlaying.app:'')
   :say('مفيش حاجة شغالة دلوقتي.','Nothing is playing right now.'));
  status.id='media-center-state';status.setAttribute('role','status');
  now.append(status);host.append(now);
  const sources=node('ul','obd-alert-list');
  for(const source of view.sources){
   const item=node('li','obd-alert-row');item.dataset.kind=source.state==='unsupported'?'alert':'inspection';
   const head=node('div','obd-alert-head');
   head.append(node('span','obd-alert-chip',source.label),node('strong','',sourceStateLabel(source.state,lang())));
   item.append(head,node('p','obd-alert-meta',source.note));
   sources.append(item);
  }
  sourceGroup.append(sources);
  const transport=node('div','obd-report-type-controls media-center-transport');
  const fileActions=node('div','media-center-file-actions');
  for(const control of view.transport){
   const button=node('button','obd-button obd-quiet',control.label);
   button.type='button';button.dataset.mediaTransport=control.action;
   if(control.action==='play')button.textContent=view.nowPlaying?.playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play');
   button.disabled=!control.enabled;
   if(!control.enabled&&control.reason)button.title=control.reason;
   button.addEventListener('click',()=>transportAction(control.action,status));
   transport.append(button);
  }
  const native=root.TablohNativeLocal,state=native?.read();
  if(native?.available()){
   const sourceNotice=state?.error==='SOURCE_RESELECT_REQUIRED'
    ?say('الملفات مبقتش متاحة. لو رجّعت وحدة USB اختار الملف أو المجلد تاني؛ الصوت مش هيشتغل لوحده.','The files are no longer accessible. If you reconnect USB, pick the file or folder again. Playback will not restart on its own.')
    :state?.error==='LOCAL_PLAYER_UNAVAILABLE'?say('الاتصال بالمشغّل المحلي مش متاح حاليًا. حاول تفتح مركز الوسائط تاني.','The local player connection is unavailable. Try reopening the Media Center.')
    :state?.error?say('تعذر تشغيل الملف الصوتي','The selected audio could not be played'):'';
   const note=node('p','obd-settings-note',sourceNotice);note.id='media-center-native-note';note.setAttribute('role','status');
   const remember=node('input');remember.type='checkbox';remember.checked=rememberChoice;remember.onchange=()=>{rememberChoice=remember.checked};remember.disabled=doc.body.dataset.drivingSafety==='active';
   const label=node('label','obd-settings-note');label.append(remember,node('span','',say(' احتفظ بصلاحية الملفات المختارة للجلسة القادمة (اختياري).',' Remember selected file access for the next session (optional).')));files.append(label,fileActions);
   const reportSelection=result=>{if(!result.cancelled){rememberChoice=false;remember.checked=false}if(result.rememberDenied){const active=doc.getElementById('media-center-native-note');if(active)active.textContent=say('أندرويد لم يسمح بحفظ الصلاحية. الاختيار الحالي مؤقت.','Android did not allow persistent access. The current selection is temporary.')}};
   const choose=node('button','obd-button obd-quiet',say('اختيار ملفات صوتية','Choose audio files'));choose.type='button';
   choose.disabled=doc.body.dataset.drivingSafety==='active';
   choose.onclick=()=>void native.choose(remember.checked).then(reportSelection).catch(()=>{const active=doc.getElementById('media-center-native-note');if(active)active.textContent=say('تعذر اختيار الملفات','Could not choose audio files')});
   fileActions.append(choose);
   if(typeof native.chooseFolder==='function'){
    const folder=node('button','obd-button obd-quiet',say('اختيار مجلد صوتيات','Choose audio folder'));
    folder.type='button';folder.disabled=choose.disabled;
    folder.title=say('الملفات الصوتية داخل المجلد فقط، ولو أندرويد أظهر وحدة USB تقدر تختار مجلد منها.','Direct audio files only. Pick from USB if Android shows it.');
    folder.onclick=()=>void native.chooseFolder(remember.checked).then(result=>{
     reportSelection(result);
     if(result.limited&&!result.rememberDenied){
      const activeNote=doc.getElementById('media-center-native-note');
      if(activeNote)activeNote.textContent=say('اتحمّل جزء من المجلد: لحد ٣٠ ملف صوتي من أول ٢٥٠ عنصر.','Partial folder: up to 30 audio files from the first 250 entries.');
     }
    }).catch(error=>{
     const activeNote=doc.getElementById('media-center-native-note');
     if(!activeNote)return;
     activeNote.textContent=error?.message==='NO_SUPPORTED_AUDIO'
      ?say('مفيش ملفات صوتية مدعومة في المجلد ده.','No supported audio files in this folder.')
      :say('تعذر قراءة المجلد. تأكد إنه متاح في أندرويد.','Could not read the folder. Make sure Android exposes it.');
    });
    fileActions.append(folder);
   }
   if(state?.remembered&&!state?.rememberCleanupPending){
    const restore=node('button','obd-button obd-quiet',say('استرجع القائمة بدون تشغيل','Restore queue without playing'));restore.type='button';restore.disabled=choose.disabled||state.loaded;
    restore.onclick=()=>void native.restoreRemembered().catch(()=>{const active=doc.getElementById('media-center-native-note');if(active)active.textContent=say('القائمة مش متاحة دلوقتي. وصل وحدة التخزين أو اختار الملفات من جديد.','Queue unavailable. Reconnect storage or select the files again.')});fileActions.append(restore);
   }
   if(state?.remembered||state?.rememberCleanupPending){
    if(state.rememberCleanupPending)note.textContent=say('حذف الصلاحية لسه مش مؤكد. جرّب الحذف تاني.','Access revocation is unconfirmed. Retry forgetting access.');
    const forget=node('button','obd-button obd-quiet',say('امسح القائمة والصلاحيات المحفوظة','Forget saved queue and access'));forget.type='button';forget.disabled=choose.disabled;
    forget.onclick=()=>void native.forgetRemembered().catch(()=>{const active=doc.getElementById('media-center-native-note');if(active)active.textContent=say('تعذر حذف الصلاحيات','Could not forget access')});fileActions.append(forget);
   }
   if(state?.loaded){
    const stop=node('button','obd-button obd-quiet',say('إيقاف التشغيل المحلي','Stop local playback'));stop.type='button';
    stop.onclick=()=>void native.command('stop').catch(()=>{note.textContent=say('تعذر إيقاف المشغّل','Could not stop playback')});
    transport.append(stop);
   }
   const outputs=native.readOutputs();
   const routeLabels={speaker:say('سماعة الجهاز','Device speaker'),earpiece:say('سماعة الأذن','Earpiece'),wired:say('سلكي','Wired'),
    bluetooth:say('بلوتوث','Bluetooth'),usb:'USB',hdmi:'HDMI',other:say('مخرج آخر','Other')};
   outputGroup.append(node('p','obd-settings-note',outputs.available&&outputs.devices.length?
    say('مخارج يراها أندرويد (مش المخرج النشط): ','Outputs reported by Android (not the active route): ')+outputs.devices.map(type=>routeLabels[type]).join(' · '):
    say('قائمة مخارج الصوت غير متاحة حاليًا.','Audio output availability is not reported right now.')));
   if(state?.playing&&outputs.localPlaybackRoute?.length)outputGroup.append(node('p','obd-settings-note',
    say('المخرج الفعلي لمشغّل التابلوه المحلي: ','Measured output of Tabloh local playback: ')+outputs.localPlaybackRoute.map(type=>routeLabels[type]).join(' · ')));
   if(outputs.expected?.length)outputGroup.append(node('p','obd-settings-note',say('المخرج المتوقع حسب سياسة أندرويد (مش قياس فعلي): ','Expected media route from Android policy (not measured): ')+outputs.expected.map(type=>routeLabels[type]).join(' · ')));
   files.append(note);host.append(files);
  }
  now.append(transport);
  if(!view.transport.some(control=>control.enabled))now.append(node('p','obd-settings-note',say('التحكم في الوسائط محتاج تطبيق أندرويد أصلي.','Media control needs the native Android build.')));
  const queue=group('queue',say('قائمة التشغيل','Play queue'));
  queue.append(node('p','obd-settings-note',view.queue.empty?view.queue.note:say('الطابور: ','Queue: ')+view.queue.items.length));
  if(view.queue.items.length){
   const list=node('ol','obd-alert-list');
   for(const item of view.queue.items){const row=node('li','obd-alert-row',clean(item.title));if(item.current===true)row.setAttribute('aria-current','true');list.append(row)}
   queue.append(list);
  }
  host.append(queue,sourceGroup);if(native?.available())host.append(outputGroup);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-session',event=>{root.TablohMediaCenterSession=event.detail||null;render()});
 root.addEventListener('tabloh-native-local-media',render);
 root.addEventListener('tabloh-radio-source',render);
 root.addEventListener('tabloh-native-output-devices',render);
 root.addEventListener('pageshow',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
