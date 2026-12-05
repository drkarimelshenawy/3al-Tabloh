/* Original Al-Tabloh badge and production vector adaptations of the approved previews. */
(function(){'use strict';
const appScene = "<svg class=\"tabloh-startup-emblem\" viewBox=\"0 0 760 480\" aria-hidden=\"true\"><defs>\n<radialGradient id=\"boot-ambient\"><stop stop-color=\"#1b3448\" stop-opacity=\".9\"/><stop offset=\".48\" stop-color=\"#102331\" stop-opacity=\".48\"/><stop offset=\"1\" stop-color=\"#0b1420\" stop-opacity=\"0\"/></radialGradient>\n<linearGradient id=\"boot-outline\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#799baa\" stop-opacity=\".62\"/><stop offset=\"1\" stop-color=\"#16314a\" stop-opacity=\".08\"/></linearGradient>\n<linearGradient id=\"boot-warm\"><stop stop-color=\"#ff8949\" stop-opacity=\"0\"/><stop offset=\".43\" stop-color=\"#ff9b5e\" stop-opacity=\".34\"/><stop offset=\".54\" stop-color=\"#fff2d4\" stop-opacity=\".95\"/><stop offset=\".65\" stop-color=\"#fdb475\" stop-opacity=\".31\"/><stop offset=\"1\" stop-color=\"#f2824a\" stop-opacity=\"0\"/></linearGradient>\n<linearGradient id=\"boot-trim\" gradientUnits=\"userSpaceOnUse\" x1=\"188\" x2=\"572\" y1=\"372\" y2=\"372\"><stop stop-color=\"#fe9d53\" stop-opacity=\"0\"/><stop offset=\".34\" stop-color=\"#f6a068\"/><stop offset=\".51\" stop-color=\"#ffe9bf\"/><stop offset=\".66\" stop-color=\"#ff9850\"/><stop offset=\"1\" stop-color=\"#ff9c58\" stop-opacity=\"0\"/></linearGradient>\n<radialGradient id=\"boot-led\"><stop stop-color=\"#d5fbff\"/><stop offset=\".22\" stop-color=\"#4bd9fa\" stop-opacity=\".7\"/><stop offset=\"1\" stop-color=\"#29a2fc\" stop-opacity=\"0\"/></radialGradient>\n<filter id=\"boot-glow\" x=\"-100%\" y=\"-100%\" width=\"300%\" height=\"300%\"><feGaussianBlur stdDeviation=\"3.5\"/></filter>\n<clipPath id=\"boot-panels\"><path transform=\"translate(249 86) scale(.512)\" d=\"M34 286l7-72 38-27 88-20 36-32 62-13 56 9 10 47-52 36-30 79Zm266-65 18-68 28-14 28 6 26 15-7 29 27 14 62-29 19 28-36 23-108 61 12-48Z\"/></clipPath>\n</defs><ellipse cx=\"380\" cy=\"233\" rx=\"366\" ry=\"220\" fill=\"url(#boot-ambient)\"/>\n<g id=\"boot-dash\"><path d=\"M74 342Q126 314 202 313M558 313Q635 314 686 342M115 332Q170 382 231 382H529Q590 382 645 332\" fill=\"none\" stroke=\"url(#boot-outline)\"/><path d=\"M120 243a260 204 0 0 1 520 0\" fill=\"none\" stroke=\"#2a4052\" opacity=\".57\"/>\n<g id=\"boot-ticks\"></g><g style=\"font:9.5px system-ui;letter-spacing:.18em\" fill=\"#91a7b8\" text-anchor=\"middle\"><text x=\"100\" y=\"268\">0</text><text x=\"380\" y=\"36\">3AL-TABLOH</text><text x=\"660\" y=\"268\">240</text></g></g>\n<g id=\"boot-badge\"><image x=\"249\" y=\"86\" width=\"262\" height=\"262\"/></g>\n<g id=\"boot-lights\" style=\"mix-blend-mode:screen\"><ellipse cx=\"274\" cy=\"198\" rx=\"23\" ry=\"13\" fill=\"url(#boot-led)\"/><ellipse cx=\"342\" cy=\"198\" rx=\"34\" ry=\"12\" fill=\"url(#boot-led)\" transform=\"rotate(-13 342 198)\"/><ellipse cx=\"415\" cy=\"185\" rx=\"19\" ry=\"10\" fill=\"url(#boot-led)\" transform=\"rotate(-14 415 185)\"/><g transform=\"translate(249 86) scale(.512)\" fill=\"#84edff\" stroke=\"#dbfaff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"><path d=\"M41 208Q52 217 69 224L60 230 40 222Z\"/><path d=\"M139 225Q164 213 233 198L211 217 158 231Z\"/><path d=\"M303 197L315 198 333 188 348 189 332 199 309 204Z\"/></g></g>\n<g id=\"boot-reflect\" clip-path=\"url(#boot-panels)\" style=\"mix-blend-mode:screen\"><rect id=\"boot-sweep\" x=\"106\" y=\"145\" width=\"145\" height=\"117\" fill=\"url(#boot-warm)\" transform=\"skewX(-16)\"/></g>\n<g id=\"boot-accent\"><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"7\" filter=\"url(#boot-glow)\"/><path d=\"M188 372H572\" stroke=\"url(#boot-trim)\" stroke-width=\"1.6\"/></g></svg>";
const driveScene = "<svg id=\"boot-road\" viewBox=\"0 0 900 520\" preserveAspectRatio=\"xMidYMid slice\">\n<defs>\n<linearGradient id=\"boot-sky\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#060d1b\"/><stop offset=\".67\" stop-color=\"#182d49\"/><stop offset=\"1\" stop-color=\"#956c59\"/></linearGradient>\n<linearGradient id=\"boot-ground\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#162332\"/><stop offset=\"1\" stop-color=\"#080c12\"/></linearGradient>\n<linearGradient id=\"boot-asphalt\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#18232d\"/><stop offset=\"1\" stop-color=\"#090f18\"/></linearGradient>\n<linearGradient id=\"boot-paint\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#807d71\" stop-opacity=\".42\"/><stop offset=\".52\" stop-color=\"#d2cbc0\" stop-opacity=\".84\"/><stop offset=\"1\" stop-color=\"#7e8b97\"/></linearGradient>\n<linearGradient id=\"boot-hood\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#212e3f\"/><stop offset=\".24\" stop-color=\"#0d1723\"/><stop offset=\"1\" stop-color=\"#020609\"/></linearGradient>\n<radialGradient id=\"boot-haze\"><stop stop-color=\"#f3ae7b\" stop-opacity=\".37\"/><stop offset=\"1\" stop-color=\"#d28a62\" stop-opacity=\"0\"/></radialGradient>\n<radialGradient id=\"boot-beamlight\" cx=\".49\" cy=\".83\" r=\".69\"><stop stop-color=\"#dfb490\" stop-opacity=\".20\"/><stop offset=\"1\" stop-color=\"#ded5be\" stop-opacity=\"0\"/></radialGradient>\n<radialGradient id=\"boot-vignette\"><stop offset=\".33\" stop-color=\"#02070b\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#02070b\" stop-opacity=\".76\"/></radialGradient>\n<clipPath id=\"boot-asphaltClip\"><path d=\"M461 229C481 250 508 272 459 318C350 415 202 481 69 520H852C776 455 699 401 626 351C540 292 535 244 465 229Z\"/></clipPath>\n</defs>\n<rect width=\"900\" height=\"260\" fill=\"url(#boot-sky)\"/><ellipse cx=\"455\" cy=\"226\" rx=\"249\" ry=\"76\" fill=\"url(#boot-haze)\"/>\n<g opacity=\".44\" fill=\"#d3e8ff\"><circle cx=\"341\" cy=\"119\" r=\".95\"/><circle cx=\"465\" cy=\"124\" r=\".74\"/><circle cx=\"552\" cy=\"97\" r=\"1\"/><circle cx=\"590\" cy=\"144\" r=\".76\"/><circle cx=\"415\" cy=\"84\" r=\".6\"/><circle cx=\"726\" cy=\"107\" r=\".92\"/><circle cx=\"235\" cy=\"89\" r=\".68\"/></g>\n<path d=\"M0 222L91 183L160 198L218 150L253 167L322 210L350 205L397 224L457 228L490 217L560 193L624 181L690 139L723 161L792 148L900 210V270H0Z\" fill=\"#20293b\"/>\n<path d=\"M0 224L87 199L140 204L176 196L227 212L305 219L359 208L420 219L462 229L516 221L573 205L607 208L655 190L729 199L777 187L900 211V520H0Z\" fill=\"url(#boot-ground)\"/>\n<path d=\"M0 275Q191 233 449 230M471 231Q694 243 900 277\" stroke=\"#668099\" opacity=\".11\" fill=\"none\"/>\n<path d=\"M461 229C481 250 508 272 459 318C350 415 202 481 69 520H852C776 455 699 401 626 351C540 292 535 244 465 229Z\" fill=\"url(#boot-asphalt)\"/>\n<rect y=\"230\" width=\"900\" height=\"290\" fill=\"url(#boot-beamlight)\" clip-path=\"url(#boot-asphaltClip)\"/>\n<path d=\"M461 231C485 250 505 276 457 319C348 415 200 480 73 519M464 231C534 245 541 293 625 352C698 401 777 455 847 519\" fill=\"none\" stroke=\"url(#boot-paint)\" stroke-width=\"1.8\"/>\n<g id=\"boot-stripes\" fill=\"url(#boot-paint)\"></g>\n<g id=\"boot-posts\" fill=\"#eea66a\"></g>\n<path d=\"M280 520Q380 491 496 498Q580 497 667 520Z\" fill=\"url(#boot-hood)\" stroke=\"#49637a\" stroke-opacity=\".32\"/>\n<rect width=\"900\" height=\"520\" fill=\"url(#boot-vignette)\"/>\n</svg>\n<svg id=\"boot-map\" viewBox=\"0 0 900 520\" preserveAspectRatio=\"xMidYMid slice\"><defs>\n<radialGradient id=\"boot-mapBg\"><stop stop-color=\"#1a3545\"/><stop offset=\"1\" stop-color=\"#0d202d\"/></radialGradient>\n<linearGradient id=\"boot-routePaint\" x2=\"0\" y2=\"100%\"><stop stop-color=\"#92eff7\"/><stop offset=\"1\" stop-color=\"#3ab7df\"/></linearGradient>\n</defs><rect width=\"900\" height=\"520\" fill=\"url(#boot-mapBg)\"/><g fill=\"#213e46\" stroke=\"#385158\" stroke-width=\"1\" opacity=\".75\">\n<path d=\"M0 36L259 15L317 94L251 178L110 213L0 180ZM609 27L861 0L900 90V209L722 223L635 155ZM0 331L156 306L254 334L324 504L287 520H0ZM662 297L797 279L900 302V520H628L599 406Z\"/></g>\n<path d=\"M581 -20Q534 118 574 214T513 539\" fill=\"none\" stroke=\"#164259\" stroke-width=\"45\"/><path d=\"M581 -20Q534 118 574 214T513 539\" fill=\"none\" stroke=\"#22576c\" stroke-width=\"2\" opacity=\".62\"/>\n<g id=\"boot-roads\" stroke=\"#56616b\" stroke-width=\"2\" fill=\"none\" opacity=\".70\"></g>\n<g fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M142 490L281 389L372 355L391 232L464 175L512 67L613 35\" stroke=\"#091824\" stroke-width=\"18\"/><path d=\"M142 490L281 389L372 355L391 232L464 175L512 67L613 35\" stroke=\"url(#boot-routePaint)\" stroke-width=\"8\"/></g>\n<circle cx=\"512\" cy=\"67\" r=\"8\" fill=\"#d8fbff\" stroke=\"#104158\" stroke-width=\"3\"/>\n<g transform=\"translate(389 247) rotate(13)\"><circle r=\"26\" fill=\"#4bd9fa\" fill-opacity=\".14\"/><path d=\"M0 -17L12 13L0 8L-12 13Z\" fill=\"#fff\" stroke=\"#072337\" stroke-width=\"2\"/></g>\n<circle cx=\"389\" cy=\"247\" r=\"25\" fill=\"none\" stroke=\"#88e8fe\" stroke-opacity=\".23\"/>\n</svg>";
const script=document.currentScript, kind=script?.dataset.startup;
const params=new URLSearchParams(location.search);
if(window.top!==window || (kind==='drive' ? params.get('mode')!=='drive' : kind!=='app'||location.search||!['','#/home'].includes(location.hash)))return;
const seen='3at:app-splash:seen';
if(kind==='app'){try{if(sessionStorage.getItem(seen))return}catch{}}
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
 // Static SVGs only. The badge URL comes from this script's same-origin asset directory.
 stage.innerHTML=kind==='app'?appScene:driveScene;
 if(kind==='app')stage.querySelector('image').setAttribute('href',logo);
 const skip=document.createElement('button');skip.className='tabloh-startup-skip';skip.type='button';
 let en=document.documentElement.lang==='en';try{en=localStorage.getItem('3at-lang')==='en'}catch{}
 skip.lang=en?'en':'ar';skip.textContent=en?'Skip intro':'تخطي المقدمة';
 layer.append(stage,skip);document.body.append(layer);
 if(getComputedStyle(layer).position!=='fixed'){layer.remove();return}
 if(kind==='app'){try{sessionStorage.setItem(seen,'1')}catch{}}
 const pick=id=>stage.querySelector('#boot-'+id);
 const on=(source,event,listener,opts)=>{source.addEventListener(event,listener,opts);cleanup.push(()=>source.removeEventListener(event,listener,opts))};
 const cleanup=[];let frame=0,timer=0,ended=false,observer;
 function stop(){
  if(ended)return;ended=true;cancelAnimationFrame(frame);clearTimeout(timer);observer?.disconnect();
  for(const off of cleanup)off();layer.remove();
 }
 on(skip,'click',stop);
 on(window,'pointerdown',e=>{if(e.target!==skip)stop()},true);
 on(window,'keydown',e=>{if(e.key!=='Tab'&&!(e.target===skip&&(e.key==='Enter'||e.key===' ')))stop()},true);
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
 const paint=kind==='app'?ignition(stage,pick):drive(stage,pick);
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

function drive(stage,pick){
 const stripes=pick('stripes'),posts=pick('posts');
 const elements=(n,tag,parent)=>Array.from({length:n},()=>{const e=document.createElementNS(svgNS,tag);parent.append(e);return e});
 const lanes=elements(12,'path',stripes),markers=elements(20,'circle',posts);
 const lane=d=>[465+63*Math.sin(d*d*3.55)-5*d*d,229+300*d*d];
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
  const offset=Math.min(t,2110)/4800;
  for(let i=0;i<lanes.length;i++){const d=(i/lanes.length+offset)%1,[x,y]=lane(d),[xx,yy]=lane(d+.034),w=1.2+d*d*5;
   lanes[i].setAttribute('d','M'+(x-w*.5)+' '+y+'L'+(x+w*.5)+' '+y+'L'+(xx+w*.78)+' '+yy+'L'+(xx-w*.78)+' '+yy+'Z');
   lanes[i].style.opacity=progress(d,0,.11)*(1-progress(d,.87,1));
  }
  for(let i=0;i<markers.length;i++){const d=(Math.floor(i/2)/10+offset)%1,[x,y]=lane(d),q=d*d,e=markers[i];
   e.setAttribute('cx',x+(i%2?1:-1)*(8+q*340));e.setAttribute('cy',y-9*q);e.setAttribute('r',.45+q*1.45);
   e.style.opacity=progress(d,.06,.67)*(1-progress(d,.8,1));
  }
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
