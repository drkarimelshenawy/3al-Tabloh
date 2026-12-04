/* The stage shows a summary of the same navigation session. No second GPS or map request. */
(function(root){
'use strict';
const PHASES=new Set(['idle','preview','guidance','waiting','rerouting','arrived']);
const SVG='http://www.w3.org/2000/svg';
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
 const points=phase==='idle'?[]:projectRoute(summary?.points);
 const doc=target.ownerDocument;
 target.querySelector('.drive-route-line')?.remove();
 target.classList.toggle('has-route',points.length>1);
 target.dataset.routePhase=phase;
 if(points.length>1){
  const make=(name,attrs)=>{const n=doc.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
  const svg=make('svg',{viewBox:'0 0 240 100',class:'drive-route-line','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'});
  const d=points.map(p=>p.join(',')).join(' ');
  svg.append(make('polyline',{points:d,class:'drive-route-underlay'}),make('polyline',{points:d,class:'drive-route-path'}));
  for(const [i,role] of [[0,'start'],[points.length-1,'end']])svg.append(make('circle',{cx:points[i][0],cy:points[i][1],r:role==='end'?4.3:3.4,class:'drive-route-point drive-route-'+role}));
  target.prepend(svg);
 }
 const text=(value,n)=>typeof value==='string'?value.trim().slice(0,n):'';
 const messages={
  idle:say('لم يتم اختيار مسار','No route selected'),
  preview:say('نظرة عامة على المسار','Route overview'),
  guidance:say('الملاحة شغالة','Guidance active'),
  waiting:say('في انتظار موقع GPS','Waiting for GPS'),
  rerouting:say('جارٍ إعادة التوجيه','Rerouting'),
  arrived:say('وصلت إلى الوجهة','You have arrived'),
 };
 let visible=phase==='preview'?text(summary?.destination,64):phase==='guidance'?[text(summary?.distanceLabel,32),text(summary?.instruction,88)].filter(Boolean).join(' · '):'';
 if(!visible)visible=messages[phase];
 if(caption.textContent!==visible)caption.textContent=visible;
 target.setAttribute('aria-label',say('فتح الملاحة: ','Open navigation: ')+visible);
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
