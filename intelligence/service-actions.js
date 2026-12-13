/* Dispatch to existing service owners. No independent sensor or playback sessions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else api.mount(root);})(globalThis,function(){
 'use strict';
 const ACTIONS=Object.freeze(['gps.retry','media.pause','trip.pause']);
 function parse(text){
  if(typeof text!=='string'||text.length>160)return null;
  const value=text.normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[ًٌٍَُِّْـ]/g,'').replace(/[؟?!.,،]/g,'').replace(/\s+/g,' ').trim();
  const commands={health:['حالة النظام','افحص النظام','فحص النظام','system health','health'],trip:['حالة الرحلة','الرحلة','trip status'],media:['حالة الميديا','حالة الوسائط','media status'],navigation:['حالة الملاحة','navigation status'],help:['مساعدة','الاوامر','help'],
   'gps.retry':['استعادة الموقع','استعادة gps','recover gps'],'media.pause':['وقف الميديا','ايقاف الوسائط مؤقتا','pause media'],'trip.pause':['وقف الرحلة','ايقاف الرحلة مؤقتا','pause trip']};
  return Object.keys(commands).find(id=>commands[id].includes(value))||null;
 }
 function create({allowed,handlers,clock=Date.now}){
  let busy=false;const last=new Map();
  return Object.freeze({async run(action){
   if(busy||!ACTIONS.includes(action)||!allowed()||typeof handlers[action]!=='function'||last.has(action)&&clock()-last.get(action)<30000)return false;
   busy=true;last.set(action,clock());try{if(!allowed())return false;return await handlers[action](allowed)===true}finally{busy=false}
  }});
 }
 function mount(win){
  const doc=win.document;let speed=null,nav=null;
  const safe=()=>!doc.hidden&&['drive','autohome'].includes(doc.body?.dataset.runtime)&&doc.body.dataset.drivingSafety!=='active'&&!doc.documentElement.dataset.managedCockpitBlocked&&win.TablohManagement?.allowed?.('assistant')!==false&&
   ['gps','obd'].includes(speed?.source)&&Number.isFinite(speed.kmh)&&speed.kmh>=0&&speed.kmh<=2&&Number.isSafeInteger(speed.timestamp)&&speed.timestamp<=Date.now()&&Date.now()-speed.timestamp<=5000;
  const service=create({allowed:safe,handlers:{
   'gps.retry':async()=>{if(typeof win.TablohGpsScreen?.recoverIfAuthorized!=='function')return false;return await win.TablohGpsScreen.recoverIfAuthorized()===true},
   'media.pause':async allowed=>{const player=win.TablohNativeLocal;if(!player?.available?.()||!player.read()?.playing||!allowed())return false;await player.command('pause');return player.read()?.playing===false},
   'trip.pause':async allowed=>{const owner=win.TablohTripSession,state=await owner?.status();if(!allowed()||state?.phase!=='running')return false;await owner.control('pause',{expectedTripId:state.id,expectedVehicleId:state.vehicleId});return true}
  }});
  win.TablohServiceActions=service;
  win.addEventListener('tabloh-speed',e=>{speed=e.detail;updateAdaptive();if(!safe()){cancelSpeech();recognition?.abort()}});
  win.addEventListener('tabloh-drive-navigation-summary',e=>{nav=e.detail;if(['guidance','guiding','waiting','rerouting'].includes(nav?.phase))cancelSpeech()});
  function reset(){speed=null;restoreAdaptive();cancelSpeech();recognition?.abort();recognition=null;if(input)input.value=''}
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset()});win.addEventListener('pagehide',reset);win.addEventListener('tabloh-active-vehicle',reset);
  let input,recognition=null,speaker=null,speechTimer=null,spoken='',area,brightness=false,economy=false,power=null,adaptiveTimer=null,brightnessLevel=null;
  function drivePlugin(){const cap=win.Capacitor;return cap?.isNativePlatform?.()&&cap.isPluginAvailable?.('TablohDrive')?(cap.Plugins?.TablohDrive||cap.registerPlugin('TablohDrive')):null}
  function restoreAdaptive(){win.clearTimeout(adaptiveTimer);adaptiveTimer=null;delete doc.body.dataset.adaptivePerformance;if(brightnessLevel!==null){brightnessLevel=null;void drivePlugin()?.adaptiveBrightness?.({enabled:false}).catch(()=>{})}}
  function updateAdaptive(){win.clearTimeout(adaptiveTimer);adaptiveTimer=null;if(!safe()){restoreAdaptive();return}
   const now=Date.now(),fresh=power&&power.at<=now&&now-power.at<=15000;
   if(economy&&(win.navigator?.connection?.saveData===true||fresh&&power.low===true))doc.body.dataset.adaptivePerformance='economy';else delete doc.body.dataset.adaptivePerformance;
   if(brightness){const hour=new Date().getHours(),level=hour>=6&&hour<18?.75:.3;if(level!==brightnessLevel){const bridge=drivePlugin();if(bridge?.adaptiveBrightness){brightnessLevel=level;void bridge.adaptiveBrightness({enabled:true,level}).catch(()=>{brightnessLevel=null})}}}
   else if(brightnessLevel!==null){brightnessLevel=null;void drivePlugin()?.adaptiveBrightness?.({enabled:false}).catch(()=>{})}
   if(brightness||economy)adaptiveTimer=win.setTimeout(updateAdaptive,Math.max(1,5001-(now-speed.timestamp)));
  }
  win.addEventListener('tabloh-device-power-check',e=>{power=e.detail;updateAdaptive()});

  const t=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
  function cancelSpeech(){win.clearTimeout(speechTimer);speechTimer=null;if(speaker){speaker.cancel();speaker=null}}
  function init(){
   const panel=doc.getElementById('gpsPanel');if(!panel||area)return;
   area=doc.createElement('details');area.dataset.serviceAssistant='true';const heading=doc.createElement('summary');heading.textContent=t('أوامر المساعد واستعادة الخدمات','Assistant commands and service recovery');
   input=doc.createElement('input');input.maxLength=160;input.setAttribute('aria-label',t('أمر للمساعد','Assistant command'));input.placeholder=t('مثال: حالة الرحلة أو استعادة الموقع','Example: trip status or recover GPS');
   const submit=doc.createElement('button'),out=doc.createElement('p'),speak=doc.createElement('button'),listen=doc.createElement('button');for(const b of [submit,speak,listen])b.type='button';submit.textContent=t('تنفيذ الأمر','Run command');speak.textContent=t('قراءة الرد بصوت محلي','Read reply with a local voice');listen.textContent=t('إملاء أمر بخدمة الجهاز الصوتية','Dictate with device speech service');
   out.setAttribute('role','status');area.append(heading,input,submit,listen,speak,out);panel.append(area);
   for(const [key,label] of [['brightness',t('سطوع نافذة التطبيق نهارًا وليلًا (Android)','Day/night app-window brightness (Android)')],['economy',t('تقليل المؤثرات عند انخفاض الطاقة أو تفعيل توفير البيانات','Reduce effects on low battery or data saver')]]){const control=doc.createElement('input'),row=doc.createElement('label');control.type='checkbox';row.append(control,doc.createTextNode(label));area.append(row);control.onchange=()=>{if(!safe()){control.checked=key==='brightness'?brightness:economy;return}if(key==='brightness')brightness=control.checked;else economy=control.checked;updateAdaptive()}}

   const show=text=>{out.textContent=spoken=text};
   const permitted=()=>safe()&&area.open&&panel.open;
   submit.onclick=async()=>{if(!permitted())return;cancelSpeech();const command=parse(input.value);input.value='';
    if(ACTIONS.includes(command)){const result=await service.run(command);if(permitted())show(result?t('تم طلب الإجراء من الخدمة؛ راجع حالتها.','Action requested from the service; review its status.'):t('الإجراء غير متاح أو لم يُؤكد؛ لم يتم تجاوز اختيارك اليدوي.','Action unavailable or unconfirmed; manual choices were respected.'));return}
    if(command==='trip'){try{const state=await win.TablohTripSession?.status();if(permitted())show(t('حالة الرحلة: ','Trip state: ')+({'running':t('تسجل','Recording'),paused:t('متوقفة مؤقتًا؛ الاستئناف يدوي','Paused; resume manually'),finished:t('منتهية','Finished')}[state?.phase]||t('لا توجد رحلة مؤكدة','No verified trip')))}catch{if(permitted())show(t('تعذرت قراءة الرحلة','Trip unavailable'))};return}
    if(command==='media'){show(win.TablohNativeLocal?.read()?.playing?t('الميديا تعمل','Media is playing'):t('لا يوجد تشغيل مؤكد','No verified playback'));return}
    if(command==='navigation'){show(nav&&Date.now()-nav.at<=30000?t('حالة الملاحة: ','Navigation state: ')+String(nav.phase):t('حالة الملاحة غير مؤكدة','Navigation state unverified'));return}
    if(command==='health'){const summary=doc.querySelector('[data-cockpit-health]');show(summary?.textContent?.slice(0,600)||t('افتح فحص النظام لمراجعة القراءات الحالية.','Open System Checkup to review current observations.'));return}
    show(t('الأوامر: حالة النظام، حالة الرحلة، حالة الميديا، حالة الملاحة، استعادة الموقع، وقف الميديا، وقف الرحلة. الاستئناف وتغيير المركبة يدويان.','Commands: system health, trip status, media status, navigation status, recover GPS, pause media, pause trip. Resume and vehicle selection are manual.'));
   };
   speak.onclick=()=>{if(!permitted()||!spoken||['guidance','guiding','waiting','rerouting'].includes(nav?.phase)||win.speechSynthesis?.speaking)return;
    const voices=win.speechSynthesis?.getVoices?.()||[],voice=voices.find(v=>v.localService===true&&v.lang?.startsWith(doc.documentElement.lang==='en'?'en':'ar'));
    if(!voice||!win.TablohGuidanceAudio||!win.SpeechSynthesisUtterance){show(t('الصوت المحلي غير متاح على الجهاز.','A local voice is unavailable on this device.'));return}
    const message=new win.SpeechSynthesisUtterance(spoken);message.voice=voice;message.lang=voice.lang;
    speaker=win.TablohGuidanceAudio.create({synthesis:win.speechSynthesis,begin:ms=>win.TablohMediaStreams?.beginGuidance?.(ms)});speaker.speak(message);speechTimer=win.setTimeout(()=>{if(!safe())cancelSpeech()},Math.max(1,5001-(Date.now()-speed.timestamp)));
   };
   listen.onclick=()=>{if(!permitted())return;const Recognition=win.SpeechRecognition||win.webkitSpeechRecognition;if(!Recognition){show(t('الإملاء الصوتي غير متاح.','Speech recognition is unavailable.'));return}
    if(!win.confirm(t('خدمة التعرف الصوتي بالجهاز قد تستخدم الإنترنت. يُعرض الأمر للمراجعة قبل تنفيذه. متابعة؟','Device speech recognition may use the internet. The command is shown for review before execution. Continue?')))return;
    recognition?.abort();recognition=new Recognition();recognition.lang=doc.documentElement.lang==='en'?'en-US':'ar-EG';recognition.continuous=false;recognition.interimResults=false;const active=recognition;
    active.onresult=e=>{if(permitted()&&active===recognition)input.value=String(e.results?.[0]?.[0]?.transcript||'').slice(0,160)};active.onerror=()=>{if(permitted())show(t('تعذر التعرف على الأمر.','Command recognition failed.'))};active.onend=()=>{if(active===recognition)recognition=null};active.start();
   };
   area.addEventListener('toggle',()=>{if(!area.open)reset()});panel.addEventListener('toggle',()=>{if(!panel.open)reset()});
   if(win.MutationObserver)new win.MutationObserver(()=>{if(!safe())reset()}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  }
  doc.addEventListener('DOMContentLoaded',init);doc.addEventListener('tabloh-cockpit-ready',init);if(doc.readyState!=='loading')init();
 }
 return Object.freeze({ACTIONS,parse,create,mount});
});
