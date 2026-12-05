/* Original Al-Tabloh badge and production vector adaptations of the approved previews. */
(function(){'use strict';
const appScene = "<svg class=\"tabloh-startup-emblem\" viewBox=\"0 0 760 480\" aria-hidden=\"true\"><defs>\n<radialGradient id=\"boot-ambient\"><stop stop-color=\"#1b3448\" stop-opacity=\".9\"/><stop offset=\".48\" stop-color=\"#102331\" stop-opacity=\".48\"/><stop offset=\"1\" stop-color=\"#0b1420\" stop-opacity=\"0\"/></radialGradient>\n<linearGradient id=\"boot-outline\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#799baa\" stop-opacity=\".62\"/><stop offset=\"1\" stop-color=\"#16314a\" stop-opacity=\".08\"/></linearGradient>\n<linearGradient id=\"boot-warm\"><stop stop-color=\"#ff8949\" stop-opacity=\"0\"/><stop offset=\".43\" stop-color=\"#ff9b5e\" stop-opacity=\".34\"/><stop offset=\".54\" stop-color=\"#fff2d4\" stop-opacity=\".95\"/><stop offset=\".65\" stop-color=\"#fdb475\" stop-opacity=\".31\"/><stop offset=\"1\" stop-color=\"#f2824a\" stop-opacity=\"0\"/></linearGradient>\n<linearGradient id=\"boot-trim\" gradientUnits=\"userSpaceOnUse\" x1=\"188\" x2=\"572\" y1=\"372\" y2=\"372\"><stop stop-color=\"#fe9d53\" stop-opacity=\"0\"/><stop offset=\".34\" stop-color=\"#f6a068\"/><stop offset=\".51\" stop-color=\"#ffe9bf\"/><stop offset=\".66\" stop-color=\"#ff9850\"/><stop offset=\"1\" stop-color=\"#ff9c58\" stop-opacity=\"0\"/></linearGradient>\n<radialGradient id=\"boot-led\"><stop stop-color=\"#d5fbff\"/><stop offset=\".22\" stop-color=\"#4bd9fa\" stop-opacity=\".7\"/><stop offset=\"1\" stop-color=\"#29a2fc\" stop-opacity=\"0\"/></radialGradient>\n<filter id=\"boot-glow\" x=\"-100%\" y=\"-100%\" width=\"300%\" height=\"300%\"><feGaussianBlur stdDeviation=\"3.5\"/></filter>\n<clipPath id=\"boot-panels\"><path transform=\"translate(249 86) scale(.512)\" d=\"M34 286l7-72 38-27 88-20 36-32 62-13 56 9 10 47-52 36-30 79Zm266-65 18-68 28-14 28 6 26 15-7 29 27 14 62-29 19 28-36 23-108 61 12-48Z\"/></clipPath>\n</defs><ellipse cx=\"380\" cy=\"233\" rx=\"366\" ry=\"220\" fill=\"url(#boot-ambient)\"/>\n<g id=\"boot-dash\"><path d=\"M74 342Q126 314 202 313M558 313Q635 314 686 342M115 332Q170 382 231 382H529Q590 382 645 332\" fill=\"none\" stroke=\"url(#boot-outline)\"/><path d=\"M120 243a260 204 0 0 1 520 0\" fill=\"none\" stroke=\"#2a4052\" opacity=\".57\"/>\n<g id=\"boot-ticks\"></g><g style=\"font:9.5px system-ui;letter-spacing:.18em\" fill=\"#91a7b8\" text-anchor=\"middle\"><text x=\"100\" y=\"268\">0</text><text x=\"380\" y=\"36\">3AL-TABLOH</text><text x=\"660\" y=\"268\">240</text></g></g>\n<g id=\"boot-badge\"><image x=\"249\" y=\"86\" width=\"262\" height=\"262\"/></g>\n<g id=\"boot-lights\" style=\"mix-blend-mode:screen\"><ellipse cx=\"274\" cy=\"198\" rx=\"23\" ry=\"13\" fill=\"url(#boot-led)\"/><ellipse cx=\"342\" cy=\"198\" rx=\"34\" ry=\"12\" fill=\"url(#boot-led)\" transform=\"rotate(-13 342 198)\"/><ellipse cx=\"415\" cy=\"185\" rx=\"19\" ry=\"10\" fill=\"url(#boot-led)\" transform=\"rotate(-14 415 185)\"/><g transform=\"translate(249 86) scale(.512)\" fill=\"#84edff\" stroke=\"#dbfaff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"><path d=\"M41 208Q52 217 69 224L60 230 40 222Z\"/><path d=\"M139 225Q164 213 233 198L211 217 158 231Z\"/><path d=\"M303 197L315 198 333 188 348 189 332 199 309 204Z\"/></g></g>\n<g id=\"boot-reflect\" clip-path=\"url(#boot-panels)\" style=\"mix-blend-mode:screen\"><rect id=\"boot-sweep\" x=\"106\" y=\"145\" width=\"145\" height=\"117\" fill=\"url(#boot-warm)\" transform=\"skewX(-16)\"/></g>\n<g id=\"boot-accent\"><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"7\" filter=\"url(#boot-glow)\"/><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"1.6\"/></g></svg>";
const script=document.currentScript, kind=script?.dataset.startup;
const params=new URLSearchParams(location.search);
if(window.top!==window || (kind==='drive' ? params.get('mode')!=='drive' : kind!=='app'||location.search||!['','#/home'].includes(location.hash)))return;
const seen='3at:app-splash:seen';
if(kind==='app'){try{if(sessionStorage.getItem(seen))return}catch{}}
if(kind==='drive'){
 const html=document.documentElement;
 html.dataset.driveEntry='cinematic';
 // The preparation panel is never a normal stage of the intro. On a failed
 // load only, bring back the existing recovery link instead of a dead end.
 const revealFailure=()=>setTimeout(()=>{
  if(html.getAttribute('data-cockpit-entry')==='pending')html.dataset.driveEntry='recovery';
 },2200);
 if(document.readyState==='complete')revealFailure();else window.addEventListener('load',revealFailure,{once:true});
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
if(motion.matches||document.hidden)return;
const svgNS='http://www.w3.org/2000/svg';
const logo=new URL('./logo-round.png',script.src).href;
const dur=kind==='app'?3390:3210;
const clamp=x=>Math.max(0,Math.min(1,x)), ease=x=>{x=clamp(x);return x*x*(3-2*x)}, progress=(t,a,b)=>ease((t-a)/(b-a)), mix=(a,b,s)=>a+(b-a)*s;

function start(){
 if(motion.matches||document.hidden)return;
 const layer=document.createElement('div');layer.id='tabloh-startup';layer.dataset.kind=kind;
 const stage=document.createElement('div');stage.className='tabloh-startup-stage';stage.setAttribute('aria-hidden','true');
 layer.append(stage);
 if(kind==='app'){
  stage.innerHTML=appScene;
  stage.querySelector('image').setAttribute('href',logo);
 }else{
  const photo=document.createElement('img');photo.className='tabloh-startup-photo';photo.alt='';
  photo.decoding='async';photo.fetchPriority='high';
  photo.addEventListener('load',()=>photo.classList.add('is-loaded'),{once:true});
  photo.src=new URL('./startup-night-road.webp',script.src).href;
  stage.append(photo);
 }
 document.body.append(layer);
 if(getComputedStyle(layer).position!=='fixed'){layer.remove();return}
 if(kind==='app'){try{sessionStorage.setItem(seen,'1')}catch{}}
 const pick=id=>stage.querySelector('#boot-'+id);
 const on=(source,event,listener,opts)=>{source.addEventListener(event,listener,opts);cleanup.push(()=>source.removeEventListener(event,listener,opts))};
 const cleanup=[];let frame=0,timer=0,ended=false,observer;
 function stop(){
  if(ended)return;ended=true;cancelAnimationFrame(frame);clearTimeout(timer);observer?.disconnect();
  for(const off of cleanup)off();layer.remove();
 }
 on(window,'pointerdown',stop,true);
 on(window,'keydown',e=>{if(e.key!=='Tab')stop()},true);
 on(window,'pagehide',stop);
 on(document,'visibilitychange',()=>{if(document.hidden)stop()});
 if(motion.addEventListener)on(motion,'change',()=>{if(motion.matches)stop()});
 if(kind==='app'){
  on(window,'hashchange',()=>{if(!['','#/home'].includes(location.hash))stop()});
  // Do not cover a real update, maintenance or settings dialog.
  const blocking=()=>document.querySelector('dialog[open], .sheet-shade, .notification-layer, .startup-error');
  if(blocking()){stop();return}
  observer=new MutationObserver(()=>{if(blocking())stop()});
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 }else{
  on(window,'tabloh-speed',e=>{if(Number.isFinite(e.detail?.kmh)&&e.detail.kmh>=3)stop()});
  on(window,'tabloh-drive-navigation-summary',e=>{if(e.detail?.active||e.detail?.guiding||e.detail?.phase==='guidance')stop()});
  on(window,'tabloh-navigation-route',stop);
 }
 const paint=kind==='app'?ignition(stage,pick):drive(stage);
 let startAt;timer=setTimeout(stop,dur+200);
 const draw=now=>{if(ended)return;if(startAt===undefined)startAt=now;const t=now-startAt;
  if(t>=dur){stop();return}
  try{paint(t,layer);frame=requestAnimationFrame(draw)}catch{stop()}
 };
 try{paint(0,layer);frame=requestAnimationFrame(draw)}catch{stop()}
}

function ignition(stage,pick){
 const ticks=pick('ticks'),dash=pick('dash'),badge=pick('badge'),lights=pick('lights'),reflection=pick('reflect'),sweep=pick('sweep'),accent=pick('accent');
 const lines=Array.from({length:47},(_,i)=>{
  const d=i/46,a=Math.PI+d*Math.PI,line=document.createElementNS(svgNS,'line');
  const p=(rx,ry)=>[380+Math.cos(a)*rx,243+Math.sin(a)*ry],major=i%5===0,[x1,y1]=p(260,204),[x2,y2]=p(major?239:249,major?183:193);
  for(const [k,v] of Object.entries({x1,y1,x2,y2,stroke:d>.79?'#ff9b58':'#bfe2f5','stroke-linecap':'round','stroke-width':major?2.1:1.05}))line.setAttribute(k,v);
  ticks.append(line);return line;
 });
 const pulse=(t,a,b,c,d)=>progress(t,a,b)*(1-progress(t,c,d));
 return (t,layer)=>{
  const light=Math.max(pulse(t,160,285,445,600)*.98,pulse(t,730,855,1020,1170)*.98,progress(t,1330,1450)*.73);
  lights.style.opacity=light*(1-progress(t,2680,3080));
  dash.style.opacity=progress(t,1570,1910)*(1-progress(t,2450,2870)*.72);
  for(let i=0;i<lines.length;i++){const d=i/46;lines[i].style.opacity=.06+progress(t,1580+d*520,1810+d*520)*(d>.79?.88:.76)}
  badge.style.opacity=progress(t,1760,2430);badge.style.filter='brightness('+mix(.12,1,progress(t,1790,2410))+')';
  const moving=progress(t,1630,2450);reflection.style.opacity=Math.sin(Math.PI*moving)*.85;sweep.setAttribute('x',76+moving*510);
  accent.style.opacity=progress(t,2230,2470)*(1-progress(t,2680,3090));
  layer.style.opacity=1-progress(t,2560,3390);
 };
}

function drive(stage){
 const photo=stage.firstElementChild;
 // Land on the real map/compass in the existing UI. Never replace navigation or request location.
 let anchor=null;
 return (t,layer)=>{
  const pull=progress(t,870,2850);
  if(t>=700&&!anchor){
   const target=document.querySelector('.precision-ui .nav-compass, .auto-nav .nav-compass');
   const b=target?.getBoundingClientRect();
   if(b?.width>=72&&b.height>=56&&b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight)anchor=target;
  }
  const b=anchor?.getBoundingClientRect();
  if(b){
   stage.style.left=mix(0,b.left,pull)+'px';stage.style.top=mix(0,b.top,pull)+'px';
   stage.style.width=mix(innerWidth,b.width,pull)+'px';stage.style.height=mix(innerHeight,b.height,pull)+'px';
   stage.style.borderRadius=11*pull+'px';
  }
  layer.style.setProperty('--startup-veil',String(1-progress(t,1100,2340)));
  stage.style.opacity=1-progress(t,b?2330:1370,dur);
  const travel=progress(t,0,2050);
  photo.style.transform='translateY('+mix(0,1.35,travel)+'%) scale('+mix(1.012,1.09,travel)+')';
 };
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
