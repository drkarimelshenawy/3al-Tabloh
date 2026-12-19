/* Digital Drive Mode faces; calibrated radius and live source are deliberately separate. */
(function(root){
'use strict';
const ids=Object.freeze(['track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud','pro-classic','pro-digital','pro-sport','pro-minimal']);
const numerals=Object.freeze([0,20,40,60,80,100,120,160,200]);
const NS='http://www.w3.org/2000/svg';
function state(kmh){
 const value=typeof kmh==='number'&&Number.isFinite(kmh)&&kmh>=0&&kmh<=360?Math.round(kmh):null;
 const scaleValue=value===null?null:Math.min(200,value);
 const fraction=scaleValue===null?null:scaleValue<=120?scaleValue/160:.75+(scaleValue-120)/320;
 return {value,scaleValue,fraction};
}
const configs={
 'track-sport':{blocks:40,gap:2},'pit-lane':{blocks:12,gap:4.5},
 'apex-gt':{ticks:56},'light-arc':{ticks:32,trace:true},
 'pro-classic':{ticks:40},'pro-digital':{numberOnly:true},'pro-sport':{blocks:24,gap:2.4,trace:true},'pro-minimal':{numberOnly:true},
 'road-sport':{blocks:48,gap:1,ticks:32},'blue-hud':{blocks:8,gap:1.8,ticks:48,trace:true,hud:true}
};
function geometry(id){
 const hud=id==='blue-hud';
 return hud?{cx:164,cy:132,rx:131,ry:99,from:-104,sweep:208,width:328,height:191}:{cx:120,cy:120,rx:103,ry:103,from:-134,sweep:268,width:240,height:240};
}
const deg=Math.PI/180;
const coords=(g,a,f)=>[(g.cx+Math.sin(a*deg)*g.rx*f).toFixed(3),(g.cy-Math.cos(a*deg)*g.ry*f).toFixed(3)];
const angle=(g,f)=>g.from+g.sweep*f;
const span=(g,a,b,f,reverse=false)=>'A'+(g.rx*f).toFixed(3)+' '+(g.ry*f).toFixed(3)+' 0 '+(b-a>180?1:0)+' '+(reverse?0:1)+' '+coords(g,reverse?a:b,f).join(' ');
const arc=(g,a,b,f)=>'M'+coords(g,a,f).join(' ')+span(g,a,b,f);
const band=(g,a,b,inner,outer)=>arc(g,a,b,outer)+'L'+coords(g,b,inner).join(' ')+span(g,a,b,inner,true)+'Z';
function cursorPosition(id,kmh){
 if(!ids.includes(id)||configs[id].numberOnly)return null;
 const s=state(kmh),g=geometry(id);return s.fraction===null?null:angle(g,s.fraction);
}
if(typeof module==='object'&&module.exports)module.exports={ids,numerals,state,cursorPosition};
const doc=root.document;if(!doc)return;
const el=(tag,cls)=>{const n=doc.createElement(tag);if(cls)n.className=cls;return n};
const svg=(tag,attrs)=>{const n=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
function construct(id,container,preview){
 const config=configs[id];if(!config||!ids.includes(id)||!container?.append)return null;
 const g=geometry(id),end=g.from+g.sweep;
 const wrapper=el('div','approved-speedometer'+(preview?' approved-speedometer-preview':' approved-speedometer-live'));
 wrapper.dataset.face=id;
 const frame=el('div','approved-speedometer-frame');
 wrapper.append(frame);
 if(!preview)wrapper.setAttribute('aria-hidden','true');
 const art=svg('svg',{viewBox:'0 0 '+g.width+' '+g.height,'aria-hidden':'true',focusable:false});
 frame.append(art);
 const path=(parent,kind,d,attrs={})=>{const n=svg('path',{class:kind,d,...attrs});parent.append(n);return n};
 if(config.hud){
  path(art,'as-hud-shell','M36 149 Q59 172 114 172 L139 186 H189 L214 172 Q269 172 292 149');
  path(art,'as-hud-top',arc(g,g.from,end,1.055));
 }else if(!config.numberOnly){
  art.append(svg('circle',{class:'as-bezel',cx:g.cx,cy:g.cy,r:115}));
  art.append(svg('circle',{class:'as-inset',cx:g.cx,cy:g.cy,r:111}));
 }
 if(!config.numberOnly)path(art,'as-track',arc(g,g.from,end,1));
 let trace=null;
 if(config.trace)trace=path(art,'as-trace',arc(g,g.from,end,1),{pathLength:1000});
 const parts=[],ticks=[];
 if(config.blocks)for(let i=0;i<config.blocks;i++){
  const a=g.from+g.sweep*i/config.blocks+config.gap*.5;
  const b=g.from+g.sweep*(i+1)/config.blocks-config.gap*.5;
  const inner=config.hud ? .56 : id==='track-sport' ? .91 : id==='pit-lane' ? .9 : .963;
  const outer=config.hud ? .948 : 1.015;
  path(art,'as-piece',band(g,a,b,inner,outer));
  const n=path(art,'as-piece-live',band(g,a,b,inner,outer));
  parts.push({n,a,b,inner,outer,until:null});
 }
 if(config.ticks)for(let i=0;i<=config.ticks;i++){
  const a=angle(g,i/config.ticks);
  const n=path(art,'as-tick','M'+coords(g,a,1.02).join(' ')+'L'+coords(g,a,.94).join(' '));
  if(id==='apex-gt')ticks.push({n,a});
 }
 const numbers=svg('g',{class:'as-numbers'});
 art.append(numbers);
 for(const v of config.numberOnly?[]:numerals){
  const a=angle(g,state(v).fraction);
  if(config.hud||id!=='pit-lane')path(numbers,'as-tick-main','M'+coords(g,a,1.04).join(' ')+'L'+coords(g,a,.91).join(' '));
  const [x,y]=coords(g,a,config.hud?1.16:.811);
  const n=svg('text',{x,y,'dominant-baseline':'central','text-anchor':'middle',class:'as-number','data-value':v});
  n.textContent=String(v);numbers.append(n);
 }
 const cursor=config.numberOnly?null:path(art,'as-cursor',band(g,g.from-1.45,g.from+1.45,.9,1.04));
 let digit,readout;
 if(preview){
  readout=el('div','approved-speedometer-number');
  digit=el('b');digit.textContent='—';const unit=el('span');unit.textContent='km/h';
  readout.dir='ltr';readout.append(digit,unit);frame.append(readout);
 }
 container.append(wrapper);
 let rendered=Symbol();
 function setSpeed(kmh){
  const s=state(kmh);if(s.value===rendered)return;
  rendered=s.value;
  wrapper.dataset.available=String(s.value!==null);
  wrapper.dataset.overScale=String(s.value!==null&&s.value>200);
  if(digit)digit.textContent=s.value===null?'—':String(s.value);
  const a=s.fraction===null?g.from:angle(g,s.fraction);
  cursor?.setAttribute('d',band(g,a-1.45,a+1.45,.90,1.045));
  if(trace)trace.style.setProperty('--as-unlit',String((1-(s.fraction??0))*1000));
  for(const {n,a:tick} of ticks)n.toggleAttribute('data-on',s.fraction!==null&&tick<=a);
  for(const part of parts){
   const until=Math.min(part.b,a);
   const now=s.fraction===null||until<=part.a?null:until;
   if(part.until===now)continue;
   part.until=now;
   part.n.toggleAttribute('data-on',now!==null);
   if(now!==null)part.n.setAttribute('d',band(g,part.a,now,part.inner,part.outer));
  }
 }
 setSpeed(null);
 return {setSpeed,destroy(){wrapper.remove()}};
}
// Named signature faces use the same geometry and reading validation as the hybrid deck.
function signature(id,container,preview){
 const api=root.TablohSignatureDials;
 if(!api?.designs.includes(id)||!container?.append)return null;
 const wrapper=el('div',preview?'signature-speedometer-preview':'signature-speedometer-live');
 wrapper.dataset.face=id;container.append(wrapper);
 const art=api.face(wrapper,id);
 // The automatic theme deck owns only its own .deck-face, never this independent face.
 art.setAttribute('class','signature-speedometer-face');
 api.update(art,null);
 return {setSpeed(kmh){api.update(art,{kmh},true)},setReading(reading){api.update(art,reading)},destroy(){wrapper.remove()}};
}
const mount=(id,container)=>construct(id,container,true)||signature(id,container,true);
root.TablohApprovedSpeedometers=Object.freeze({ids,mount,mountLive:(id,host)=>construct(id,host,false)||signature(id,host,false)});
let selected=null,dial=null,instance=null,lastSpeed=null,lastReading=null;
function paintReading(){if(instance?.setReading)instance.setReading(lastReading);else instance?.setSpeed(lastSpeed)}
function clearReading(){lastReading=null;lastSpeed=null;paintReading()}
function sync(){
 if(doc.body?.dataset.runtime!=='drive')return;
 const target=doc.querySelector('.auto-cluster .dial');if(!target)return;
 const raw=doc.body.dataset.cockpitGauge,isSignature=root.TablohSignatureDials?.designs.includes(raw)===true,id=ids.includes(raw)||isSignature?raw:null;
 if(selected===id&&dial===target)return;
 if(dial){delete dial.dataset.approvedSpeedometer;delete dial.dataset.signatureSpeedometer;}
 instance?.destroy();instance=null;selected=id;dial=target;
 if(!id)return;
 if(isSignature){dial.dataset.signatureSpeedometer=id;instance=signature(id,dial,false)}
 else{dial.dataset.approvedSpeedometer=id;instance=construct(id,dial,false)}
 paintReading();
}
root.addEventListener('tabloh-speed',event=>{
 const reading=event.detail;lastReading=!doc.hidden&&reading&&['obd','gps'].includes(reading.source)?reading:null;lastSpeed=lastReading?.kmh??null;paintReading();
});
doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearReading()});
root.addEventListener('pagehide',clearReading);
root.addEventListener('tabloh-active-vehicle',clearReading);
doc.addEventListener('tabloh-cockpit-ready',sync);
doc.addEventListener('tabloh-cockpit-theme-changed',sync);
if(doc.readyState!=='loading')sync();
})(typeof globalThis==='undefined'?this:globalThis);
