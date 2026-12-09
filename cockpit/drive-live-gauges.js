/* Drive-only instrument faces. The existing speed controller owns the value and source. */
(function(root){
 'use strict';
 const NS='http://www.w3.org/2000/svg', segmentCount=20, start=-138, sweep=276;
 const validReading=reading=>reading&&['gps','obd'].includes(reading.source)&&Number.isFinite(reading.kmh)&&reading.kmh>=0&&reading.kmh<=360;
 function instrumentState(reading){
  const value=validReading(reading)?Math.round(reading.kmh):null;
  // Extend the calibrated face at high speed instead of pegging the needle at 240
  // while the same live value continues to rise in the numeric window.
  const max=value!==null&&value>240?360:240, fraction=(value??0)/max;
  return {value,max,angle:start+fraction*sweep,segments:fraction*segmentCount};
 }
 if(typeof module==='object'&&module.exports)module.exports={instrumentState};
 const doc=root.document;
 if(!doc)return;
 const svg=(tag,attrs={})=>{
  const node=doc.createElementNS(NS,tag);
  for(const [key,v] of Object.entries(attrs))node.setAttribute(key,String(v));
  return node;
 };
 const point=(angle,r)=>[100+r*Math.sin(angle*Math.PI/180),100-r*Math.cos(angle*Math.PI/180)];
 const arc=(a,b,r)=>{
  const p=point(a,r),q=point(b,r);
  return 'M'+p.join(' ')+' A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+q.join(' ');
 };
 let freshest=null, paint=null;
 root.addEventListener('tabloh-speed',event=>{freshest=event.detail;paint?.(freshest)});
 function mount(){
  if(doc.body?.dataset.runtime!=='drive')return;
  const dial=doc.querySelector('.auto-cluster .dial');
  if(!dial||dial.querySelector('.drive-hybrid-face'))return;
  const face=svg('svg',{class:'drive-hybrid-face',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
  face.append(svg('circle',{class:'drive-gauge-bezel',cx:100,cy:100,r:97.6}),
   svg('circle',{class:'drive-gauge-inset',cx:100,cy:100,r:93.8}),
   svg('path',{class:'drive-gauge-rail',d:arc(start,start+sweep,87)}),
   svg('path',{class:'drive-gauge-tint',d:arc(start,start+sweep*.39,87)}),
   svg('path',{class:'drive-gauge-high',d:arc(start+sweep*.72,start+sweep,87)}));
  const ticks=svg('g'),labels=[];
  for(let i=0;i<=36;i++){
   const angle=start+i*sweep/36,major=i%6===0,p=point(angle,84),q=point(angle,major?78:81);
   ticks.append(svg('line',{class:major?'drive-gauge-major':'drive-gauge-minor',x1:p[0],y1:p[1],x2:q[0],y2:q[1]}));
   if(major){
    const [x,y]=point(angle,68),t=svg('text',{class:'drive-gauge-mark',x,y,'dominant-baseline':'central','text-anchor':'middle'});
    labels.push(t);ticks.append(t);
   }
  }
  const needle=svg('g',{class:'drive-gauge-needle'});
  needle.append(svg('path',{d:'M 99.2,61 L 98.4,30 L 100,22 L 101.6,30 L 100.8,61 Z'}));
  face.append(ticks,needle);
  dial.prepend(face);
  const bar=doc.createElement('div');bar.className='drive-sport-scale';bar.setAttribute('aria-hidden','true');
  const track=doc.createElement('div');track.className='drive-sport-track';
  const parts=[];
  for(let i=0;i<segmentCount;i++){const s=doc.createElement('i');parts.push(s);track.append(s)}
  const marks=doc.createElement('div');marks.className='drive-sport-marks';
  const barLabels=[0,1,2].map(()=>{const s=doc.createElement('span');marks.append(s);return s});
  bar.append(track,marks);dial.append(bar);
  let oldMax=null,oldValue=undefined;
  paint=reading=>{
   const state=instrumentState(reading);
   dial.dataset.liveGaugeReady=state.value===null?'false':'true';
   if(oldMax!==state.max){
    labels.forEach((node,i)=>{node.textContent=String(i*state.max/6)});
    barLabels.forEach((node,i)=>{node.textContent=String(i*state.max/2)});
    oldMax=state.max;
   }
   if(oldValue===state.value)return;
   oldValue=state.value;
   needle.style.setProperty('--drive-needle-angle',state.angle+'deg');
   parts.forEach((node,i)=>{node.style.setProperty('--drive-segment-fill',Math.max(0,Math.min(1,state.segments-i)))});
  };
  paint(freshest);
 }
 doc.addEventListener('tabloh-cockpit-ready',mount,{once:true});
 if(doc.readyState!=='loading')mount();
})(globalThis);
