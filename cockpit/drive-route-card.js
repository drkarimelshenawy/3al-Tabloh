/* The stage shows a summary of the same navigation session. No second GPS or map request. */
(function(root){
'use strict';
const ACTIVE_PHASES=new Set(['guidance','waiting','rerouting']);
const PHASES=new Set(['idle','preview','guidance','waiting','rerouting','arrived']);
const SVG='http://www.w3.org/2000/svg';
const renderedRoutes=new WeakMap(),dismissedTurns=new WeakMap();
const icons={
 left:['M28 29v-7c0-5-4-9-9-9H7','M14 6l-7 7 7 7'],
 right:['M8 29v-7c0-5 4-9 9-9h12','M22 6l7 7-7 7'],
 'slight left':['M24 30V22c0-4-2-6-5-9L9 4','M9 14V4h10'],
 'slight right':['M12 30V22c0-4 2-6 5-9L27 4','M27 14V4H17'],
 'sharp left':['M27 30V17H7','M14 10l-7 7 7 7'],
 'sharp right':['M9 30V17h20','M22 10l7 7-7 7'],
 straight:['M18 30V5','M11 12l7-7 7 7'],
 uturn:['M28 30V13a10 10 0 0 0-20 0v10','M2 17l6 6 6-6'],
 roundabout:['M18 30a12 12 0 1 1 12-12','M24 12l6 6 6-6'],
};
function renderTurn(target,summary,phase,say){
 const doc=target.ownerDocument,direction=summary?.turnDirection;
 let card=target.querySelector('.drive-next-turn');
 const instruction=String(summary?.turnLabel||summary?.instruction||'').trim().slice(0,88);
 if(['idle','preview','arrived'].includes(phase))dismissedTurns.delete(target);
 if(phase!=='guidance'||!Object.hasOwn(icons,direction)||!instruction){
  card?.remove();target.classList.remove('has-next-turn');return;
 }
 const key=String(summary.turnKey??(direction+':'+instruction));
 if(dismissedTurns.get(target)===key){card?.remove();target.classList.add('has-next-turn');return}
 if(dismissedTurns.has(target))dismissedTurns.delete(target);
 if(!card){
  card=doc.createElement('span');card.className='drive-next-turn';
  const icon=doc.createElementNS(SVG,'svg');icon.setAttribute('viewBox','0 0 36 36');icon.setAttribute('aria-hidden','true');
  const copy=doc.createElement('span');copy.className='drive-next-turn-copy';
  const distance=doc.createElement('span');distance.className='drive-next-turn-distance';
  const words=doc.createElement('strong');words.className='drive-next-turn-words';
  const trip=doc.createElement('span');trip.className='drive-next-turn-trip';trip.dir='auto';
  const close=doc.createElement('button');close.type='button';close.className='drive-next-turn-dismiss';
  const closeLabel=say('إخفاء التعليمة الحالية','Hide this instruction');
  close.setAttribute('aria-label',closeLabel);close.title=closeLabel;close.textContent='×';
  close.addEventListener('click',event=>{
   event.stopPropagation();dismissedTurns.set(target,card.dataset.turnKey);card.remove();
   if(target.tabIndex>=0)target.focus({preventScroll:true});
  });
  copy.append(distance,words,trip);card.append(icon,copy,close);target.append(card);
 }
 card.dataset.turnKey=key;
 if(card.dataset.direction!==direction){
  const svg=card.querySelector('svg');
  svg.replaceChildren(...icons[direction].map(d=>{const p=doc.createElementNS(SVG,'path');p.setAttribute('d',d);return p}));
  card.dataset.direction=direction;
 }
 const meters=typeof summary.distanceLabel==='string'?summary.distanceLabel.trim().slice(0,24):'';
 const distance=card.querySelector('.drive-next-turn-distance'),words=card.querySelector('.drive-next-turn-words');
 const label=meters?say('بعد ','In ')+meters:'';
 if(distance.textContent!==label)distance.textContent=label;distance.hidden=!label;
 if(words.textContent!==instruction)words.textContent=instruction;
 const trip=card.querySelector('.drive-next-turn-trip');
 const tripLabel=typeof summary.tripLabel==='string'?summary.tripLabel.trim().slice(0,72):'';
 if(trip.textContent!==tripLabel)trip.textContent=tripLabel;
 trip.hidden=!tripLabel;
 target.classList.add('has-next-turn');
}

function projectRoute(points){
 if(!Array.isArray(points)||points.length<2)return [];
 const positions=[];
 const stride=Math.max(1,Math.ceil((points.length-1)/119));
 for(let i=0;i<points.length;i+=stride)positions.push(points[i]);
 if((points.length-1)%stride)positions.push(points.at(-1));
 if(positions.some(p=>!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180))return [];
 const origin=positions[0].lon;
 const xs=positions.map(p=>((p.lon-origin+540)%360)-180);
 const ys=positions.map(p=>p.lat);
 const loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
 const c=Math.max(.01,Math.cos((loY+hiY)/2*Math.PI/180));
 const width=(hiX-loX)*c,height=hiY-loY;
 if(width<1e-8&&height<1e-8)return [];
 const scale=Math.min(204/Math.max(1e-8,width),76/Math.max(1e-8,height));
 return xs.map((x,i)=>[
  Math.round((120+(x-(loX+hiX)/2)*c*scale)*100)/100,
  Math.round((50-(ys[i]-(loY+hiY)/2)*scale)*100)/100,
 ]);
}
function render(target,caption,summary,say){
 const phase=PHASES.has(summary?.phase)?summary.phase:'idle';
 const doc=target.ownerDocument;
 const tools=target.closest('.auto-nav')?.querySelector('.navigation-tools');
 let end=tools?.querySelector('.drive-map-end-trip')||target.querySelector('.drive-map-end-trip');
 if(doc.body.dataset.runtime==='drive'&&ACTIVE_PHASES.has(phase)){
  if(!end){
   end=doc.createElement('button');end.type='button';end.className='drive-map-end-trip';
   const endLabel=say('إنهاء الرحلة','End trip');
   end.setAttribute('aria-label',endLabel);end.title=endLabel;
   const stop=doc.createElementNS(SVG,'svg');
   stop.setAttribute('viewBox','0 0 24 24');stop.setAttribute('aria-hidden','true');
   const shape=doc.createElementNS(SVG,'rect');
   for(const [key,value] of Object.entries({x:6,y:6,width:12,height:12,rx:2}))shape.setAttribute(key,String(value));
   stop.append(shape);end.append(stop);
   if(doc.body.dataset.p7Theme==='circuit'){const label=doc.createElement('span');label.className='circuit-stop-label';label.textContent=endLabel;end.append(label);}
   end.addEventListener('click',event=>{
    event.stopPropagation();
    doc.dispatchEvent(new CustomEvent('tabloh-end-map-guidance'));
   });
   (tools||target).append(end);
  }
 }else if(end){
  const hadFocus=doc.activeElement===end;
  end.remove();
  if(hadFocus)target.closest('.auto-nav')?.querySelector('[data-nav-expand-map]')?.focus({preventScroll:true});
 }
 const geometry=phase==='idle'?null:summary?.points||null;
 target.dataset.routePhase=phase;
 if(renderedRoutes.get(target)!==geometry){
  renderedRoutes.set(target,geometry);
  const points=projectRoute(geometry);
  target.querySelector('.drive-route-line')?.remove();
  target.classList.toggle('has-route',points.length>1);
  if(points.length>1){
   const make=(name,attrs)=>{const n=doc.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
   const svg=make('svg',{viewBox:'0 0 240 100',class:'drive-route-line','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'});
   const d=points.map(p=>p.join(',')).join(' ');
   svg.append(make('polyline',{points:d,class:'drive-route-underlay'}),make('polyline',{points:d,class:'drive-route-path',pathLength:1}),make('polyline',{points:d,pathLength:1,class:'drive-route-completed',visibility:'hidden'}));
   for(const [i,role] of [[0,'start'],[points.length-1,'end']])svg.append(make('circle',{cx:points[i][0],cy:points[i][1],r:role==='end'?4.3:3.4,class:'drive-route-point drive-route-'+role}));
   target.prepend(svg);
  }
 }
 const passed=target.querySelector('.drive-route-completed');
 const fraction=passed&&geometry?.length>1&&['guidance','waiting','rerouting'].includes(phase)
  ?Math.min(1,Math.max(0,(Number(summary?.routeIndex)||0)/(geometry.length-1))):0;
 if(passed){
  const visibility=fraction>0?'visible':'hidden';
  if(passed.getAttribute('visibility')!==visibility)passed.setAttribute('visibility',visibility);
  const dash=fraction.toFixed(4)+' 2';
  if(fraction>0&&passed.getAttribute('stroke-dasharray')!==dash)passed.setAttribute('stroke-dasharray',dash);
  const ahead=target.querySelector('.drive-route-path');
  if(ahead){
   if(fraction>0){
    const rest=(1-fraction).toFixed(4)+' 2',offset=(-fraction).toFixed(4);
    if(ahead.getAttribute('stroke-dasharray')!==rest)ahead.setAttribute('stroke-dasharray',rest);
    if(ahead.getAttribute('stroke-dashoffset')!==offset)ahead.setAttribute('stroke-dashoffset',offset);
   }else{ahead.removeAttribute('stroke-dasharray');ahead.removeAttribute('stroke-dashoffset');}
  }
 }
 const text=(value,n)=>typeof value==='string'?value.trim().slice(0,n):'';
 const messages={
  idle:'',
  preview:say('نظرة عامة على المسار','Route overview'),
  guidance:say('الملاحة شغالة','Guidance active'),
  waiting:say('في انتظار موقع GPS','Waiting for GPS'),
  rerouting:say('جارٍ إعادة التوجيه','Rerouting'),
  arrived:say('وصلت إلى الوجهة','You have arrived'),
 };
 let visible=phase==='preview'?text(summary?.destination,64):phase==='guidance'?[text(summary?.distanceLabel,32),text(summary?.instruction,88)].filter(Boolean).join(' · '):'';
 if(!visible)visible=messages[phase];
 if(caption.textContent!==visible)caption.textContent=visible;
 caption.hidden=!visible;
 if(doc.body.dataset.runtime==='drive')renderTurn(target,summary,phase,say);
 const drive=doc.body.dataset.runtime==='drive';
 const label=visible?(drive?say('الخريطة: ','Map: '):say('فتح الملاحة: ','Open navigation: '))+visible:drive?say('كارت الخريطة','Map card'):say('فتح الخريطة الكبيرة','Open expanded map');
 if(target.getAttribute('aria-label')!==label)target.setAttribute('aria-label',label);
}
if(typeof module==='object'&&module.exports)module.exports={projectRoute,render};
if(!root.document)return;
let current=null, draw;
root.addEventListener('tabloh-drive-navigation-summary',event=>{current=event.detail;draw?.();});
root.document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(()=>queueMicrotask(()=>{
 const doc=root.document,target=doc.querySelector('.precision-ui .nav-compass');
 if(!target)return;
 const say=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
 const caption=doc.createElement('span');
 caption.className='drive-route-caption';
 target.removeAttribute('data-preview');
 target.append(caption);
 draw=()=>render(target,caption,current,say);
 draw();
}))));
})(globalThis);
