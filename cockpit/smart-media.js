/* Smart Auto Media: no fabricated playback. Native sessions require explicit Android access. */
(function(root){'use strict';
const KEY='3al-tabloh:smart-media:v1';
function safePrefs(store){
 try{const obj=JSON.parse(store.getItem(KEY)||'{}');return obj&&typeof obj==='object'?obj:{}}catch{return {}}
}
function selectSession(sessions,mode,defaultApp){
 if(!Array.isArray(sessions))return null;
 const valid=sessions.filter(s=>s&&typeof s.packageName==='string');
 if(mode==='local')return null;
 if(mode==='fixed')return valid.find(s=>s.packageName===defaultApp)||null;
 return valid.find(s=>s.playing)||valid.find(s=>s.packageName===defaultApp)||null;
}
function init(){
 const doc=root.document,media=doc.querySelector('.auto-media'),main=doc.querySelector('.automotive');
 const play=media?.querySelector('[data-auto-action="play"]'),pick=media?.querySelector('.precision-media-source');
 const seek=media?.querySelector('.precision-seek'),player=doc.getElementById('mediaPlayer');
 if(!media||!main||!play||!pick||!seek||!player)return;
 const en=doc.documentElement.lang==='en',say=(ar,english)=>en?english:ar;
 const native=()=>root.TablohDriveNative?.plugin('TablohDrive');
 const supported=()=>!!(root.Capacitor?.isNativePlatform?.()&&native()?.mediaSessions&&native()?.controlMedia);
 const title=doc.getElementById('autoTrack'),detail=doc.getElementById('autoPlayback');
 let prefs=safePrefs(root.localStorage),selected=null,access=null,ticking=false,labels=new Map();
 let disposed=false;
 function save(){try{root.localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
 function describeSession(session){
  title.textContent=(session.title&&session.title.trim())||labels.get(session.packageName)||session.packageName;
  detail.textContent=[session.artist,labels.get(session.packageName)||session.packageName].filter(Boolean).join(' • ');
  detail.hidden=false;
  title.dataset.source=detail.textContent;
  seek.dataset.external='true';
  const duration=Number(session.duration),position=Number(session.position);
  const canSeek=session.canSeek&&Number.isFinite(duration)&&duration>0;
  seek.disabled=!canSeek;
  seek.value=canSeek&&Number.isFinite(position)&&position>=0?String(Math.min(100,position/duration*100)): '0';
  for(const [name,can] of [['previous',session.canPrevious],['next',session.canNext]]){
   const button=media.querySelector('.precision-media-'+name);if(button)button.disabled=!can;
  }
  for(const name of ['shuffle','repeat']){
   const button=media.querySelector('.precision-media-'+name);if(button)button.disabled=true;
  }
  const canPlay=session.playing?session.canPause:session.canPlay;
  play.disabled=!canPlay;
  play.setAttribute('aria-pressed',String(session.playing));
  play.setAttribute('aria-label',session.playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play'));
  play.querySelector('path')?.setAttribute('d',session.playing?'M8 5v14M16 5v14':'m9 5 11 7-11 7Z');
 }
 function showLocal(){
  selected=null;seek.dataset.external='false';
  const file=doc.getElementById('mediaLocalFile')?.files?.[0],available=!!player.getAttribute('src');
  title.textContent=file?.name||say('لا توجد وسائط مختارة','No media selected');
  detail.textContent=available?(player.paused?say('متوقف مؤقتًا • الجهاز','Paused • local'):say('تشغيل محلي','Local playback')):
   say('تشغيل محلي من جهازك','Local playback from device');
  detail.hidden=false;play.disabled=false;
  const valid=Number.isFinite(player.duration)&&player.duration>0;
  seek.disabled=!valid;seek.value=valid?String(player.currentTime/player.duration*100):'0';
  for(const name of ['previous','next','shuffle']){
   const b=media.querySelector('.precision-media-'+name);if(b)b.disabled=true;
  }
  const rep=media.querySelector('.precision-media-repeat');
  if(rep){rep.disabled=!available;rep.setAttribute('aria-pressed',String(player.loop))}
 }
 function showFallback(){
  selected=null;seek.dataset.external='false';seek.disabled=true;seek.value='0';
  title.textContent=labels.get(prefs.defaultApp)||say('لا يوجد تشغيل نشط','No active media');
  detail.hidden=false;detail.textContent=prefs.defaultApp?
   say('اضغط على اختيار المصدر لفتح التطبيق الافتراضي','Use source menu to open the default app'):
   say('حدد تطبيقًا افتراضيًا أو ملفًا محليًا','Choose a default app or local audio');
  play.disabled=true;
  for(const name of ['previous','next','shuffle','repeat']){
   const b=media.querySelector('.precision-media-'+name);if(b)b.disabled=true;
  }
 }
 async function refresh(){
  if(disposed||doc.hidden||ticking)return;
  ticking=true;
  try{
   if(!supported()){access=false;showLocal();return}
   const response=await native().mediaSessions();
   if(disposed||doc.hidden)return;
   access=response?.access===true;
   const session=access?selectSession(response?.sessions,prefs.mode||'auto',prefs.defaultApp):null;
   if(session){
    selected=session;describeSession(session);
   }else if(player.getAttribute('src')&&prefs.mode!=='fixed'){
    showLocal();
   }else if(!access&&prefs.mode!=='fixed'&&player.getAttribute('src')){
    showLocal();
   }else{showFallback()}
  }catch{access=false;if(player.getAttribute('src'))showLocal();else showFallback()}
  finally{ticking=false}
 }
 async function send(action,position){
  if(!selected||!supported())return;
  const pkg=selected.packageName;const args={packageName:pkg,action};
  if(action==='seek')args.position=position;
  try{await native().controlMedia(args);await refresh()}
  catch{status.textContent=say('هذا التطبيق لا يدعم الأمر أو توقفت جلسة تشغيله.','This command is unavailable or the media session ended.')}
 }
 // Stop the previous local player from acting on a remote session.
 main.addEventListener('click',event=>{
  const b=event.target.closest('.auto-media [data-auto-action="play"]');
  if(!b||!selected)return;
  event.preventDefault();event.stopImmediatePropagation();void send('playPause');
 },true);
 for(const action of ['previous','next']){
  media.querySelector('.precision-media-'+action)?.addEventListener('click',()=>{
   if(selected)void send(action);
  });
 }
 seek.addEventListener('change',()=>{
  if(selected&&selected.canSeek&&Number.isFinite(selected.duration)&&selected.duration>0){
   void send('seek',Math.round(Number(seek.value)/100*selected.duration));
  }
 });
 const status=doc.createElement('p');status.className='smart-media-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const dialog=doc.createElement('dialog');dialog.className='precision-action-dialog smart-media-dialog';
 const heading=doc.createElement('h2');heading.textContent=say('مصدر الوسائط','Media source');dialog.append(heading);
 const explanation=doc.createElement('p');explanation.textContent=say(
  'المصدر الذكي يختار جلسة تشغيل نشطة، ثم تطبيقك الافتراضي. وصول الإشعارات صلاحية واسعة يمنحها Android باختيارك، ولا يستخدم التطبيق محتوى الإشعارات أو يرفعه.',
  'Auto mode selects an active session then your default app. Android notification access is a broad optional permission; this app does not inspect or upload notification contents.');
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
 local.textContent=say('اختيار ملف صوتي من الجهاز','Choose a local audio file');dialog.append(local);
 const permission=doc.createElement('button');permission.type='button';permission.className='precision-pref-open';
 permission.textContent=say('ضبط صلاحية التحكم في الميديا من Android','Configure Android media access');dialog.append(permission);
 dialog.append(status);
 const saveButton=doc.createElement('button');saveButton.type='button';saveButton.className='precision-pref-save';
 saveButton.textContent=say('حفظ','Save');dialog.append(saveButton);
 const close=doc.createElement('button');close.type='button';close.className='precision-action-close';
 close.textContent=say('إغلاق','Close');close.onclick=()=>dialog.close();dialog.append(close);
 doc.body.append(dialog);
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 async function loadApps(){
  if(!native()?.listApps||!supported())return;
  try{
   const result=await native().listApps();
   for(const app of result?.apps||[]){
    if(typeof app?.packageName!=='string'||typeof app?.label!=='string')continue;
    labels.set(app.packageName,app.label);
    if(apps.querySelector('option[value="'+app.packageName+'"]'))continue;
    const opt=doc.createElement('option');opt.value=app.packageName;opt.textContent=app.label;apps.append(opt);
   }
  }catch{status.textContent=say('تعذر قراءة التطبيقات المتاحة.','Could not list installed apps.')}
  if(prefs.defaultApp&&!apps.querySelector('option[value="'+prefs.defaultApp+'"]')){
   const opt=doc.createElement('option');opt.value=prefs.defaultApp;opt.textContent=prefs.defaultApp;apps.append(opt);
  }
  apps.value=prefs.defaultApp||'';
 }
 function openDialog(){
  mode.value=prefs.mode||'auto';status.textContent='';
  apps.value=prefs.defaultApp||'';
  dialog.showModal();void loadApps();
 }
 pick.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();openDialog();
 },true);
 // Prevent original "open local picker" handler when choosing a source.
 main.addEventListener('click',event=>{
  if(!event.target.closest('.auto-media .precision-media-source'))return;
  event.preventDefault();event.stopImmediatePropagation();openDialog();
 },true);
 saveButton.onclick=()=>{prefs={mode:mode.value,defaultApp:apps.value||''};save();dialog.close();void refresh()};
 openApp.onclick=async()=>{
  const app=apps.value;if(!app||!native()?.launchApp)return;
  try{await native().launchApp({packageName:app})}
  catch{status.textContent=say('تعذر فتح التطبيق.','Cannot open the selected app.')}
 };
 local.onclick=()=>{dialog.close();const panel=doc.getElementById('localMediaPanel');
  if(panel){panel.open=true;panel.querySelector('input[type=file]')?.focus()}
 };
 permission.disabled=!supported();
 permission.onclick=async()=>{
  if(!supported())return;
  if(!root.confirm(say(
   'Android يمنح صلاحية واسعة للوصول للإشعارات عند تفعيل Media Control. الخدمة هنا لا تقرأ محتوى الإشعارات. هل تريد فتح إعدادات Android؟',
   'Android notification access is broad. This media-only service does not read notification content. Open Android Settings?'
  )))return;
  try{await native().openMediaAccessSettings()}
  catch{status.textContent=say('تعذر فتح إعدادات Android.','Cannot open Android settings.')}
 };
 // Avoid background polling while in another app; cleanly release callbacks.
 const timer=root.setInterval(()=>{void refresh()},3000);
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void refresh()});
 for(const evt of ['play','pause','ended','loadedmetadata','emptied']){
  player.addEventListener(evt,()=>{if(!selected)showLocal();void refresh()});
 }
 root.addEventListener('pagehide',()=>{disposed=true;root.clearInterval(timer)},{once:true});
 void refresh();
}
if(typeof module==='object'&&module.exports)module.exports={safePrefs,selectSession};
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
 root.requestAnimationFrame(()=>root.requestAnimationFrame(init));
});
})(typeof globalThis!=='undefined'?globalThis:this);
