/* Audio focus and priority policy for audio the app itself plays (specs 25, 26,
   30 and the media side of 27 to 29). One manager owns the decision: music <
   guidance < adhan < alerts, transient ducking of OUR player with a configurable
   depth, and resume when the higher priority request ends. It never claims to be
   able to duck another app to a percentage: to another app it can only send a
   focus request and let the platform decide. */
(function(root){'use strict';
 const PRIORITY=Object.freeze({music:1,guidance:2,adhan:3,alerts:4});
 const ORDER=Object.freeze(['music','guidance','adhan','alerts']);
 const NAMES=Object.freeze({music:{ar:'موسيقى',en:'Music'},guidance:{ar:'إرشادات الملاحة',en:'Navigation guidance'},
  adhan:{ar:'الأذان',en:'Adhan'},alerts:{ar:'تنبيهات',en:'Alerts'}});
 const L=(value,en)=>value[en?'en':'ar'];
 const DEFAULT_DEPTH=0.3;
 function create({owner='app',depth=DEFAULT_DEPTH}={}){
  return {owner,depth:clampDepth(depth),active:null,ducked:false,resume:null,log:[]};
 }
 function clampDepth(depth){
  const value=Number(depth);
  if(!Number.isFinite(value))return DEFAULT_DEPTH;
  return Math.min(1,Math.max(0,Math.round(value*100)/100));
 }
 function setDepth(state,depth){return {...state,depth:clampDepth(depth)}}
 function request(state,{owner='app',priority='music',transient=false}={},now=Date.now()){
  if(!Object.hasOwn(PRIORITY,priority))return {state,result:{granted:false,reason:'unknown-priority'}};
  const next={...state,log:[...state.log,{at:now,kind:'request',owner,priority,transient}].slice(-50)};
  const active=state.active;
  if(!active){
   next.active={owner,priority,transient};
   return {state:next,result:{granted:true,reason:'idle',ducked:false,otherApp:'none'}};
  }
  if(active.owner===owner&&active.priority===priority){
   next.active={...active,transient};
   return {state:next,result:{granted:true,reason:'same-owner',ducked:state.ducked,otherApp:'none'}};
  }
  const stronger=PRIORITY[priority]>PRIORITY[active.priority];
  if(!stronger)return {state:next,result:{granted:false,reason:'lower-priority',ducked:state.ducked,otherApp:'none'}};
  if(active.owner===state.owner){
   next.ducked=true;
   next.resume={owner:active.owner,priority:active.priority};
   next.active={owner,priority,transient};
   return {state:next,result:{granted:true,reason:'ducked-ours',ducked:true,depth:state.depth,otherApp:'none',resumes:active.priority}};
  }
  // Another app holds audio: we can ask for focus, never set its volume.
  next.active={owner,priority,transient};
  next.ducked=false;
  next.resume=null;
  return {state:next,result:{granted:true,reason:'focus-request',ducked:false,otherApp:'focus-request'}};
 }
 function release(state,{owner='app'}={},now=Date.now()){
  const next={...state,log:[...state.log,{at:now,kind:'release',owner}].slice(-50)};
  if(!state.active||state.active.owner!==owner)return {state:next,result:{released:false,resumed:false}};
  if(state.resume){
   next.active={owner:state.resume.owner,priority:state.resume.priority,transient:false};
   next.ducked=false;
   next.resume=null;
   return {state:next,result:{released:true,resumed:true,resumedOwner:state.resume.owner,resumedPriority:state.resume.priority}};
  }
  next.active=null;next.ducked=false;
  return {state:next,result:{released:true,resumed:false}};
 }
 function describe(state,lang='ar'){
  const en=lang==='en',active=state?.active;
  if(!active)return {headline:en?'Nothing is playing':'مفيش حاجة شغالة',detail:'',ducked:false,depth:state?.depth??DEFAULT_DEPTH};
  const name=L(NAMES[active.priority]||NAMES.music,en);
  return {headline:(en?'Playing: ':'شغال: ')+name,
   detail:state.ducked?(en?'Ducked to ':'مخفّض لـ ')+Math.round(state.depth*100)+'%'+(state.resume?(en?' · resumes ':' · هيرجع ')+L(NAMES[state.resume.priority],en):'')
    :(en?'Full volume':'بالصوت الكامل'),
   ducked:state.ducked,depth:state.depth};
 }
 function capabilities(lang='ar'){
  const en=lang==='en';
  return [en?'Our own player can be ducked to a depth you set.':'مشغّلنا نفسه ممكن نخفّضه للنسبة اللي تحددها.',
   en?'Another app cannot be ducked to a percentage: the app can only send an audio focus request and the platform decides.':'تطبيق تاني مش ممكن نخفّضه لنسبة: التطبيق بيبعت طلب audio focus بس والنظام هو اللي يقرر.',
   en?'Bluetooth audio is not a source here; the system handles that routing.':'صوت البلوتوث مش مصدر هنا؛ النظام هو اللي بيتولى التوجيه.',
   en?'FM radio is not supported.':'راديو FM غير مدعوم.'];
 }
 const api=Object.freeze({PRIORITY,ORDER,NAMES,DEFAULT_DEPTH,create,request,release,describe,capabilities,setDepth,clampDepth});
 root.TablohMediaFocus=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={session:create()};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('media-focus-simulator');
  if(!host)return;
  const view=describe(state.session,lang());
  host.replaceChildren();
  const head=node('p','obd-settings-note',view.headline+(view.detail?' · '+view.detail:''));
  head.id='media-focus-state';head.setAttribute('role','status');
  host.append(head);
  const buttons=node('div','obd-report-type-controls');
  for(const priority of ORDER){
   const button=node('button','obd-button obd-quiet',L(NAMES[priority],lang()==='en'));
   button.type='button';button.dataset.focusPriority=priority;
   button.addEventListener('click',()=>{
    const outcome=request(state.session,{owner:'app',priority});
    state.session=outcome.state;
    if(!outcome.result.granted)head.textContent=say('مرفوض: الأولوية أقل من اللي شغال.','Refused: lower priority than what is playing.');
    render();
   });
   buttons.append(button);
  }
  const stop=node('button','obd-button obd-quiet',say('إفلات التركيز','Release focus'));
  stop.type='button';stop.id='media-focus-release';
  stop.addEventListener('click',()=>{state.session=release(state.session).state;render()});
  buttons.append(stop);
  host.append(buttons);
  const depthField=node('label','obd-history-field');
  depthField.append(node('span','',say('عمق التخفيض لمشغّلنا (%)','Ducking depth for our player (%)')));
  const slider=node('input');slider.type='range';slider.min='0';slider.max='100';slider.step='5';
  slider.value=String(Math.round(state.session.depth*100));slider.id='media-focus-depth';
  slider.addEventListener('input',()=>{state.session=setDepth(state.session,Number(slider.value)/100);render()});
  depthField.append(slider);
  host.append(depthField);
  const list=node('ul','obd-alert-list');
  for(const line of capabilities(lang())){
   const item=node('li','obd-alert-row');item.dataset.kind='note';
   const row=node('div','obd-alert-head');row.append(node('strong','',line));
   item.append(row);list.append(item);
  }
  host.append(list);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
