/* Live cockpit appearance preferences. No shared legacy storage and no sensor writes. */
(function(global){
'use strict';
const key='3al-tabloh:cockpit-appearance:v1:';
const themes=Object.freeze({
 drive:[['original','التصميم الحالي','Current design','نفس واجهة القيادة الحالية','Keep the current cockpit'],['night-gt','Night GT','Night GT','كحلي وذهبي مع خريطة داكنة','Ink navy and gold with a dark map'],['day-sport','Day Sport','Day Sport','واجهة نهارية ولمسات برتقالية','High-contrast daylight with orange accents']],
 autohome:[['original','التصميم الحالي','Current design','نفس واجهة اللانشر الحالية','Keep the current launcher'],['lounge','Lounge','Lounge','فحمي وشامبانيا مع ساعة عريضة','Charcoal, champagne, and a wide clock'],['studio','Studio','Studio','رمادي فاتح وشبكة تطبيقات','Light mineral tones and an app grid']]
});
const gauges=Object.freeze([['theme','حسب الثيم','Theme default'],['classic','الأصلي','Original'],['hybrid','رقمي وإبرة','Hybrid'],['digital','رقمي','Digital'],['sport-bar','شريط رياضي','Sport bar'],
 ['pro-classic','كلاسيكي','Classic'],['pro-digital','رقمي واضح','Digital Clear'],['pro-sport','رياضي','Sport'],['pro-minimal','بسيط','Minimal'],
 ['track-sport','Track Sport','Track Sport'],['pit-lane','Pit Lane','Pit Lane'],['apex-gt','Apex GT','Apex GT'],
 ['light-arc','Light Arc','Light Arc'],['road-sport','Road Sport','Road Sport'],['blue-hud','HUD أزرق','Blue HUD'],
 ['titanium','تيتانيوم','Titanium'],['neon-pulse','نيون بالس','Neon Pulse'],['crystal','كريستال','Crystal'],['egyptian-gt','إيجيبت GT','Egyptian GT']]);
const defaults=Object.freeze({'night-gt':'hybrid','day-sport':'digital',original:'classic'});
function normalize(mode,raw){
 const allowed=Object.hasOwn(themes,mode)?themes[mode]:[];
 const theme=allowed.some(([id])=>id===raw?.theme)?raw.theme:'original';
 const gauge=mode==='drive'&&gauges.some(([id])=>id===raw?.gauge)?raw.gauge:'theme';
 return {theme,gauge};
}
function read(store,mode){try{return normalize(mode,JSON.parse(store.getItem(key+mode)||'null'))}catch{return normalize(mode,null)}}
function adaptivePreferences(raw){
 const source=['manual','system','schedule'].includes(raw?.source)?raw.source:'manual';
 const hour=(v,fallback)=>Number.isInteger(v)&&v>=0&&v<=23?v:fallback;
 const day=hour(raw?.day,6),night=hour(raw?.night,18);
 return {source,day:day===night?6:day,night:day===night?18:night};
}
function adaptiveTheme(mode,raw,{hour,dark}={}){
 const p=adaptivePreferences(raw);if(p.source==='manual'||!['drive','autohome'].includes(mode))return null;
 let isDark;
 if(p.source==='system'){if(typeof dark!=='boolean')return null;isDark=dark}
 else{if(!Number.isInteger(hour)||hour<0||hour>23)return null;const daytime=p.day<p.night?hour>=p.day&&hour<p.night:hour>=p.day||hour<p.night;isDark=!daytime}
 return mode==='drive'?(isDark?'night-gt':'day-sport'):(isDark?'lounge':'studio');
}
function adaptiveSafe(speed,now,hidden,safety){
 return !hidden&&!safety&&['gps','obd'].includes(speed?.source)&&Number.isFinite(speed.kmh)&&speed.kmh>=0&&speed.kmh<=2&&Number.isSafeInteger(speed.timestamp)&&speed.timestamp<=now&&now-speed.timestamp<=5000;
}
const effective=(mode,value)=>mode==='drive'?(value.gauge==='theme'?defaults[value.theme]:value.gauge):null;
if(typeof module==='object'&&module.exports)module.exports={normalize,read,effective,key,adaptivePreferences,adaptiveTheme,adaptiveSafe};
const d=global.document;if(!d)return;
let prefs,currentMode,host,saveNotice,dialog,previewPick,previewGauge;
let adaptive=adaptivePreferences(),temporaryTheme=null,latestSpeed=null,adaptiveControls=null;
const adaptiveKey='3al-tabloh:adaptive-appearance:v1:';
const systemDark=global.matchMedia?.('(prefers-color-scheme: dark)');
const allowed=()=>!d.hidden&&d.body.dataset.drivingSafety!=='active';
const t=(ar,en)=>d.documentElement.lang==='en'?en:ar;
function local(){try{return global.localStorage}catch{return null}}
function apply(){
 const R=global.TablohAppearanceRuntime,pro=R?.current(currentMode);
 const theme=pro?R.shell(currentMode,pro.tokens):temporaryTheme||prefs?.theme||'original',gauge=pro&&currentMode==='drive'?R.gauge(pro.appearance):prefs&&effective(currentMode,{...prefs,theme});
 R?.paint(d.body,currentMode,pro);
 const layoutGauge=currentMode==='drive'&&global.TablohCockpitLayout?.getState?.().gauge;
 const resolvedGauge=pro?gauge:layoutGauge&&gauges.some(([id])=>id===layoutGauge)?effective('drive',{theme,gauge:layoutGauge}):gauge;
 const changed=(d.body.dataset.cockpitTheme||'original')!==theme||(d.body.dataset.cockpitGauge||null)!==resolvedGauge;
 if(theme==='original')delete d.body.dataset.cockpitTheme;else d.body.dataset.cockpitTheme=theme;
 if(resolvedGauge)d.body.dataset.cockpitGauge=resolvedGauge;else delete d.body.dataset.cockpitGauge;
 if(changed){
  d.dispatchEvent(new CustomEvent('tabloh-cockpit-theme-changed',{detail:{mode:currentMode,theme,gauge:resolvedGauge}}));
  global.requestAnimationFrame(()=>global.dispatchEvent(new Event('resize')));
 }
}
function sync(){
 const R=global.TablohAppearanceRuntime,active=R?.current(currentMode);
 host?.querySelectorAll('button[data-cockpit-choice]').forEach(b=>b.setAttribute('aria-pressed',String(active?b.dataset.cockpitChoice==='gauge'&&(active.appearance.gauge==='theme'?'theme':R.gauge(active.appearance))===b.value:prefs[b.dataset.cockpitChoice]===b.value)));
 adaptiveControls?.sync();
}
function commit(type,value){
 if(!allowed())return false;
 const R=global.TablohAppearanceRuntime;
 if(currentMode==='drive'&&type==='gauge'&&R?.current('drive')){
  if(!R.changeDriveGauge(value)){saveNotice.textContent=t('تعذّر حفظ العداد؛ حاول بعد التوقف.','Unable to save gauge; try when parked.');return false}
  d.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'drive'}}));
  apply();sync();saveNotice.textContent='';return true;
 }
 if(global.TablohAppearanceRuntime?.current(currentMode)){
  const safe=currentMode==='drive'?global.TablohCockpitLayout?.canEdit?.():global.TablohProHomeAppearance?.canEdit?.();
  if(safe!==true||!global.TablohAppearanceRuntime.deactivate(currentMode))return false;
  d.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:currentMode}}));
 }
 // The existing appearance picker can intentionally supersede an editor override
 // only while it is safe to change the Drive layout.
 if(currentMode==='drive'&&type==='gauge'&&global.TablohCockpitLayout?.getState?.().gauge){
  if(!global.TablohCockpitLayout.update({gauge:null})){
   saveNotice.textContent=t('غيّر العداد والعربية واقفة.','Change the speedometer while stopped.');
   return false;
  }
 }
 if(type==='theme'){adaptive=adaptivePreferences({...adaptive,source:'manual'});temporaryTheme=null;try{local()?.setItem(adaptiveKey+currentMode,JSON.stringify(adaptive))}catch{}}
 prefs=normalize(currentMode,{...prefs,[type]:value});
 let saved=false;try{const store=local();if(store){store.setItem(key+currentMode,JSON.stringify(prefs));saved=true}}catch{}
 apply();sync();
 saveNotice.textContent=saved?'':t('اتطبّق الاختيار، لكن ما اتحفظش على الجهاز.','Applied, but could not save on this device.');
 return true;
}

