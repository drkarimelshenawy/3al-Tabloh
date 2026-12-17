/* Optional Drive layout. The nav element is never moved, replaced or re-created. */
(function(root){'use strict';
const symbols={
settings:'<path d="m10 3-1 3-3 1-3 3 2 2-1 3 3 3 3-1 2 2 3-1 2-2 3-1v-4l-3-1-1-3-3-2-3 1z"/><circle cx="12" cy="11.5" r="3"/>',
music:'<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
radio:'<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M5 8l12-5m-3 9h4m-4 4h4"/><circle cx="8.5" cy="14.5" r="2.5"/>',
prayer:'<path d="M19.6 15.3A8 8 0 0 1 8.7 4.4a8.5 8.5 0 1 0 10.9 10.9zM17 4v5m-2.5-2.5h5"/>',
weather:'<path d="M4 17a4 4 0 0 1 4-4 5 5 0 0 1 9-1 3 3 0 1 1 1 6H7a3 3 0 0 1-3-1zM15 3v3m4-2-1 2m3 2-2 1"/>',
speed:'<path d="M4 18a8 8 0 1 1 16 0M12 14l4-4M5 17h14"/><circle cx="12" cy="14" r="1"/>',
health:'<path d="M4 8h3l2-2h6l2 2h2v10h-3l-2 2H8l-2-2H4zM2 10v6m20-6v6m-12-4h4m-2-2v4"/>'};
const labels={music:['الموسيقى','Music'],radio:['الراديو','Radio'],prayer:['الصلاة','Prayer'],weather:['الطقس','Weather'],speed:['السرعة','Speed'],health:['الأعطال','Diagnostics']};
const keys=Object.freeze(Object.keys(labels));
function safeSpeed(reading){
 return reading&&['gps','obd'].includes(reading.source)&&Number.isFinite(reading.kmh)&&reading.kmh>=0&&reading.kmh<=360
   ?{kmh:Math.round(reading.kmh),source:reading.source.toUpperCase()}:null;
}
function clean(s){return typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,112):''}
if(typeof module==='object'&&module.exports)module.exports={keys,safeSpeed,clean};
const doc=root.document;if(!doc)return;
let stage,rail,card,source,title,value,note,mapEmpty,mediaArt,cardGlyph,transport,chip,gear,roadName,mounted=false,selected='music',speed=null,expire=null,obd=null,obdVehicle=null,buttons=[];
let observedOwner=null,ownerObserver=null;
const en=()=>doc.documentElement.lang==='en';
const t=(a,b)=>en()?b:a;
const label=k=>t(...labels[k]);
const shortLabel=k=>en()&&k==='health'?'Faults':label(k);
const active=()=>mounted&&!doc.hidden&&doc.body?.dataset.runtime==='drive'&&doc.body.dataset.proLayout==='on-the-road';
const element=(name,cls)=>{const n=doc.createElement(name);if(cls)n.className=cls;return n};
const put=(node,text='')=>{if(node.textContent!==text)node.textContent=text;};
function icon(key){const e=element('span','on-road-icon');e.setAttribute('aria-hidden','true');
 e.innerHTML='<svg viewBox="0 0 24 24">'+symbols[key]+'</svg>';return e;}
function speedText(){return speed?new Intl.NumberFormat(en()?'en':'ar').format(speed.kmh)+' '+t('كم/س','km/h'):'—';}
function validityNode(selector){
 const matched=stage.querySelector(selector);
 return matched&&!matched.hidden?matched:null;
}
function reading(){
 const missing=t('غير متاح حاليًا','Unavailable right now');
 if(selected==='speed')return [speedText(),speed?t('المصدر: ','Source: ')+speed.source:t('مفيش قراءة سرعة حديثة','No fresh speed reading'),null];
 if(selected==='music'||selected==='radio'){
   const state=root.TablohMediaCenter?.readRoad?.(selected);
   return state?[clean(state.title)||missing,clean(state.artist),state]:[t('مفيش مصدر شغال','No active source'),selected==='radio'?t('محطة من راديو الإنترنت','Internet radio station'):t('مركز الوسائط','Media Center'),null];
 }
 if(selected==='prayer'){
   const summary=validityNode('[data-road-owner="prayer"] .prayer-summary');
   return summary?[clean(summary.querySelector('strong')?.textContent)||missing,clean(summary.querySelector('time')?.textContent),null]:[missing,t('اختار موقع الصلاة من إعداداتها وإنت واقف','Choose a prayer location while parked'),null];
 }
 if(selected==='weather'){
   const weather=validityNode('[data-road-owner="weather"] .ah-weather-main');
   return weather?[clean(weather.querySelector('.ah-weather-now')?.textContent)||missing,
    [clean(weather.querySelector('.ah-weather-city')?.textContent),clean(weather.querySelector('.ah-weather-sky')?.textContent),clean(stage.querySelector('[data-road-owner="weather"] .ah-weather-stamp')?.textContent)].filter(Boolean).join(' · '),null]
    :[missing,t('بيانات موقع الطقس أو تحديثه غير متاحة','Weather location or update unavailable'),null];
 }
 const alert=validityNode('.smart-obd-drive-notice');
 if(alert&&clean(alert.textContent))return [clean(alert.textContent),t('تنبيه من نظام المركبة','Vehicle system alert'),null];
 return [obd===true?t('OBD متصل','OBD connected'):obd===false?t('OBD غير متصل','OBD disconnected'):t('حالة OBD مش معروفة','OBD status unknown'),
   t('ملخّص فقط؛ افتح كشف الأعطال وإنت واقف','Summary only; open diagnostics while parked'),null];
}
function render(){
 if(!rail||!card)return;
 rail.hidden=card.hidden=!active();if(gear)gear.hidden=!active();if(roadName)roadName.hidden=!active();if(!active())return;
 if(roadName)put(roadName,t('عَ الطريق','On the Road'));
 if(gear){gear.title=t('إعدادات وضع القيادة','Drive Mode settings');gear.setAttribute('aria-label',gear.title);}
 if(mapEmpty)put(mapEmpty,t('مفيش معاينة للمسار','No route preview'));
 rail.setAttribute('aria-label',t('اختصارات التطبيقات','App shortcuts'));card.setAttribute('aria-label',label(selected));
 for(const {k,b,l} of buttons){put(l,shortLabel(k));b.setAttribute('aria-label',label(k));b.setAttribute('aria-pressed',String(k===selected))}
 put(chip,speedText());chip.setAttribute('aria-label',t('السرعة الحالية: ','Current speed: ')+speedText());
 const [heading,detail,media]=reading();
 if(card.dataset.roadCard!==selected){cardGlyph.replaceChildren(icon(selected));card.dataset.roadCard=selected;}
 put(title,label(selected));put(value,heading);put(note,detail);
 mediaArt.hidden=selected!=='music';
 transport.hidden=!media?.canPlay;transport.disabled=!media?.canPlay;
 source.hidden=!!media?.canPlay||!['music','radio'].includes(selected);
 if(selected==='music')source.dataset.autoAction='media';else delete source.dataset.autoAction;
 put(source,t('المصدر','Source'));source.setAttribute('aria-label',selected==='radio'?t('مصدر الراديو','Radio source'):t('مصدر الموسيقى','Music source'));
 put(transport,media?.playing?t('إيقاف مؤقت','Pause'):t('تشغيل','Play'));
}
// Optional owners update asynchronously. Watch just the selected owner's output,
 // never the map or the companion itself; changing cards releases the observation.
function watchOwner(){
 const target=active()?(selected==='health'?stage.querySelector('.smart-obd-drive-notice'):
  ['prayer','weather'].includes(selected)?stage.querySelector('[data-road-owner="'+selected+'"]'):null):null;
 if(target===observedOwner)return;
 ownerObserver?.disconnect();observedOwner=target;
 if(!target)return;
 ownerObserver??=new root.MutationObserver(()=>{if(active())render()});
 ownerObserver.observe(target,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
}
function choose(k){
 if(!active()||!Object.hasOwn(labels,k))return;
 selected=k;doc.dispatchEvent(new root.CustomEvent('tabloh-on-the-road-card',{detail:{id:k}}));watchOwner();render();
}
function build(){
 stage=doc.querySelector('.auto-stage');
 const nav=stage?.querySelector(':scope > .auto-nav');
 if(!stage||!nav)return false;
 if(rail?.parentElement===stage)return true;
 const preview=nav.querySelector('.nav-compass');
 if(preview){mapEmpty=element('span','on-road-map-empty');preview.append(mapEmpty)}
 const bar=doc.querySelector('.runtime-bar.auto-status');
 if(bar){roadName=element('span','on-road-name');roadName.hidden=true;bar.append(roadName);}
 const tools=nav.querySelector('.navigation-tools');
 if(tools){
  gear=element('button','on-road-settings');gear.type='button';gear.hidden=true;
  gear.dataset.autoAction='settings';gear.append(icon('settings').firstElementChild);tools.append(gear);
 }
 rail=element('nav','on-road-rail auto-surface');rail.hidden=true;
 const launchers=element('div','on-road-buttons');rail.append(launchers);
 buttons=keys.map(k=>{const b=element('button'),l=element('span','on-road-key-label');b.type='button';b.dataset.roadKey=k;b.append(icon(k),l);b.addEventListener('click',()=>choose(k));launchers.append(b);return {k,b,l}});
 chip=element('span','on-road-speed');rail.append(chip);
 card=element('section','on-road-card auto-surface');card.hidden=true;
 const header=element('div','on-road-heading');
 cardGlyph=element('span','on-road-card-glyph');cardGlyph.setAttribute('aria-hidden','true');
 title=element('span','on-road-title');header.append(cardGlyph,title);
 value=element('strong','on-road-value');note=element('span','on-road-note');
 // Original decorative illustration, never represented as the source's album cover.
 mediaArt=element('div','on-road-media-art');mediaArt.hidden=true;mediaArt.setAttribute('aria-hidden','true');
 mediaArt.innerHTML='<svg viewBox="0 0 260 126" preserveAspectRatio="xMidYMid slice" focusable="false"><circle class="on-road-art-sun" cx="172" cy="45" r="30"/><path class="on-road-art-dune" d="M0 79Q44 34 98 68T188 75Q226 51 260 65V126H0Z"/><path class="on-road-art-valley" d="M0 101Q58 62 121 96T260 82V126H0Z"/><path class="on-road-art-hill" d="M0 126Q55 96 115 111T260 99V126Z"/></svg>';
 transport=element('button','on-road-transport');transport.type='button';transport.addEventListener('click',()=>{
  if(active()&&(selected==='radio'||selected==='music'))root.TablohMediaCenter?.toggleRoad?.(selected);
 });
 source=element('button','on-road-transport on-road-source');source.type='button';source.hidden=true;
 source.addEventListener('click',()=>{
  if(!active()||selected!=='radio')return;
  const radio=doc.getElementById('media-radio-panel'),panel=radio?.closest('#localMediaPanel');
  if(!panel)return;
  radio.open=panel.open=true;
  root.requestAnimationFrame(()=>{if(active()&&panel.open)radio.querySelector('summary')?.scrollIntoView({block:'nearest'});});
 });
 card.append(header,mediaArt,value,note,transport,source);
 stage.append(rail,card);
 return true;
}
doc.addEventListener('tabloh-pro-layout-changed',event=>{
 if(event.detail?.layout!=='on-the-road'){mounted=false;watchOwner();render();return}
 if(doc.body.dataset.runtime==='drive'&&build()){
  for(const [node,color] of [[card,event.detail?.colors?.companion],[chip,event.detail?.colors?.speed]]){
   const tint=typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color);
   node.toggleAttribute('data-custom-card-tone',tint);
   if(tint)node.style.setProperty('--custom-card-tone',color);else node.style.removeProperty('--custom-card-tone');
  }
  mounted=true;choose(selected);
 }
});
root.addEventListener('tabloh-speed',event=>{
 root.clearTimeout(expire);speed=doc.hidden?null:safeSpeed(event.detail);
 if(speed)expire=root.setTimeout(()=>{speed=null;render()},2500);
 if(active())render();
});
root.addEventListener('tabloh-obd-capabilities',event=>{
 const details=event.detail,connected=details?.connected;obd=doc.hidden||typeof connected!=='boolean'?null:connected;
 obdVehicle=typeof details?.vehicleId==='string'?details.vehicleId:null;
 if(active()&&selected==='health')render();
});
root.addEventListener('tabloh-active-vehicle',event=>{
 if(obdVehicle&&event.detail?.vehicleId===obdVehicle)return;
 obd=null;obdVehicle=null;
 if(active()&&selected==='health')root.queueMicrotask(render);
});
doc.addEventListener('tabloh-cockpit-ready',()=>{watchOwner();if(active())render()},{once:true});
for(const name of ['tabloh-media-session','tabloh-native-local-media','tabloh-radio-source'])root.addEventListener(name,()=>{
 if(active()&&['music','radio'].includes(selected))root.queueMicrotask(render);
});
for(const name of ['play','pause','ended','emptied','error','loadedmetadata'])
 doc.addEventListener(name,event=>{if(active()&&event.target?.id==='mediaPlayer'&&['music','radio'].includes(selected))render()},true);
function suspend(){root.clearTimeout(expire);speed=null;obd=null;obdVehicle=null;ownerObserver?.disconnect();observedOwner=null;}
doc.addEventListener('visibilitychange',()=>{if(doc.hidden){suspend();render()}else if(active())choose(selected)});
root.addEventListener('pagehide',suspend);
root.addEventListener('pageshow',()=>{if(active())choose(selected)});
})(globalThis);
