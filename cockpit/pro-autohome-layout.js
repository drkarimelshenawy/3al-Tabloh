/* Layout-only enhancement: reuses the live AutoHome nodes and their services. */
(function(root){
 'use strict';
 const KEY='3al-tabloh:autohome:pro-layout:v1';
 const specs=Object.freeze({
  original:['الواجهة الحالية','Original interface','نفس الشاشة وإعداداتك الحالية.','Your existing screen and settings.'],
  classic:['أوتوموتيف كلاسيك','Automotive Classic','الساعة والمركبة والوسائط أولًا.','Clock, vehicle and media come first.'],
  smart:['لوحة ذكية','Smart Dashboard','واجهة متوازنة مع اختيارات الكروت الحالية.','A balanced screen for your existing card choices.'],
  apps:['مشغّل التطبيقات','App Launcher','المفضلة في الواجهة ودرج التطبيقات على بُعد ضغطة.','Favorites up front and the app drawer one tap away.'],
  carmate:['شبكة CarMate','CarMate dashboard','شبكة الساعة والطقس والصلاة والمركبة والخريطة والوسائط.','Clock, weather, prayer, vehicle, map, and media.'],
  minimal:['واجهة بسيطة','Minimal Home','ساعة كبيرة ومفضلة ووسائط من غير زحمة.','A large clock, favorites and uncluttered media.']
 });
 // Positions are measured from the paired original previews. The sports slot is
 // mapped to existing app shortcuts, not to a fabricated scoreboard.
 const referenceSlots=['clock','weather','prayer','vehicle','map','media','apps'];
 const referenceLayouts=Object.freeze({
  'cm-app-ice':{wide:['1/1/6/5', '10/5/13/10', '8/10/13/13', '1/5/6/10', '6/1/13/5', '6/5/10/10', '1/10/8/13'],tall:['1/7/4/13', '4/7/8/13', '11/1/13/13', '4/1/8/7', '1/1/4/7', '8/7/11/13', '8/1/11/7']},
  'cm-app-rose':{wide:['1/1/6/5', '1/10/5/13', '5/10/9/13', '1/5/8/10', '8/5/13/10', '6/1/13/5', '9/10/13/13'],tall:['1/7/4/13', '7/7/10/13', '7/1/10/7', '4/7/7/13', '4/1/7/7', '1/1/4/7', '10/1/13/13']},
  'cm-app-ruby':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/4/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-app-silver':{wide:['1/10/6/13', '10/10/13/13', '6/10/10/13', '1/1/9/6', '6/6/13/10', '9/1/13/6', '1/6/6/10'],tall:['8/7/11/13', '11/1/13/13', '8/1/11/7', '1/7/5/13', '5/1/8/7', '1/1/5/7', '5/7/8/13']},
  'cm-app-violet':{wide:['4/1/9/4', '1/1/4/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/9/13/13', '8/4/13/9'],tall:['1/1/3/7', '1/7/3/13', '3/7/7/13', '3/1/7/7', '7/1/10/7', '10/1/13/13', '7/7/10/13']},
  'cm-aurora':{wide:['4/1/10/5', '11/1/13/5', '6/6/13/8', '1/1/3/5', '1/9/7/13', '1/6/5/8', '8/9/13/13'],tall:['1/1/4/6', '5/7/7/13', '8/7/10/13', '1/7/4/13', '8/1/10/6', '5/1/7/6', '11/1/13/13']},
  'cm-blueprint':{wide:['1/6/6/9', '9/6/13/9', '6/6/9/9', '9/1/13/6', '1/1/9/6', '1/9/7/13', '7/9/13/13'],tall:['5/7/8/13', '8/7/11/13', '5/1/8/7', '1/1/5/7', '1/7/5/13', '8/1/11/7', '11/1/13/13']},
  'cm-dark':{wide:['4/1/9/4', '1/1/4/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/9/13/13', '8/4/13/9'],tall:['1/1/3/7', '1/7/3/13', '3/7/7/13', '3/1/7/7', '7/1/10/7', '10/1/13/13', '7/7/10/13']},
  'cm-ember':{wide:['1/1/4/6', '10/1/13/6', '1/10/5/13', '4/1/10/6', '1/6/8/10', '8/6/13/10', '5/10/13/13'],tall:['1/7/5/13', '5/7/8/13', '8/1/11/7', '1/1/5/7', '5/1/8/7', '8/7/11/13', '11/1/13/13']},
  'cm-forest':{wide:['1/5/5/9', '9/1/13/5', '5/5/9/9', '1/9/9/13', '1/1/9/5', '9/5/13/9', '9/9/13/13'],tall:['4/7/7/13', '1/1/4/7', '4/1/7/7', '7/1/11/7', '1/7/4/13', '7/7/11/13', '11/1/13/13']},
  'cm-lagoon':{wide:['1/10/5/13', '8/1/13/5', '9/10/13/13', '1/1/8/5', '1/5/8/10', '5/10/9/13', '8/5/13/10'],tall:['8/7/11/13', '1/1/5/7', '11/1/13/13', '1/7/5/13', '5/7/8/13', '8/1/11/7', '5/1/8/7']},
  'cm-light':{wide:['1/1/5/4', '9/1/13/4', '5/1/9/4', '9/4/13/9', '1/4/9/9', '6/9/13/13', '1/9/6/13'],tall:['1/7/3/13', '3/7/7/13', '1/1/3/7', '7/7/11/13', '3/1/7/7', '11/1/13/13', '7/1/11/7']},
  'cm-mint':{wide:['10/6/13/10', '1/1/5/6', '8/10/13/13', '5/6/10/10', '5/1/13/6', '1/6/5/10', '1/10/8/13'],tall:['1/1/3/7', '1/7/3/13', '11/1/13/13', '7/7/11/13', '3/7/7/13', '3/1/7/7', '7/1/11/7']},
  'cm-ocean':{wide:['1/10/5/13', '5/10/9/13', '9/10/13/13', '1/6/8/10', '1/1/8/6', '8/1/13/6', '8/6/13/10'],tall:['8/7/11/13', '8/1/11/7', '11/1/13/13', '4/7/8/13', '1/7/4/13', '1/1/4/7', '4/1/8/7']},
  'cm-pearl':{wide:['1/1/5/5', '5/1/9/5', '9/1/13/5', '1/9/8/13', '1/5/8/9', '8/9/13/13', '8/5/13/9'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '7/1/11/7', '3/1/7/7', '11/1/13/13', '7/7/11/13']},
  'cm-pitlane':{wide:['1/10/7/13', '10/1/13/5', '7/10/13/13', '4/1/10/5', '5/5/13/10', '1/1/4/5', '1/5/5/10'],tall:['8/1/11/7', '8/7/11/13', '11/1/13/13', '1/1/5/7', '5/1/8/7', '1/7/5/13', '5/7/8/13']},
  'cm-signal':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/4/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-summit':{wide:['1/1/5/5', '5/1/9/5', '9/1/13/5', '1/5/8/9', '1/9/8/13', '8/5/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-violet':{wide:['1/1/6/5', '1/10/5/13', '5/10/9/13', '1/5/8/10', '8/5/13/10', '6/1/13/5', '9/10/13/13'],tall:['1/7/4/13', '7/7/10/13', '7/1/10/7', '4/7/7/13', '4/1/7/7', '1/1/4/7', '10/1/13/13']},
  'cm-app-carmate':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/9/9', '1/9/9/13', '9/4/13/9', '9/9/13/13'],tall:['1/7/4/13', '1/1/4/7', '4/7/8/13', '4/1/8/7', '8/1/11/7', '8/7/11/13', '11/1/13/13']},
  'cm-alpine':{
   wide:['1/1/6/5','10/5/13/10','8/10/13/13','1/5/6/10','6/1/13/5','6/5/10/10','1/10/8/13'],
   tall:['1/7/4/13','4/7/8/13','11/1/13/13','4/1/8/7','1/1/4/7','8/7/11/13','8/1/11/7']},
  'cm-amber':{
   wide:['1/6/5/9','5/6/8/9','1/9/5/13','1/1/5/6','5/1/13/6','8/6/13/9','5/9/13/13'],
   tall:['5/7/8/13','5/1/8/7','8/1/11/7','1/7/5/13','1/1/5/7','8/7/11/13','11/1/13/13']},
  'cm-app-amber':{
   wide:['1/6/5/9','5/6/8/9','1/9/5/13','1/1/5/6','5/1/13/6','8/6/13/9','5/9/13/13'],
   tall:['5/7/8/13','5/1/8/7','8/1/11/7','1/7/5/13','1/1/5/7','8/7/11/13','11/1/13/13']},
  'cm-app-cockpit':{
   wide:['1/1/5/4','5/1/9/4','9/1/13/4','1/4/8/9','1/9/8/13','8/4/13/9','8/9/13/13'],
   tall:['1/7/3/13','1/1/3/7','3/7/7/13','3/1/7/7','7/1/11/7','7/7/11/13','11/1/13/13']},
  'cm-app-copper':{
   wide:['1/1/4/6','10/1/13/6','1/10/5/13','4/1/10/6','1/6/8/10','8/6/13/10','5/10/13/13'],
   tall:['1/7/5/13','5/7/8/13','8/1/11/7','1/1/5/7','5/1/8/7','8/7/11/13','11/1/13/13']},
  'cm-app-emerald':{
   wide:['1/10/5/13','5/10/9/13','9/10/13/13','1/6/8/10','1/1/8/6','8/1/13/6','8/6/13/10'],
   tall:['8/7/11/13','8/1/11/7','11/1/13/13','4/7/8/13','1/7/4/13','1/1/4/7','4/1/8/7']},
  'cm-app-lime':{
   wide:['1/10/7/13','10/1/13/5','7/10/13/13','4/1/10/5','5/5/13/10','1/1/4/5','1/5/5/10'],
   tall:['8/1/11/7','8/7/11/13','11/1/13/13','1/1/5/7','5/1/8/7','1/7/5/13','5/7/8/13']},
  'cm-mono':{
   wide:['1/10/6/13','10/10/13/13','6/10/10/13','1/1/9/6','6/6/13/10','9/1/13/6','1/6/6/10'],
   tall:['8/7/11/13','11/1/13/13','8/1/11/7','1/7/5/13','5/1/8/7','1/1/5/7','5/7/8/13']},
  'cm-stone':{
   wide:['4/1/9/4','9/1/13/4','1/1/4/4','9/4/13/9','1/4/9/9','1/9/7/13','7/9/13/13'],
   tall:['1/1/3/7','3/7/6/13','1/7/3/13','6/7/11/13','3/1/6/7','6/1/11/7','11/1/13/13']},
  'cm-terracotta':{
   wide:['9/1/13/4','5/1/9/4','1/1/5/4','1/9/9/13','1/4/8/9','8/4/13/9','9/9/13/13'],
   tall:['3/7/7/13','1/1/3/7','1/7/3/13','7/1/11/7','3/1/7/7','7/7/11/13','11/1/13/13']},
  'cm-app-ivory':{
   wide:['1/1/5/4','9/1/13/4','5/1/9/4','9/4/13/9','1/4/9/9','6/9/13/13','1/9/6/13'],
   tall:['1/7/3/13','3/7/6/13','1/1/3/7','6/7/11/13','3/1/6/7','11/1/13/13','6/1/11/7']},
  'cm-sunrise':{
   wide:['1/1/5/4','5/1/9/4','9/1/13/4','9/4/13/9','1/4/9/9','1/9/8/13','8/9/13/13'],
   tall:['1/7/3/13','1/1/3/7','3/7/7/13','7/7/11/13','3/1/6/7','6/1/11/7','11/1/13/13']}
 });
 const wingMeters=new Set(['cm-app-rose','cm-app-silver','cm-app-violet','cm-dark','cm-mono','cm-pearl','cm-violet']);
 const barMeters=new Set(['cm-amber','cm-app-amber','cm-app-cockpit','cm-app-lime','cm-app-ruby','cm-mint','cm-pitlane','cm-signal']);
 function referenceMeter(theme){
  if(!Object.hasOwn(referenceLayouts,theme))return null;
  return wingMeters.has(theme)?'wing':barMeters.has(theme)?'bar':'arc';
 }
 const cardIds=['clock','vehicle','media'];
 const normalize=id=>Object.hasOwn(specs,id)?id:'original';
 function normalizeCards(value){
  const known=new Set(cardIds);
  const order=[...new Set((Array.isArray(value?.order)?value.order:[]).filter(id=>known.has(id)).concat(cardIds))];
  const sizes=Object.fromEntries(cardIds.map(id=>[id,value?.sizes?.[id]==='compact'?'compact':'standard']));
  return {order,sizes};
 }
 const canEdit=({unsafe=false,active=false,speed=null}={})=>!unsafe&&!(Number.isFinite(speed)&&speed>=1)&&(!active||(Number.isFinite(speed)&&speed>=0&&speed<1));
 if(typeof module!=='undefined'&&module.exports){module.exports={KEY,specs,normalize,canEdit,normalizeCards,referenceLayouts,referenceMeter};return}
 const doc=root.document;
 function init(){
  const body=doc.body,stage=doc.querySelector('#cockpit > .auto-stage');
  if(!stage||body.dataset.runtime!=='autohome'||stage.dataset.proHomeReady)return;
  const settings=doc.querySelector('#driveLauncherPanel .config-inside');
  if(!settings||!stage.querySelector('.precision-home-clock'))return;
  stage.dataset.proHomeReady='true';
  const t=(ar,en)=>doc.documentElement.lang.startsWith('ar')?ar:en;
  const make=(tag,cls,label)=>{const el=doc.createElement(tag);el.className=cls;if(label)el.textContent=label;return el};
  const btn=(label,cls='')=>{const b=make('button',cls,label);b.type='button';return b};

  const clockKey='3al-tabloh:autohome:clock-display:v1',clockHost=stage.querySelector('.precision-home-clock');
  const time=clockHost.querySelector('#time'),date=clockHost.querySelector('#today');
  const clockModes=['original','digital','large','analog','compact'];
  let clockPrefs={mode:'original',format:'original',date:true};
  try{
   const p=JSON.parse(root.localStorage.getItem(clockKey)||'null');
   if(p)clockPrefs={mode:clockModes.includes(p.mode)?p.mode:'original',format:['12','24'].includes(p.format)?p.format:'original',date:p.date!==false};
  }catch{}
  const dial=make('span','pro-home-analog');
  dial.setAttribute('aria-hidden','true');dial.hidden=true;
  for(let i=0;i<12;i++){const tick=make('i','pro-home-tick');tick.style.setProperty('--pro-angle',i*30+'deg');dial.append(tick)}
  const hour=make('span','pro-home-hand is-hour'),minute=make('span','pro-home-hand is-minute');
  const second=make('span','pro-home-hand is-second');second.hidden=true;dial.append(hour,minute,second);clockHost.append(dial);
  const timeModes=new Map(['12','24'].map(format=>[format,new Intl.DateTimeFormat(doc.documentElement.lang,{hour:'2-digit',minute:'2-digit',hour12:format==='12'})]));
  const proFormatters=new Map();
  const secondaryClock=make('small','pro-home-secondary-clock');secondaryClock.hidden=true;secondaryClock.dir='auto';clockHost.append(secondaryClock);
  function proTime(p,now,utc=false){
   const locale=p.digits==='arabic'?'ar-EG-u-nu-arab':doc.documentElement.lang+'-u-nu-latn';
   const key=[locale,p.clockFormat,p.seconds,utc].join(':');
   if(!proFormatters.has(key))proFormatters.set(key,new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',...(p.seconds?{second:'2-digit'}:{}),hour12:p.clockFormat==='12',...(utc?{timeZone:'UTC'}:{})}));
   return proFormatters.get(key).format(now);
  }
  let secondsTimer=0;
  function paintTime({epoch=Date.now(),originalText}={}){
   const now=new Date(epoch),p=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const baseClock=clockPrefs;
   const clockPrefsEffective=p?{mode:['analog','luxury','retro'].includes(p.clock)?'analog':p.clock==='large'?'large':p.clock==='minimal'?'compact':'digital',format:p.clockFormat,date:p.date}:baseClock;
   if(clockPrefsEffective.mode==='original')delete clockHost.dataset.proClock;else clockHost.dataset.proClock=clockPrefsEffective.mode;
   const dualReference=body.dataset.proHomeLayout==='carmate';
   dial.hidden=!dualReference&&clockPrefsEffective.mode!=='analog';
   time.classList.toggle('pro-home-clock-sr',!dualReference&&!dial.hidden);
   date.hidden=!clockPrefsEffective.date;
   if(p)time.textContent=proTime(p,now);
   else if(clockPrefsEffective.format!=='original')time.textContent=timeModes.get(clockPrefsEffective.format).format(now);
   else if(originalText)time.textContent=originalText;
   secondaryClock.hidden=p?.clock!=='dual';
   if(!secondaryClock.hidden)secondaryClock.textContent='UTC '+proTime(p,now,true);
   else secondaryClock.textContent='';
   clockHost.toggleAttribute('data-pro-clock-seconds',p?.seconds===true);
   second.hidden=dial.hidden||!p?.seconds;
   if(!dial.hidden){hour.style.setProperty('--pro-angle',(now.getHours()%12*30+now.getMinutes()/2)+'deg');minute.style.setProperty('--pro-angle',now.getMinutes()*6+'deg');if(!second.hidden)second.style.setProperty('--pro-angle',now.getSeconds()*6+'deg')}
   root.clearTimeout(secondsTimer);secondsTimer=0;
   if(p?.seconds&&!doc.hidden&&clockHost.getClientRects().length)secondsTimer=root.setTimeout(()=>paintTime(),1000-Date.now()%1000+15);
  }
  let lastTick={epoch:Date.now(),originalText:time.textContent};
  root.addEventListener('tabloh-cockpit-clock',e=>{lastTick=e.detail;paintTime(lastTick)});
  paintTime();
  doc.addEventListener('visibilitychange',()=>{root.clearTimeout(secondsTimer);secondsTimer=0;if(!doc.hidden)paintTime()});
  root.addEventListener('pagehide',()=>root.clearTimeout(secondsTimer));
  const miniKey='3al-tabloh:autohome:pro-mini-map:v1';
  let mini=false;try{mini=root.localStorage.getItem(miniKey)==='yes'}catch{}
  const arrangementKey=KEY+':cards';
  let savedCards={};try{const p=JSON.parse(root.localStorage.getItem(arrangementKey)||'null');if(p&&typeof p==='object')savedCards=p}catch{}
  let cardDraft=null,frame=0;
  let saved='original',draft=null,navActive=false,tripActive=false,kmh=null,at=0;
  try{saved=normalize(root.localStorage.getItem(KEY));}catch{}
  function safe(){return canEdit({unsafe:doc.hidden||body.dataset.drivingSafety==='active',active:navActive||tripActive,speed:Date.now()-at<=5000?kmh:null})}
  const entry=btn(t('تصميم الشاشة الرئيسية','Home layout'),'pro-home-entry');
  settings.prepend(entry);

  const touchLock=btn(t('قفل اللمس داخل AutoHome','Lock AutoHome touch'),'pro-home-entry');
  touchLock.dataset.touchLock='true';
  const lockDialog=make('dialog','pro-home-touch-lock');
  const lockHeading=make('h2','',t('اللمس متوقف داخل AutoHome','AutoHome touch is locked'));
  lockHeading.id='proHomeTouchLockHeading';lockDialog.setAttribute('aria-labelledby',lockHeading.id);
  const lockNote=make('p','',t('ده قفل للّمس هنا بس. شاشة الجهاز مش مقفولة.','This blocks touches here only. Your Android device is not locked.'));
  const unlock=btn(t('فتح اللمس','Unlock touch'));
  unlock.autofocus=true;lockDialog.append(lockHeading,lockNote,unlock);doc.body.append(lockDialog);
  settings.prepend(touchLock);
  touchLock.onclick=()=>{if(safe()&&!navActive&&!tripActive&&!lockDialog.open)lockDialog.showModal()};
  unlock.onclick=()=>lockDialog.close();

  const panel=make('dialog','pro-home-dialog precision-action-dialog');
  const heading=make('h2','',t('تصميم الشاشة الرئيسية','Home layout'));heading.id='proHomeHeading';panel.setAttribute('aria-labelledby',heading.id);

  const clockSettings=make('fieldset','pro-home-clock-settings');
  clockSettings.append(make('legend','',t('الساعة والتاريخ','Clock and date')));
  function clockOption(caption,choices,key){
   const label=make('label','',caption),select=make('select','');select.setAttribute('aria-label',caption);
   for(const [id,ar,en] of choices){const option=make('option','',t(ar,en));option.value=id;select.append(option)}
   select.value=String(clockPrefs[key]);label.append(select);clockSettings.append(label);
   select.onchange=()=>{
    if(!safe()){select.value=String(clockPrefs[key]);return}
    const value=key==='date'?select.value==='true':select.value;
    const next={...clockPrefs,[key]:value};
    try{root.localStorage.setItem(clockKey,JSON.stringify(next))}catch{select.value=String(clockPrefs[key]);return}
    if(root.TablohAppearanceRuntime?.current('autohome')){if(!root.TablohAppearanceRuntime.deactivate('autohome'))return;doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'autohome'}}));}clockPrefs=next;paintTime(lastTick);
   };
  }
  clockOption(t('شكل الساعة','Clock face'),[['original','الحالية','Original'],['digital','رقمية','Digital'],['large','رقمية كبيرة','Large digital'],['analog','عقارب','Analog'],['compact','مصغرة','Compact']],'mode');
  clockOption(t('نظام الوقت','Time format'),[['original','إعدادك الحالي','Current setting'],['12','١٢ ساعة','12-hour'],['24','٢٤ ساعة','24-hour']],'format');
  clockOption(t('التاريخ','Date'),[['true','إظهار','Show'],['false','إخفاء','Hide']],'date');
  const miniLabel=make('label','pro-home-mini-opt',t('إظهار كارت الخريطة في اللوحة الذكية وشبكة CarMate','Show map in Smart and CarMate dashboards'));
  const miniToggle=make('input','','');miniToggle.type='checkbox';miniToggle.checked=mini;miniToggle.setAttribute('aria-label',miniLabel.textContent);miniLabel.prepend(miniToggle);
  miniToggle.onchange=()=>{
   if(!safe()){miniToggle.checked=mini;return}
   try{root.localStorage.setItem(miniKey,miniToggle.checked?'yes':'no')}catch{miniToggle.checked=mini;return}
   mini=miniToggle.checked;apply(draft||saved);
  };
  const row=make('header','cockpit-dialog-heading');row.append(heading);
  const close=btn(t('إغلاق','Close'),'precision-action-close');row.append(close);panel.append(row);close.onclick=()=>panel.close();
  const options=make('div','pro-home-options');panel.append(options,clockSettings,miniLabel);doc.body.append(panel);
  const toolbar=make('aside','pro-home-preview-bar');toolbar.setAttribute('aria-label',t('معاينة التصميم','Layout preview'));toolbar.hidden=true;
  const badge=make('strong','','');badge.setAttribute('role','status');
  const save=btn(t('اعتماد','Apply'));const cancel=btn(t('رجوع','Cancel'));
  const customize=btn(t('ترتيب الكروت','Arrange cards'));customize.hidden=true;
  toolbar.append(badge,save,cancel,customize);body.append(toolbar);
  const cardDialog=make('dialog','pro-home-dialog precision-action-dialog');
  const cardHeading=make('h2','','');cardHeading.id='proHomeCardsTitle';cardHeading.textContent=t('ترتيب الكروت','Arrange cards');cardDialog.setAttribute('aria-labelledby',cardHeading.id);
  const cardBack=btn(t('عرض المعاينة','View preview'));
  const defaults=btn(t('استعادة ترتيب النمط','Reset card order'));
  const cardBox=make('div','pro-home-card-editor');cardDialog.append(cardHeading,cardBox,defaults,cardBack);body.append(cardDialog);
  const cards={clock:clockHost,vehicle:stage.querySelector('.auto-vehicle'),media:stage.querySelector('.auto-media')};
  // This face only displays the existing verified speed event; it never starts GPS or OBD.
  const vehicleSpeed=make('section','pro-home-reference-speed');
  vehicleSpeed.hidden=true;vehicleSpeed.setAttribute('aria-label',t('السرعة ومصدرها','Speed and source'));
  const referenceValue=make('strong','','—'),referenceUnit=make('small','',t('كم/س','km/h')),referenceSource=make('small','',t('مفيش قراءة حديثة','No recent reading'));
  vehicleSpeed.append(referenceValue,referenceUnit,referenceSource);cards.vehicle?.prepend(vehicleSpeed);
  const referenceNumber=new Intl.NumberFormat(doc.documentElement.lang||'ar');
  let speedExpiry=0;
  function paintReferenceSpeed(reading=null){
   root.clearTimeout(speedExpiry);speedExpiry=0;
   const live=body.dataset.proHomeLayout==='carmate'&&!doc.hidden&&reading&&
    ['gps','obd'].includes(reading.source)&&Number.isFinite(reading.kmh)&&reading.kmh>=0&&reading.kmh<=360;
   referenceValue.textContent=live?referenceNumber.format(Math.round(reading.kmh)):'—';
   referenceSource.textContent=live?reading.source.toUpperCase():t('مفيش قراءة حديثة','No recent reading');
   if(live)speedExpiry=root.setTimeout(paintReferenceSpeed,2600);
  }
  root.addEventListener('tabloh-speed',e=>paintReferenceSpeed(e.detail));
  root.addEventListener('tabloh-active-vehicle',()=>paintReferenceSpeed());
  root.addEventListener('pagehide',()=>paintReferenceSpeed());
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)paintReferenceSpeed()});
  const cardNames={clock:t('الساعة','Clock'),vehicle:t('المركبة','Vehicle'),media:t('الوسائط','Media')};
  const customizable=id=>['smart','classic'].includes(id);
  function putCards(id){
   const tuning=customizable(id)?normalizeCards(draft===id&&cardDraft?cardDraft:savedCards[id]):null;
   for(const el of Object.values(cards)){el.style.removeProperty('--p4-target-area');delete el.dataset.proHomeCardSize}
   if(tuning){
    const areas=cardIds.map(key=>root.getComputedStyle(cards[key]).getPropertyValue('--p4-area').trim());
    const reordered=tuning.order.some((key,index)=>key!==cardIds[index]);
    tuning.order.forEach((key,index)=>{const el=cards[key];if(reordered&&areas[index])el.style.setProperty('--p4-target-area',areas[index]);el.dataset.proHomeCardSize=tuning.sizes[key]});
   }
  }
  function redrawCards(){
   if(!cardDraft)return;
   cardBox.replaceChildren();
   for(const [index,key] of cardDraft.order.entries()){
    const row=make('div','pro-home-card-row');
    row.append(make('strong','',cardNames[key]));
    for(const [direction,name] of [[-1,t('تقديم','Move earlier')],[1,t('تأخير','Move later')]]){
     const option=btn(name);option.disabled=!Number.isInteger(index+direction)||index+direction<0||index+direction>=cardDraft.order.length;
     option.setAttribute('aria-label',name+': '+cardNames[key]);option.dataset.move=key+':'+direction;
     option.onclick=()=>{
      if(!safe()||!cardDraft)return;
      const target=index+direction;[cardDraft.order[index],cardDraft.order[target]]=[cardDraft.order[target],cardDraft.order[index]];
      putCards(draft);redrawCards();(cardBox.querySelector('[data-move="'+key+':'+direction+'"]:not(:disabled)')||cardBox.querySelector('[data-move="'+key+':'+(-direction)+'"]:not(:disabled)'))?.focus();
     };row.append(option);
    }
    const size=make('select','','');size.setAttribute('aria-label',t('حجم ','Size: ')+cardNames[key]);
    for(const [id,title] of [['standard',t('قياسي','Standard')],['compact',t('صغير','Compact')]]){const option=make('option','',title);option.value=id;size.append(option)}
    size.value=cardDraft.sizes[key];size.onchange=()=>{if(safe()&&cardDraft){cardDraft.sizes[key]=size.value;putCards(draft)}};row.append(size);cardBox.append(row);
   }
  }
  customize.onclick=()=>{if(safe()&&customizable(draft)&&cardDraft){redrawCards();cardDialog.showModal()}};
  cardBack.onclick=()=>cardDialog.close();
  defaults.onclick=()=>{if(safe()&&customizable(draft)){cardDraft=normalizeCards();putCards(draft);redrawCards()}};

  const launch=btn(t('كل التطبيقات','All apps'),'pro-home-open-apps');launch.hidden=true;
  launch.onclick=()=>doc.querySelector('.precision-sidebar [data-auto-action="apps"]')?.click();
  const launcherIntro=make('section','pro-home-launcher-intro auto-surface');launcherIntro.hidden=true;
  launcherIntro.append(make('strong','',t('التطبيقات','Apps')),make('p','',t('افتح تطبيقات جهازك أو ثبّت مفضلاتك للوصول السريع.','Open installed apps, or pin your favorites for quicker access.')));stage.append(launcherIntro);
  stage.append(launch);
  const mapButton=btn('','pro-home-open-map');mapButton.hidden=true;
  const mapLabel=t('عرض الخريطة','Open map');
  const mapTitle=make('span','pro-home-map-title',t('الخريطة','Map'));
  const mapArt=make('span','pro-home-map-art');mapArt.setAttribute('aria-hidden','true');
  const mapStatus=make('span','pro-home-map-status',t('معاينة الخريطة متوقفة','Map preview is off'));
  mapButton.setAttribute('aria-label',mapLabel);
  const mapCta=make('span','pro-home-map-cta',mapLabel);
  const mapIcon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  mapIcon.setAttribute('viewBox','0 0 24 24');mapIcon.setAttribute('aria-hidden','true');
  const mapOutline=doc.createElementNS(mapIcon.namespaceURI,'path');
  mapOutline.setAttribute('d','M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16');
  mapIcon.append(mapOutline);mapCta.prepend(mapIcon);
  mapButton.append(mapTitle,mapArt,mapStatus,mapCta);
  mapButton.onclick=()=>{
   doc.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:mapButton}}));
   // Opening the card never grants access. Let the existing decline handler
   // close its consent-only view and restore focus to this exact trigger.
   const consent=doc.querySelector('#navigationPanel[open].tabloh-map-consent-only .tabloh-search-consent:not([hidden])');
   const decline=consent?.querySelector(':scope > button:last-of-type');
   if(!decline)return;
   consent.onkeydown=event=>{
    if(event.key!=='Escape'||!consent.closest('#navigationPanel[open].tabloh-map-consent-only'))return;
    event.preventDefault();event.stopPropagation();decline.click();
   };
   decline.focus({preventScroll:true});
  };
  stage.append(mapButton);
  const referenceCards=new Map();
  for(const [name,label] of [['weather',t('الطقس','Weather')],['prayer',t('الصلاة','Prayer times')]]){
   const card=make('article','pro-home-reference-card auto-surface');card.dataset.referenceCard=name;
   card.setAttribute('aria-label',label);card.hidden=true;stage.append(card);
   referenceCards.set(name,{card,mounted:false,cleanup:null});
  }
  function referenceWidgets(id){
   for(const [kind,x] of referenceCards){
    const duplicate=!!stage.querySelector('.autohome-card-replacement[data-card="'+kind+'"]');
    x.card.hidden=id!=='carmate'||duplicate;
    if(x.card.hidden){
     if(x.mounted){x.cleanup?.();x.card.replaceChildren();x.mounted=false;x.cleanup=null}
     continue;
    }
    if(x.mounted)continue;
    const factory=root.TablohAutoHomeCards?.[kind];if(typeof factory!=='function')continue;
    try{x.cleanup=factory(x.card,kind==='weather'?{passive:true}:{locationOnly:true});x.mounted=true}
    catch{x.card.replaceChildren(make('small','',t('غير متاح حاليًا','Currently unavailable')))}
   }
  }
  doc.addEventListener('tabloh-autohome-card-layout-changed',()=>referenceWidgets(body.dataset.proHomeLayout));
  const status=make('p','pro-home-feedback');status.setAttribute('role','status');settings.prepend(status);
  function paintReferenceGrid(id){
   const appearance=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const theme=appearance?.theme;
   const layout=id==='carmate'&&Object.hasOwn(referenceLayouts,theme)?referenceLayouts[theme]:null;
   stage.toggleAttribute('data-cm-grid',!!layout);
   stage.toggleAttribute('data-cm-paper',!!layout&&appearance.background==='none'&&appearance.performance!=='performance');
   const meter=layout?referenceMeter(theme):null;
   if(meter)vehicleSpeed.dataset.referenceMeter=meter;
   else delete vehicleSpeed.dataset.referenceMeter;
   for(const [i,slot] of referenceSlots.entries())for(const mode of ['wide','tall']){
    const key='--cm-'+slot+'-'+mode;
    if(layout)stage.style.setProperty(key,layout[mode][i]);
    else stage.style.removeProperty(key);
   }
  }
  function apply(id){
   paintReferenceGrid(id);
   if(id==='original')delete body.dataset.proHomeLayout;else body.dataset.proHomeLayout=id;
   if((id==='smart'||id==='carmate')&&mini)body.dataset.proHomeMiniMap='true';else delete body.dataset.proHomeMiniMap;
   customize.hidden=!customizable(id)||draft===null;
   putCards(id);
   launch.hidden=launcherIntro.hidden=id!=='apps';
   mapButton.hidden=id!=='classic'&&id!=='smart'&&(id!=='carmate'||mini);
   doc.dispatchEvent(new CustomEvent('tabloh-pro-home-layout-changed',{detail:{layout:id}}));
   const isReference=id==='carmate';if(vehicleSpeed.hidden===isReference){vehicleSpeed.hidden=!isReference;paintReferenceSpeed()}
   referenceWidgets(id);paintTime(lastTick);
  }
  const activeLayout=()=>root.TablohAppearanceRuntime?.current('autohome')?.appearance.layout||saved;
  root.TablohProHomeAppearance=Object.freeze({canEdit:safe});
  doc.addEventListener('tabloh-p7-appearance-changed',e=>{if(e.detail?.surface==='autohome'&&safe()){apply(activeLayout());paintTime(lastTick)}});
  function cancelPreview(){if(cardDialog.open)cardDialog.close();draft=null;cardDraft=null;toolbar.hidden=true;apply(activeLayout())}
  toolbar.id='tablohProHomePreview';cancel.dataset.proHomeCancel='true';
  function show(){
   options.replaceChildren();
   for(const [id,labels] of Object.entries(specs)){
    const b=btn('','pro-home-option');b.dataset.homeLayout=id;b.setAttribute('aria-pressed',String(id===saved));
    b.append(make('strong','',t(labels[0],labels[1])),make('small','',t(labels[2],labels[3])));
    if(id===saved)b.append(make('small','pro-home-current',t('المستخدم حاليًا','Current layout')));
    b.onclick=()=>{
     if(!safe())return;
     draft=id;cardDraft=customizable(id)?normalizeCards(savedCards[id]):null;panel.close();const parent=settings.closest('details');if(parent?.open)parent.open=false;
     apply(id);badge.textContent=t('معاينة: ','Preview: ')+t(labels[0],labels[1]);toolbar.hidden=false;cancel.focus();
    };options.append(b)
   }
   panel.showModal()
  }
  entry.onclick=()=>{if(safe())show()};
  save.onclick=()=>{
   if(!safe()||draft===null)return;
   try{if(cardDraft){const next={...savedCards,[draft]:cardDraft};root.localStorage.setItem(arrangementKey,JSON.stringify(next));savedCards=next}root.localStorage.setItem(KEY,draft)}catch{badge.textContent=t('تعذّر حفظ التصميم','Could not save this layout');return}
   if(root.TablohAppearanceRuntime?.current('autohome')){if(!root.TablohAppearanceRuntime.deactivate('autohome'))return;doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'autohome'}}));}saved=draft;draft=null;cardDraft=null;toolbar.hidden=true;apply(saved);
  };
  cancel.onclick=cancelPreview;
  root.addEventListener('resize',()=>{if(!frame)frame=root.requestAnimationFrame(()=>{frame=0;putCards(draft||activeLayout())})});
  doc.addEventListener('keydown',e=>{if(draft!==null&&!cardDialog.open&&e.key==='Escape'){e.preventDefault();cancelPreview()}});
  let previousLocked=null;
  function guard(){
   const locked=!safe();if(locked!==previousLocked){entry.disabled=locked;
   status.textContent=locked?t('غيّر التصميم بعد التوقف.','Customize when parked.'):'';previousLocked=locked}
   touchLock.disabled=locked||navActive||tripActive;
   if(touchLock.disabled&&lockDialog.open)lockDialog.close();
   if(locked){if(panel.open)panel.close();if(draft!==null)cancelPreview()}
  }
  root.addEventListener('tabloh-speed-reading',e=>{
   const r=e.detail,now=Date.now();
   if(!['gps','obd'].includes(r?.source)||!Number.isFinite(r.timestamp)||r.timestamp>now||r.timestamp<at)return;
   kmh=Number.isFinite(r.kmh)&&r.kmh>=0&&r.kmh<=360?r.kmh:null;at=r.timestamp;guard();
  });
  root.addEventListener('tabloh-drive-navigation-summary',e=>{navActive=e.detail?.guiding===true||['guidance','guiding','waiting','rerouting'].includes(e.detail?.phase);guard()});
  doc.addEventListener('visibilitychange',guard);
  root.addEventListener('pagehide',()=>{if(draft!==null)cancelPreview()});
  root.addEventListener('tabloh-trip-summary',e=>{const phase=e.detail?.phase||e.detail?.state||e.detail?.status;tripActive=e.detail?.active===true||['running','recording','paused'].includes(phase);guard()});
  new MutationObserver(guard).observe(body,{attributes:true,attributeFilter:['data-driving-safety']});
  apply(activeLayout());guard();
 }
 doc.addEventListener('tabloh-cockpit-ready',init);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window==='undefined'?globalThis:window);
