/* Present the real compact navigation summary; this module never starts a route or sensor. */
(function(root){
 'use strict';
 const doc=root.document;
 if(!doc)return;
 const active=()=>['night-gt','day-sport'].includes(doc.body?.dataset.cockpitTheme);
 const applied=()=>doc.body?.dataset.runtime==='drive'&&active();
 const art=(pathData)=>{
  const ns='http://www.w3.org/2000/svg';
  const svg=doc.createElementNS(ns,'svg');
  const path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');
  svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
  path.setAttribute('d',pathData);svg.append(path);return svg;
 };
 let ribbon=null,line=null,current=null;
 function paint(){
  if(!ribbon||!line)return;
  const {phase,tripLabel}=current||{};
  const value=typeof tripLabel==='string'&&phase==='guidance'?tripLabel.trim().slice(0,105):'';
  if(line.textContent!==value)line.textContent=value;
  if(ribbon.hidden!==(!value||!applied()))ribbon.hidden=!value||!applied();
 }
 function init(){
  if(doc.body?.dataset.runtime!=='drive')return;
  const status=doc.querySelector('.runtime-bar.auto-status'),map=doc.querySelector('.auto-nav .nav-compass');
  if(!status||!map||ribbon)return;
  const brand=doc.createElement('div');brand.className='drive-reference-brand';
  const title=doc.createElement('bdi');title.textContent=doc.documentElement.lang==='en'?'3al-Tabloh':'عَ التابلوه';
  brand.append(art('M3 13v6m18-6v6M5 12l2-5h10l2 5M3 13l2-1h14l2 1v4H3zm3 2h2m8 0h2'),title);
  status.prepend(brand);
  ribbon=doc.createElement('div');ribbon.className='drive-reference-eta';ribbon.hidden=true;ribbon.dir='auto';
  // Existing directions announce the source information, so its duplicate ribbon is decorative to AT.
  ribbon.setAttribute('aria-hidden','true');
  line=doc.createElement('span');
  ribbon.append(art('M12 22s-7-6.1-7-12a7 7 0 1 1 14 0c0 5.9-7 12-7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'),line);
  map.append(ribbon);paint();
 }
 root.addEventListener('tabloh-drive-navigation-summary',event=>{current=event.detail;paint()});
 doc.addEventListener('tabloh-cockpit-theme-changed',paint);
 doc.addEventListener('tabloh-cockpit-ready',init,{once:true});
 if(doc.readyState!=='loading'&&doc.body?.dataset.runtime&&doc.querySelector('.auto-stage'))init();
})(globalThis);
