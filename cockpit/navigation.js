/* User-initiated directions handoff; no tracking, map SDK, location read or storage. */
(function(root){
 'use strict';
 const MODES=Object.freeze(['driving','walking','transit']);
 const BASE='https://www.google.com/maps/dir/?';
 function destinationText(value){
  if(typeof value!=='string'||/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/u.test(value))return '';
  const clean=value.trim().replace(/ +/g,' ');
  return clean.length>0&&clean.length<=160?clean:'';
 }
 function buildDirectionsUrl(destination,mode,avoidTolls=false,avoidHighways=false){
  const place=destinationText(destination);
  if(!place)return null;
  const selected=MODES.includes(mode)?mode:'driving';
  const params=new URLSearchParams({api:'1',destination:place,travelmode:selected,dir_action:'navigate'});
  if(selected==='driving'){
   const avoided=[];
   if(avoidTolls===true)avoided.push('tolls');
   if(avoidHighways===true)avoided.push('highways');
   if(avoided.length)params.set('avoid',avoided.join(','));
  }
  return BASE+params.toString();
 }
 // Waze accepts literal latitude/longitude as ll; place names are encoded as q.
 function buildWazeUrl(destination){
  const place=destinationText(destination);if(!place)return null;
  const match=place.match(/^(-?\d+(?:\.\d+)?) *, *(-?\d+(?:\.\d+)?)$/);
  const position=match&&Math.abs(+match[1])<=90&&Math.abs(+match[2])<=180;
  if(match&&!position)return null;
  const params=new URLSearchParams({[position?'ll':'q']:position?match[1]+','+match[2]:place,navigate:'yes'});
  return 'https://waze.com/ul?'+params;
 }
 function init(){
  const doc=root.document;
  if(!doc)return;
  const input=doc.getElementById('navDestination');
  const select=doc.getElementById('navMode');
  const link=doc.getElementById('navOpen');
  const message=doc.getElementById('navMessage');
  const copy=doc.getElementById('navCopy'),waze=doc.getElementById('navWaze'),web=doc.getElementById('navWazeWeb'),externalStatus=doc.getElementById('navExternalStatus');
  const avoid=doc.getElementById('navAvoidTolls');
  const highways=doc.getElementById('navAvoidHighways');
  if(!input||!select||!link||!message)return;
  const en=doc.documentElement.lang==='en';
  input.placeholder=en?'Enter a destination':'اكتب الوجهة';
  const refresh=()=>{
   const url=buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true);
   link.href=url||'#';
   link.setAttribute('aria-disabled',String(!url));
   link.tabIndex=url?0:-1;
   if(copy)copy.disabled=!url;
   if(waze){
    const wazeUrl=buildWazeUrl(input.value);
    waze.href=wazeUrl||'#';waze.tabIndex=wazeUrl?0:-1;waze.setAttribute('aria-disabled',String(!wazeUrl));
    if(web)web.href=wazeUrl||'#';
   }
   message.textContent=url?'':(en?'Enter a destination to enable directions.':'اكتب الوجهة أولًا لتفعيل الاتجاهات.');
  };
  // A destination may be changed by autofill or script without firing input.
  // Revalidate immediately before the user follows the external link.
  input.addEventListener('input',()=>{if(web)web.hidden=true;if(externalStatus)externalStatus.textContent='';refresh()});
  select.addEventListener('change',refresh);
  avoid?.addEventListener('change',refresh);
  highways?.addEventListener('change',refresh);
  link.addEventListener('click',event=>{
   const current=buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true);
   if(!current){event.preventDefault();refresh();return;}
   link.href=current;
  });
  waze?.addEventListener('click',event=>{
   const url=buildWazeUrl(input.value);
   if(!url){event.preventDefault();refresh();return}
   waze.href=url;
  });
  let copying=false;
  if(copy)copy.addEventListener('click',async()=>{
   if(copying)return;
   const current=buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true);
   if(!current){refresh();return;}
   if(!root.navigator?.clipboard?.writeText){message.textContent=en?'Copy is unavailable on this device.':'النسخ غير متاح على هذا الجهاز.';return;}
   copying=true;copy.disabled=true;
   try{await root.navigator.clipboard.writeText(current);if(buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true)!==current){refresh();return;}message.textContent=en?'Directions link copied.':'تم نسخ رابط الاتجاهات.';}
   catch{if(buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true)!==current){refresh();return;}message.textContent=en?'Could not copy directions link.':'تعذر نسخ رابط الاتجاهات.';}
   finally{copying=false;copy.disabled=!buildDirectionsUrl(input.value,select.value,avoid?.checked===true,highways?.checked===true);}
  });
  refresh();
 }
 const api={MODES,destinationText,buildDirectionsUrl,buildWazeUrl};
 root.TablohNavigation=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
