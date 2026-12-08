/* AutoHome-only standby. Screen awake only while showing; locking is optional. */
(function(root){'use strict';
 const themes=['signature','mono','night','split','orbit','instrument','led'], sizes=['small','medium','large'], key='3al-tabloh:autohome:standby:v1';
 function preferences(value){
  const p=value&&typeof value==='object'?value:{};
  return {theme:themes.includes(p.theme)?p.theme:'signature',doubleTap:p.doubleTap!==false,
   format:p.format==='12'?'12':'24',size:sizes.includes(p.size)?p.size:'medium',date:p.date===true,music:p.music===true,battery:p.battery===true,
   dim:Number.isInteger(p.dim)?Math.max(35,Math.min(100,p.dim)):85};
 }
 function angles(hour,minute){return {hour:(hour%12)*30+minute/2,minute:minute*6}}
 function isDouble(first,second){return !!first&&second.at>=first.at&&second.at-first.at<=330&&Math.hypot(first.x-second.x,first.y-second.y)<=28}
 const blocksRoute=phase=>['guidance','waiting','rerouting'].includes(phase);
 if(typeof module==='object'&&module.exports)module.exports={preferences,angles,isDouble,blocksRoute};
 if(!root.document)return;
 const doc=root.document;
 doc.addEventListener('tabloh-cockpit-ready',()=>{
  if(doc.body.dataset.runtime!=='autohome')return;
  const bar=doc.querySelector('.runtime-bar.auto-status'),stage=doc.querySelector('#cockpit .auto-stage'),panel=doc.getElementById('driveLauncherPanel');
  if(!bar||!stage||!panel)return;
  const en=doc.documentElement.lang==='en',say=(ar,english)=>en?english:ar,lang=en?'en-GB':'ar-EG';
  let prefs=preferences(),timer=0,down=null,tap=null,speedUntil=0,route='',battery=null,batteryPending=false;
  try{prefs=preferences(JSON.parse(root.localStorage.getItem(key)||'null'))}catch{}
  const node=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
  const addBtn=(label,cls)=>{const b=node('button',cls,label);b.type='button';return b};
  const safe=()=>doc.body.dataset.drivingSafety!=='active'&&!blocksRoute(route)&&Date.now()>=speedUntil;
  const start=addBtn('','standby-open');
  start.setAttribute('aria-label',say('فتح شاشة الاستعداد','Open standby'));start.title=start.getAttribute('aria-label');
  start.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 15.1A8.3 8.3 0 0 1 8.9 4 8.3 8.3 0 1 0 20 15.1Z" stroke-linejoin="round"/></svg>';
  bar.append(start);
  const standby=node('dialog','tabloh-standby');standby.setAttribute('aria-label',say('شاشة الاستعداد','Standby'));
  const face=node('section','standby-face'),view=node('div','standby-watch');face.append(view);standby.append(face);
  const android=()=>root.Capacitor?.isNativePlatform?.()&&root.Capacitor?.getPlatform?.()==='android';
  const bridge=()=>android()&&(root.TablohDriveNative?.plugin('TablohDrive')||root.Capacitor?.Plugins?.TablohDrive);
  const tapExit=addBtn('','standby-tap-zone');tapExit.setAttribute('aria-label',say('العودة إلى AutoHome','Return to AutoHome'));tapExit.autofocus=true;standby.append(tapExit);
  const lock=addBtn('','standby-lock');lock.setAttribute('aria-label',say('إطفاء وقفل الشاشة','Turn off and lock screen'));lock.title=lock.getAttribute('aria-label');
  lock.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9M6.3 6.5a8 8 0 1 0 11.4 0"/></svg>';
  lock.hidden=!android();
  const feedback=node('p','standby-feedback');feedback.setAttribute('role','status');feedback.hidden=true;
  standby.append(lock,feedback);
  const extra=node('div','standby-widgets');face.append(extra);
  const date=node('span','standby-date'),music=node('span','standby-track'),power=node('span','standby-battery');extra.append(date,music,power);
  doc.body.append(standby);
  const digital=node('span','standby-time');digital.dir='ltr';
  const meridiem=node('small','standby-period');
  const analogReadout=node('span','standby-analog-readout');analogReadout.dir='auto';
  const split=node('div','standby-split'),splitH=node('span'),splitM=node('span');split.dir='ltr';split.append(splitH,splitM);
  const analog=node('div','standby-analog');analog.setAttribute('aria-hidden','true');
  for(let i=0;i<60;i++){const line=node('i',i%5===0?'major':'');line.style.setProperty('--angle',i*6+'deg');analog.append(line)}
  const hour=node('i','hour'),minute=node('i','minute');analog.append(hour,minute,node('i','hub'));
  const orbit=node('div','standby-orbit');orbit.setAttribute('aria-hidden','true');
  const digitalClock=new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const digital12=new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h12'});
  const dateFmt=new Intl.DateTimeFormat(lang,{weekday:'short',day:'numeric',month:'short'});
  const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:0});
  const track=doc.getElementById('autoTrack'),transport=doc.querySelector('.auto-media [data-auto-action="play"]');
  function captureBattery(){
   if(!prefs.battery||battery||batteryPending||typeof root.navigator?.getBattery!=='function')return;
   batteryPending=true;Promise.resolve().then(()=>root.navigator.getBattery()).then(b=>{
    battery=b;b?.addEventListener?.('levelchange',refreshWidgets);refreshWidgets();
   }).catch(()=>{}).finally(()=>{batteryPending=false});
  }
  function refreshWidgets(){
   if(!standby.open)return;
   const song=transport?.getAttribute('aria-pressed')==='true'?(track?.textContent||'').trim():'';
   music.hidden=!prefs.music||!song;if(!music.hidden)music.textContent=song.slice(0,160);
   const level=battery?.level;
   power.hidden=!prefs.battery||!Number.isFinite(level)||level<0||level>1;
   if(!power.hidden)power.textContent=say('البطارية ','Battery ')+percent.format(level);
   date.hidden=!prefs.date;extra.hidden=date.hidden&&music.hidden&&power.hidden;
  }
  function tick(){
   root.clearTimeout(timer);timer=0;if(!standby.open||doc.hidden)return;
   if(!safe()){standby.close();return}
   const now=new Date(),parts=(prefs.format==='12'?digital12:digitalClock).formatToParts(now);
   const part=t=>parts.find(p=>p.type===t)?.value||'';
   const h=part('hour'),m=part('minute'),period=part('dayPeriod'),time=h+':'+m;
   face.setAttribute('aria-label',time+(period?' '+period:''));
   digital.textContent=time;meridiem.textContent=period;meridiem.hidden=!period;
   analogReadout.textContent=time+(period?' '+period:'');
   splitH.textContent=h;splitM.textContent=m;
   const a=angles(now.getHours(),now.getMinutes());hour.style.setProperty('--angle',a.hour+'deg');minute.style.setProperty('--angle',a.minute+'deg');
   orbit.style.setProperty('--arc',now.getMinutes()*6+'deg');date.textContent=dateFmt.format(now);
   refreshWidgets();timer=root.setTimeout(tick,60000-now.getTime()%60000+25);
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
     try{const current=await api.setStandbyScreenOn({enabled:true});if(current?.enabled!==false)return}catch{}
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
   if(!safe()||!standby.open||doc.hidden)return;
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
  const historyKey='tablohAutoHomeStandby';
  let returning=false,leaving=false;
  const historyIsStandby=()=>root.history?.state?.[historyKey]===true;
  function rememberStandby(){
   if(historyIsStandby())return;
   try{root.history.pushState({...root.history.state,[historyKey]:true},'')}catch{}
  }
  function returnToAutoHome(){
   if(leaving||returning||!historyIsStandby())return;
   returning=true;
   try{root.history.back()}catch{returning=false}
  }
  root.addEventListener('popstate',()=>{
   returning=false;
   if(!historyIsStandby()){if(standby.open)standby.close();return}
   if(!standby.open){open();if(!standby.open)returnToAutoHome()}
  });
  root.addEventListener('pageshow',()=>{leaving=false;returning=false});
  function open(){
   tap=null;down=null;
   if(!safe()||returning||standby.open||doc.querySelector('dialog[open], #cockpit > details[open]'))return;
   standby.dataset.theme=prefs.theme;standby.dataset.size=prefs.size;tell('');
   face.style.setProperty('--standby-dim',String((prefs.theme==='night'?0.76:1)*prefs.dim/100));
   const nodes={signature:[analog,analogReadout],mono:[digital,meridiem],night:[digital,meridiem],split:[split,meridiem],orbit:[orbit,digital,meridiem],instrument:[analog,analogReadout],led:[digital,meridiem]};
   view.replaceChildren(...nodes[prefs.theme]);standby.showModal();doc.dispatchEvent(new CustomEvent('tabloh-standby-visibility',{detail:{open:true}}));rememberStandby();awake(!doc.hidden);captureBattery();tick();
  }
  function syncSafety(){
   start.disabled=!safe();
   if(!safe()){if(standby.open)standby.close();doc.querySelector('.standby-settings[open]')?.close()}
  }
  start.onclick=open;tapExit.onclick=()=>standby.close();
  standby.addEventListener('close',()=>{doc.dispatchEvent(new CustomEvent('tabloh-standby-visibility',{detail:{open:false}}));root.clearTimeout(timer);timer=0;awake(false);returnToAutoHome()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){awake(false);root.clearTimeout(timer);timer=0;tap=null;down=null}else{syncSafety();if(standby.open&&safe())awake(true);tick()}});
  root.addEventListener('pagehide',()=>{leaving=true;awake(false);root.clearTimeout(timer);timer=0;if(standby.open)standby.close()});
  root.addEventListener('tabloh-drive-navigation-summary',e=>{route=e.detail?.phase||'';syncSafety()});
  let speedTimer=0;
  root.addEventListener('tabloh-speed',e=>{
   const speed=e.detail?.kmh;if(!Number.isFinite(speed)||speed<0)return;
   speedUntil=speed>2?Date.now()+15000:0;root.clearTimeout(speedTimer);
   if(speedUntil)speedTimer=root.setTimeout(syncSafety,15050);
   syncSafety();
  });
  const safety=new MutationObserver(syncSafety);safety.observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  const media=new MutationObserver(refreshWidgets);
  if(track)media.observe(track,{subtree:true,characterData:true,childList:true});
  if(transport)media.observe(transport,{attributes:true,attributeFilter:['aria-pressed']});
  syncSafety();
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
  const theme=select(say('شكل الساعة','Clock theme'),[
   ['signature',say('Signature • عقارب شامبين','Signature • champagne dial')],['mono',say('Mono • أرقام كبيرة','Mono • large digits')],
   ['night',say('Night • ساعة منخفضة خافتة','Night • low, dim clock')],['split',say('Split • لوحتان','Split • split-flap tiles')],
   ['orbit',say('Orbit • حلقة الدقائق','Orbit • elapsed-minute ring')],
   ['instrument',say('Instrument • عداد مضيء','Instrument • illuminated dial')],['led',say('LED • أرقام كهرمانية','LED • amber digits')]
  ]);
  const size=select(say('حجم الساعة','Clock size'),[['small',say('صغير','Small')],['medium',say('متوسط','Medium')],['large',say('كبير','Large')]]);
  const format=select(say('نظام عرض الوقت','Time format'),[['24',say('٢٤ ساعة','24-hour')],['12',say('١٢ ساعة','12-hour')]]);
  const dim=node('input');dim.type='range';dim.min='35';dim.max='100';dim.step='5';setting(form,say('سطوع عناصر الشاشة','Clock and widget brightness'),dim);
  const toggle=(parent,label)=>{const box=node('input');box.type='checkbox';return setting(parent,label,box)};
  const double=toggle(form,say('الضغط مرتين على الخلفية الفارغة','Double-tap the empty background'));
  const showDate=toggle(fieldset,say('اليوم والتاريخ','Day and date')),showMusic=toggle(fieldset,say('الأغنية أثناء التشغيل','Now playing')),
   showBattery=toggle(fieldset,say('بطارية الجهاز عند توافرها','Device battery when available'));
  const save=addBtn(say('حفظ','Save'),'precision-pref-save');save.type='submit';form.append(fieldset,save);settings.append(form);doc.body.append(settings);
  configure.onclick=()=>{
   if(!safe()||settings.open)return;
   theme.value=prefs.theme;size.value=prefs.size;format.value=prefs.format;dim.value=String(prefs.dim);double.checked=prefs.doubleTap;
   showDate.checked=prefs.date;showMusic.checked=prefs.music;showBattery.checked=prefs.battery;settings.showModal();
  };
  form.onsubmit=e=>{
   e.preventDefault();if(!safe()){settings.close();return}
   prefs=preferences({theme:theme.value,size:size.value,format:format.value,dim:Number(dim.value),doubleTap:double.checked,date:showDate.checked,music:showMusic.checked,battery:showBattery.checked});
   try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{}
   tap=null;down=null;settings.close();
  };
 });
})(globalThis);
