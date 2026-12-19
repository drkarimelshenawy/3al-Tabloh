/* Circuit-specific artwork over the same verified Drive speed readout. */
(function(root){
'use strict';
const d=root.document,svgNS='http://www.w3.org/2000/svg';
const arc='M33 178 A97 97 0 1 1 187 178';
function node(tag,attrs={}){
 const n=d.createElementNS(svgNS,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);return n;
}
function mount(){
 if(d.body.dataset.runtime!=='drive')return;
 const hero=d.querySelector('.auto-cluster > .hero-tile'),dial=hero?.querySelector('.dial'),value=dial?.querySelector('.dial-inner > b'),unit=dial?.querySelector('.dial-inner > span');
 if(!value||!unit||dial.querySelector('.circuit-ring'))return;
 const svg=node('svg',{class:'circuit-ring',viewBox:'0 0 220 220','aria-hidden':'true',focusable:'false'});
 const track=node('path',{d:arc,pathLength:'100',class:'circuit-ring-track'});
 const fill=node('path',{d:arc,pathLength:'100',class:'circuit-ring-fill','stroke-dashoffset':'100'});
 svg.append(track,fill);dial.prepend(svg);
 const wordmark=d.createElement('strong');wordmark.className='circuit-face-wordmark';wordmark.textContent='ع التابلوه';wordmark.dir='rtl';hero.prepend(wordmark);
 const pin=node('svg',{class:'circuit-face-pin',viewBox:'0 0 48 44','aria-hidden':'true',focusable:'false'});
 pin.append(node('ellipse',{cx:24,cy:37,rx:18,ry:4}),node('path',{d:'M24 33C21 28 14 22 14 17a10 10 0 1 1 20 0c0 5-7 11-10 16Z'}),node('circle',{cx:24,cy:17,r:3}));hero.append(pin);
 const repaint=()=>{
  const raw=(value.textContent||'').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
  const speed=/^\d{1,3}$/.test(raw)?Number(raw):null;
  fill.setAttribute('stroke-dashoffset',String(speed===null?100:100-100*Math.min(speed,160)/160));
  const enabled=d.body.dataset.p7Theme==='circuit'&&root.TablohAppearanceRuntime?.current('drive')?.appearance.gauge==='theme';
  dial.toggleAttribute('data-circuit-face',enabled);
  if(enabled&&d.documentElement.lang.startsWith('ar')){
   const p=root.TablohAppearanceRuntime?.current('drive')?.appearance;
   const text=speed===null?'—':new Intl.NumberFormat('ar-EG',{numberingSystem:p?.digits==='western'?'latn':'arab'}).format(speed);
   if(value.textContent!==text)value.textContent=text;
  }
 };
 const observer=new MutationObserver(repaint);observer.observe(value,{childList:true,characterData:true,subtree:true});
 d.addEventListener('tabloh-p7-appearance-changed',repaint);
 root.addEventListener('pagehide',e=>{if(!e.persisted)observer.disconnect()});
 repaint();
}
d.addEventListener('tabloh-cockpit-ready',mount);
})(globalThis);
