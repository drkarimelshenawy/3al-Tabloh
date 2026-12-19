/* AutoHome-only standby. Screen awake only while showing; locking is optional. */
(function(root){'use strict';
 const idleChoices=[0,60,180,300,600];
 const themes=['signature','mono','night','split','orbit','instrument','led','mono-xl','flip-gt','champagne','midnight','sport-analog','night-tunnel','vehicle','minimal'], palettes=['green','ice','gold'], sizes=['small','medium','large'], key='3al-tabloh:autohome:standby:v1';
 function preferences(value){
  const p=value&&typeof value==='object'?value:{};
  return {idleSeconds:idleChoices.includes(p.idleSeconds)?p.idleSeconds:0,theme:themes.includes(p.theme)?p.theme:'signature',doubleTap:p.doubleTap!==false,
   format:p.format==='12'?'12':'24',palette:palettes.includes(p.palette)?p.palette:'green',controls:p.controls===true,size:sizes.includes(p.size)?p.size:'medium',companionTheme:/^rafiq-(lamps|pixel|car|road|origami|stars)$/.test(typeof p.companionTheme==='string'?p.companionTheme:'')?p.companionTheme:null,companionMotion:p.companionMotion!==false,date:p.date===true,music:p.music===true,battery:p.battery===true,
   dim:Number.isInteger(p.dim)?Math.max(35,Math.min(100,p.dim)):85,economy:['manual','low-battery','android-adaptive'].includes(p.economy)?p.economy:'off',windowBrightness:[50,65,80,100].includes(p.windowBrightness)?p.windowBrightness:null};
 }
 function batteryEconomy(mode,battery,device=null,now=Date.now(),previous=false){
  if(!['android-adaptive','low-battery'].includes(mode))return false;
  const low=level=>Number.isFinite(level)&&level>=0&&level<=1&&(previous?level<0.20:level<=0.15);
  if(Number.isFinite(battery?.level)&&battery.level>=0&&battery.level<=1&&typeof battery.charging==='boolean')return !battery.charging&&low(battery.level);
  return Number.isSafeInteger(device?.at)&&device.at<=now&&now-device.at<=120000&&Number.isInteger(device.batteryPercent)&&device.charging===false&&low(device.batteryPercent/100);
 }
 function economyActive(mode,battery,device=null,now=Date.now(),previous=false){
  if(mode==='manual')return true;
  if(batteryEconomy(mode,battery,device,now,previous))return true;
  return mode==='android-adaptive'&&Number.isSafeInteger(device?.at)&&device.at<=now&&now-device.at<=120000&&(device.powerSaver===true||[3,4,5,6].includes(device.thermalStatus));
 }
 function clockFormatter(lang,format,profile=null){
  const locale=profile?(profile.digits==='arabic'?'ar-EG-u-nu-arab':lang+'-u-nu-latn'):lang;
  return new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',...(profile?.seconds?{second:'2-digit'}:{}),hourCycle:format==='12'?'h12':'h23'});
 }
 function clockParts(now,lang,format,profile=null){return clockFormatter(lang,format,profile).formatToParts(now)}
 function angles(hour,minute){return {hour:(hour%12)*30+minute/2,minute:minute*6}}
 function isDouble(first,second){return !!first&&second.at>=first.at&&second.at-first.at<=330&&Math.hypot(first.x-second.x,first.y-second.y)<=28}
 const blocksRoute=phase=>['guidance','guiding','waiting','rerouting'].includes(phase);
 function idleAllowed({stationaryAt,now,unsafe,trip,visible,busy}){
  return visible&&!unsafe&&!trip&&!busy&&Number.isFinite(stationaryAt)&&stationaryAt<=now&&now-stationaryAt<=5000;
 }
 function clockStep(saving,sport,seconds){return !saving&&(sport||seconds)?1000:60000}
 if(typeof module==='object'&&module.exports)module.exports={preferences,angles,isDouble,blocksRoute,idleAllowed,clockParts,economyActive,batteryEconomy,clockStep};
 if(!root.document)return;
 const doc=root.document,companion=root.TablohStandbyCompanion;
 const sportsDigits=[
  'M4 2H12Q15 2 15 5V17Q15 20 12 20H4Q1 20 1 17V5Q1 2 4 2Z','M4 4L9 2V20',
  'M1 5Q1 2 4 2H12Q15 2 15 5V7Q15 9 12 10L4 12Q1 13 1 16V20H15',
  'M1 2H12Q15 2 15 5V8Q15 11 12 11H5M12 11Q15 11 15 14V17Q15 20 12 20H1',
  'M11 2L1 14H15M12 6V20','M15 2H2V10H12Q15 10 15 13V17Q15 20 12 20H1',
  'M14 2H5Q1 2 1 6V17Q1 20 4 20H12Q15 20 15 17V13Q15 10 12 10H2','M1 2H15L6 20',
  'M4 2H12Q15 2 15 5V8Q15 11 12 11H4Q1 11 1 8V5Q1 2 4 2ZM4 11H12Q15 11 15 14V17Q15 20 12 20H4Q1 20 1 17V14Q1 11 4 11Z',
  'M2 20H11Q15 20 15 16V5Q15 2 12 2H4Q1 2 1 5V9Q1 12 4 12H14'
 ];
 function instrumentDial(kind){
  const sport=kind==='sport-analog', warm=kind==='champagne', marks=[];
  for(let i=0;i<60;i++){
   if(!sport&&(warm?i%5!==0:i%15!==0))continue;
   const rotate=' transform="rotate('+i*6+')"';
   marks.push(sport&&i%5===0?'<rect'+rotate+' x="-2.4" y="-140" width="4.8" height="4.8" fill="currentColor"/>':
    '<path'+rotate+' d="M0 -139v'+(sport?4:i%15===0?13:6)+'" stroke="currentColor" stroke-width="'+(i%15===0?1.9:1.35)+'"/>');
  }
  const names=[];
  for(let i=0;i<12;i++){
   if(!sport&&(!warm||i%3!==0))continue;
   const ds=String(i||12);
   if(sport){const digits=[...ds].map((d,k)=>'<path d="'+sportsDigits[Number(d)]+'" transform="translate('+20*k+' 0)"/>').join('');
    names.push('<g transform="rotate('+i*30+') translate(0 -125) scale(.63) translate('+(ds.length===1?-8:-18)+' -11)">'+digits+'</g>');
   }else{const a=i*Math.PI/6;names.push('<text x="'+Math.round(Math.sin(a)*106)+'" y="'+Math.round(-Math.cos(a)*106+5)+'" text-anchor="middle" fill="currentColor" stroke="none" font-size="17">'+ds+'</text>');}
  }
  const hand=(cls,len,bar)=>'<g class="standby-dial-'+cls+'">'+(sport?
   '<rect x="-2.5" y="-19" width="5" height="20" fill="#9da2a8"/><rect x="-6.3" y="'+-len+'" width="12.6" height="'+(len-15)+'" rx="2" fill="#060708" stroke="#a2a4aa" stroke-width="2.2"/><rect class="standby-dial-tip" x="-4.3" y="'+(-len+2.8)+'" width="8.6" height="'+bar+'" rx="1.2" fill="#f9fcff"/>':
   '<path d="M0 4V-'+len+'" stroke="currentColor" stroke-width="'+(cls==='hour'?5:3)+'" stroke-linecap="round"/>')+'</g>';
  const outer=doc.createElement('div');outer.className='standby-designer-dial';outer.setAttribute('aria-hidden','true');
  outer.innerHTML='<svg viewBox="-147 -147 294 294" xmlns="http://www.w3.org/2000/svg">'+(sport?'':'<circle cx="0" cy="0" r="144" fill="none" stroke="currentColor" opacity=".45" stroke-width="'+(warm?1.4:1)+'"/>')+marks.join('')+
   '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+names.join('')+'</g>'+hand('hour',sport?93:81,34)+hand('minute',sport?137:113,31)+
   (sport?'<g class="standby-dial-second" stroke="var(--standby-second)" stroke-width="3"><path d="M0 36V-136" stroke-linecap="round"/><circle r="6" fill="#000"/></g>':'<circle r="4" fill="currentColor"/>')+'</svg>';
  return outer;
 }
 doc.addEventListener('tabloh-cockpit-ready',()=>{
  const mode=doc.body.dataset.runtime,autoHome=mode==='autohome';
  if(!autoHome&&mode!=='drive')return;
  const bar=doc.querySelector('.runtime-bar.auto-status'),stage=doc.querySelector('#cockpit .auto-stage'),panel=doc.getElementById('driveLauncherPanel');
  if(!bar||!stage||!panel)return;
  const en=doc.documentElement.lang==='en',say=(ar,english)=>en?english:ar,lang=en?'en-GB':'ar-EG';
  let prefs=preferences(),shown=prefs,proClock=null,previewing=false,timer=0,down=null,tap=null,speedUntil=0,route='',battery=null,batteryPending=false,batteryEpoch=0,device=null,devicePending=false,deviceEpoch=0,deviceAttempt=null;
  try{prefs=preferences(JSON.parse(root.localStorage.getItem(key)||'null'))}catch{}
  const node=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
  const addBtn=(label,cls)=>{const b=node('button',cls,label);b.type='button';return b};
  let tripActive=false,verifiedStop=null,movedAt=null,lastMotionAt=0;
  const blocked=()=>doc.hidden||doc.body.dataset.drivingSafety==='active'||blocksRoute(route)||tripActive;
  const safe=()=>!blocked()&&Date.now()>=speedUntil&&(!autoHome||movedAt===null||Date.now()-movedAt>5000&&!canKeepRoad());
  const canKeepRoad=()=>companion?.movingRoadAllowed({autoHome,open:standby.open,preview:previewing,style:shown.companionTheme,blocked:blocked(),moved:movedAt!==null});

  // In Drive Mode the header shortcut is manual only and needs a fresh stop
  // reading. It never navigates away, enables idle sleep, or stops a trip.
  const canOpen=()=>safe()&&(autoHome||verifiedStop!==null&&Date.now()-verifiedStop<=5000&&root.TablohCockpitLayout?.canEdit?.()===true);
  let batteryEconomyLatched=false;
  const start=addBtn('','standby-open');
  start.setAttribute('aria-label',say('فتح شاشة الاستعداد','Open standby'));start.title=start.getAttribute('aria-label');
  start.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 15.1A8.3 8.3 0 0 1 8.9 4 8.3 8.3 0 1 0 20 15.1Z" stroke-linejoin="round"/></svg>';
  bar.append(start);
  const standby=node('dialog','tabloh-standby');standby.setAttribute('aria-label',say('شاشة الاستعداد','Standby'));
  const face=node('section','standby-face'),view=node('div','standby-watch');face.append(view);standby.append(face);
  const android=()=>root.Capacitor?.isNativePlatform?.()&&root.Capacitor?.getPlatform?.()==='android';
  const bridge=()=>android()&&(root.TablohDriveNative?.plugin('TablohDrive')||root.Capacitor?.Plugins?.TablohDrive);
  const tapExit=addBtn('','standby-tap-zone');tapExit.setAttribute('aria-label',autoHome?say('العودة إلى AutoHome','Return to AutoHome'):say('العودة إلى وضع القيادة','Return to Drive Mode'));tapExit.autofocus=true;standby.append(tapExit);
  const closePreview=addBtn(say('إنهاء المعاينة','Close preview'),'standby-preview-close');
  closePreview.hidden=true;closePreview.onclick=()=>standby.close();standby.append(closePreview);
  const lock=addBtn('','standby-lock');lock.setAttribute('aria-label',say('إطفاء وقفل الشاشة','Turn off and lock screen'));lock.title=lock.getAttribute('aria-label');
  lock.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><rect x="6" y="11" width="12" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 8v-3"/></svg>';
  lock.hidden=!android();
  const feedback=node('p','standby-feedback');feedback.setAttribute('role','status');feedback.hidden=true;
  standby.append(lock,feedback);
  const extra=node('div','standby-widgets');face.append(extra);
  const date=node('span','standby-date'),music=node('span','standby-track'),power=node('span','standby-battery');extra.append(date,music,power);
  const context=node('section','standby-context');context.hidden=true;const contextTitle=node('strong','standby-context-title'),contextValue=node('span','standby-context-value'),contextNote=node('small','standby-context-note');context.append(contextTitle,contextValue,contextNote);extra.append(context);
  let contextMinute=-1,contextFace=null;
  doc.body.append(standby);
  const digital=node('span','standby-time');digital.dir='ltr';
  const meridiem=node('small','standby-period');
  const analogReadout=node('span','standby-analog-readout');analogReadout.dir='auto';
  const split=node('div','standby-split'),splitH=node('span'),splitM=node('span');split.dir='ltr';split.append(splitH,splitM);
  const analog=node('div','standby-analog');analog.setAttribute('aria-hidden','true');
  for(let i=0;i<60;i++){const line=node('i',i%5===0?'major':'');line.style.setProperty('--angle',i*6+'deg');analog.append(line)}
  const hour=node('i','hour'),minute=node('i','minute');analog.append(hour,minute,node('i','hub'));
  const orbit=node('div','standby-orbit');orbit.setAttribute('aria-hidden','true');
  const art=node('img','standby-tunnel-art');art.alt='';art.setAttribute('aria-hidden','true');art.decoding='async';
  face.append(art);
  const vehicleArt=node('div','standby-vehicle-art');vehicleArt.hidden=true;face.append(vehicleArt);
  const companionArt=node('div','standby-companion-art');companionArt.hidden=true;companionArt.setAttribute('aria-hidden','true');face.insertBefore(companionArt,extra);
  const wave=node('div','standby-companion-wave');wave.hidden=true;wave.setAttribute('aria-hidden','true');
  for(let i=0;i<25;i++){const bar=node('i');bar.style.setProperty('--bar-height',(4+13*Math.max(0,1-Math.abs(i-12)/13)*(.6+.4*Math.cos(i*1.8)))+'px');bar.style.setProperty('--bar-delay',(-i*.093)+'s');wave.append(bar)}
  standby.append(wave);
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  let expressionIdle=0,expressionEnd=0,previewPlaying=false,lastExpression='';
  function clearExpressions(){
   root.clearTimeout(expressionIdle);root.clearTimeout(expressionEnd);expressionIdle=0;expressionEnd=0;
   delete companionArt.dataset.rafiqExpression;
  }
  const canExpress=()=>standby.open&&standby.hasAttribute('data-rafiq-motion')&&companion?.isFace(companionArt.dataset.skin);
  function queueExpression(){
   if(expressionIdle||expressionEnd||!canExpress())return;
   expressionIdle=root.setTimeout(()=>{expressionIdle=0;if(canExpress())express(companion.pick(lastExpression))},1150+Math.floor(Math.random()*1900));
  }
  function express(kind){
   if(!canExpress())return;
   clearExpressions();lastExpression=kind;companionArt.dataset.rafiqExpression=kind;
   expressionEnd=root.setTimeout(()=>{expressionEnd=0;delete companionArt.dataset.rafiqExpression;queueExpression()},kind==='blink'?330:kind==='double-blink'?570:740);
  }
  function refreshCompanion(){
   const moving=!!canKeepRoad();
   const skin=autoHome&&companion?.isStyle(shown.companionTheme)?(moving?'rafiq-road':shown.companionTheme):'';
   standby.toggleAttribute('data-companion',!!skin);
   standby.toggleAttribute('data-rafiq-moving',moving);
   companionArt.hidden=!skin;
   if(companionArt.dataset.skin!==skin){
    clearExpressions();companionArt.dataset.skin=skin;companionArt.innerHTML=skin?companion.render(skin):'';
   }
   const fresh=movedAt!==null&&Date.now()-movedAt<=5000;
   const motion=!!skin&&standby.open&&!doc.hidden&&!reduced?.matches&&shown.companionMotion&&standby.dataset.economy!=='active';
   standby.toggleAttribute('data-road-flow',motion&&skin==='rafiq-road'&&(previewing||moving&&fresh));
   standby.toggleAttribute('data-rafiq-motion',motion);
   standby.toggleAttribute('data-art-flow',motion&&!moving&&companion?.isArt(skin));
   wave.hidden=!skin||moving;
   if(canExpress())queueExpression();else clearExpressions();
   if(moving)lock.hidden=true;else lock.hidden=previewing||!android();
  }
  reduced?.addEventListener?.('change',()=>{if(standby.open)refreshCompanion()});
  const designer={};
  const digitalClock=new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const digital12=new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h12'});
  let proFormatter=null;
  const dateFmt=new Intl.DateTimeFormat(lang,{weekday:'short',day:'numeric',month:'short'});
  const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:0});
  const track=doc.getElementById('autoTrack'),transport=doc.querySelector('.auto-media [data-auto-action="play"]');
  const playerButtons=say('التحكم في الموسيقى','Music controls'), playback=node('div','standby-transport');
  playback.setAttribute('role','group');playback.setAttribute('aria-label',playerButtons);playback.dir='ltr';standby.append(playback);
  const playerSource={};
  const svg=(d)=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65" aria-hidden="true"><path d="'+d+'"/></svg>';
  const playIcon=svg('M8 5l11 7-11 7z'),pauseIcon=svg('M9 5v14m6-14v14');
  const actions=[['previous',say('السابق','Previous'),svg('M18 5L7 12l11 7zM6 5v14')],['play',say('تشغيل','Play'),playIcon],['next',say('التالي','Next'),svg('M6 5l11 7-11 7zM18 5v14')]];
  const radioStatus=()=>{const board=root.TablohRadio?.board;if(!board)return null;const state=board.read();return state?.active?{board,state}:null};
  const actionTarget=action=>action==='play'?transport:doc.querySelector('.auto-media .precision-media-'+action);
  root.addEventListener('tabloh-media-session',e=>{
   mediaSession=e.detail&&typeof e.detail==='object'?e.detail:null;
   if(standby.open)refreshWidgets();
  });
  let mediaSession=null;
  for(const [action,label,icon] of actions){
   const b=addBtn('','standby-transport-'+action);b.setAttribute('aria-label',label);b.innerHTML=icon;
   b.onclick=()=>{
    if(!standby.open||!safe()||doc.hidden)return;
    const animation=action==='previous'?'look-left':action==='next'?'look-right':'smile';
    if(previewing){if(standby.hasAttribute('data-companion')){if(action==='play')previewPlaying=!previewPlaying;express(animation);refreshWidgets()}return}
    if(standby.hasAttribute('data-companion')){
     if(!shown.controls||playback.hidden)return;
     const radio=radioStatus();
     if(radio){if(action==='play'?radio.state.canToggle:radio.state.canStep){if(action==='play')radio.board.toggle();else radio.board.step(action==='previous'?-1:1);express(animation)}return}
    }
    const t=actionTarget(action);if(t&&!t.disabled&&!t.hidden){t.click();express(animation)}
   };
   playerSource[action]=b;playback.append(b);
  }
  function batteryChanged(){if(standby.open&&!doc.hidden)tick()}
  function releaseBattery(){batteryEconomyLatched=false;deviceEpoch++;device=null;devicePending=false;deviceAttempt=null;batteryEpoch++;batteryPending=false;battery?.removeEventListener?.('levelchange',batteryChanged);battery?.removeEventListener?.('chargingchange',batteryChanged);battery=null}
  function captureBattery(){
   if(previewing||(!shown.battery&&!['low-battery','android-adaptive'].includes(shown.economy))||battery||batteryPending||typeof root.navigator?.getBattery!=='function')return;
   const epoch=++batteryEpoch;
   batteryPending=true;Promise.resolve().then(()=>root.navigator.getBattery()).then(b=>{
    if(epoch!==batteryEpoch||!standby.open||doc.hidden||previewing)return;
    battery=b;b?.addEventListener?.('levelchange',batteryChanged);b?.addEventListener?.('chargingchange',batteryChanged);tick();
   }).catch(()=>{}).finally(()=>{if(epoch===batteryEpoch)batteryPending=false});
  }
  // Reuse the existing native read-only snapshot on the existing clock tick.
  // Never schedule a second polling timer or change driving services.
  function captureDevice(){
   if(previewing||!standby.open||doc.hidden||!safe()||(!shown.battery&&!['android-adaptive','low-battery'].includes(shown.economy))||devicePending)return;
   const api=bridge(),now=Date.now();if(typeof api?.deviceCheckup!=='function'||deviceAttempt!==null&&now-deviceAttempt<60000)return;
   deviceAttempt=now;devicePending=true;const epoch=++deviceEpoch;
   Promise.resolve().then(()=>api.deviceCheckup()).then(value=>{
    if(epoch!==deviceEpoch||!standby.open||doc.hidden||previewing||!safe())return;
    device=value?.schema===1?{at:now,batteryPercent:value.batteryPercent,charging:value.charging,powerSaver:value.powerSaver,thermalStatus:value.thermalStatus}:null;
    tick();
   }).catch(()=>{}).finally(()=>{if(epoch===deviceEpoch)devicePending=false});
  }
  function refreshContext(song){
   const kind=proClock?.standby,now=Date.now();context.hidden=!['weather','prayer','media'].includes(kind);
   if(context.hidden)return;
   if(kind!=='media'&&contextFace===kind&&contextMinute===Math.floor(now/60000))return;
   contextFace=kind;contextMinute=Math.floor(now/60000);contextNote.textContent='';
   if(kind==='weather'){
    contextTitle.textContent=say('طقس اليوم','Today’s weather');const data=root.TablohStandbyWeather?.read(now);
    contextValue.textContent=data?data.label[lang==='en'?1:0]+' · '+new Intl.NumberFormat(lang,{maximumFractionDigits:0}).format(data.temp)+' °C · '+data.condition[lang==='en'?1:0]:say('الطقس غير متاح','Weather unavailable');
    if(data)contextNote.textContent=data.state==='stale'?say('تقدير محفوظ · قديم','Cached estimate · stale'):say('تقدير محفوظ · Open-Meteo','Cached estimate · Open-Meteo');
   }else if(kind==='prayer'){
    contextTitle.textContent=say('الصلاة القادمة','Next prayer');const data=root.TablohStandbyPrayer?.read(now),names={fajr:['الفجر','Fajr'],dhuhr:['الظهر','Dhuhr'],asr:['العصر','Asr'],maghrib:['المغرب','Maghrib'],isha:['العشاء','Isha']};
    contextValue.textContent=data&&names[data.id]?say(...names[data.id])+' · '+new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo',hour12:shown.format==='12'}).format(new Date(data.time)):say('اختار مكان الصلاة أولًا','Choose a prayer location first');
    if(data)contextNote.textContent=say('محسوبة بالطريقة المصرية','Calculated · Egyptian method')+(data.tomorrow?say(' · غدًا',' · tomorrow'):'');
   }else{
    contextTitle.textContent=say('الوسائط','Media');contextValue.textContent=song?song.slice(0,160):say('لا توجد وسائط نشطة','No active media');
   }
  }
  function refreshWidgets(){
   if(!standby.open)return;
   const creative=standby.hasAttribute('data-companion'),moving=standby.hasAttribute('data-rafiq-moving');
   const existingPlaying=transport?.getAttribute('aria-pressed')==='true',liveTitle=typeof mediaSession?.title==='string'?mediaSession.title.trim():'';
   const radio=creative&&!previewing&&!moving?radioStatus():null;
   const song=creative?(previewing?say('معاينة الصوتيات','Media preview'):radio?.state.station||liveTitle||(existingPlaying?(track?.textContent||'').trim():'')):(existingPlaying?(track?.textContent||'').trim():'');
   music.hidden=moving||!shown.music||!song;if(!music.hidden)music.textContent=song.slice(0,160);
   const level=Number.isFinite(battery?.level)?battery.level:device&&Date.now()-device.at<=120000&&Date.now()>=device.at&&Number.isInteger(device.batteryPercent)&&device.batteryPercent>=0&&device.batteryPercent<=100?device.batteryPercent/100:null;
   power.hidden=!shown.battery||!Number.isFinite(level)||level<0||level>1;
   if(!power.hidden)power.textContent=say('البطارية ','Battery ')+percent.format(level);
   refreshContext(song);date.hidden=moving||!shown.date;if(moving){power.hidden=true;context.hidden=true}
   extra.hidden=date.hidden&&music.hidden&&power.hidden&&context.hidden;
   const creativeMedia=Boolean(radio||mediaSession?.id||existingPlaying);
   playback.hidden=moving||!shown.controls||(!previewing&&(creative?!creativeMedia||!transport&&!radio:!transport));
   for(const [action] of actions){
    const b=playerSource[action],t=actionTarget(action);b.hidden=!previewing&&!radio&&(!t||t.hidden);
    b.disabled=moving||(previewing?!creative:radio?!(action==='play'?radio.state.canToggle:radio.state.canStep):!t||t.disabled);
   }
   const playing=creative?(previewing?previewPlaying:radio?radio.state.playing:mediaSession?.id?mediaSession.playing===true:existingPlaying):existingPlaying;
   standby.toggleAttribute('data-rafiq-playing',creative&&!moving&&playing);
   wave.hidden=!creative||moving||!shown.controls||!(playing||previewing);
   const p=playerSource.play;p.setAttribute('aria-pressed',String(playing));
   p.setAttribute('aria-label',playing?say('إيقاف مؤقت','Pause'):say('تشغيل','Play'));
   const icon=playing?pauseIcon:playIcon;if(p.dataset.icon!==(playing?'pause':'play')){p.dataset.icon=playing?'pause':'play';p.innerHTML=icon}
  }
  function tick(){
   root.clearTimeout(timer);timer=0;if(!standby.open||doc.hidden)return;
   if(!safe()&&!canKeepRoad()){standby.close();return}
   const now=new Date(),parts=proFormatter?proFormatter.formatToParts(now):(shown.format==='12'?digital12:digitalClock).formatToParts(now);
   const part=t=>parts.find(p=>p.type===t)?.value||'';
   const h=part('hour'),m=part('minute'),s=part('second'),period=part('dayPeriod'),time=h+':'+m+(s?':'+s:'');
   face.setAttribute('aria-label',time+(period?' '+period:''));
   digital.textContent=time;meridiem.textContent=period;meridiem.hidden=!period;
   analogReadout.textContent=time+(period?' '+period:'');
   splitH.textContent=h;splitM.textContent=m;
   const a=angles(now.getHours(),now.getMinutes());hour.style.setProperty('--angle',a.hour+'deg');minute.style.setProperty('--angle',a.minute+'deg');
   orbit.style.setProperty('--arc',now.getMinutes()*6+'deg');date.textContent=dateFmt.format(now);
   if(now.getMinutes()!==Number(face.dataset.driftMinute)){
    const m=now.getMinutes();face.dataset.driftMinute=String(m);
    face.style.setProperty('--standby-shift-x',(m%5-2)*2+'px');face.style.setProperty('--standby-shift-y',((m*3)%5-2)*2+'px');
   }
   captureDevice();
   batteryEconomyLatched=batteryEconomy(shown.economy,battery,device,now.getTime(),batteryEconomyLatched);
   const saving=economyActive(shown.economy,battery,device,now.getTime(),batteryEconomyLatched),dial=designer[shown.theme], seconds=now.getSeconds(), highRate=shown.theme==='sport-analog'&&!saving;
   standby.dataset.economy=saving?'active':'off';
   if(dial){
    const mid=now.getMinutes()+(highRate?seconds/60:0),rot=angles(now.getHours(),mid);
    dial.querySelector('.standby-dial-hour').setAttribute('transform','rotate('+rot.hour+')');
    dial.querySelector('.standby-dial-minute').setAttribute('transform','rotate('+rot.minute+')');
    const second=dial.querySelector('.standby-dial-second');if(second){second.style.display=saving?'none':'';if(!saving)second.setAttribute('transform','rotate('+seconds*6+')')}
   }
   const step=clockStep(saving,highRate,proClock?.seconds);
   refreshCompanion();refreshWidgets();timer=root.setTimeout(tick,step-now.getTime()%step+22);
  }
  let wakeWanted=false,wakeEpoch=0,wakeLease=null;
  function awake(on){
   if(wakeWanted===on)return;
   wakeWanted=on;const epoch=++wakeEpoch,api=bridge();
   if(!on){
    if(wakeLease){void wakeLease.release().catch(()=>{});wakeLease=null}
    if(api?.setStandbyScreenOn)void (async()=>{try{await api.setStandbyScreenOn({enabled:false})}catch{}})();
    return;
   }
   void (async()=>{
    if(api?.setStandbyScreenOn){
     try{
      const current=await api.setStandbyScreenOn({enabled:true});
      if(!wakeWanted||epoch!==wakeEpoch)return;
      if(current?.enabled!==false){
       if(shown.windowBrightness!==null&&typeof api.setStandbyBrightness==='function'&&standby.open&&!doc.hidden&&!previewing&&safe()){
        try{await api.setStandbyBrightness({percent:shown.windowBrightness})}catch{}
       }
       return;
      }
     }catch{}
    }
    if(!wakeWanted||epoch!==wakeEpoch||!root.navigator?.wakeLock?.request)return;
    try{const lease=await root.navigator.wakeLock.request('screen');
     if(!wakeWanted||epoch!==wakeEpoch){await lease.release();return}
     wakeLease=lease;
    }catch{}
   })();
  }
  function tell(message){feedback.textContent=message;feedback.hidden=!message}
  lock.onclick=async()=>{
   const api=bridge();
   if(previewing||!safe()||!standby.open||doc.hidden)return;
   if(!api?.lockStandbyScreen){tell(say('قفل الشاشة غير متاح على الجهاز ده.','Screen lock is unavailable on this device.'));return}
   lock.disabled=true;tell('');
   try{
    let result=await api.lockStandbyScreen({requestPermission:false});
    if(result?.status==='permission_required'&&standby.open&&safe()&&!doc.hidden){
     const heading=say('زر إطفاء الشاشة محتاج إذن Android اختياري. الإذن للقفل فقط، وبعد القفل ممكن تحتاج رمز الجهاز بدل البصمة. تفتح إعداد الإذن؟','The screen-off button needs optional Android permission for locking only. After locking, Android may require your device PIN instead of biometrics. Open the permission screen?');
     if(!root.confirm(heading))return;
     if(!standby.open||!safe()||doc.hidden)return;
     result=await api.lockStandbyScreen({requestPermission:true});
    }
    if(result?.status==='locked'){awake(false);if(standby.open)standby.close();return}
    if(result?.status==='permission_requested'){tell(say('بعد السماح، ارجع واضغط زر القفل تاني.','After granting permission, return and press Lock again.'));return}
    if(result?.status==='unsupported'){tell(say('إطفاء الشاشة من التطبيق غير مدعوم على الجهاز ده.','This device does not support turning the screen off from the app.'));return}
    tell(say('ماقدرناش نقفل الشاشة.','Could not lock the screen.'));
   }catch{tell(say('ماقدرناش نقفل الشاشة.','Could not lock the screen.'))}
   finally{lock.disabled=false}
  };
  // A same-document entry lets Android WebView Back dismiss only the saver.
  const historyKey=autoHome?'tablohAutoHomeStandby':'tablohDriveStandby';
  let returning=false,leaving=false;
  const historyIsStandby=()=>root.history?.state?.[historyKey]===true;
  function rememberStandby(){
   if(historyIsStandby())return;
   try{root.history.pushState({...root.history.state,[historyKey]:true},'')}catch{}
  }
  function returnFromStandby(){
   if(leaving||returning||!historyIsStandby())return;
   returning=true;
   try{root.history.back()}catch{returning=false}
  }
  root.addEventListener('popstate',()=>{
   returning=false;
   if(previewing){if(standby.open)standby.close();return}
   if(!historyIsStandby()){if(standby.open)standby.close();return}
   if(!standby.open){open();if(!standby.open)returnFromStandby()}
  });
  root.addEventListener('pageshow',()=>{leaving=false;returning=false});
  let idleTimer=0,idleSince=Date.now(),stationaryAt=null,stopExpiry=0;
  const cancelIdle=()=>{root.clearTimeout(idleTimer);idleTimer=0};
  const idleEnabled=()=>autoHome&&prefs.idleSeconds>0&&!doc.hidden&&safe()&&!tripActive&&!gated();
  const gated=()=>!!doc.querySelector('dialog[open], #cockpit > details[open], #tablohProHomePreview:not([hidden])');
  function scheduleIdle(){
   if(idleTimer||!idleEnabled())return;
   const remaining=prefs.idleSeconds*1000-(Date.now()-idleSince);
   if(remaining<=0&&!idleAllowed({stationaryAt,now:Date.now(),unsafe:!safe(),trip:tripActive,visible:!doc.hidden,busy:gated()}))return;
   idleTimer=root.setTimeout(()=>{
    idleTimer=0;
    if(idleEnabled()&&idleAllowed({stationaryAt,now:Date.now(),unsafe:!safe(),trip:tripActive,visible:!doc.hidden,busy:gated()}))open();
   },Math.max(0,remaining));
  }
  function bumpIdle(){idleSince=Date.now();cancelIdle();scheduleIdle()}
  doc.addEventListener('pointerdown',bumpIdle,{passive:true});
  doc.addEventListener('keydown',bumpIdle);
  doc.addEventListener('toggle',e=>{if(e.target.matches?.('dialog, #cockpit > details'))bumpIdle()},true);
  function updateObservedMotion(r,now){
   if(!['gps','obd'].includes(r?.source)||!Number.isFinite(r.timestamp)||r.timestamp>now||now-r.timestamp>5000||r.timestamp<lastMotionAt)return false;
   lastMotionAt=r.timestamp;
   if(Number.isFinite(r.kmh)&&r.kmh>=0){movedAt=r.kmh>0.5?r.timestamp:null;if(movedAt===null)speedUntil=0}
   root.clearTimeout(stopExpiry);stopExpiry=root.setTimeout(syncSafety,Math.max(1,r.timestamp+5050-now));
   return true;
  }
  root.addEventListener('tabloh-speed-reading',e=>{
   const r=e.detail,now=Date.now();
   if(!updateObservedMotion(r,now))return;
   if(!Number.isFinite(r.kmh)||r.kmh<0||r.kmh>0.5){
    stationaryAt=null;verifiedStop=null;
    if(Number.isFinite(r.kmh)&&r.kmh>0.5)speedUntil=now+15000;
    bumpIdle();syncSafety();return;
   }
   stationaryAt=r.timestamp;verifiedStop=r.kmh===0?r.timestamp:null;
   scheduleIdle();syncSafety();
  });
  root.addEventListener('tabloh-trip-summary',e=>{
   if(!e.detail||e.detail.error)return;
   const next=e.detail.active===true||['running','paused','recording'].includes(e.detail.phase||e.detail.state);
   if(next!==tripActive){tripActive=next;bumpIdle();syncSafety()}
  });
  function open(){
   tap=null;down=null;
   if(!canOpen()||returning||standby.open||gated())return false;
   const R=root.TablohAppearanceRuntime,p=R?.current(mode)?.appearance;
   // Appearance does not change the legacy idle, wake, touch, widget or media policy.
   const resolved=R?.standbyPreferences(prefs,p)||prefs;
   present(preferences({...resolved,companionTheme:prefs.companionTheme,companionMotion:prefs.companionMotion,...(prefs.companionTheme?{controls:prefs.controls,music:prefs.music}:null)}),false,p||null);return true;
  }
  function present(config,draft,profile=null){
   proClock=draft||config.companionTheme?null:profile;contextMinute=-1;contextFace=null;previewPlaying=false;
   proFormatter=proClock?clockFormatter(lang,config.format,proClock):null;
   standby.toggleAttribute('data-pro-seconds',proClock?.seconds===true);
   shown=config;previewing=draft;batteryEconomyLatched=false;standby.dataset.theme=shown.theme;standby.dataset.size=shown.size;standby.dataset.palette=shown.palette;
   standby.dataset.preview=draft?'true':'false';standby.dataset.controls=shown.controls?'on':'off';tell('');
   standby.setAttribute('aria-label',draft?say('معاينة شاشة الاستعداد','Standby preview'):say('شاشة الاستعداد','Standby'));
   closePreview.hidden=!draft;lock.hidden=draft||!android();
   face.style.setProperty('--standby-dim',String((shown.theme==='night'?0.76:1)*shown.dim/100));
   const creative=autoHome&&companion?.isStyle(shown.companionTheme);
   if(creative)standby.dataset.theme=shown.companionTheme;
   art.hidden=creative||shown.theme!=='night-tunnel';
   vehicleArt.replaceChildren();vehicleArt.hidden=true;
   if(!creative&&shown.theme==='vehicle'){
    const photo=stage.querySelector('.auto-vehicle .garage-photo');
    if(photo?.complete&&photo.naturalWidth>0&&(photo.src.startsWith('data:image/')||photo.src.startsWith(location.origin+'/'))){
     const copy=photo.cloneNode();copy.removeAttribute('id');copy.alt='';vehicleArt.append(copy);vehicleArt.hidden=false;
    }
   }
   if(!art.hidden&&!art.hasAttribute('src'))art.src='standby-night-tunnel.svg';
   if(['champagne','midnight','sport-analog'].includes(shown.theme)&&!designer[shown.theme])designer[shown.theme]=instrumentDial(shown.theme);
   const nodes={signature:[analog,analogReadout],mono:[digital,meridiem],night:[digital,meridiem],split:[split,meridiem],orbit:[orbit,digital,meridiem],instrument:[analog,analogReadout],led:[digital,meridiem]};
   if(shown.theme==='flip-gt')nodes[shown.theme]=[split,meridiem];
   if(designer[shown.theme])nodes[shown.theme]=[designer[shown.theme],analogReadout];
   view.replaceChildren(...(creative?[digital,meridiem]:(nodes[shown.theme]||[digital,meridiem])));
   standby.showModal();refreshCompanion();if(draft)closePreview.focus();
   else{doc.dispatchEvent(new CustomEvent('tabloh-standby-visibility',{detail:{open:true}}));rememberStandby();awake(!doc.hidden);captureBattery()}
   tick();
  }
  function syncSafety(){
   start.disabled=!canOpen();
   if(!safe()){cancelIdle();if(standby.open&&!canKeepRoad())standby.close();doc.querySelector('.standby-settings[open]')?.close()}
   if(standby.open){refreshCompanion();refreshWidgets()}
   doc.dispatchEvent(new Event('tabloh-cockpit-standby-safety'));
  }
  root.TablohCockpitStandby=Object.freeze({canOpen,open,isReturning:()=>returning});
  start.onclick=open;tapExit.onclick=()=>standby.close();
  standby.addEventListener('close',()=>{
   clearExpressions();wave.hidden=true;standby.removeAttribute('data-road-flow');standby.removeAttribute('data-rafiq-motion');standby.removeAttribute('data-art-flow');root.clearTimeout(timer);timer=0;proClock=null;proFormatter=null;standby.removeAttribute('data-pro-seconds');releaseBattery();bumpIdle();
   if(previewing){previewing=false;shown=prefs;doc.querySelector('.standby-settings[open] .standby-preview-action')?.focus();return;}
   doc.dispatchEvent(new CustomEvent('tabloh-standby-visibility',{detail:{open:false}}));awake(false);returnFromStandby();
  });
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){if(standby.open&&standby.hasAttribute('data-companion'))standby.close();clearExpressions();standby.removeAttribute('data-road-flow');standby.removeAttribute('data-rafiq-motion');standby.removeAttribute('data-art-flow');releaseBattery();cancelIdle();stationaryAt=null;verifiedStop=null;awake(false);root.clearTimeout(timer);timer=0;tap=null;down=null}else{bumpIdle();syncSafety();if(standby.open&&safe()&&!previewing){awake(true);captureBattery()}tick()}});
  root.addEventListener('pagehide',()=>{leaving=true;root.clearTimeout(stopExpiry);cancelIdle();awake(false);root.clearTimeout(timer);timer=0;if(standby.open)standby.close()});
  root.addEventListener('tabloh-drive-navigation-summary',e=>{route=e.detail?.phase||'';syncSafety()});
  let speedTimer=0;
  root.addEventListener('tabloh-speed',e=>{
   const speed=e.detail?.kmh;if(!Number.isFinite(speed)||speed<0)return;
   // The speed arbiter emits this synchronously while handling the raw reading.
   // Establish motion before checking the currently displayed standby surface.
   const now=Date.now();updateObservedMotion(e.detail,now);
   speedUntil=speed>2?now+15000:0;root.clearTimeout(speedTimer);
   if(speedUntil)speedTimer=root.setTimeout(syncSafety,15050);
   syncSafety();
  });
  const safety=new MutationObserver(syncSafety);safety.observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  const media=new MutationObserver(refreshWidgets);
  root.addEventListener('tabloh-radio-source',refreshWidgets);
  const audio=doc.getElementById('mediaPlayer');
  for(const e of ['play','pause','loadedmetadata','emptied','error'])audio?.addEventListener(e,refreshWidgets);
  if(track)media.observe(track,{subtree:true,characterData:true,childList:true});
  for(const [action] of actions){const t=actionTarget(action);if(t)media.observe(t,{attributes:true,attributeFilter:['aria-pressed','disabled','hidden']})}
  doc.addEventListener('tabloh-pro-layout-editability',syncSafety);
  syncSafety();
  if(!autoHome)return;
  function point(e){return {x:e.clientX,y:e.clientY,at:e.timeStamp}}
  const shell=stage.closest('#cockpit');
  const empty=target=>target===stage||target===shell;
  shell.addEventListener('pointerdown',e=>{
   if(!prefs.doubleTap||!empty(e.target)||!e.isPrimary||e.button!==0){down=null;tap=null;return}
   down=point(e);
  });
  shell.addEventListener('pointercancel',()=>{down=null;tap=null});
  stage.addEventListener('scroll',()=>{down=null;tap=null},{passive:true});
  shell.addEventListener('pointerup',e=>{
   const p=point(e);
   if(!down||!empty(e.target)||!e.isPrimary||p.at-down.at>250||Math.hypot(p.x-down.x,p.y-down.y)>12){down=null;tap=null;return}
   down=null;if(isDouble(tap,p))open();else tap=p;
  });
  const configure=addBtn(say('تخصيص شاشة الاستعداد','Customize standby'),'standby-config');
  panel.append(configure);
  const settings=node('dialog','precision-action-dialog standby-settings');settings.setAttribute('aria-labelledby','standby-settings-title');
  const heading=node('header','cockpit-dialog-heading'),title=node('h2','',say('تخصيص شاشة الاستعداد','Customize standby'));title.id='standby-settings-title';
  const close=addBtn(say('إغلاق','Close'),'precision-action-close');close.onclick=()=>settings.close();heading.append(title,close);settings.append(heading);
  const form=node('form','standby-settings-form'),fieldset=node('fieldset');fieldset.append(node('legend','',say('إظهار عناصر إضافية','Optional widgets')));
  let labelId=0;
  const setting=(parent,label,input)=>{const l=node('label'),text=node('span','',label);text.id='standby-field-'+(++labelId);input.setAttribute('aria-labelledby',text.id);l.append(text,input);parent.append(l);return input};
  const select=(label,items)=>{const input=node('select');for(const [value,name] of items){const opt=node('option','',name);opt.value=value;input.append(opt)}return setting(form,label,input)};
  const theme=select(say('شكل شاشة الانتظار','Standby appearance'),[
   ...(companion?.styles.map(([id,ar,eng])=>[id,say(ar,eng)])||[]),
   ['signature',say('Signature • عقارب شامبين','Signature • champagne dial')],['mono',say('Mono • أرقام كبيرة','Mono • large digits')],
   ['night',say('Night • ساعة منخفضة خافتة','Night • low, dim clock')],['split',say('Split • لوحتان','Split • split-flap tiles')],
   ['orbit',say('Orbit • حلقة الدقائق','Orbit • elapsed-minute ring')],
   ['instrument',say('Instrument • عداد مضيء','Instrument • illuminated dial')],['led',say('LED • أرقام كهرمانية','LED • amber digits')],
   ['mono-xl',say('Mono XL • أرقام كبيرة جدًا','Mono XL • oversized digits')],['flip-gt',say('Flip GT • لوحتان رياضيتان','Flip GT • graphite flip panels')],
   ['champagne',say('Champagne • عقارب شامبانيا','Champagne • warm analog')],['midnight',say('Midnight • عقارب جليدية','Midnight • ice analog')],
   ['sport-analog',say('Sport Analog • عقارب رياضية','Sport Analog • illuminated dial')],['night-tunnel',say('نفق الليل • ساعة ومشهد','Night Tunnel • clock and scene')],
   ['vehicle',say('ساعة المركبة','Vehicle standby')],['minimal',say('الوقت فقط','Minimal standby')]
  ]);
  const palette=select(say('لون الإضاءة','Accent color'),[
   ['green',say('أخضر فوسفوري','Phosphor green')],['ice',say('أزرق جليدي','Ice blue')],['gold',say('ذهبي شامبانيا','Champagne gold')]
  ]);
  const syncPalette=()=>{palette.parentElement.hidden=theme.value!=='sport-analog'&&!companion?.isStyle(theme.value);motion.parentElement.hidden=!companion?.isStyle(theme.value)};
  const idle=select(say('تشغيل تلقائي عند التوقف','Automatic standby while parked'),[
   ['0',say('إيقاف','Off')],...idleChoices.slice(1).map(seconds=>[String(seconds),say(seconds/60+' دقيقة',seconds/60+' min')])
  ]);
  form.append(node('small','standby-idle-hint',say('يعمل فقط والشاشة مفتوحة وبعد تأكيد أن المركبة واقفة. لا يفتح أثناء الملاحة أو تسجيل رحلة.','Requires visible AutoHome and a fresh stationary reading. Never auto-opens during guidance or a trip.')));
  const size=select(say('حجم الساعة','Clock size'),[['small',say('صغير','Small')],['medium',say('متوسط','Medium')],['large',say('كبير','Large')]]);
  const format=select(say('نظام عرض الوقت','Time format'),[['24',say('٢٤ ساعة','24-hour')],['12',say('١٢ ساعة','12-hour')]]);
  const dim=node('input');dim.type='range';dim.min='35';dim.max='100';dim.step='5';setting(form,say('سطوع عناصر الشاشة','Clock and widget brightness'),dim);
  const toggle=(parent,label)=>{const box=node('input');box.type='checkbox';return setting(parent,label,box)};
  const economy=select(say('تقليل تحديث الساعة (لا يغيّر خدمات القيادة)','Reduce clock updates (driving services unchanged)'),[['off',say('متوقف','Off')],['manual',say('دائمًا في الاستعداد','Always in standby')],['low-battery',say('عند 15% حتى 20%','At 15% until recovery to 20%')],['android-adaptive',say('حسب البطارية وتوفير الطاقة والضغط الحراري في Android','Android battery, power saver and thermal status')]]);
  const windowBrightness=select(say('سطوع نافذة الاستعداد فقط (Android)','Standby window brightness only (Android)'),[['system',say('إعداد النظام','System default')],... [50,65,80,100].map(v=>[String(v),v+'%'])]);
  windowBrightness.disabled=!android()||typeof bridge()?.setStandbyBrightness!=='function';
  const motion=toggle(form,say('تحريك الشخصية والطريق','Animate companion and road'));
  const double=toggle(form,say('الضغط مرتين على الخلفية الفارغة','Double-tap the empty background'));
  const showDate=toggle(fieldset,say('اليوم والتاريخ','Day and date')),showMusic=toggle(fieldset,say('الأغنية أثناء التشغيل','Now playing')),
   showBattery=toggle(fieldset,say('بطارية الجهاز عند توافرها','Device battery when available'));
  const controls=toggle(fieldset,say('أزرار التحكم في الموسيقى','Music controls'));
  theme.addEventListener('change',()=>{
   if(companion?.isStyle(theme.value)&&!companion.isStyle(theme.dataset.previous)){showMusic.checked=!companion.isArt(theme.value);controls.checked=!companion.isArt(theme.value);palette.value='ice'}
   theme.dataset.previous=theme.value;syncPalette();
  });
  const preview=addBtn(say('معاينة على الشاشة','Preview full screen'),'standby-preview-action');
  const save=addBtn(say('حفظ','Save'),'precision-pref-save');save.type='submit';
  const buttons=node('div','standby-settings-actions');buttons.append(preview,save);
  form.insertBefore(buttons,theme.parentElement.nextSibling);form.append(fieldset);settings.append(form);doc.body.append(settings);
  const draft=()=>preferences({idleSeconds:Number(idle.value),theme:companion?.isStyle(theme.value)?prefs.theme:theme.value,companionTheme:companion?.isStyle(theme.value)?theme.value:null,companionMotion:motion.checked,palette:palette.value,controls:controls.checked,size:size.value,format:format.value,
   dim:Number(dim.value),economy:economy.value,windowBrightness:windowBrightness.disabled?null:Number(windowBrightness.value),doubleTap:double.checked,date:showDate.checked,music:showMusic.checked,battery:showBattery.checked});
  preview.onclick=()=>{if(safe()&&settings.open&&!standby.open)present(draft(),true)};
  settings.addEventListener('close',()=>{if(previewing&&standby.open)standby.close()});
  configure.onclick=()=>{
   if(!safe()||settings.open)return;
   idle.value=String(prefs.idleSeconds);theme.value=prefs.companionTheme||prefs.theme;theme.dataset.previous=theme.value;motion.checked=prefs.companionMotion;palette.value=prefs.palette;controls.checked=prefs.controls;syncPalette();size.value=prefs.size;format.value=prefs.format;dim.value=String(prefs.dim);economy.value=prefs.economy;windowBrightness.value=prefs.windowBrightness===null?'system':String(prefs.windowBrightness);double.checked=prefs.doubleTap;
   showDate.checked=prefs.date;showMusic.checked=prefs.music;showBattery.checked=prefs.battery;settings.showModal();
  };
  form.onsubmit=e=>{
   e.preventDefault();if(!safe()){settings.close();return}
   const R=root.TablohAppearanceRuntime;if(!companion?.isStyle(theme.value)&&R?.current('autohome')){if(!R.deactivate('autohome'))return;doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'autohome'}}));}
   prefs=draft();
   try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{}
   tap=null;down=null;settings.close();bumpIdle();
  };
 });
})(globalThis);
