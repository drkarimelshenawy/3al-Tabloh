/* AutoHome-only standby. No wake lock, external requests or new permissions. */
(function(root){'use strict';
 const themes=['signature','mono','night','split','orbit'], key='3al-tabloh:autohome:standby:v1';
 function preferences(value){
  const p=value&&typeof value==='object'?value:{};
  return {theme:themes.includes(p.theme)?p.theme:'signature',doubleTap:p.doubleTap!==false,
   format:p.format==='12'?'12':'24',date:p.date===true,music:p.music===true,battery:p.battery===true,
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
  const tapExit=addBtn('','standby-tap-zone');tapExit.setAttribute('aria-label',say('العودة إلى AutoHome','Return to AutoHome'));tapExit.autofocus=true;standby.append(tapExit);
  const extra=node('div','standby-widgets');face.append(extra);
  const date=node('span','standby-date'),music=node('span','standby-track'),power=node('span','standby-battery');extra.append(date,music,power);
  doc.body.append(standby);
  const digital=node('span','standby-time');digital.dir='ltr';
  const meridiem=node('small','standby-period');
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
   digital.textContent=time;meridiem.textContent=period;meridiem.hidden=!period||prefs.theme==='signature';
   splitH.textContent=h;splitM.textContent=m;
   const a=angles(now.getHours(),now.getMinutes());hour.style.setProperty('--angle',a.hour+'deg');minute.style.setProperty('--angle',a.minute+'deg');
   orbit.style.setProperty('--arc',now.getMinutes()*6+'deg');date.textContent=dateFmt.format(now);
   refreshWidgets();timer=root.setTimeout(tick,60000-now.getTime()%60000+25);
  }
  function open(){
   tap=null;down=null;
   if(!safe()||standby.open||doc.querySelector('dialog[open], #cockpit > details[open]'))return;
   standby.dataset.theme=prefs.theme;
   face.style.setProperty('--standby-dim',String((prefs.theme==='night'?0.76:1)*prefs.dim/100));
   const nodes={signature:[analog],mono:[digital,meridiem],night:[digital,meridiem],split:[split,meridiem],orbit:[orbit,digital,meridiem]};
   view.replaceChildren(...nodes[prefs.theme]);standby.showModal();captureBattery();tick();
  }
  function syncSafety(){
   start.disabled=!safe();
   if(!safe()){if(standby.open)standby.close();doc.querySelector('.standby-settings[open]')?.close()}
  }
  start.onclick=open;tapExit.onclick=()=>standby.close();
  standby.addEventListener('close',()=>{root.clearTimeout(timer);timer=0});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){root.clearTimeout(timer);timer=0;tap=null;down=null}else{syncSafety();tick()}});
  root.addEventListener('pagehide',()=>{root.clearTimeout(timer);timer=0;if(standby.open)standby.close()});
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
  stage.addEventListener('pointerdown',e=>{
   if(!prefs.doubleTap||e.target!==stage||!e.isPrimary||e.button!==0){down=null;tap=null;return}
   down=point(e);
  });
  stage.addEventListener('pointercancel',()=>{down=null;tap=null});
  stage.addEventListener('scroll',()=>{down=null;tap=null},{passive:true});
  stage.addEventListener('pointerup',e=>{
   const p=point(e);
   if(!down||e.target!==stage||!e.isPrimary||p.at-down.at>250||Math.hypot(p.x-down.x,p.y-down.y)>12){down=null;tap=null;return}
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
   ['orbit',say('Orbit • حلقة الدقائق','Orbit • elapsed-minute ring')]
  ]);
  const format=select(say('نظام الساعة الرقمية','Digital time format'),[['24',say('٢٤ ساعة','24-hour')],['12',say('١٢ ساعة','12-hour')]]);
  const dim=node('input');dim.type='range';dim.min='35';dim.max='100';dim.step='5';setting(form,say('سطوع عناصر الشاشة','Clock and widget brightness'),dim);
  const toggle=(parent,label)=>{const box=node('input');box.type='checkbox';return setting(parent,label,box)};
  const double=toggle(form,say('الضغط مرتين على الخلفية الفارغة','Double-tap the empty background'));
  const showDate=toggle(fieldset,say('اليوم والتاريخ','Day and date')),showMusic=toggle(fieldset,say('الأغنية أثناء التشغيل','Now playing')),
   showBattery=toggle(fieldset,say('بطارية الجهاز عند توافرها','Device battery when available'));
  const save=addBtn(say('حفظ','Save'),'precision-pref-save');save.type='submit';form.append(fieldset,save);settings.append(form);doc.body.append(settings);
  configure.onclick=()=>{
   if(!safe()||settings.open)return;
   theme.value=prefs.theme;format.value=prefs.format;dim.value=String(prefs.dim);double.checked=prefs.doubleTap;
   showDate.checked=prefs.date;showMusic.checked=prefs.music;showBattery.checked=prefs.battery;settings.showModal();
  };
  form.onsubmit=e=>{
   e.preventDefault();if(!safe()){settings.close();return}
   prefs=preferences({theme:theme.value,format:format.value,dim:Number(dim.value),doubleTap:double.checked,date:showDate.checked,music:showMusic.checked,battery:showBattery.checked});
   try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{}
   tap=null;down=null;settings.close();
  };
 });
})(globalThis);
