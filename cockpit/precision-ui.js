/* Reference geometry layer; no native lifecycle or sensor implementation changes. */
(function(){'use strict';
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(()=>{
 const body=document.body;if(!body.classList.contains('sovereign-ui'))return;
 body.classList.add('precision-ui');
 const en=document.documentElement.lang==='en',say=(ar,enText)=>en?enText:ar,mode=body.dataset.runtime;
 const main=document.getElementById('cockpit'),bar=document.querySelector('.auto-status'),cluster=document.getElementById('autoCluster');
 const runtimeTitle=bar.querySelector('strong');
 runtimeTitle.textContent=mode==='autohome'?(window.TablohAutoHomePrefs?.title()||'AutoHome'):'DRIVE MODE';
 if(!bar.querySelector('.tabloh-runtime-brand')){
  const brand=document.createElement('a');brand.className='tabloh-runtime-brand';brand.href='../index.html#/home';
  brand.setAttribute('aria-label',say('ع التابلوه','3al-Tabloh'));
  const mark=document.createElement('img');mark.src='../assets/logo-horizontal.png';mark.alt=say('ع التابلوه','3al-Tabloh');
  mark.width=112;mark.height=36;mark.decoding='async';brand.append(mark);runtimeTitle.before(brand);
 }
 const dial=cluster.querySelector('.dial');
 if(dial){
  // Only the graduated bezel is decorative. The controller retains the live speed nodes.
  const road=document.createElement('div');
  road.className='precision-dial-road';
  road.setAttribute('aria-hidden','true');
  dial.prepend(road);
  const scale=dial.querySelector('.auto-scale');
  if(scale){
   const ticks=Array.from({length:51},(_,i)=>{
    const major=i%5===0;
    return '<path d="M50 5v'+(major?5:2)+'" transform="rotate('+(-125+i*5)+' 50 50)" stroke-width="'+(major ? .65 : .32)+'"/>';
   }).join('');
   scale.innerHTML='<defs><linearGradient id="bezelArc"><stop stop-color="#ebcf98"/><stop offset=".2" stop-color="#28e2ff"/><stop offset=".72" stop-color="#28e2ff"/><stop offset="1" stop-color="#ba9869"/></linearGradient></defs><path d="M13.1 75.8A45 45 0 1 1 86.9 75.8" fill="none" stroke="url(#bezelArc)" stroke-width="2.5" opacity=".23"/><path d="M13.1 75.8A45 45 0 1 1 86.9 75.8" fill="none" stroke="url(#bezelArc)" stroke-width="1.3"/><path d="M12.6 76.1A45.7 45.7 0 0 1 49 4.3" fill="none" stroke="#97f6ff" stroke-width=".3"/><g stroke="currentColor">'+ticks+'</g>';
  }
  const slot=document.createElement('div');
  slot.className='precision-dial-slot';
  dial.replaceWith(slot);
  slot.append(dial);
 }
 const nav=document.querySelector('.auto-nav');nav.querySelector('.nav-compass').classList.add('precision-nav-art');
 const preview=nav.querySelector('.nav-compass');preview.dataset.preview=say('معاينة','Preview');preview.setAttribute('role',mode==='drive'?'group':'button');preview.setAttribute('aria-label',mode==='drive'?say('كارت الخريطة','Map card'):say('فتح الخريطة الكبيرة','Open expanded map'));if(mode!=='drive'){preview.tabIndex=0;preview.addEventListener('click',()=>{if(preview.dataset.liveMap==='true'){preview.dispatchEvent(new Event('tabloh-expand-live-map'));return}const panel=document.getElementById('navigationPanel');if(panel?.querySelector('.tabloh-map'))document.dispatchEvent(new Event('tabloh-open-navigation-map'));else nav.querySelector('[data-auto-action=navigation]')?.click()});preview.addEventListener('keydown',event=>{if(event.target===preview&&(event.key==='Enter'||event.key===' ')){event.preventDefault();preview.click()}})}
 if(mode==='drive'){
  preview.tabIndex=0;
  const expandFromCard=event=>{
   if(event.target.closest?.('button,a,input,select,.drive-next-turn-dismiss,.cockpit-v4-map'))return;
   const r=preview.getBoundingClientRect();
   const fraction=event.type==='click'&&r.width>0&&r.height>0&&event.detail!==0
     ?{x:Math.min(1,Math.max(0,(event.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(event.clientY-r.top)/r.height))}:null;
   document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:preview,cardFraction:fraction}}));
  };
  preview.addEventListener('click',expandFromCard);
  preview.addEventListener('keydown',event=>{if(event.target===preview&&(event.key==='Enter'||event.key===' ')){event.preventDefault();expandFromCard(event)}});
 }
 const destination=nav.querySelector('[data-auto-action="navigation"]');
 if(destination){
  const mapLabel=say('فتح الخريطة الكبيرة','Open expanded map');
  destination.dataset.navExpandMap='true';destination.setAttribute('aria-label',mapLabel);destination.title=mapLabel;
  const oldGlyph=destination.querySelector('svg');
  const mapGlyph=document.createElementNS('http://www.w3.org/2000/svg','svg');
  mapGlyph.setAttribute('viewBox','0 0 24 24');mapGlyph.setAttribute('fill','none');
  mapGlyph.setAttribute('stroke','currentColor');mapGlyph.setAttribute('stroke-width','1.8');
  mapGlyph.setAttribute('stroke-linecap','round');mapGlyph.setAttribute('stroke-linejoin','round');
  mapGlyph.setAttribute('aria-hidden','true');
  const corners=document.createElementNS('http://www.w3.org/2000/svg','path');
  corners.setAttribute('d','M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');mapGlyph.append(corners);
  if(oldGlyph)oldGlyph.replaceWith(mapGlyph);else destination.prepend(mapGlyph);
  destination.addEventListener('click',event=>{
   event.stopPropagation();
   if(preview.dataset.liveMap==='true'){preview.dispatchEvent(new CustomEvent('tabloh-expand-live-map',{detail:{trigger:destination}}));return}
   document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:destination}}));
  });
 }
 const tools=document.createElement('div');
 tools.className='navigation-tools';
 for(const [id,label,shape] of [
  ['navDestination',say('بحث','Search'),'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>'],
  ['navMode',say('إعدادات الملاحة','Navigation settings'),'<path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>']
 ]){
  const key=document.createElement('button');key.type='button';key.setAttribute('aria-label',label);key.title=label;
  key.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">'+shape+'</svg>';
  if(id==='navDestination')key.dataset.chooseDestination='true';else key.dataset.navSettings='true';
  key.onclick=()=>{
   if(id==='navMode'){document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings',{detail:{trigger:key}}));return}
   document.dispatchEvent(new CustomEvent('tabloh-open-destination-search',{detail:{trigger:key}}));
  };
  tools.append(key);
 }
 nav.append(tools);
 tools.prepend(destination);
 if(mode==='drive'){
  const eye=document.createElement('button');eye.type='button';eye.dataset.navLiveToggle='true';
  const glyph='<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>';
  function appearance(on){
   const label=on?say('إخفاء الخريطة الحية','Hide live map'):say('إظهار الخريطة الحية','Show live map');
   eye.title=label;eye.setAttribute('aria-label',label);eye.setAttribute('aria-pressed',String(on));
   eye.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">'+glyph+(on?'':'<path d="M4 3l16 18"/>')+'</svg>';
  }
  appearance(false);tools.append(eye);
  document.addEventListener('tabloh-drive-live-card-state',event=>appearance(event.detail===true));
  eye.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();document.dispatchEvent(new CustomEvent('tabloh-drive-live-card-toggle',{detail:{trigger:eye}}));});
 }
 const pointer=nav.querySelector('.nav-compass svg');
 pointer.innerHTML='<path d="M12 2 2 22l10-5 10 5Z" fill="#e3bf80" stroke="#ffedcc" stroke-width=".7"/><path d="m12 2 0 15 10 5Z" fill="#a37b4d" stroke="none"/><path d="m12 2-.7 14.9.7.4Z" fill="#fff3d5" stroke="none"/>';
 nav.querySelector('h2').textContent=say('اختر وجهتك','Choose your destination');
 nav.querySelector('p').textContent=say('عاين الطريق قبل بدء التوجيه','Preview the route before starting guidance');
 const media=document.querySelector('.auto-media'),transport=media.querySelector('.auto-transport'),player=document.getElementById('mediaPlayer');
 const track=document.getElementById('autoTrack'),detail=document.getElementById('autoPlayback');
 if(track&&detail){const metadata=document.createElement('div');metadata.className='precision-media-metadata';track.before(metadata);metadata.append(track,detail);detail.setAttribute('role','status')}
 // Static album artwork, independent of playback state and audio samples.
 media.querySelector('.media-art svg').innerHTML='<g fill="none" stroke-linecap="round" stroke-width="1.6"><path stroke="#49d8ed" d="M3 10v4m3-8v12m3-9v6m3-12v18"/><path stroke="#a59cf5" d="M15 7v10m3-8v6m3-4v2"/></g>';
 const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='100';seek.value='0';seek.disabled=true;seek.className='precision-seek';seek.setAttribute('aria-label',say('موضع تشغيل الوسائط','Media playback position'));media.insertBefore(seek,transport);
 player.removeAttribute('controls');
 const update=()=>{if(seek.dataset.external==='true')return;const valid=Number.isFinite(player.duration)&&player.duration>0;seek.disabled=!valid;seek.value=valid?String(player.currentTime/player.duration*100):'0';const button=transport.querySelector('[data-auto-action="play"]');button.setAttribute('aria-pressed',String(!player.paused));button.setAttribute('aria-label',player.paused?say('تشغيل','Play'):say('إيقاف مؤقت','Pause'));const path=button.querySelector('path');if(path)path.setAttribute('d',player.paused?'m9 5 11 7-11 7Z':'M8 5v14M16 5v14')};['timeupdate','loadedmetadata','emptied','play','pause'].forEach(e=>player.addEventListener(e,update));seek.addEventListener('input',()=>{if(seek.dataset.external==='true')return;if(Number.isFinite(player.duration)&&player.duration>0)player.currentTime=+seek.value/100*player.duration});update();

 // A single-file local playback controller: unsupported playlist buttons remain disabled.
 // External Android MediaSession sources are a separate native bridge, never simulated.
 const sourceButton=transport.querySelector('[data-auto-action="media"]');
 if(sourceButton){
  sourceButton.classList.add('precision-media-source');
  sourceButton.title=say('اختيار المصدر','Choose media source');
  media.append(sourceButton);
 }
 const playButton=transport.querySelector('[data-auto-action="play"]');
 const mediaControl=(name,ar,eng,path)=>{
  const button=document.createElement('button');button.type='button';
  button.className='precision-media-'+name;button.disabled=true;
  button.title=button.setAttribute('aria-label',say(ar,eng))||say(ar,eng);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('d',path);svg.append(line);
  button.append(svg);return button;
 };
 const shuffle=mediaControl('shuffle','عشوائي','Shuffle','M4 6h3c5 0 5 12 10 12h3m-4-4 4 4-4 4M4 18h3c2 0 3-2 4-4m2-4c1-2 2-4 4-4h3m-4-4 4 4-4 4');
 const previous=mediaControl('previous','السابق','Previous','M6 5v14m12-14L8 12l10 7Z');
 const next=mediaControl('next','التالي','Next','M18 5v14M6 5l10 7-10 7Z');
 const repeat=mediaControl('repeat','تكرار','Repeat','M4 8V6a2 2 0 0 1 2-2h12l-3-3m3 3-3 3M20 16v2a2 2 0 0 1-2 2H6l3 3m-3-3 3-3');
 transport.replaceChildren(shuffle,previous,playButton,next,repeat);
 if(mode==='drive'){
  const volume=document.createElement('div');volume.className='portrait-media-volume';
  const level=document.createElement('span');level.setAttribute('role','status');level.textContent=say('الصوت','Volume');
  const keys=[];
  for(const [step,glyph,ar,english] of [[-1,'−','خفض الصوت','Lower volume'],[1,'+','رفع الصوت','Raise volume']]){
   const b=document.createElement('button');b.type='button';b.textContent=glyph;b.setAttribute('aria-label',say(ar,english));keys.push(b);
   b.onclick=async()=>{
    const api=window.TablohDriveNative?.plugin('TablohDrive');
    keys.forEach(key=>key.disabled=true);
    try{
     if(window.Capacitor?.isNativePlatform?.()){
      if(!api?.adjustMediaVolume)throw Error('volume-unavailable');
      const result=await api.adjustMediaVolume({step});if(!result.available)throw Error('volume-unavailable');
      level.textContent=Math.round(100*result.level/result.max)+'%';
     }else{
      player.volume=Math.min(1,Math.max(0,player.volume+step*.1));
      level.textContent=Math.round(player.volume*100)+'%';
     }
    }catch{level.textContent=say('الصوت غير متاح','Volume unavailable')}
    finally{keys.forEach(key=>key.disabled=false)}
   };
  }
  volume.append(keys[0],level,keys[1]);media.append(volume);
 }
 const refreshMedia=()=>{
  const ready=!!player.getAttribute('src');
  repeat.disabled=!ready;
  repeat.setAttribute('aria-pressed',String(ready&&player.loop));
  playButton?.classList.toggle('media-ready',ready);
 };
 repeat.addEventListener('click',()=>{player.loop=!player.loop;refreshMedia()});
 document.getElementById('mediaLocalFile')?.addEventListener('change',refreshMedia);
 player.addEventListener('emptied',refreshMedia);player.addEventListener('loadedmetadata',refreshMedia);refreshMedia();

 const vehicle=document.querySelector('.auto-vehicle');
 const car=vehicle.querySelector(':scope > svg')||vehicle.querySelector('.vehicle-fallback svg');
 if(car){car.setAttribute('viewBox','0 0 64 40');
 car.innerHTML='<defs><linearGradient id="bodywork" x2="0" y2="1"><stop stop-color="#b3edff"/><stop offset=".22" stop-color="#1781ac"/><stop offset=".52" stop-color="#082b42"/><stop offset=".8" stop-color="#12618a"/><stop offset="1" stop-color="#03121e"/></linearGradient></defs><path d="m5 20 5-4 6-10q15-6 32 0l6 10 5 4 1 13-4 3h-6l-1-3H15l-1 3H7l-4-3Z" fill="url(#bodywork)" stroke="#62b5d1" stroke-width=".8"/><path d="m14 15 5-8q13-4 26 0l5 8Z" fill="#051825" stroke="#408da6" stroke-width=".7"/><path d="m7 20 12 2-3 2-9-1m50-3-12 2 3 2 9-1" fill="#8ceaff" stroke="none"/><path d="m22 28 20 0-2 3H24Z" fill="#041019" stroke="none"/>';} 
 const garage=vehicle.querySelector('[data-auto-action="vehicle"]');
 const settingsPanel=document.getElementById('driveLauncherPanel');
 const settingsTarget=document.querySelector('.auto-dock [data-auto-action="design"]');
 if(settingsTarget){settingsTarget.dataset.autoAction='settings';settingsTarget.setAttribute('aria-label',(mode==='drive'?say('إعدادات Drive Mode','Drive Mode settings'):say('إعدادات AutoHome','AutoHome settings')));settingsTarget.title=settingsTarget.getAttribute('aria-label')}

 garage.classList.add('vehicle-open');garage.title=say('فتح الجراج','Open Garage');
 const trip=document.createElement('button');trip.type='button';trip.className='precision-trip';trip.textContent=say('الرحلة','Trip');trip.onclick=()=>{const panel=document.getElementById('tripTrackingPanel');if(panel){main.querySelectorAll(':scope > details[open]').forEach(p=>p.open=false);panel.open=true;panel.querySelector('button:not([disabled])')?.focus({preventScroll:true})}else location.assign('../trips/index.html')};document.querySelector('.auto-stage').append(trip);
 if(mode==='autohome'){
  const drive=document.createElement('a');
  drive.className='precision-drive-entry';drive.href='index.html?mode=drive';
  const driveLabel=say('وضع القيادة','Drive Mode');
  drive.setAttribute('aria-label',driveLabel);drive.title=driveLabel;
  drive.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M4 9h5l1.6 1.6M20 9h-5l-1.6 1.6M11 14l-1 6m3-6 1 6"/></svg>';
  const driveText=document.createElement('span');driveText.textContent=driveLabel;drive.append(driveText);
  bar.prepend(drive);
  const glass=document.createElement('section');glass.className='precision-home-clock';glass.append(document.getElementById('time'),document.getElementById('today'));document.querySelector('.auto-stage').append(glass);
  const side=document.createElement('nav');side.className='precision-sidebar';side.setAttribute('aria-label',say('تنقل AutoHome','AutoHome navigation'));
  for(const action of ['launcher','navigation','media','phone','apps','settings']){const original=document.querySelector('.auto-dock [data-auto-action="'+action+'"]')||document.querySelector('.auto-home-actions [data-auto-action="'+action+'"]');if(original){const b=original.cloneNode(true);side.append(b)}}
  main.append(side);
  const welcome=document.querySelector('.auto-home-welcome');if(welcome)welcome.hidden=true;
 }
 // Small HOME selector: it does not change the Android default launcher role.
 function makeDialog(name,heading){
  const dialog=document.createElement('dialog');dialog.className='precision-action-dialog';dialog.id=name;
  const header=document.createElement('header');header.className='cockpit-dialog-heading';dialog.append(header);
  const title=document.createElement('h2');title.id=name+'Title';title.textContent=heading;dialog.setAttribute('aria-labelledby',title.id);header.append(title);
  const close=document.createElement('button');close.type='button';close.className='precision-action-close';
  close.textContent=say('إغلاق','Close');close.addEventListener('click',()=>dialog.close());header.append(close);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  document.body.append(dialog);return dialog;
 }
 if(mode==='drive'){
  const home=makeDialog('precisionHomeChoice',say('الانتقال إلى','Go to'));
  const choice=(label,detail,url)=>{
   const button=document.createElement('button');button.type='button';button.className='precision-choice';
   const name=document.createElement('strong');name.textContent=label;
   const sub=document.createElement('small');sub.textContent=detail;button.append(name,sub);
   button.addEventListener('click',()=>{home.close();location.assign(url)});home.append(button);
  };
  choice(say('الرئيسية — عَ التابلوه','3al-Tabloh — Home'),say('العودة إلى التطبيق العادي','Return to the main app'),'../index.html#/home');
  choice('AutoHome',say('فتح واجهة اللانشر دون تغيير HOME الافتراضي','Open launcher without changing Android HOME'),'index.html?mode=autohome');
  main.addEventListener('click',event=>{
   const b=event.target.closest('[data-auto-action="launcher"]');if(!b)return;
   event.preventDefault();event.stopImmediatePropagation();home.showModal();
  },true);
 }
 if(mode==='autohome'){
  const prefs=window.TablohAutoHomePrefs;
  if(prefs){
   const settings=makeDialog('precisionAutoHomeSettings',say('تخصيص AutoHome','Personalize AutoHome'));
   const field=document.createElement('label');field.textContent=say('اسم اللانشر','Launcher title');settings.append(field);
   const select=document.createElement('select');select.className='precision-pref-select';
   for(const [value,label] of [['AutoHome','AutoHome'],['3al-Tabloh','3al-Tabloh'],['عَ التابلوه','عَ التابلوه'],['auto',say('تلقائي حسب اللغة','Follow language')],['custom',say('اسم مخصص','Custom title')]]){
    const opt=document.createElement('option');opt.value=value;opt.textContent=label;select.append(opt);
   }
   settings.append(select);
   const custom=document.createElement('input');custom.type='text';custom.maxLength=28;
   custom.className='precision-pref-custom';custom.setAttribute('aria-label',say('اسمك المخصص','Custom launcher title'));settings.append(custom);
   const systemLabel=document.createElement('label');systemLabel.className='precision-pref-toggle';
   const showBars=document.createElement('input');showBars.type='checkbox';
   systemLabel.append(showBars,document.createTextNode(say(' إظهار أشرطة Android دائمًا',' Always show Android system bars')));
   settings.append(systemLabel);
   const save=document.createElement('button');save.type='button';save.className='precision-pref-save';save.textContent=say('حفظ','Save');settings.append(save);
   const openPrefs=()=>{
    const p=prefs.read();select.value=p.title||'AutoHome';custom.value=p.custom||'';
    custom.hidden=select.value!=='custom';showBars.checked=p.showAndroidBars===true;settings.showModal();
   };
   select.addEventListener('change',()=>{custom.hidden=select.value!=='custom'});
   save.addEventListener('click',()=>{
    prefs.write({title:select.value,custom:custom.value.trim().slice(0,28),showAndroidBars:showBars.checked});
    bar.querySelector('strong').textContent=prefs.title();settings.close();
   });
   const homeSettings=document.getElementById('driveLauncherPanel');
   const customize=document.createElement('button');customize.type='button';customize.className='precision-pref-open';
   customize.textContent=say('اسم AutoHome ووضع الشاشة','AutoHome title and screen mode');
   customize.addEventListener('click',()=>{openPrefs()});
   homeSettings?.querySelector('.config-inside')?.prepend(customize);
   const sidebarHome=document.querySelector('.precision-sidebar [data-auto-action="launcher"]');
   // HOME on the launcher returns to its stage; don't open Android HOME settings.
   main.addEventListener('click',event=>{
    const btn=event.target.closest('.precision-sidebar [data-auto-action="launcher"]');
    if(!btn)return;event.preventDefault();event.stopImmediatePropagation();
    main.querySelectorAll(':scope > details[open]').forEach(panel=>{panel.open=false});
   },true);
  }
 }
 document.dispatchEvent(new Event('tabloh-cockpit-ready'));
})));
})();

