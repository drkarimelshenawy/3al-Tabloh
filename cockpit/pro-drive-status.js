/* Drive Mode presentation only. Read the shared navigation/GPS/OBD/trip events. */
(function(root){
'use strict';
const svgNS='http://www.w3.org/2000/svg';
const path={
 left:'M19 20v-6a5 5 0 0 0-5-5H5m4-4L5 9l4 4',
 right:'M5 20v-6a5 5 0 0 1 5-5h9m-4-4 4 4-4 4',
 'slight left':'M18 20v-4a5 5 0 0 0-1.5-3.5L8 4m0 6V4h6',
 'slight right':'M6 20v-4a5 5 0 0 1 1.5-3.5L16 4m0 6V4h-6',
 'sharp left':'M19 20V7H5m4-4L5 7l4 4',
 'sharp right':'M5 20V7h14m-4-4 4 4-4 4',
 straight:'M12 20V4M7 9l5-5 5 5',
 uturn:'M19 20V9a7 7 0 0 0-14 0v8m-3-3 3 3 3-3',
 roundabout:'M12 20a8 8 0 1 1 8-8m-4 0h4V8',
};
function routeView(raw,t){
 const phase=raw?.phase;
 if(!['guidance','waiting','rerouting','arrived'].includes(phase))return null;
 const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
 const instruction=clean(raw.instruction,220)||clean(raw.turnLabel,220);
 if(phase!=='guidance'){
  const fallback={waiting:t('في انتظار إشارة موقع حديثة','Waiting for a fresh location fix'),
   rerouting:t('جارٍ إعادة التوجيه','Rerouting'),arrived:t('وصلت إلى الوجهة','You have arrived')};
  return {phase,instruction:instruction||fallback[phase],icon:'',distance:'',trip:'',announceKey:phase};
 }
 if(!instruction)return null;
 const icon=Object.hasOwn(path,raw.turnDirection)?raw.turnDirection:'';
 return {phase,instruction,icon,distance:clean(raw.distanceLabel,32),trip:clean(raw.tripLabel,104),
  announceKey:clean(raw.turnKey,120)||instruction};
}
if(typeof module==='object'&&module.exports)module.exports={routeView};
const doc=root.document;
if(!doc)return;
let summary=null;
root.addEventListener('tabloh-drive-navigation-summary',e=>{summary=e.detail;paintRoute?.()});
let paintRoute;
function install(){
 if(doc.body.dataset.runtime!=='drive')return;
 const stage=doc.querySelector('.auto-stage'),bar=doc.querySelector('.runtime-bar .auto-signals');
 if(!stage||stage.querySelector('.pro-drive-instruction'))return;
 const t=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
 const el=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
 const write=(node,value)=>{if(node.textContent!==value)node.textContent=value};
 const card=el('aside','pro-drive-instruction');card.dataset.proSlot='guidance';card.dataset.proZone='guidance';
 card.setAttribute('aria-label',t('التعليمة القادمة','Next instruction'));
 const glyph=doc.createElementNS(svgNS,'svg'),stroke=doc.createElementNS(svgNS,'path');
 glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('aria-hidden','true');glyph.append(stroke);
 const copy=el('div','pro-cue-copy'),distance=el('bdi','pro-cue-distance'),turn=el('strong','pro-cue-word'),trip=el('bdi','pro-cue-trip');
 const live=el('span','pro-drive-sr');live.setAttribute('role','status');
 distance.dir='auto';turn.dir='auto';trip.dir='auto';
 const openMap=el('button','pro-cue-map');openMap.type='button';openMap.dataset.proEssential='true';
 openMap.textContent=t('الخريطة','Map');
 openMap.setAttribute('aria-label',t('فتح الخريطة الكبيرة','Open full map'));
 openMap.onclick=()=>doc.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:openMap}}));
 copy.append(distance,turn,trip,live);card.append(glyph,copy,openMap);stage.append(card);
 let announced='';
 paintRoute=()=>{
  const view=routeView(summary,t);
  copy.hidden=!view;
  if(!view){card.dataset.phase='idle';glyph.classList.add('pro-drive-no-icon');announced='';write(live,'');return;}
  card.dataset.phase=view.phase;
  glyph.classList.toggle('pro-drive-no-icon',!view.icon);
  if(stroke.getAttribute('d')!==(path[view.icon]||''))stroke.setAttribute('d',path[view.icon]||'');
  write(turn,view.instruction);write(distance,view.distance);write(trip,view.trip);
  distance.hidden=!view.distance;trip.hidden=!view.trip;
  if(announced!==view.announceKey){announced=view.announceKey;write(live,view.instruction);}
 };
 paintRoute();
 if(!bar)return;
 const badge=el('span','pro-drive-link-state');
 const icon=doc.createElementNS(svgNS,'svg'),mark=doc.createElementNS(svgNS,'path');
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.append(mark);
 badge.append(icon);badge.setAttribute('role','status');bar.append(badge);
 const refreshNetwork=()=>{
  const offline=root.navigator.onLine===false;
  const copy=offline?t('الاتصال بالشبكة مقطوع','Network disconnected'):t('الشبكة متاحة حسب الجهاز','Device reports network available');
  badge.dataset.state=offline?'offline':'available';badge.setAttribute('aria-label',copy);badge.title=copy;
  mark.setAttribute('d',offline?'M3 8a14 14 0 0 1 18 0M7 12a8 8 0 0 1 10 0M12 18v.1M3 3l18 18':'M3 8a14 14 0 0 1 18 0M7 12a8 8 0 0 1 10 0M10 15a3 3 0 0 1 4 0M12 18v.1');
 };
 for(const event of ['online','offline','pageshow'])root.addEventListener(event,refreshNetwork);
 refreshNetwork();
 const [gps,obd]=bar.querySelectorAll('button');
 root.addEventListener('tabloh-gps-fix',e=>{
  const {phase,fix}=e.detail||{};
  if(gps)gps.dataset.proSignal=fix&&['located','tracking'].includes(phase)?'good':(['waiting','weak','recovering','approximate'].includes(phase)?'weak':'off');
 });
 root.addEventListener('tabloh-obd-readings',e=>{if(obd)obd.dataset.proSignal=e.detail?.connected===true?'good':'off'});
 root.addEventListener('tabloh-trip-summary',e=>{
  const trip=e.detail;
  badge.dataset.trip=trip?.phase==='running'?'running':trip?.phase==='paused'?'paused':'idle';
  const state=badge.getAttribute('aria-label');
  if(badge.dataset.trip!=='idle')badge.title=state+' · '+(badge.dataset.trip==='running'?t('تسجيل رحلة','Recording trip'):t('رحلة متوقفة مؤقتًا','Trip paused'));
  else badge.title=state;
 });
}
doc.addEventListener('tabloh-cockpit-ready',install,{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
