/* Isolated Android-only QA lab. No automatic activation, no existing UI replacement. */
(function(root){'use strict';
 function selectSession(sessions,preferred,previous){
  const valid=Array.isArray(sessions)?sessions.filter(s=>s&&typeof s.id==='string'&&s.id&&typeof s.packageName==='string'&&!['com.altabloh.app','com.altabloh.app.qa'].includes(s.packageName)):[];
  if(preferred)return valid.find(s=>s.id===preferred)||null;
  return valid.find(s=>s.playing===true&&s.id===previous)||valid.find(s=>s.playing===true)||valid.find(s=>s.id===previous)||valid.find(s=>s.paused===true)||valid[0]||null;
 }
 function normalizeSnapshot(value){
  if(value?.access!==true)return {access:false,sessions:[],navigation:[],navigationStatus:'permission-required'};
  const sessions=(Array.isArray(value.sessions)?value.sessions:[]).filter(s=>selectSession([s],null,null)).slice(0,16);
  const navigation=(value.navigationStatus==='candidate-notifications'&&Array.isArray(value.navigation)?value.navigation:[]).filter(n=>n&&['com.google.android.apps.maps','com.waze'].includes(n.packageName)).slice(0,4);
  return {access:true,sessions,navigation,navigationStatus:typeof value.navigationStatus==='string'?value.navigationStatus:'read-unavailable'};
 }
 function formatTime(ms){if(!Number.isFinite(ms)||ms<0)return '—';const seconds=Math.floor(ms/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
 function init(){
  const doc=root.document,cap=root.Capacitor,panel=doc.getElementById('driveLauncherPanel');
  if(!panel||!cap?.isNativePlatform?.()||cap.isPluginAvailable?.('TablohIntegration')!==true)return;
  const api=cap.Plugins?.TablohIntegration||cap.registerPlugin('TablohIntegration');
  const en=doc.documentElement.lang==='en',t=(ar,english)=>en?english:ar;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const btn=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  const entry=btn(t('مختبر تكامل الميديا والملاحة V3','Media & navigation integration lab V3'),()=>{if(safe())void open()});
  entry.id='integration-lab-entry';panel.append(entry);
  let dialog=null,timer=null,generation=0,started=false,pending=false,commandBusy=false,selected=null,preferred='',artKey='',artRequest=0,optionKey='';
  let ui=null;
  function clearMedia(){
   selected=null;artKey='';artRequest++;
   ui.art.removeAttribute('src');ui.art.hidden=true;ui.track.textContent='—';ui.artist.textContent='—';ui.time.textContent='—';
   ui.seek.disabled=true;ui.seek.value='0';
   for(const action of Object.keys(ui.actions))ui.actions[action].disabled=true;
  }
  function clearAll(){clearMedia();ui.navRows.replaceChildren();ui.session.replaceChildren(new Option(t('تلقائي','Automatic'),''));optionKey='';ui.session.disabled=true}
  function render(data){
   const x=normalizeSnapshot(data),prior=selected?.id;
   ui.access.textContent=x.access?t('صلاحية الميديا متاحة','Media access granted'):t('امنح صلاحية الوصول للإشعارات','Grant notification access');
   if(!x.access){clearAll();ui.navigation.textContent=t('الوصول غير متاح','Access unavailable');return}
   const optionSignature=JSON.stringify(x.sessions.map(s=>[s.id,s.label,s.packageName]));
   if(optionSignature!==optionKey){
    optionKey=optionSignature;
    ui.session.replaceChildren(new Option(t('تلقائي','Automatic'),''));
    for(const s of x.sessions)ui.session.append(new Option(s.label||s.packageName,s.id));
   }
   if(preferred&&!x.sessions.some(s=>s.id===preferred)){preferred='';ui.feedback.textContent=t('انتهت الجلسة المختارة؛ رجعنا للوضع التلقائي','Selected session ended; automatic mode restored')}
   ui.session.value=preferred;ui.session.disabled=!x.sessions.length;
   selected=selectSession(x.sessions,preferred,prior);
   if(!selected){clearMedia();ui.track.textContent=t('لا توجد جلسة متاحة. شغّل مقطعًا في تطبيقك ثم ارجع.','No session. Start media in your player and return.')}
   else {
    const s=selected;
    ui.track.textContent=s.title||t('عنوان غير متاح','Title unavailable');
    ui.artist.textContent=[s.label||s.packageName,s.artist,s.playing?t('يعمل','Playing'):s.paused?t('متوقف مؤقتًا','Paused'):t('الحالة غير مؤكدة','State not confirmed')].filter(Boolean).join(' · ');
    ui.time.textContent=formatTime(s.position)+' / '+formatTime(s.duration);
    ui.actions.play.disabled=commandBusy||s.playing===true||s.canPlay!==true;
    ui.actions.pause.disabled=commandBusy||s.playing!==true||s.canPause!==true;
    ui.actions.next.disabled=commandBusy||s.canNext!==true;
    ui.actions.previous.disabled=commandBusy||s.canPrevious!==true;
    ui.actions.open.disabled=commandBusy;
    ui.seek.disabled=commandBusy||s.canSeek!==true||!Number.isFinite(s.duration)||s.duration<=0||!Number.isFinite(s.position)||s.position<0;
    if(doc.activeElement!==ui.seek){ui.seek.max=String(Math.max(1,s.duration));ui.seek.value=String(Math.max(0,Math.min(s.duration,s.position)))}
    const key=JSON.stringify([s.id,s.title,s.artist]);
    if(key!==artKey){
     artKey=key;const request=++artRequest,mark=generation;ui.art.hidden=true;ui.art.removeAttribute('src');
     void api.artwork({id:s.id}).then(result=>{if(mark!==generation||request!==artRequest||!dialog?.open||doc.hidden)return;const src=result?.dataUrl;if(typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')&&src.length<=90000){ui.art.src=src;ui.art.hidden=false}}).catch(()=>{});
    }
   }
   const messages={'candidate-notifications':t('إشعارات ملاحة متوافقة؛ النص كما يرسله التطبيق','Compatible navigation notifications; provider text as supplied'),'no-compatible-notification':t('لا يوجد إشعار ملاحة متوافق حاليًا. ابدأ الملاحة في تطبيق الخرائط.','No compatible navigation notification. Start guidance in the map app.'),'listener-not-connected':t('جسر الإشعارات لم يتصل بعد','Notification listener not connected yet'),'read-unavailable':t('تعذر قراءة إشعار الملاحة','Navigation notification unavailable')};
   ui.navigation.textContent=messages[x.navigationStatus]||t('بيانات الملاحة غير متاحة','Navigation data unavailable');
   ui.navRows.replaceChildren();
   for(const n of x.navigation){
    const row=el('section');row.append(el('strong',n.label||n.packageName));
    for(const v of [...new Set([n.title,n.text,n.subText,n.bigText])])if(typeof v==='string'&&v.trim())row.append(el('p',v));
    if(Number.isFinite(n.postedAt))row.append(el('small',t('وقت نشر الإشعار: ','Notification posted: ')+new Date(n.postedAt).toLocaleTimeString()));
    ui.navRows.append(row);
   }
  }
  async function refresh(){
   if(!dialog?.open||!started||doc.hidden||pending)return;
   if(!safe()){closeLab();return}
   pending=true;const mark=generation;
   try{const value=await api.snapshot();if(mark===generation&&dialog.open&&!doc.hidden)render(value)}
   catch{if(mark===generation&&dialog.open){clearAll();ui.access.textContent=t('تعذر قراءة الجسر؛ حاول مجددًا','Bridge unavailable; retry');ui.navigation.textContent='—'}}
   finally{pending=false}
  }
  async function command(action,position){
   if(!safe()||!started||doc.hidden||commandBusy||!selected)return;
   const id=selected.id,mark=generation;commandBusy=true;
   for(const b of Object.values(ui.actions))b.disabled=true;ui.seek.disabled=true;
   try{const result=await api.control({id,action,...(action==='seek'?{position}:{})});if(mark===generation&&dialog.open)ui.feedback.textContent=result?.already===true?t('المشغل بالفعل في الحالة المطلوبة','Player is already in the requested state'):action==='open'?t('تم طلب فتح التطبيق','Open requested'):t('تم إرسال الأمر؛ التأكيد من حالة المشغل الفعلية','Command requested; verify actual playback state')}
   catch{if(mark===generation&&dialog.open)ui.feedback.textContent=t('الأمر غير متاح أو انتهت الجلسة','Action unavailable or session ended')}
   finally{commandBusy=false;if(mark===generation)void refresh()}
  }
  async function navigate(provider){
   if(!safe()||!started||doc.hidden||!ui.dest.value.trim())return;
   const mark=generation;
   try{await api.navigate({provider,destination:ui.dest.value});if(mark===generation&&dialog.open)ui.navFeedback.textContent=t('تم إرسال الوجهة؛ ابدأ الملاحة في التطبيق إذا لزم الأمر','Destination dispatched; start guidance in the app if required')}
   catch{if(mark===generation&&dialog.open)ui.navFeedback.textContent=t('تطبيق الملاحة غير متاح أو الوجهة غير صالحة','Navigation app unavailable or invalid destination')}
  }
  function schedule(){clearInterval(timer);timer=null;if(started&&dialog?.open&&!doc.hidden){void refresh();timer=setInterval(refresh,2000)}}
  function stop(){
   generation++;started=false;clearInterval(timer);timer=null;preferred='';clearAll();ui.dest.value='';ui.feedback.textContent='';ui.navFeedback.textContent='';ui.navigation.textContent='—';void api.stopLab().catch(()=>{});
  }
  function closeLab(){if(dialog?.open){stop();dialog.close()}}
  function create(){
   dialog=el('dialog');dialog.id='tabloh-integration-lab';dialog.dir=en?'ltr':'rtl';dialog.setAttribute('aria-label','Smart Integration V3 — QA');
   const heading=el('header');heading.append(el('h2','Smart Integration V3 — QA'),btn(t('إغلاق','Close'),closeLab));
   const notice=el('p',t('اختبار معزول والسيارة متوقفة. يعرض جلسات الميديا وإشعارات الملاحة المتوافقة فقط، محليًا دون حفظ أو إرسال.','Isolated parked-only test. Reads supported media sessions and navigation notifications locally; no storage or upload.'));
   const access=el('p','—');access.setAttribute('role','status');
   const settings=btn(t('صلاحية الوصول للإشعارات','Notification access settings'),()=>{if(safe()&&started)void api.permissionSettings().catch(()=>{access.textContent=t('تعذر فتح الإعدادات','Settings unavailable')})});
   const media=el('section');media.append(el('h3',t('الميديا الخارجية','External media')));
   const session=el('select');session.setAttribute('aria-label',t('جلسة الميديا','Media session'));session.onchange=()=>{preferred=session.value;void refresh()};
   const art=el('img');art.alt='';art.hidden=true;
   const track=el('strong','—'),artist=el('p','—'),time=el('p','—');
   const controls=el('div');controls.className='integration-lab-actions';const actions={};
   for(const [action,ar,eng] of [['previous','السابق','Previous'],['play','تشغيل','Play'],['pause','إيقاف مؤقت','Pause'],['next','التالي','Next'],['open','فتح المشغل','Open player']]){actions[action]=btn(t(ar,eng),()=>void command(action));controls.append(actions[action])}
   const seek=el('input');seek.type='range';seek.min='0';seek.max='1';seek.step='1000';seek.setAttribute('aria-label',t('موضع التشغيل','Playback position'));seek.onchange=()=>void command('seek',Number(seek.value));
   const feedback=el('p');feedback.setAttribute('role','status');media.append(session,art,track,artist,time,seek,controls,feedback);
   const nav=el('section');nav.append(el('h3',t('الملاحة الخارجية','External navigation')));
   const dest=el('input');dest.type='search';dest.maxLength=160;dest.placeholder=t('اكتب وجهة للبحث داخل تطبيق الخرائط','Destination to search in the map app');dest.setAttribute('aria-label',t('الوجهة','Destination'));
   const launch=el('div');launch.className='integration-lab-actions';for(const [id,name] of [['maps','Google Maps'],['waze','Waze'],['device',t('خرائط الجهاز','Device maps')]])launch.append(btn(name,()=>void navigate(id)));
   const navFeedback=el('p'),navigation=el('p','—'),navRows=el('div');navigation.setAttribute('role','status');nav.append(dest,launch,navFeedback,navigation,navRows);
   dialog.append(heading,notice,access,settings,media,nav);doc.body.append(dialog);
   ui={access,session,art,track,artist,time,seek,actions,feedback,dest,navFeedback,navigation,navRows};
   dialog.addEventListener('cancel',event=>{event.preventDefault();closeLab()});
   dialog.addEventListener('close',()=>{if(!dialog.open&&started)stop()});clearAll();
  }
  async function open(){
   if(dialog?.open||!safe())return;
   if(!dialog)create();
   dialog.showModal();const mark=++generation;ui.access.textContent=t('جارٍ تهيئة الجسر','Initializing bridge');
   try{await api.startLab();if(mark!==generation||!dialog.open)return;started=true;schedule()}
   catch{if(mark===generation&&dialog.open)ui.access.textContent=t('الجسر غير متاح؛ أغلق المختبر وأعد المحاولة','Bridge unavailable; close and retry')}
  }
  doc.addEventListener('visibilitychange',()=>{if(!dialog?.open)return;if(doc.hidden){clearInterval(timer);timer=null;clearAll();ui.navigation.textContent='—'}else schedule()});
  root.addEventListener('tabloh-speed',()=>{if(dialog?.open&&!safe())closeLab()});
  root.addEventListener('pagehide',closeLab);
 }
 if(typeof module==='object'&&module.exports)module.exports={selectSession,normalizeSnapshot,formatTime};
 if(root.document)root.document.addEventListener('DOMContentLoaded',()=>queueMicrotask(init));
})(typeof globalThis!=='undefined'?globalThis:this);
