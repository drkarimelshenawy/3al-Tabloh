/* Adapter only: the existing smart media controller owns source choice; Android owns the local player. */
(function(root){'use strict';
 const EVENT='tabloh-native-local-media',OUTPUT_EVENT='tabloh-native-output-devices';
 const TYPES=['speaker','earpiece','wired','bluetooth','usb','hdmi','other'];
 function normalizeOutputs(value){
  return {available:value?.available===true,devices:Array.isArray(value?.devices)?[...new Set(value.devices.filter(x=>TYPES.includes(x)))]:[],
   ...(Array.isArray(value?.expected)?{expected:[...new Set(value.expected.filter(x=>TYPES.includes(x)))]}:{})};
 }
 const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
 const safeArtwork=value=>typeof value==='string'&&value.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:'';
 function createArtworkCache(fetch,read,max=8){
  const cache=new Map(),pending=new Map();let epoch=0;
  function clear(){epoch++;cache.clear();pending.clear()}
  async function get(id){
   const state=read();if(!state?.loaded||state.id!==id||!state.artworkAvailable)return '';
   if(cache.has(id)){const value=cache.get(id);cache.delete(id);cache.set(id,value);return value}
   if(pending.has(id))return pending.get(id);
   const before=epoch;
   const task=Promise.resolve().then(()=>fetch(id)).then(value=>{
    const current=read(),src=safeArtwork(value?.dataUrl);
    if(before!==epoch||!current?.loaded||current.id!==id||!current.artworkAvailable)return '';
    cache.set(id,src);while(cache.size>max)cache.delete(cache.keys().next().value);return src;
   }).catch(()=> '').finally(()=>{if(pending.get(id)===task)pending.delete(id)});
   pending.set(id,task);return task;
  }
  return {get,clear};
 }
 const ms=n=>Number.isFinite(n)&&n>=0?Math.round(n):0;
 function normalize(value){
  const loaded=value?.loaded===true;
  return {loaded,remembered:value?.remembered===true,artworkAvailable:loaded&&value?.artworkAvailable===true,playing:loaded&&value.playing===true,playWhenReady:loaded&&value.playWhenReady===true,
   id:loaded?text(value.id,48):'',title:loaded?text(value.title,120):'',
   positionMs:loaded?ms(value.positionMs):0,durationMs:loaded?ms(value.durationMs):0,
   canNext:loaded&&value.canNext===true,canPrevious:loaded&&value.canPrevious===true,canSeek:loaded&&value.canSeek===true,
   repeat:loaded&&value.repeat===true,shuffle:loaded&&value.shuffle===true,
   error:value?.error==='SOURCE_RESELECT_REQUIRED'?'SOURCE_RESELECT_REQUIRED':
    value?.error==='LOCAL_PLAYER_UNAVAILABLE'?'LOCAL_PLAYER_UNAVAILABLE':
    loaded&&value.error==='PLAYBACK_UNAVAILABLE'?'PLAYBACK_UNAVAILABLE':'',
   queue:loaded&&Array.isArray(value.queue)?value.queue.slice(0,30).map(track=>({
    id:text(track?.id,48),title:text(track?.title,120),current:track?.current===true})).filter(x=>x.id):[]};
 }
 function create({bridge,getDocument,emit,emitOutputs=()=>{}}){
  let current=normalize(null),outputs=normalizeOutputs(null),listener=null,outputListener=null,listening=false,revision=0,outputRevision=0,pending=false,generation=0;
  const art=createArtworkCache(id=>bridge()?.artwork?.({id}),()=>current);
  const parked=()=>{const d=getDocument();return d&&!d.hidden&&d.body?.dataset.drivingSafety!=='active'};
  function apply(value){
   const next=normalize(value);
   if(!next.loaded&&current.loaded)art.clear();
   if(!next.loaded)artCache.clear();
   if(JSON.stringify(current)!==JSON.stringify(next)){current=next;emit(current)}
   return current;
  }
  async function mount(){
   const native=bridge();if(!native||listening)return;
   listening=true;
   const epoch=++generation;
   const live=()=>listening&&generation===epoch;
   try{
    const token=await native.addListener('stateChanged',value=>{if(live()){revision++;apply(value)}});
    if(!live()){await token.remove();return}
    listener=token;await refresh();
    if(!live())return;
   }catch{
    if(live()){await unmount();apply({error:'LOCAL_PLAYER_UNAVAILABLE'})}
    return;
   }
   // Output observation is optional: failure must not disable the player listener.
   if(typeof native.outputs==='function'){
    try{
     const out=await native.addListener('outputsChanged',value=>{if(live()){outputRevision++;updateOutputs(value)}});
     if(!live()){await out.remove();return}
     outputListener=out;await refreshOutputs();
    }catch{if(live())updateOutputs(null)}
   }
  }
  async function unmount(){
   art.clear();listening=false;generation++;revision++;outputRevision++;
   const before=[listener,outputListener];listener=null;outputListener=null;
   await Promise.all(before.filter(Boolean).map(handle=>handle.remove().catch(()=>{})));
  }
  async function refresh(){
   const native=bridge();
   if(!native)return current.loaded?apply({error:'LOCAL_PLAYER_UNAVAILABLE'}):current;
   const rev=revision,epoch=generation;
   try{const result=await native.snapshot();return rev===revision&&epoch===generation?apply(result):current}
   catch{return rev===revision&&epoch===generation?apply({error:current.error==='SOURCE_RESELECT_REQUIRED'?current.error:'LOCAL_PLAYER_UNAVAILABLE'}):current}
  }
  function updateOutputs(value){
   const next=normalizeOutputs(value);
   if(JSON.stringify(next)!==JSON.stringify(outputs)){outputs=next;emitOutputs(outputs)}
   return outputs;
  }
  async function refreshOutputs(){
   const native=bridge();if(typeof native?.outputs!=='function')return updateOutputs(null);
   const rev=outputRevision,epoch=generation;
   try{const next=await native.outputs();return rev===outputRevision&&epoch===generation?updateOutputs(next):outputs}
   catch{return rev===outputRevision&&epoch===generation?updateOutputs(null):outputs}
  }
  async function chooseFrom(method,remember=false){
   const native=bridge();if(typeof native?.[method]!=='function'||!parked()||pending)throw Error('LOCAL_PICKER_UNAVAILABLE');
   pending=true;
   try{
    const rev=revision,result=await native[method](method==='restoreRemembered'?{}:{remember:remember===true});
    if(result?.cancelled===true)return {cancelled:true,state:current};
    return {cancelled:false,state:rev===revision?apply(result):current,rememberDenied:result?.rememberDenied===true,...(method==='chooseAudioFolder'?{limited:result?.folderLimited===true}:{})};
   }finally{pending=false}
  }
  async function forgetRemembered(){
   const native=bridge();if(typeof native?.forgetRemembered!=='function')throw Error('LOCAL_PLAYER_UNAVAILABLE');
   const rev=revision,result=await native.forgetRemembered();return rev===revision?apply(result):current;
  }
  async function command(action,args={}){
   const native=bridge();if(!native||!current.loaded)throw Error('LOCAL_PLAYER_UNAVAILABLE');
   if(action==='play'&&current.error==='SOURCE_RESELECT_REQUIRED')throw Error('SOURCE_RESELECT_REQUIRED');
   if(!['play','pause','next','previous','seek','restorePosition','repeat','shuffle','volume','stop'].includes(action))throw Error('UNSUPPORTED_ACTION');
   if(['seek','restorePosition','repeat','shuffle','volume'].includes(action)&&!parked())throw Error('DRIVING_LOCK');
   const rev=revision,result=await native.control({...args,action});
   return rev===revision?apply(result):current;
  }
  const artCache=new Map();
  async function artwork(id){
   if(!current.loaded||current.id!==id||getDocument()?.hidden)return null;
   if(artCache.has(id)){const cached=artCache.get(id);artCache.delete(id);artCache.set(id,cached);return cached}
   const native=bridge();if(typeof native?.artwork!=='function')return null;
   try{
    const value=await native.artwork({id});
    const src=value?.dataUrl;
    if(!current.loaded||current.id!==id||getDocument()?.hidden||value?.id!==id||typeof src!=='string'||src.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src))return null;
    artCache.set(id,src);
    while(artCache.size>8)artCache.delete(artCache.keys().next().value);
    return src;
   }catch{return null}
  }
  return Object.freeze({available:()=>!!bridge(),read:()=>current,readOutputs:()=>outputs,artwork,mount,unmount,refresh,refreshOutputs,choose:remember=>chooseFrom('chooseAudio',remember),chooseFolder:remember=>chooseFrom('chooseAudioFolder',remember),restoreRemembered:()=>chooseFrom('restoreRemembered'),forgetRemembered,artwork:art.get,clearArtwork:art.clear,command});
 }
 if(typeof module==='object'&&module.exports){module.exports={normalize,normalizeOutputs,create,createArtworkCache,safeArtwork,EVENT,OUTPUT_EVENT};return}
 const bridge=()=>{
  const cap=root.Capacitor;
  if(cap?.getPlatform?.()!=='android'||cap.isPluginAvailable?.('TablohLocalPlayback')!==true)return null;
  return cap.Plugins?.TablohLocalPlayback||cap.registerPlugin?.('TablohLocalPlayback')||null;
 };
 const api=create({bridge,getDocument:()=>root.document,emit:state=>root.dispatchEvent(new CustomEvent(EVENT,{detail:state})),emitOutputs:value=>root.dispatchEvent(new CustomEvent(OUTPUT_EVENT,{detail:value}))});
 const startVolume=()=>{const v=root.TablohMediaLevels?.read?.(root.localStorage)?.music;return Number.isFinite(v)?v/100:0.7};
 const run=(action,args={})=>api.command(action,action==='play'?{volume:startVolume(),...args}:args);
 root.addEventListener('tabloh-media-levels-change',e=>{
  const v=e.detail?.levels?.music;
  if(api.read().loaded&&Number.isFinite(v))void api.command('volume',{value:v/100}).catch(()=>{});
 });
 root.TablohNativeLocal=Object.freeze({...api,command:run,interruptionGain:(factor,maxMs)=>{
  const native=bridge();
  if(typeof native?.interruptionGain!=='function')return Promise.resolve();
  return native.interruptionGain({factor,maxMs});
 }});
 root.addEventListener('tabloh-media-deleted',()=>{api.clearArtwork();void api.forgetRemembered().catch(()=>{})});
 root.document.addEventListener('DOMContentLoaded',()=>void api.mount());
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)void api.refresh()});
 root.addEventListener('pageshow',()=>void api.mount());
 root.addEventListener('pagehide',()=>void api.unmount());
})(typeof globalThis==='undefined'?this:globalThis);
