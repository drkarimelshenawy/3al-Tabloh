/* Original Al-Tabloh badge and production vector adaptations of the approved previews. */
(function(){'use strict';
const appScene = "<svg class=\"tabloh-startup-emblem\" viewBox=\"0 0 760 480\" aria-hidden=\"true\"><defs>\n<radialGradient id=\"boot-ambient\"><stop stop-color=\"#1b3448\" stop-opacity=\".9\"/><stop offset=\".48\" stop-color=\"#102331\" stop-opacity=\".48\"/><stop offset=\"1\" stop-color=\"#0b1420\" stop-opacity=\"0\"/></radialGradient>\n<linearGradient id=\"boot-outline\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#799baa\" stop-opacity=\".62\"/><stop offset=\"1\" stop-color=\"#16314a\" stop-opacity=\".08\"/></linearGradient>\n<linearGradient id=\"boot-warm\"><stop stop-color=\"#ff8949\" stop-opacity=\"0\"/><stop offset=\".43\" stop-color=\"#ff9b5e\" stop-opacity=\".34\"/><stop offset=\".54\" stop-color=\"#fff2d4\" stop-opacity=\".95\"/><stop offset=\".65\" stop-color=\"#fdb475\" stop-opacity=\".31\"/><stop offset=\"1\" stop-color=\"#f2824a\" stop-opacity=\"0\"/></linearGradient>\n<linearGradient id=\"boot-trim\" gradientUnits=\"userSpaceOnUse\" x1=\"188\" x2=\"572\" y1=\"372\" y2=\"372\"><stop stop-color=\"#fe9d53\" stop-opacity=\"0\"/><stop offset=\".34\" stop-color=\"#f6a068\"/><stop offset=\".51\" stop-color=\"#ffe9bf\"/><stop offset=\".66\" stop-color=\"#ff9850\"/><stop offset=\"1\" stop-color=\"#ff9c58\" stop-opacity=\"0\"/></linearGradient>\n<radialGradient id=\"boot-led\"><stop stop-color=\"#d5fbff\"/><stop offset=\".22\" stop-color=\"#4bd9fa\" stop-opacity=\".7\"/><stop offset=\"1\" stop-color=\"#29a2fc\" stop-opacity=\"0\"/></radialGradient>\n<filter id=\"boot-glow\" x=\"-100%\" y=\"-100%\" width=\"300%\" height=\"300%\"><feGaussianBlur stdDeviation=\"3.5\"/></filter>\n<clipPath id=\"boot-panels\"><path transform=\"translate(249 86) scale(.512)\" d=\"M34 286l7-72 38-27 88-20 36-32 62-13 56 9 10 47-52 36-30 79Zm266-65 18-68 28-14 28 6 26 15-7 29 27 14 62-29 19 28-36 23-108 61 12-48Z\"/></clipPath>\n</defs><ellipse cx=\"380\" cy=\"233\" rx=\"366\" ry=\"220\" fill=\"url(#boot-ambient)\"/>\n<g id=\"boot-dash\"><path d=\"M74 342Q126 314 202 313M558 313Q635 314 686 342M115 332Q170 382 231 382H529Q590 382 645 332\" fill=\"none\" stroke=\"url(#boot-outline)\"/><path d=\"M120 243a260 204 0 0 1 520 0\" fill=\"none\" stroke=\"#2a4052\" opacity=\".57\"/>\n<g id=\"boot-ticks\"></g><g style=\"font:9.5px system-ui;letter-spacing:.18em\" fill=\"#91a7b8\" text-anchor=\"middle\"><text x=\"100\" y=\"268\">0</text><text x=\"380\" y=\"36\">3AL-TABLOH</text><text x=\"660\" y=\"268\">240</text></g></g>\n<g id=\"boot-badge\"><image x=\"249\" y=\"86\" width=\"262\" height=\"262\"/></g>\n<g id=\"boot-lights\" style=\"mix-blend-mode:screen\"><ellipse cx=\"274\" cy=\"198\" rx=\"23\" ry=\"13\" fill=\"url(#boot-led)\"/><ellipse cx=\"342\" cy=\"198\" rx=\"34\" ry=\"12\" fill=\"url(#boot-led)\" transform=\"rotate(-13 342 198)\"/><ellipse cx=\"415\" cy=\"185\" rx=\"19\" ry=\"10\" fill=\"url(#boot-led)\" transform=\"rotate(-14 415 185)\"/><g transform=\"translate(249 86) scale(.512)\" fill=\"#84edff\" stroke=\"#dbfaff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"><path d=\"M41 208Q52 217 69 224L60 230 40 222Z\"/><path d=\"M139 225Q164 213 233 198L211 217 158 231Z\"/><path d=\"M303 197L315 198 333 188 348 189 332 199 309 204Z\"/></g></g>\n<g id=\"boot-reflect\" clip-path=\"url(#boot-panels)\" style=\"mix-blend-mode:screen\"><rect id=\"boot-sweep\" x=\"106\" y=\"145\" width=\"145\" height=\"117\" fill=\"url(#boot-warm)\" transform=\"skewX(-16)\"/></g>\n<g id=\"boot-accent\"><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"7\" filter=\"url(#boot-glow)\"/><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"1.6\"/></g></svg>";
const script=document.currentScript, entry=script?.dataset.startup;
const params=new URLSearchParams(location.search);
const kind=entry==='cockpit'?params.get('mode'):entry;
const cockpit=kind==='drive'||kind==='autohome';
if(cockpit&&window.TablohManagement?.allowed(kind)===false)return;
if(window.top!==window || (cockpit ? params.get('mode')!==kind || params.has('nearby') || params.has('panel') : kind!=='app'||location.search||!['','#/home'].includes(location.hash)))return;
const html=document.documentElement;
const cockpitDone=()=>{
 if(!cockpit)return;
 html.dataset.cockpitIntro='done';
 document.dispatchEvent?.(new Event('tabloh-startup-complete'));
};
const seen='3at:app-splash:seen';
if(kind==='app'){try{if(sessionStorage.getItem(seen))return}catch{}}
if(cockpit){
 html.dataset.driveEntry='cinematic';
 // The preparation panel is never a normal stage of the intro. On a failed
 // load only, bring back the existing recovery link instead of a dead end.
 const revealFailure=()=>setTimeout(()=>{
  if(html.getAttribute('data-cockpit-entry')==='pending')html.dataset.driveEntry='recovery';
 },2200);
 if(document.readyState==='complete')revealFailure();else window.addEventListener('load',revealFailure,{once:true});
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
if(motion.matches||document.hidden){cockpitDone();return}
const svgNS='http://www.w3.org/2000/svg';
const logo=new URL('./logo-round.png',script.src).href;
const dur=kind==='app'?3390:kind==='drive'?1740:1850;
function start(){
 if(motion.matches||document.hidden){cockpitDone();return}
 const layer=document.createElement('div');layer.id='tabloh-startup';layer.dataset.kind=kind;
 const stage=document.createElement('div');stage.className='tabloh-startup-stage';stage.setAttribute('aria-hidden','true');
 layer.append(stage);
 if(kind==='app'){
  stage.innerHTML=appScene;
  stage.querySelector('image').setAttribute('href',logo);
 }else if(kind==='drive'){
  stage.innerHTML=driveScene();
 }else{
  stage.innerHTML='<div class="tabloh-home-boot-halo"></div><div class="tabloh-home-boot-console"><div class="tabloh-home-boot-rail"><i></i><i></i><i></i></div><div class="tabloh-home-boot-core"><img alt=""><b>AutoHome</b></div><div class="tabloh-home-boot-rail"><i></i><i></i><i></i></div></div>';
  stage.querySelector('img').src=logo;
 }
 if(cockpit)html.dataset.cockpitIntro='playing';
 document.body.append(layer);
 if(getComputedStyle(layer).position!=='fixed'){layer.remove();cockpitDone();return}
 if(kind==='app'){try{sessionStorage.setItem(seen,'1')}catch{}}
 const on=(source,event,listener,opts)=>{source.addEventListener(event,listener,opts);cleanup.push(()=>source.removeEventListener(event,listener,opts))};
 const cleanup=[];let timer=0,ended=false,observer;
 function stop(){
  if(ended)return;ended=true;clearTimeout(timer);observer?.disconnect();
  for(const off of cleanup)off();layer.remove();cockpitDone();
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
  on(document,'tabloh-cockpit-blocked',stop);
  on(window,'tabloh-speed',e=>{if(Number.isFinite(e.detail?.kmh)&&e.detail.kmh>=3)stop()});
  on(window,'tabloh-drive-navigation-summary',e=>{if(e.detail?.active||e.detail?.guiding||e.detail?.phase==='guidance')stop()});
  on(window,'tabloh-navigation-route',stop);
  const blocking=()=>document.querySelector('dialog[open]');
  observer=new MutationObserver(()=>{if(blocking())stop()});
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 }
 // The vector is static DOM; CSS drives the sweep, route and fade.
 function play(){
  if(ended)return;
  layer.classList.add('is-playing');
  timer=setTimeout(stop,dur+150);
 }
 if(kind==='app')ignition(stage);
 play();
}

function driveScene(){
 const ticks=[];
 for(let i=0;i<=32;i++){
  const a=(200+i*140/32)*Math.PI/180,major=i%4===0;
  const point=r=>[360+Math.cos(a)*r,205+Math.sin(a)*r*.52].map(x=>x.toFixed(1)).join(' ');
  ticks.push('<path class="'+(major?'is-major':'')+'" d="M'+point(282)+'L'+point(major?266:274)+'"/>');
 }
 return '<svg viewBox="0 0 720 360" class="tabloh-drive-boot" role="presentation" aria-hidden="true">'
  +'<defs><linearGradient id="drive-boot-rim" x1="0%" y1="100%" x2="100%" y2="0%"><stop stop-color="#365363"/><stop offset=".37" stop-color="#688f9f"/><stop offset=".7" stop-color="#e6bf84"/><stop offset="1" stop-color="#688f9f"/></linearGradient>'
  +'<linearGradient id="drive-boot-lane"><stop stop-color="#497788" stop-opacity=".15"/><stop offset="1" stop-color="#a1cfea" stop-opacity=".75"/></linearGradient></defs>'
  +'<path class="tabloh-drive-rim" d="M95 155A282 147 0 0 1 625 155"/>'
  +'<g class="tabloh-drive-ticks">'+ticks.join('')+'</g>'
  +'<path class="tabloh-drive-route-ghost" d="M288 249c3-44 30-56 68-69 34-12 50-27 54-56"/>'
  +'<path class="tabloh-drive-route" pathLength="100" d="M288 249c3-44 30-56 68-69 34-12 50-27 54-56"/>'
  +'<g class="tabloh-drive-needle"><path d="M360 205 504 99 372 216Z"/><circle cx="360" cy="205" r="5"/></g>'
  +'<path class="tabloh-drive-heading" d="m359 171 16 43-16-10-16 10 16-43z"/>'
  +'<path class="tabloh-drive-signature" d="M263 255h74m46 0h74"/><circle class="tabloh-drive-mark" cx="360" cy="255" r="2.5"/>'
  +'<text class="tabloh-drive-wordmark" x="360" y="298" text-anchor="middle">Drive Mode</text></svg>';
}

function ignition(stage){
 const ticks=stage.querySelector('#boot-ticks'),groups=new Map();
 for(let i=0;i<47;i++){
  const d=i/46,a=Math.PI+d*Math.PI,major=i%5===0,warm=d>.79,key=Number(major)+2*Number(warm);
  const pt=(rx,ry)=>[380+Math.cos(a)*rx,243+Math.sin(a)*ry].map(v=>v.toFixed(2)).join(' ');
  const g=groups.get(key)||{path:'',major,warm};
  g.path+='M'+pt(260,204)+'L'+pt(major?239:249,major?183:193);groups.set(key,g);
 }
 for(const {path,major,warm} of groups.values()){
  const tick=document.createElementNS(svgNS,'path');
  tick.setAttribute('d',path);tick.setAttribute('fill','none');
  tick.setAttribute('stroke',warm?'#ff9b58':'#bfe2f5');
  tick.setAttribute('stroke-linecap','round');tick.setAttribute('stroke-width',major?'2.1':'1.05');
  ticks.append(tick);
 }
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
