/* Test and simulation environment (spec 50). Generates deterministic synthetic
   readings for the parameters the app knows, and dispatches them as SIMULATED
   events only: the monitor session and the store never treat them as real, and
   nothing is saved. */
(function(root){'use strict';
 const RANGES={'05':[70,105],'0C':[700,3500],'0D':[0,120],'04':[10,80],'0B':[30,101],'11':[5,90],'0F':[20,55],
  '42':[11.5,14.4],'2F':[10,90],'10':[2,60],'5E':[0.5,12],'06':[-10,10],'07':[-10,10]};
 const UNITS={'05':'°C','0C':'rpm','0D':'km/h','04':'%','0B':'kPa','11':'%','0F':'°C','42':'V','2F':'%','10':'g/s','5E':'L/h','06':'%','07':'%'};
 const L=(value,en)=>value[en?'en':'ar'];
 function pseudo(seed){
  let state=(Number.isSafeInteger(seed)?seed:1)%2147483647;
  if(state<=0)state=1;
  return ()=>{state=(state*16807)%2147483647;return state/2147483647};
 }
 function valueFor(pid,random){
  const range=RANGES[pid];
  if(!range)return null;
  const value=range[0]+(range[1]-range[0])*random();
  return Number(value.toFixed(2));
 }
 function scenario({pids=['05','0C','0D'],samples=10,stepMs=1000,startAt=Date.now(),seed=7}={}){
  const list=(Array.isArray(pids)?pids:[]).filter(pid=>Object.hasOwn(RANGES,pid));
  const random=pseudo(seed);
  const rows=[];
  const count=Math.max(1,Math.min(600,Number(samples)||1));
  for(let index=0;index<count;index++){
   const at=startAt+index*Math.max(50,Number(stepMs)||1000);
   for(const pid of list)rows.push({pid,at,value:valueFor(pid,random),unit:UNITS[pid],simulated:true});
  }
  return {simulated:true,pids:list,rows,startAt};
 }
 function banner(lang='ar'){
  return L({ar:'بيانات محاكاة للاختبار فقط، ولا تُحفظ ولا تُعدّ قراءة حقيقية.',en:'Simulated data for testing only. It is not saved and never counts as a real reading.'},lang==='en');
 }
 const api={RANGES,UNITS,scenario,banner,valueFor,pseudo};
 root.TablohObdSimulator=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={last:null};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-simulator');
  if(!host)return;
  host.replaceChildren();
  const line=node('p','obd-settings-note',state.last
   ?say('آخر تشغيل: '+state.last.rows.length+' قراءة محاكاة، مش محفوظة.',state.last.rows.length+' simulated readings, not saved.')
   :say('مفيش تشغيل لسه.','Nothing has been run yet.'));
  line.id='obd-simulator-state';line.setAttribute('role','status');
  host.append(node('p','obd-settings-note',banner(doc.documentElement.lang==='en'?'en':'ar')),line);
  const run=node('button','obd-button obd-quiet',say('شغّل محاكاة قصيرة','Run a short simulation'));
  run.type='button';run.id='obd-simulator-run';
  run.addEventListener('click',()=>{
   const result=scenario({pids:['05','0C','0D','42'],samples:6,stepMs:500,seed:Date.now()%99991});
   state.last=result;
   for(const row of result.rows)root.dispatchEvent(new CustomEvent('tabloh-obd-simulated-reading',{detail:row}));
   render();
  });
  host.append(run);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