function node(tag,cls,label){
 const e=d.createElement(tag);if(cls)e.className=cls;if(label)e.textContent=label;return e;
}
function button(cls,label,fn){
 const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;
}
function dismissPreview(){if(dialog?.open)dialog.close()}
function closePreview(){
 const origin=previewPick?.trigger;
 previewPick=null;previewGauge?.destroy?.();previewGauge=null;
 dialog.querySelector('.cockpit-preview-art').replaceChildren();
 if(origin?.isConnected&&origin.getClientRects().length)origin.focus({preventScroll:true});
}
function ensureDialog(){
 if(dialog)return dialog;
 dialog=node('dialog','cockpit-appearance-preview');dialog.id='cockpitAppearancePreview';dialog.setAttribute('aria-labelledby','cockpit-appearance-preview-title');
 const header=node('header','cockpit-preview-head'),title=node('h2','');title.id='cockpit-appearance-preview-title';
 const badge=node('small','cockpit-preview-kicker',t('معاينة المظهر','Appearance preview'));
 const titleBox=node('div');titleBox.append(badge,title);
 const close=button('cockpit-preview-cross','×',dismissPreview);close.setAttribute('aria-label',t('إغلاق المعاينة','Close preview'));
 header.append(titleBox,close);
 const art=node('div','cockpit-preview-art'),sample=node('div','cockpit-preview-samples'),footer=node('footer','cockpit-preview-footer');
 sample.setAttribute('role','group');sample.setAttribute('aria-label',t('سرعة تجريبية','Sample speed'));
 const cancel=button('cockpit-preview-cancel',t('إلغاء','Cancel'),dismissPreview);
 const accept=button('cockpit-preview-save',t('تطبيق','Apply'),()=>{
  if(!previewPick||!allowed())return;
  if(commit(previewPick.type,previewPick.value))dismissPreview();
 });
 footer.append(cancel,accept);dialog.append(header,art,sample,footer);d.body.append(dialog);
 dialog.addEventListener('close',()=>{if(!dialog.open)closePreview()});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>=b.right||e.clientY<b.top||e.clientY>=b.bottom)dismissPreview()}});
 const safety=new MutationObserver(()=>{if(d.body.dataset.drivingSafety==='active')dismissPreview()});
 safety.observe(d.body,{attributes:true,attributeFilter:['data-driving-safety']});
 d.addEventListener('visibilitychange',()=>{if(d.hidden)dismissPreview()});
 return dialog;
}
function oldGauge(art,kind){
 const frame=node('div','cockpit-preview-old-gauge');frame.dataset.demoGauge=kind;
 const digital=node('strong'),unit=node('small','', 'km/h'),bar=node('span','cockpit-preview-old-bar');
 const ring=node('span','cockpit-preview-old-needle');ring.setAttribute('aria-hidden','true');
 frame.append(ring,digital,unit,bar);art.append(frame);
 return {setSpeed(v){digital.textContent=String(v);const fraction=Math.min(v,240)/240;ring.style.rotate=(-136+272*fraction)+'deg';bar.style.setProperty('--preview-fill',(fraction*100)+'%')},destroy(){frame.remove()}};
}
function previewChoice(value,appearance){
 const R=global.TablohAppearanceRuntime,p=R?.current('drive')?.appearance;
 if(p){
  const useActive=value==null;
  if(useActive)value=p.gauge;
  if(value==='theme'&&p.layout==='hybrid'&&global.TablohSignatureDials?.designs.includes(p.theme))return p.theme;
  return useActive||value==='theme'?R.gauge({...p,gauge:value}):value;
 }
 return effective('drive',normalize('drive',{...appearance,gauge:value??appearance.gauge}));
}
function preview(type,value,label,trigger){
 if(!allowed()){saveNotice.textContent=t('غيّر المظهر والعربية واقفة.','Change appearance when parked.');return}
 ensureDialog();const art=dialog.querySelector('.cockpit-preview-art'),sample=dialog.querySelector('.cockpit-preview-samples');
 dialog.querySelector('h2').textContent=label;
 previewPick={type,value,trigger};previewGauge?.destroy?.();previewGauge=null;art.replaceChildren();sample.replaceChildren();
 art.dataset.previewType=type;sample.hidden=type!=='gauge';
 if(type==='theme'){
  if(!global.TablohThemePreview?.render){
   previewPick=null;saveNotice.textContent=t('المعاينة غير متاحة دلوقتي.','Preview is unavailable.');return;
  }
  global.TablohThemePreview.render(art,{mode:currentMode,theme:value});
 }else{
  const demo=previewChoice(value,prefs);
  const stage=node('div','cockpit-preview-gauge-stage');art.append(stage);
  previewGauge=global.TablohApprovedSpeedometers?.mount(demo,stage)||oldGauge(stage,demo);
  const selectSample=(speed)=>{
   previewGauge?.setSpeed(speed);
   sample.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.value)===speed)));
  };
  sample.append(node('small','',t('سرعة تجريبية (كم/س)','Sample speed (km/h)')));
  for(const speed of [0,80,120,205]){
   const b=button('cockpit-preview-speed',String(speed),()=>selectSample(speed));b.value=String(speed);sample.append(b);
  }
  selectSample(80);
 }
 if(!dialog.open)dialog.showModal();
 dialog.querySelector('.cockpit-preview-cross').focus({preventScroll:true});
}
function refreshAdaptive(){
 if(!currentMode||global.TablohAppearanceRuntime?.current(currentMode)||adaptive.source==='manual'||dialog?.open||!adaptiveSafe(latestSpeed,Date.now(),d.hidden,d.body.dataset.drivingSafety==='active'))return;
 const next=adaptiveTheme(currentMode,adaptive,{hour:new Date().getHours(),dark:systemDark?.matches});
 if(next&&next!==temporaryTheme){temporaryTheme=next;apply();adaptiveControls?.sync()}
}
function mountAdaptive(make){
 const area=make('section','cockpit-adaptive-appearance'),title=make('h4',null,t('المظهر التكيفي','Adaptive appearance')),status=make('p',null);
 status.setAttribute('role','status');area.append(title);
 const source=make('select'),day=make('input'),night=make('input');
 for(const [id,ar,en] of [['manual','اختيار يدوي','Manual'],['system','حسب مظهر النظام','System appearance'],['schedule','جدول نهاري وليلي','Day/night schedule']]){
  const option=make('option',null,t(ar,en));option.value=id;source.append(option);
 }
 for(const n of [day,night]){n.type='number';n.min='0';n.max='23';n.step='1'}
 for(const [label,control] of [[t('الطريقة','Mode'),source],[t('ساعة بدء النهار (0–23)','Day starts (0–23)'),day],[t('ساعة بدء الليل (0–23)','Night starts (0–23)'),night]]){const l=make('label',null,label+' ');l.append(control);area.append(l)}
 area.append(make('p',null,t('التغيير التلقائي عند التوقف فقط. اختيار ثيم يدوي يلغي الوضع التلقائي. لا يغيّر سطوع الجهاز.','Automatic changes only with a recent stopped reading. Manual theme choice disables automation. Device brightness is not changed.')),status);
 const syncControls=()=>{source.value=adaptive.source;day.value=String(adaptive.day);night.value=String(adaptive.night);day.disabled=night.disabled=adaptive.source!=='schedule';status.textContent=global.TablohAppearanceRuntime?.current(currentMode)?t('تصميم الاستوديو نشط','Studio appearance active'):temporaryTheme?t('المظهر المؤقت نشط','Temporary appearance active'):adaptive.source==='manual'?t('الاختيار اليدوي نشط','Manual appearance active'):t('بانتظار قراءة توقف حديثة','Waiting for recent stationary evidence')};
 const update=()=>{
  if(!adaptiveSafe(latestSpeed,Date.now(),d.hidden,d.body.dataset.drivingSafety==='active')){syncControls();return}
  const next=adaptivePreferences({source:source.value,day:day.valueAsNumber,night:night.valueAsNumber});
  try{const store=local();if(!store)throw Error('storage');store.setItem(adaptiveKey+currentMode,JSON.stringify(next))}catch{syncControls();status.textContent=t('تعذر حفظ الإعداد','Could not save preference');return}
  adaptive=next;if(adaptive.source==='manual'){temporaryTheme=null;apply()}else refreshAdaptive();syncControls();
 };
 source.onchange=day.onchange=night.onchange=update;host.append(area);adaptiveControls={sync:syncControls};syncControls();
}
function init(){
 const mode=d.body?.dataset.runtime;if(!Object.hasOwn(themes,mode)||currentMode===mode)return;
 host=d.querySelector('#cockpit-settings-'+mode+'-theme .settings-deck-rows');if(!host)return;
 currentMode=mode;prefs=read(local(),mode);
 try{adaptive=adaptivePreferences(JSON.parse(local()?.getItem(adaptiveKey+mode)||'null'))}catch{adaptive=adaptivePreferences()}
 for(const label of d.querySelectorAll('.auto-dock [data-auto-action=settings] span,.precision-sidebar [data-auto-action=settings] span'))label.textContent=t('الإعدادات','Settings');
 const make=(tag,cls,text)=>{const e=d.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const deck=make('div','cockpit-theme-choices');
 const control=(type,id,label)=>{const b=make('button',type==='theme'?'cockpit-theme-tile':'cockpit-gauge-choice');b.type='button';b.value=id;b.dataset.cockpitChoice=type;b.setAttribute('aria-label',label);b.addEventListener('click',()=>preview(type,id,label,b));return b};
 for(const [id,ar,en,noteAr,noteEn] of themes[mode]){
  const b=control('theme',id,t(ar,en)),graphic=make('span','cockpit-theme-swatch');
  graphic.dataset.swatch=id;graphic.dataset.swatchMode=mode;graphic.setAttribute('aria-hidden','true');
  graphic.append(make('i'),make('i'),make('i'));
  b.append(graphic,make('strong',null,t(ar,en)),make('small',null,t(noteAr,noteEn)));deck.append(b);
 }
 saveNotice=make('p','cockpit-theme-status');saveNotice.setAttribute('role','status');host.replaceChildren(deck);
 if(mode==='drive'){
  const group=make('div','cockpit-gauge-options');
  const heading=make('h4',null,t('شكل عداد السرعة','Speedometer style'));heading.id='cockpit-gauge-picker-label';
  const buttons=make('div','cockpit-gauge-choices');buttons.setAttribute('role','group');buttons.setAttribute('aria-labelledby',heading.id);
  for(const [id,ar,en] of gauges){const b=control('gauge',id,t(ar,en));b.textContent=t(ar,en);buttons.append(b)}
  group.append(heading,buttons);host.append(group);
 }
 host.append(saveNotice);
 const R=global.TablohAppearanceRuntime;
 R?.controls(host,mode,{studioPath:'../design-studio/index.html',allowed:()=>allowed()&&(mode==='drive'?global.TablohCockpitLayout?.canEdit?.()===true:global.TablohProHomeAppearance?.canEdit?.()===true),apply:()=>d.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:mode}}))});
 mountAdaptive(make);apply();sync();refreshAdaptive();
}
global.TablohCockpitAppearance=Object.freeze({
 driveGaugeOptions:()=>gauges.map(row=>row.slice()),
 previewDriveGauge:(value,container)=>{
  const appearance=read(local(),'drive');
  const gauge=previewChoice(value,appearance);
  const render=global.TablohApprovedSpeedometers?.mount(gauge,container)||oldGauge(container,gauge);
  render?.setSpeed(80);
  return render;
 }
});
d.addEventListener('tabloh-p7-appearance-changed',e=>{if(e.detail?.surface===currentMode){apply();sync();host?.querySelector('[data-p7-controls]')?.dispatchEvent(new Event('p7-refresh'))}});
global.addEventListener('tabloh-speed',e=>{latestSpeed=e.detail;refreshAdaptive()});
systemDark?.addEventListener?.('change',refreshAdaptive);
d.addEventListener('visibilitychange',()=>{if(d.hidden)latestSpeed=null;else refreshAdaptive()});
global.addEventListener('pagehide',()=>{latestSpeed=null});
d.addEventListener('tabloh-pro-layout-changed',()=>{if(currentMode==='drive')apply()});
d.addEventListener('tabloh-cockpit-ready',init);
if(d.readyState!=='loading')init();
})(typeof globalThis!=='undefined'?globalThis:this);
