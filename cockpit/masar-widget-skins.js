/* Masar visual variant of the existing trip widget; presentation only. */
(function(root){
'use strict';
const activePhases=new Set(['running','recording','paused']);
function tripView(raw){
 if(raw?.error)return {phase:'unavailable',distance:null,minutes:null};
 if(!activePhases.has(raw?.phase))return {phase:'idle',distance:null,minutes:null};
 const eligible=raw.statistics===true;
 return {phase:raw.phase==='paused'?'paused':'active',
  distance:eligible&&Number.isFinite(raw.distanceM)&&raw.distanceM>=0?raw.distanceM/1000:null,
  minutes:eligible&&Number.isFinite(raw.durationMs)&&raw.durationMs>=0?Math.floor(raw.durationMs/60000):null};
}
if(typeof module==='object'&&module.exports){module.exports={tripView};return;}
const d=root.document;if(!d)return;
let view=null,latest=null;
function update(){
 if(!view||view.card.dataset.themeBoardShape!=='masar')return;
 const ar=d.documentElement.lang?.startsWith('ar'),say=(a,b)=>ar?a:b;
 const number=new Intl.NumberFormat(ar?'ar-EG':d.documentElement.lang||'en',{maximumFractionDigits:1});
 const title=latest?.phase==='active'?say('الرحلة الحالية','Current trip'):latest?.phase==='paused'?say('رحلة متوقفة مؤقتًا','Trip paused'):say('الرحلة','Trip');
 const detail=latest?.phase==='idle'?say('مفيش رحلة شغالة','No active trip'):!latest||latest.phase==='unavailable'?
  say('بيانات الرحلة غير متاحة','Trip data unavailable'):latest.minutes!==null?
  say('المدة ','Duration ')+number.format(latest.minutes)+say(' دقيقة',' min'):
  latest.distance!==null?say('المدة غير متاحة','Duration unavailable'):say('بيانات الرحلة غير متاحة','Trip data unavailable');
 const content=[[view.title,title],[view.number,latest?.distance==null?'—':number.format(latest.distance)],
  [view.unit,latest?.distance==null?'':say('كم','km')],[view.detail,detail]];
 for(const [node,value] of content)if(node.textContent!==value)node.textContent=value;
}
function mount(){
 if(view||d.body.dataset.runtime!=='autohome')return;
 const card=d.querySelector('#cockpit>.auto-stage>.precision-trip');
 if(!card||card.querySelector(':scope > .masar-trip-copy'))return;
 const span=(name)=>Object.assign(d.createElement('span'),{className:'masar-trip-'+name});
 const original=span('original');
 original.append(...[...card.childNodes].filter(node=>node.nodeType===3));
 card.prepend(original);
 const shell=span('copy'),title=span('title'),reading=span('reading'),number=span('number'),unit=span('unit'),detail=span('detail');
 shell.append(title,reading,detail);reading.append(number,unit);card.append(shell);
 view={card,title,number,unit,detail};
 if(typeof root.MutationObserver==='function')new root.MutationObserver(update).observe(card,{attributes:true,attributeFilter:['data-theme-board-shape']});
 update();
}
root.addEventListener('tabloh-trip-summary',event=>{latest=tripView(event.detail);update()});
d.addEventListener('tabloh-cockpit-ready',mount);
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(globalThis);
