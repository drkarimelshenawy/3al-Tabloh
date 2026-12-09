'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function tapControl(cdp,until,onStep=()=>{}) {
 async function tap(selector,labels){
  const step='tap '+(labels?.[0]||selector);
  onStep(step);
  const position=await until(step,()=>cdp.evaluate(`(()=>{
   const all=[...document.querySelectorAll(${JSON.stringify(selector)})];
   const labels=${JSON.stringify(labels||[])};
   const el=all.find(node=>!node.disabled&&node.getClientRects().length&&(!labels.length||
    labels.includes(node.getAttribute('aria-label'))||labels.includes(node.textContent.trim())));
   if(!el)return false;
   el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
   const rect=el.getBoundingClientRect(),x=(rect.left+rect.right)/2,y=(rect.top+rect.bottom)/2;
   return el.contains(document.elementFromPoint(x,y))&&{x,y};
  })()`),15000);
  await cdp.command('Input.dispatchMouseEvent',{type:'mousePressed',...position,button:'left',clickCount:1});
  await cdp.command('Input.dispatchMouseEvent',{type:'mouseReleased',...position,button:'left',clickCount:1});
 }

 return tap;
}
async function driveOffline({adb,cdp,until}){
 const start=[31.2357,30.0444];
 adb('emu','geo','fix',...start.map(String));
 await cdp.command('Page.reload',{ignoreCache:true});
 let step='open cockpit';
 const tap=tapControl(cdp,until,label=>{step=label});
 try{
  await until(step,()=>cdp.evaluate("document.body?.dataset.runtime==='drive' && !!document.querySelector('.auto-nav')"));
  await cdp.evaluate("window.tripQAEvents={routes:[],phases:[]}; window.addEventListener('tabloh-navigation-route',e=>tripQAEvents.routes.push(e.detail.distance)); window.addEventListener('tabloh-drive-navigation-summary',e=>tripQAEvents.phases.push({phase:e.detail.phase, source:e.detail.source})); true");
  await tap('.auto-dock [data-auto-action="navigation"]');
  if(!await cdp.evaluate("document.querySelector('#navSettings').open"))await tap('#navSettings > summary');
  await tap('#navSettings button',['Use Android map for navigation','تشغيل خريطة أندرويد للملاحة']);
  await tap('#navSettings > summary');
  if(!await cdp.evaluate("document.querySelector('#navigationPanel').classList.contains('tabloh-map-expanded')")){
   // The cockpit card is the user entry to the expanded map.
   const closer=await cdp.evaluate("!!document.querySelector('#navigationPanel .runtime-panel-close, #navigationPanel .runtime-close')");
   if(closer)await tap('#navigationPanel .runtime-panel-close, #navigationPanel .runtime-close');
   await tap('.auto-nav .nav-compass');
  }
  await tap('#navigationPanel .tabloh-map-recenter');
  for(let i=0;i<3;i++){adb('emu','geo','fix',...start.map(String));await wait(1000)}
  if(await cdp.evaluate("document.querySelector('.tabloh-map-destination')?.getAttribute('aria-expanded')==='false'")){
   await tap('.tabloh-map-destination');
  }
  await tap('#navDestination');
  await cdp.command('Input.insertText',{text:'29.9668,32.5498'});
  await tap('#navigationPanel button',['Search destination','بحث عن الوجهة']);
  await tap('#navigationPanel button',['Preview route','معاينة المسار']);
  step='offline preview in navigation UI';
  await until(step,()=>cdp.evaluate("tripQAEvents.routes.length>0 && tripQAEvents.phases.some(x=>x.phase==='preview' && x.source==='downloaded')"));
  await tap('.tabloh-map-route-action');
  step='live guidance with emulator GNSS';
  await until(step,async()=>{
   adb('emu','geo','fix',...start.map(String));
   return cdp.evaluate("document.querySelector('.tabloh-nav-guidance')?.dataset.mode==='live'");
  });
  const first=await cdp.evaluate('tripQAEvents.routes.at(-1)');
  step='automatic reroute after leaving the route';
  for(let n=0;n<9;n++){
   adb('emu','geo','fix',String(31.233334+n*.00001),'30.05');
   await wait(1800);
   if(await cdp.evaluate('tripQAEvents.routes.length>1'))break;
  }
  const result=await cdp.evaluate('({routes:tripQAEvents.routes,phases:tripQAEvents.phases,offline:!navigator.onLine,mode:document.querySelector(".tabloh-nav-guidance").dataset.mode})');
  assert.ok(result.offline&&result.routes.length>=2,step);
  assert.ok(Math.abs(result.routes.at(-1)-first)>30,'off-route fix replaced the path');
  assert.ok(result.phases.some(x=>x.phase==='guidance'&&x.source==='downloaded'),'downloaded turn guidance');
  const voiceLog=adb('logcat','-d','-s','TablohNavigationVoice:I','*:S');
  const voiceState=/TablohNavigationVoice: completed/.test(voiceLog)?'completed':
   /TablohNavigationVoice: started/.test(voiceLog)?'started':
   /TablohNavigationVoice: error/.test(voiceLog)?'engine error':'no playback callback observed';
  const evidence={offline:result.offline,routeMeters:first,rerouteMeters:result.routes.at(-1),guidance:result.mode,voice:voiceState};
  fs.writeFileSync('android-offline-guidance-result.json',JSON.stringify(evidence));
  console.log('ANDROID_OFFLINE_GUIDANCE '+JSON.stringify(evidence));
 }catch(error){
  console.error('[offline cockpit]',step, await cdp.evaluate(`({href:location.href,title:document.title,body:document.body?.innerText.slice(0,300),panel:document.querySelector('#navigationPanel')?.open,status:document.querySelector('.tabloh-nav-status')?.textContent,route:window.tripQAEvents?.routes})`).catch(()=>null));
  throw error;
 }
}
async function downloadExtended({cdp,until}) {
 const tap=tapControl(cdp,until,label=>console.log('[trip-settings]',label));
 await cdp.command('Page.reload',{ignoreCache:true});
 await until('parked Drive Mode',()=>cdp.evaluate("document.body?.dataset.runtime==='drive' && !!document.querySelector('.auto-nav')"));
 await tap('.auto-dock [data-auto-action="navigation"]');
 if(!await cdp.evaluate("document.querySelector('#navSettings').open"))await tap('#navSettings > summary');
 await tap('#navSettings details > summary',['Offline road regions','مناطق الطرق Offline']);
 const select='section > select[aria-label*="Cairo"], section > select[aria-label*="السويس"]';
 await until('package coverage choice',()=>cdp.evaluate('!!document.querySelector('+JSON.stringify(select)+')?.getClientRects().length'));
 await cdp.evaluate('(()=>{const el=document.querySelector('+JSON.stringify(select)+');el.value="extended";el.dispatchEvent(new Event("change",{bubbles:true}));return el.value})()');
 await tap('#navSettings button',['Download region map and roads','تنزيل خريطة وطرق المنطقة']);
 await cdp.evaluate("window.tripQA=window.TablohDriveNative.plugin('TablohOfflineTrip');true");
 await until('extended map installed from region settings',()=>cdp.evaluate("tripQA.info().then(s=>s.profiles.extended.installed)"),90000);
}
module.exports={driveOffline,downloadExtended};
