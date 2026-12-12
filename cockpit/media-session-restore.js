/* Session restore (spec 31) and autoplay rules (spec 32). The last source, track,
   position, repeat and shuffle are remembered, and restored only when the source
   is still there. Nothing autoplays unless it was playing when the app went away,
   and even then the position is restored paused if the source came back empty. */
(function(root){'use strict';
 const KEY='3al-tabloh:media-session:v1';
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function snapshot({source='local',track=null,positionMs=0,repeat='off',shuffle=false,playing=false}={},now=Date.now()){
  const position=Number.isFinite(positionMs)?Math.max(0,Math.min(24*3600*1000,Math.round(positionMs))):0;
  return {version:1,source:['local','app'].includes(source)?source:'local',
   track:track&&typeof track==='object'?{id:clean(track.id,80),name:clean(track.name,120)}:null,
   positionMs:position,repeat:['off','one','all'].includes(repeat)?repeat:'off',
   shuffle:shuffle===true,playing:playing===true,at:validAt(now)?now:Date.now()};
 }
 function normalize(value){return value?snapshot(value,value.at):null}
 function restore(saved,{available=true,now=Date.now()}={}){
  const state=normalize(saved);
  if(!state)return {state:null,action:'nothing',reason:{ar:'مفيش جلسة محفوظة',en:'No saved session'}};
  if(!available)return {state:{...state,playing:false},action:'paused',
   reason:{ar:'المصدر مش موجود، فالجلسة اتسترجعت متوقفة',en:'The source is gone, so the session is restored paused'}};
  const fresh=now-state.at<12*3600*1000;
  return {state:{...state,playing:state.playing&&fresh},action:state.playing&&fresh?'autoplay':'paused',
   reason:state.playing&&fresh?{ar:'هيكمّل من حيث وقف',en:'Resumes where it stopped'}
    :{ar:'مش هيتشغّل تلقائيًا',en:'Will not start on its own'}};
 }
 function shouldAutoplay(state){return state?.playing===true}
 const api={KEY,snapshot,normalize,restore,shouldAutoplay};
 root.TablohMediaRestore=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function read(){try{return normalize(JSON.parse(root.localStorage?.getItem(KEY)||'null'))}catch{return null}}
 function render(){
  const host=doc.getElementById('media-restore');
  if(!host)return;
  const saved=read(),lang=doc.documentElement.lang==='en'?'en':'ar';
  const result=restore(saved,{available:Boolean(saved?.track||saved?.source==='local')});
  host.replaceChildren();
  const line=node('p','obd-settings-note',saved
   ?say('آخر جلسة: '+(saved.track?.name||saved.source)+' · '+result.reason.ar,saved.track?.name?saved.track.name+' · '+result.reason.en:saved.source+' · '+result.reason.en)
   :say('مفيش جلسة محفوظة لسه.','No saved session yet.'));
  line.id='media-restore-state';line.setAttribute('role','status');
  host.append(line);
  const clear=node('button','obd-button obd-quiet',say('امسح الجلسة المحفوظة','Forget the saved session'));
  clear.type='button';clear.id='media-restore-clear';
  clear.addEventListener('click',()=>{try{root.localStorage?.removeItem(KEY)}catch{}render()});
  host.append(clear);
  void lang;
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-session',event=>{
  const detail=event.detail||{};
  try{root.localStorage?.setItem(KEY,JSON.stringify(snapshot({source:'app',track:{id:detail.id,name:detail.title},playing:detail.playing===true})))}catch{}
  render();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
