/* Shared SVG dial geometry. Consumers own their data source and refresh cadence. */
(function(root){
 'use strict';
 const doc=root.document;
 const designs=['titanium','neon-pulse','crystal','egyptian-gt','horizon-touring'];
 const ns='http://www.w3.org/2000/svg';
 function svg(parent,type,attrs,label){
  const node=doc.createElementNS(ns,type);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(label!==undefined)node.textContent=label;
  parent.append(node);return node
 }
 function face(dial,theme){
  const old=dial.querySelector('.deck-face');
  if(old?.dataset.design===theme)return old;
  old?.remove();
  const el=svg(dial,'svg',{viewBox:'0 0 320 320',class:'deck-face',role:'img','data-design':theme});
  const bar=theme==='neon-pulse',gt=theme==='egyptian-gt',glass=theme==='crystal';
  // Touring prioritizes a large numeric reading and a horizontal speed scale.
  // Segments represent 10 km/h each, not an invented speed limit.
  if(theme==='horizon-touring'){
   svg(el,'rect',{x:17,y:50,width:286,height:220,rx:26,fill:'none',stroke:'currentColor',opacity:.18});
   svg(el,'text',{x:160,y:83,class:'deck-source'},'');
   svg(el,'text',{x:160,y:166,class:'deck-digits'},'—');
   svg(el,'text',{x:160,y:193,class:'deck-unit'},'km/h');
   for(let i=0;i<20;i++)svg(el,'rect',{class:'deck-tour-segment',x:28+i*13.3,y:215,width:10.3,height:13,rx:2,fill:'var(--p7-accent)',opacity:.15});
   for(let i=0;i<=4;i++)svg(el,'text',{class:'deck-scale',x:32+i*64,y:251},String(i*50));
   return el
  }
  const point=(i,r)=>{const a=(135+i*2.7)*Math.PI/180;return [160+r*Math.cos(a),160+r*Math.sin(a)]};
  const path=r=>'M'+point(0,r)+'A'+r+' '+r+' 0 1 1 '+point(100,r);
  const rail=bar?'M22 211L88 89H298':path(137);
  if(glass){
   // Mirror the same scale on both bevels. Each facet covers 10 km/h.
   for(const side of [1,-1]){
    const group=svg(el,'g',{transform:side===1?'translate(0 0)':'translate(320 0) scale(-1 1)'});
    svg(group,'path',{d:'M26 254L10 150L26 46L105 16L64 87L54 150L64 213L105 284Z',fill:'var(--p7-accent)',opacity:.08});
    svg(group,'path',{d:'M26 254L10 150L26 46L105 16',stroke:'var(--p7-accent)',fill:'none',opacity:.45});
    for(let i=0;i<20;i++){
     const y=245-i*10,x=22+Math.abs(150-y)*.17;
     svg(group,'path',{class:'deck-facet',d:'M'+x+' '+y+'l16 -5v-7l-16 5Z',fill:'var(--p7-accent)',opacity:.16})
    }
   }
   for(let i=0;i<=4;i++)svg(el,'text',{class:'deck-scale',x:64+Math.abs(2-i)*8,y:247-i*49},String(i*50));
   svg(el,'text',{x:160,y:84,class:'deck-source'},'');
   svg(el,'text',{x:160,y:178,class:'deck-digits'},'—');
   svg(el,'text',{x:160,y:219,class:'deck-unit'},'km/h');
   return el
  }
  if(!bar){
   svg(el,'circle',{cx:160,cy:160,r:151,fill:'none',stroke:'currentColor',opacity:.14});
   svg(el,'path',{d:path(125),fill:'none',stroke:'var(--p7-accent)',opacity:.35});
   if(gt)for(let i=0;i<=50;i++){
    const points=[point(i*2,148),point(i*2+1,141),point(i*2+2,148)];
    svg(el,'polyline',{points:points.join(' '),fill:'none',stroke:'var(--p7-accent)',opacity:.7})
   }
  }
  const track={d:rail,fill:'none',pathLength:100,'stroke-width':bar?15:5,'stroke-linecap':'butt'};
  svg(el,'path',{...track,stroke:'currentColor',opacity:.16});
  svg(el,'path',{...track,class:'deck-load',stroke:'var(--p7-accent)','stroke-dasharray':'0 101'});
  for(let i=0;i<=100;i+=bar?4:1){
   const major=i%20===0;
   let a=point(i,131),b=point(i,major?114:i%5?128:122),label=point(i,100);
   if(bar){
    const length=i*3.487;
    a=length<138.7?[22+length*.476,211-length*.88]:[88+length-138.7,89];
    b=[a[0]-(length<138.7?14:0),a[1]-(length<138.7?7:14)];
    label=[b[0]+(i<40?4:0),b[1]-10]
   }
   svg(el,'line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'currentColor','stroke-width':major?2:1,opacity:major?.9:.36});
   if(major)svg(el,'text',{x:label[0],y:label[1]+4,class:'deck-scale'},String(i*2))
  }
  // A floating index keeps the value readable without a needle across the digits.
  const marker=svg(el,'g',{class:'deck-marker',visibility:'hidden'});
  svg(marker,'path',{d:bar?'M-5 -12H5V12H-5Z':'M149 9H171L160 37Z',fill:'var(--p7-accent)',stroke:'var(--p7-bg)','stroke-width':2});
  if(!bar){
   svg(el,'path',{d:path(83),fill:'none',stroke:'var(--p7-accent)',opacity:.24,'stroke-dasharray':gt?'3 7':'1 4'});
   svg(el,'path',{d:'M97 252H121M199 252H223',stroke:'currentColor',opacity:.5})
  }
  const center=bar?184:160;
  svg(el,'text',{x:center,y:bar?193:182,class:'deck-digits'},'—');
  svg(el,'text',{x:center,y:bar?220:207,class:'deck-unit'},'km/h');
  svg(el,'text',{x:160,y:263,class:'deck-source'},'');
  return el
 }
 function update(el,last,sample=false){
  const n=last?.kmh,valid=Number.isFinite(n)&&n>=0&&n<=360&&(sample||['gps','obd'].includes(last.source));
  const key=valid?(sample?'demo':last.source)+Math.round(n):'-';
  const ar=doc.documentElement.lang.startsWith('ar');
  const locale=ar?'ar':'en';
  if(el.dataset.reading===key&&el.dataset.readingLocale===locale)return;
  el.dataset.reading=key;el.dataset.readingLocale=locale;
  const source=sample?(ar?'معاينة':'PREVIEW'):valid?last.source.toUpperCase():'';
  el.setAttribute('aria-label',valid?Math.round(n)+' '+(ar?'كم/س':'km/h')+' '+source:(ar?'السرعة غير متاحة':'Speed unavailable'));
  el.querySelector('.deck-digits').textContent=valid?String(Math.round(n)):'—';
  el.querySelector('.deck-source').textContent=valid?source:(ar?'بانتظار السرعة':'NO SIGNAL');
  if(el.dataset.design==='horizon-touring'){
   el.querySelectorAll('.deck-tour-segment').forEach((segment,i)=>segment.setAttribute('opacity',valid&&i<Math.floor(n/10)?1:.15));
   return
  }
  if(el.dataset.design==='crystal'){
   el.querySelectorAll('.deck-facet').forEach((facet,i)=>facet.setAttribute('opacity',valid&&i%20<Math.round(Math.round(n)/10)?1:.16));
   return
  }
  const marker=el.querySelector('.deck-marker');
  marker.setAttribute('visibility',valid?'visible':'hidden');
  if(valid){
   const fraction=Math.min(1,Math.round(n)/200);
   if(el.dataset.design==='neon-pulse'){
    const distance=348.708*fraction;
    const x=distance<138.708?22+distance*66/138.708:88+distance-138.708;
    const y=distance<138.708?211-distance*122/138.708:89;
    marker.setAttribute('transform','translate('+x+' '+y+')')
   }else marker.setAttribute('transform','rotate('+(225+fraction*270)+' 160 160)')
  }
  el.querySelector('.deck-load').setAttribute('stroke-dasharray',(valid?Math.min(100,Math.round(n)/2):0)+' 101')
 }
 function preview(host,theme,tokens){
  if(!designs.includes(theme))return false;
  host.replaceChildren();delete host.dataset.v3Frame;delete host.dataset.face;
  host.setAttribute('viewBox','0 0 320 320');
  host.setAttribute('aria-label',doc.documentElement.lang.startsWith('ar')?'معاينة عداد السرعة':'Speedometer preview');
  const dial=face(host,theme);
  dial.style.setProperty('--p7-accent',tokens.accent);
  dial.style.setProperty('--p7-bg',tokens.background);
  dial.style.color=tokens.ink;
  update(dial,{kmh:82},true);
  return true
 }
 root.TablohSignatureDials=Object.freeze({designs:Object.freeze(designs),face,update,preview});
})(globalThis);
