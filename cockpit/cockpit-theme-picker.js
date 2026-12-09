/* Live cockpit appearance preferences. No shared legacy storage and no sensor writes. */
(function(global){
'use strict';
const key='3al-tabloh:cockpit-appearance:v1:';
const themes=Object.freeze({
 drive:[['original','التصميم الحالي','Current design','نفس واجهة القيادة الحالية','Keep the current cockpit'],['night-gt','Night GT','Night GT','كحلي وذهبي مع خريطة داكنة','Ink navy and gold with a dark map'],['day-sport','Day Sport','Day Sport','واجهة نهارية ولمسات برتقالية','High-contrast daylight with orange accents']],
 autohome:[['original','التصميم الحالي','Current design','نفس واجهة اللانشر الحالية','Keep the current launcher'],['lounge','Lounge','Lounge','فحمي وشامبانيا مع ساعة عريضة','Charcoal, champagne, and a wide clock'],['studio','Studio','Studio','رمادي فاتح وشبكة تطبيقات','Light mineral tones and an app grid']]
});
const gauges=Object.freeze([['theme','حسب الثيم','Theme default'],['classic','الأصلي','Original'],['hybrid','رقمي وإبرة','Hybrid'],['digital','رقمي','Digital'],['sport-bar','شريط رياضي','Sport bar']]);
const defaults=Object.freeze({'night-gt':'hybrid','day-sport':'digital',original:'classic'});
function normalize(mode,raw){
 const allowed=Object.hasOwn(themes,mode)?themes[mode]:[];
 const theme=allowed.some(([id])=>id===raw?.theme)?raw.theme:'original';
 const gauge=mode==='drive'&&gauges.some(([id])=>id===raw?.gauge)?raw.gauge:'theme';
 return {theme,gauge};
}
function read(store,mode){try{return normalize(mode,JSON.parse(store.getItem(key+mode)||'null'))}catch{return normalize(mode,null)}}
const effective=(mode,value)=>mode==='drive'?(value.gauge==='theme'?defaults[value.theme]:value.gauge):null;
if(typeof module==='object'&&module.exports)module.exports={normalize,read,effective,key};
const d=global.document;if(!d)return;
let prefs,currentMode,host,saveNotice;
const t=(ar,en)=>d.documentElement.lang==='en'?en:ar;
function local(){try{return global.localStorage}catch{return null}}
function apply(){
 const theme=prefs?.theme||'original',gauge=prefs&&effective(currentMode,prefs);
 const changed=(d.body.dataset.cockpitTheme||'original')!==theme||(d.body.dataset.cockpitGauge||null)!==gauge;
 if(theme==='original')delete d.body.dataset.cockpitTheme;else d.body.dataset.cockpitTheme=theme;
 if(gauge)d.body.dataset.cockpitGauge=gauge;else delete d.body.dataset.cockpitGauge;
 if(changed){
  d.dispatchEvent(new CustomEvent('tabloh-cockpit-theme-changed',{detail:{mode:currentMode,theme,gauge}}));
  global.requestAnimationFrame(()=>global.dispatchEvent(new Event('resize')));
 }
}
function sync(){
 host?.querySelectorAll('button[data-cockpit-choice]').forEach(b=>b.setAttribute('aria-pressed',String(prefs[b.dataset.cockpitChoice]===b.value)));
}
function choose(type,value){
 if(d.body.dataset.drivingSafety==='active'){saveNotice.textContent=t('غيّر المظهر والعربية واقفة.','Change appearance when parked.');return}
 prefs=normalize(currentMode,{...prefs,[type]:value});
 let saved=false;try{const store=local();if(store){store.setItem(key+currentMode,JSON.stringify(prefs));saved=true}}catch{}
 apply();sync();
 saveNotice.textContent=saved?'':t('اتطبّق الاختيار، لكن ما اتحفظش على الجهاز.','Applied, but could not save on this device.');
}
function init(){
 const mode=d.body?.dataset.runtime;if(!Object.hasOwn(themes,mode)||currentMode===mode)return;
 host=d.querySelector('#cockpit-settings-'+mode+'-theme .settings-deck-rows');if(!host)return;
 currentMode=mode;prefs=read(local(),mode);
 for(const label of d.querySelectorAll('.auto-dock [data-auto-action=settings] span,.precision-sidebar [data-auto-action=settings] span'))label.textContent=t('الإعدادات','Settings');
 const make=(tag,cls,text)=>{const e=d.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const deck=make('div','cockpit-theme-choices');
 const control=(type,id,label)=>{const b=make('button',type==='theme'?'cockpit-theme-tile':'cockpit-gauge-choice');b.type='button';b.value=id;b.dataset.cockpitChoice=type;b.setAttribute('aria-label',label);b.addEventListener('click',()=>choose(type,id));return b};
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
 host.append(saveNotice);apply();sync();
}
d.addEventListener('tabloh-cockpit-ready',init);
if(d.readyState!=='loading')init();
})(typeof globalThis!=='undefined'?globalThis:this);
