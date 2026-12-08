(function (root) {
'use strict';
const d = root.document;
if (!d) return;
const key = mode => '3al-tabloh:cockpit:guide:v1:' + mode;
const doneInPage = new Set();
let offer, initialized = false;
root.TablohCockpitGuide = {ownsFirstRun:true};
const paths = {
 cards:'M3 4h8v8H3zM14 4h7v4h-7zM14 11h7v9h-7zM3 15h8v5H3z',
 prayer:'M3 20h18M6 20v-7h12v7M8 13a4 4 0 0 1 8 0M12 5v4M5 10h1M18 10h1',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 trips:'M5 6h14M5 12h14M5 18h10M2 6h.1M2 12h.1M2 18h.1',
 media:'M9 18V5l12-2v13M9 18a3 2 0 1 1-3-2 3 2 0 0 1 3 2Zm12-2a3 2 0 1 1-3-2 3 2 0 0 1 3 2Z',
 obd:'M5 7h14l3 4-2 6H4l-2-6zm2 4h10M8 14h.1m4 0h.1m4 0h.1',
 home:'M3 11l9-7 9 7m-2-1v10h-5v-6h-4v6H5V10',
 bell:'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4zm5 3h4',
 lock:'M6 11h12v10H6zm3 0V7a3 3 0 0 1 6 0v4m-3 4v2',
 check:'M5 12l4 4 10-10'
};
function init() {
 if (initialized) return;
 const mode = d.body?.dataset.runtime, settings = d.getElementById('driveLauncherPanel');
 if (!['drive','autohome'].includes(mode) || !settings) return;
 initialized = true;
 const ar = d.documentElement.lang !== 'en';
 const t = (a,b) => ar ? a : b;
 const digits = new Intl.NumberFormat(ar ? 'ar-EG' : 'en');
 const nativeAndroid = () => root.Capacitor?.isNativePlatform?.() === true && root.Capacitor?.getPlatform?.()==='android';
 const native = () => nativeAndroid() &&
  (root.TablohDriveNative?.plugin?.('TablohDrive') || root.Capacitor?.Plugins?.TablohDrive);
 const allowed = () => root.TablohManagement?.allowed(mode) !== false;
 let speed = null, phase = '', index = 0, replay = false, opened = false, didOffer = false, busy = false, preferredFocus, holdFocus = false;
 const parked = () => allowed() && d.body.dataset.drivingSafety !== 'active' &&
  !(Number.isFinite(speed) && speed > 2) && !['active','guidance','guiding','navigating','rerouting','recalculating'].includes(phase);
 const safe = () => !d.hidden && parked();
 function el(tag, cls='') {const n = d.createElement(tag); if (cls) n.className = cls; return n;}
 function button(cls, title='') {const n = el('button', cls); n.type = 'button'; n.textContent = title; return n;}
 function icon(name) {
  const ns = 'http://www.w3.org/2000/svg', n = d.createElementNS(ns,'svg'), p = d.createElementNS(ns,'path');
  n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');
  n.setAttribute('fill','none');n.setAttribute('stroke','currentColor');n.setAttribute('stroke-width','1.6');
  n.setAttribute('stroke-linecap','round');n.setAttribute('stroke-linejoin','round');
  p.setAttribute('d',paths[name]);n.append(p);return n;
 }
 function activeButton(selector) {
  return [...d.querySelectorAll(selector)].find(n=>!n.disabled && !n.hidden && !n.closest('[hidden]'));
 }
 function launch(selector) {const n = activeButton(selector);if (!n) return false;n.click();return true;}
 function openPanel(...ids) {
  const p = ids.map(id=>d.getElementById(id)).find(Boolean);
  if (!p) return false;
  p.open = true;
  p.scrollIntoView({block:'nearest'});
  p.querySelector('summary')?.focus({preventScroll:true});
  return p;
 }
 const data = {
  cards:[t('اختار كروت AutoHome','Choose your AutoHome cards'),t('ابدأ بالتوزيع الافتراضي أو بدّل كارت مكان كارت. البديل يحتفظ بنفس المكان والمساحة.','Keep the default layout or replace one card at a time. The replacement stays in the same spot and size.'),[t('الخريطة','Map'),t('الموسيقى','Music'),t('المركبة','Vehicle')],()=>launch('.autohome-card-config')],
  prayer:[t('مواقيت الصلاة على مقاس مدينتك','Prayer times for your city'),t('اختار مدينتك يدويًا من غير إذن موقع. أو استخدم GPS مرة واحدة لو حابب. المكان المحفوظ يكفي للحساب من غير نت.','Choose your city manually without location access, or use GPS once. A saved place lets the app calculate times offline.'),[t('المدينة','City'),t('العصر','Asr'),t('الصلاة القادمة','Next prayer')],()=>root.TablohPrayerLocation?.open() ?? launch('.prayer-choose')],
  map:[t('الخريطة والملاحة','Maps and navigation'),t('الموقع الدقيق يحدد نقطة البداية ويساعد على متابعة الطريق وحفظ الركنة. تقدر تفتح إعدادات الملاحة وتسمع التوجيهات بالعربي.','Precise location sets your starting point and helps follow a route or save a parking spot. Open navigation settings to check Arabic guidance.'),[t('موقعي','My location'),t('الوجهة','Destination'),t('الصوت','Voice')],()=>openPanel('navigationPanel','gpsPanel')],
  trips:[t('المركبة والرحلات','Vehicle and trips'),t('اختار المركبة عشان الرحلة تتسجل في سجلها. اختيار المركبة مش معناه إن التسجيل بدأ.','Choose the vehicle so trips go to the right history. Selecting a vehicle does not start recording.'),[t('المركبة','Vehicle'),t('بدء الرحلة','Start trip')],()=>openPanel('tripTrackingPanel')],
  media:[t('مصدر الموسيقى وأزرار التارة','Music source and steering-wheel buttons'),t('اختار تلقائي أو تطبيق مثبت زي Spotify أو ملفات محلية. الوصول للمشغّلات الخارجية منفصل عن إذن الإشعارات. جرّب أزرار التارة وإنت واقف؛ الدعم حسب الجهاز والمشغّل.','Pick Auto, an installed player such as Spotify, or local files. Access to external players is separate from notification permission. Test steering-wheel buttons while parked; support depends on the device and player.'),[t('تلقائي','Auto'),'Spotify',t('ملفات','Files')],()=>launch('.auto-media .precision-media-source,.auto-dock [data-auto-action="media"]')||openPanel('mediaPanel','localMediaPanel')],
  obd:[t('اتصال محوّل OBD','Connect an OBD adapter'),t('اختار Bluetooth أو Wi‑Fi حسب نوع المحوّل. الإذن المناسب يُطلب عند البحث أو الاتصال، مش لمجرد إنك فتحت الجولة.','Choose Bluetooth or Wi‑Fi for your adapter. Any relevant permission is requested when you scan or connect, not when you open this guide.'),['Bluetooth','Wi‑Fi'],()=>openPanel('obdWifi')],
  lock:[t('زر القفل في شاشة الاستعداد','Standby screen lock'),t('الساعة تشتغل من غير إذن قفل. إذن Android الاختياري يُطلب لما تستخدم زر القفل نفسه، ولو ما فعّلتوش تقدر تخرج من شاشة الساعة بلمسة.','The clock works without lock permission. Android requests that optional access only when you use the lock button. You can still leave the clock with a tap.'),[t('الساعة','Clock'),t('قفل الشاشة','Screen lock')],()=>launch('.standby-config')],
  home:[t('AutoHome كواجهة رئيسية','Make AutoHome your home screen'),t('لو اخترته كواجهة رئيسية، زر Home يفتح AutoHome. ينفع تستخدمه من داخل ع التابلوه من غير تغيير واجهة الجهاز.','If selected as your home screen, the Home button opens AutoHome. You can use it inside 3al-Tabloh without changing the device launcher.'),[t('زر Home','Home button'),'AutoHome'],()=>launch('[data-drive-open]')],
  bell:[t('الإشعارات','Notifications'),t('الإذن يخلّي Android يعرض تنبيهات التطبيق. لو تخطّيته، تقدر تستخدم الوضع وتفعّله لاحقًا.','Allow Android to display app alerts. If you skip, you can still use this mode and enable notifications later.'),[t('تنبيهات التطبيق','App alerts')]],
  check:[t('جاهز تبدأ؟','Ready to go?'),t('تقدر ترجع لكل خطوة من الإعدادات. إعادة الجولة ما بتغيّرش اختياراتك ولا بتشغّل أي صلاحية لوحدها.','Revisit any step from Settings. Replaying the guide does not change preferences or request permissions by itself.'),[t('الإعدادات','Settings'),t('إعادة الجولة','Replay guide')]]
 };
 const entries = mode==='autohome' ? ['cards','prayer','media','lock','home','bell','check'] : ['map','trips','media','obd','bell','check'];
 const dialog = el('dialog','cockpit-guide');
 dialog.id = 'tablohCockpitGuide';
 dialog.setAttribute('aria-labelledby','tablohCockpitGuideTitle');
 dialog.setAttribute('aria-describedby','tablohCockpitGuideSummary');
 const header = el('header','cockpit-guide-header'), count = el('span','cockpit-guide-count');
 const heading = el('h2','cockpit-guide-title');heading.id='tablohCockpitGuideTitle';heading.tabIndex=-1;
 const skipAll = button('cockpit-guide-skip-all',t('تخطّي الإعداد كله','Skip setup'));
 header.append(count,skipAll);
 const body = el('div','cockpit-guide-content'), visual = el('div','cockpit-guide-visual');
 visual.setAttribute('aria-hidden','true');
 const copy = el('div','cockpit-guide-copy'), summary = el('p');
 summary.id='tablohCockpitGuideSummary';
 const action = button('cockpit-guide-action');
 const status = el('p','cockpit-guide-status');status.setAttribute('role','status');
 copy.append(heading,summary,action,status);body.append(visual,copy);
 const footer = el('footer','cockpit-guide-footer');
 const previous = button('cockpit-guide-previous',t('رجوع','Back'));
 const skip = button('cockpit-guide-skip',t('تخطّي الخطوة','Skip step'));
 const next = button('cockpit-guide-next');
 footer.append(previous,skip,next);
 dialog.append(header,body,footer);
 const replayButton = button('cockpit-guide-replay',t('إعادة الجولة الإرشادية','Replay setup guide'));
 (settings.querySelector('.config-inside')||settings).append(replayButton);
 d.body.append(dialog);
 const prefsViewed = () => {try{return root.localStorage.getItem(key(mode))==='done'}catch{return false}};
 const remember = () => {doneInPage.add(mode);try{root.localStorage.setItem(key(mode),'done')}catch{}};
 const labels = {
 cards:t('تخصيص الكروت','Customize cards'),prayer:t('اختيار المدينة','Choose a city'),
 map:t('فتح إعدادات الملاحة','Open navigation settings'),trips:t('فتح إعدادات الرحلات','Open trip settings'),
 media:t('اختيار مصدر الموسيقى','Choose a music source'),obd:t('فتح إعدادات OBD','Open OBD settings'),
 lock:t('تخصيص شاشة الاستعداد','Customize standby'),home:t('فتح اختيار واجهة Home','Open home-screen choice'),
 bell:t('السماح بالإشعارات','Allow notifications')
 };
 function render() {
  const id=entries[index], item=data[id];
  count.textContent=t(mode==='autohome'?'تهيئة AutoHome':'تهيئة وضع القيادة',mode==='autohome'?'AutoHome setup':'Drive Mode setup')+
   ' · '+ digits.format(index+1)+' / '+digits.format(entries.length);
  heading.textContent=item[0]; summary.textContent=item[1]; status.textContent='';
  const preview = el('div','cockpit-guide-preview');
  preview.dataset.feature=id;
  const mock=el('div','cockpit-guide-mock');
  const mockHead=el('span','cockpit-guide-mock-head');
  mockHead.textContent=(mode==='autohome'?'AutoHome':'Drive Mode');
  const pictogram = el('span','cockpit-guide-icon');pictogram.append(icon(id));
  const chips=el('div','cockpit-guide-chips');item[2].forEach(label=>{const chip=el('span');chip.textContent=label;chips.append(chip);});
  mock.append(mockHead,pictogram,chips);
  preview.append(mock);visual.replaceChildren(preview);
  const platformAction=(id==='bell'||id==='home');
  action.hidden = !labels[id] || (platformAction && (replay || (id==='bell' ? !native()?.requestLauncherNotifications : !native()?.openHomeSettings)));
  action.disabled = busy;
  action.textContent = labels[id] || '';
  previous.disabled = index===0;
  skip.hidden = index===entries.length-1;
  next.textContent = index===entries.length-1 ? t('ابدأ','Start') : t('التالي','Next');
  dialog.dir=ar?'rtl':'ltr';
 }
 function show(asReplay, continuing=false) {
  if(!safe() || dialog.open || d.querySelector('dialog[open]'))return false;
  if(!continuing){index=0;replay=asReplay;preferredFocus=d.activeElement;}
  render();
  try{dialog.showModal();opened=true;heading.focus({preventScroll:true});return true}catch{return false}
 }
 function resetEntry(){replayButton.textContent=t('إعادة الجولة الإرشادية','Replay setup guide');replayButton.onclick=()=>show(true);}
 function resume(){if(!show(replay,true))return false;resetEntry();return true;}
 function finish() {if(!replay)remember();index=0;resetEntry();dialog.close();}
 function move(by) {if(index+by>=entries.length){finish();return;}index=Math.max(0,index+by);render();heading.focus({preventScroll:true});}
 resetEntry();
 skipAll.onclick=finish;
 skip.onclick=next.onclick=()=>move(1);
 previous.onclick=()=>move(-1);
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  if(!holdFocus&&opened&&preferredFocus?.isConnected)preferredFocus.focus({preventScroll:true});
  opened=false;
 });
 action.onclick=async()=>{
  if(!dialog.open||!safe()||busy)return;
  const id=entries[index];
  if(id==='bell'){
   if(replay||!native()?.requestLauncherNotifications)return;
   busy=true;action.disabled=true;
   try{const result=await native().requestLauncherNotifications();
    if(dialog.open&&entries[index]===id)status.textContent=result?.allowed?t('الإشعارات مفعّلة.','Notifications are enabled.'):t('تقدر تكمّل من غير إشعارات.','You can continue without notifications.');
   }catch{if(dialog.open&&entries[index]===id)status.textContent=t('الإذن مش متاح دلوقتي.','Permission is not available right now.');}
   finally{busy=false;action.disabled=false;}
   return;
  }
  if(id==='home'&&replay)return;
  // Let the real control run its own consent/checks. No settings are changed by the guide.
  holdFocus=true;
  dialog.close();
  const result=data[id][3]?.();
  if(!result){
   root.requestAnimationFrame(()=>{holdFocus=false;if(resume())status.textContent=t('الاختيار مش متاح حاليًا. تقدر تكمّل الجولة.','This choice is unavailable here. You can continue the guide.');});
   return;
  }
  replayButton.textContent=t('متابعة الجولة الإرشادية','Continue setup guide');
  replayButton.onclick=resume;
  const restore=()=>root.requestAnimationFrame(()=>{
   holdFocus=false;
   if(!d.querySelector('details[open].runtime-menu:not(#driveLauncherPanel)'))resume();
  });
  const control=d.querySelector('dialog[open]');
  if(control)control.addEventListener('close',restore,{once:true});
  else if(result?.tagName==='DETAILS'){
   const back=()=>{if(result.open)return;result.removeEventListener('toggle',back);restore();};
   result.addEventListener('toggle',back);
  }else holdFocus=false;
 };
 const reconcile=()=>{
  replayButton.disabled=!safe();
  if(!parked()&&dialog.open)dialog.close();
 };
 new MutationObserver(reconcile).observe(d.body,{attributes:true,attributeFilter:['data-driving-safety']});
 root.addEventListener('tabloh-speed',e=>{const value=e.detail?.kmh;if(Number.isFinite(value)||value===null)speed=value;reconcile();});
 root.addEventListener('tabloh-drive-navigation-summary',e=>{phase=e.detail?.active||e.detail?.guiding?'guidance':e.detail?.phase||'';reconcile();});
 root.addEventListener('tabloh-management-change',reconcile);
 d.addEventListener('visibilitychange',reconcile);
 reconcile();
 offer=()=>{
  if(!nativeAndroid()||didOffer||doneInPage.has(mode)||prefsViewed()||!safe()||d.getElementById('tabloh-startup')||d.documentElement.dataset.cockpitIntro==='playing')return;
  // Existing customized installations can replay manually; don't re-onboard after upgrading.
  try {
   const previousSetup=mode==='autohome'?['3al-tabloh:autohome:standby:v1','3al-tabloh:autohome:prayer-place:v1','3al-tabloh:autohome:cards:v1','3al-tabloh:autohome:display:v1','3al-tabloh:autohome:setup:v1']:['3al-tabloh:drive:design:v1'];
   if(previousSetup.some(k=>root.localStorage.getItem(k))){remember();return;}
  }catch{}
  if(show(false))didOffer=true;
 };
}
d.addEventListener('tabloh-cockpit-ready',init,{once:true});
d.addEventListener('tabloh-cockpit-visible',()=>root.requestAnimationFrame(()=>offer?.()));
d.addEventListener('tabloh-startup-complete',()=>root.requestAnimationFrame(()=>offer?.()));
})(globalThis);
