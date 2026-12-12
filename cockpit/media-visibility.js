/* Resource use: a media surface that is hidden stops polling and stops charting.
   The decision is a pure function so a test can prove it, and the page uses it
   to gate every timer and every canvas redraw. */
(function(root){'use strict';
 const WORK=['poll','chart','meter','timeline'];
 function shouldWork(state={}){
  const hidden=state.hidden===true||state.visibility==='hidden';
  const reason=hidden?{ar:'السطح مخفي، فوقفنا الاستعلام والرسم.',en:'The surface is hidden, so polling and drawing are stopped.'}
   :{ar:'السطح ظاهر، الشغل شغال.',en:'The surface is visible, so the work runs.'};
  return {work:!hidden,stop:hidden,timers:hidden?0:1,actions:hidden?[]:WORK.slice(),reason};
 }
 function gate(timers={},state={}){
  const decision=shouldWork(state),stopped=[],kept=[];
  for(const [name,handle] of Object.entries(timers||{})){
   if(!decision.work){try{if(handle&&typeof handle.clear==='function')handle.clear();else if(typeof handle==='function')handle();else if(handle!==undefined&&handle!==null)clearTimeout(handle)}catch{}
    stopped.push(name);continue}
   kept.push(name);
  }
  return {...decision,stopped,kept};
 }
 const api={WORK,shouldWork,gate};
 root.TablohMediaVisibility=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const handles=new Map();
 function sync(){
  const decision=gate(Object.fromEntries(handles),{hidden:doc.hidden,visibility:doc.visibilityState});
  if(decision.work)return decision;
  for(const name of decision.stopped)handles.delete(name);
  return decision;
 }
 doc.addEventListener('visibilitychange',()=>{const decision=sync();root.dispatchEvent(new CustomEvent('tabloh-media-visibility',{detail:decision}))});
 function register(name,handle){handles.set(name,handle);if(doc.hidden)sync();return handle}
 root.addEventListener('tabloh-media-register-timer',event=>{const detail=event.detail||{};if(detail.name)register(detail.name,detail.handle)});
})(typeof globalThis!=='undefined'?globalThis:this);
