/* Adapter only: the existing smart media controller owns source choice; Android owns the local player. */
(function(root){'use strict';
 const EVENT='tabloh-native-local-media';
 const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
 const ms=n=>Number.isFinite(n)&&n>=0?Math.round(n):0;
 function normalize(value){
  const loaded=value?.loaded===true;
  return {loaded,playing:loaded&&value.playing===true,playWhenReady:loaded&&value.playWhenReady===true,
   id:loaded?text(value.id,48):'',title:loaded?text(value.title,120):'',
   positionMs:loaded?ms(value.positionMs):0,durationMs:loaded?ms(value.durationMs):0,
   canNext:loaded&&value.canNext===true,canPrevious:loaded&&value.canPrevious===true,canSeek:loaded&&value.canSeek===true,
   repeat:loaded&&value.repeat===true,shuffle:loaded&&value.shuffle===true,
   error:loaded&&value.error==='PLAYBACK_UNAVAILABLE'?'PLAYBACK_UNAVAILABLE':'',
   queue:loaded&&Array.isArray(value.queue)?value.queue.slice(0,30).map(track=>({
    id:text(track?.id,48),title:text(track?.title,120),current:track?.current===true})).filter(x=>x.id):[]};
 }
 function create({bridge,getDocument,emit}){
  let current=normalize(null),listener=null,listening=false,revision=0,pending=false;
  const parked=()=>{const d=getDocument();return d&&!d.hidden&&d.body?.dataset.drivingSafety!=='active'};
  function apply(value){
   const next=normalize(value);
   if(JSON.stringify(current)!==JSON.stringify(next)){current=next;emit(current)}
   return current;
  }
  async function mount(){
   const native=bridge();if(!native||listening)return;
   listening=true;
   try{
    const token=await native.addListener('stateChanged',value=>{if(listening){revision++;apply(value)}});
    if(!listening){await token.remove();return}
    listener=token;await refresh();
   }catch{if(listening)listening=false}
  }
  async function unmount(){
   listening=false;
   const before=listener;listener=null;
   if(before)await before.remove().catch(()=>{});
  }
  async function refresh(){
   const native=bridge();if(!native)return current;
   const rev=revision;
   try{const result=await native.snapshot();return rev===revision?apply(result):current}
   catch{return current}
  }
  async function choose(){
   const native=bridge();if(!native||!parked()||pending)throw Error('LOCAL_PICKER_UNAVAILABLE');
   pending=true;
   try{
    const rev=revision,result=await native.chooseAudio();
    if(result?.cancelled===true)return {cancelled:true,state:current};
    return {cancelled:false,state:rev===revision?apply(result):current};
   }finally{pending=false}
  }
  async function command(action,args={}){
   const native=bridge();if(!native||!current.loaded)throw Error('LOCAL_PLAYER_UNAVAILABLE');
   if(!['play','pause','next','previous','seek','repeat','shuffle','volume','stop'].includes(action))throw Error('UNSUPPORTED_ACTION');
   if(['seek','repeat','shuffle','volume'].includes(action)&&!parked())throw Error('DRIVING_LOCK');
   const rev=revision,result=await native.control({...args,action});
   return rev===revision?apply(result):current;
  }
  return Object.freeze({available:()=>!!bridge(),read:()=>current,mount,unmount,refresh,choose,command});
 }
 if(typeof module==='object'&&module.exports){module.exports={normalize,create,EVENT};return}
 const bridge=()=>{
  const cap=root.Capacitor;
  if(cap?.getPlatform?.()!=='android'||cap.isPluginAvailable?.('TablohLocalPlayback')!==true)return null;
  return cap.Plugins?.TablohLocalPlayback||cap.registerPlugin?.('TablohLocalPlayback')||null;
 };
 const api=create({bridge,getDocument:()=>root.document,emit:state=>root.dispatchEvent(new CustomEvent(EVENT,{detail:state}))});
 const startVolume=()=>{const v=root.TablohMediaLevels?.read?.(root.localStorage)?.music;return Number.isFinite(v)?v/100:0.7};
 const run=(action,args={})=>api.command(action,action==='play'?{volume:startVolume(),...args}:args);
 root.addEventListener('tabloh-media-levels-change',e=>{
  const v=e.detail?.levels?.music;
  if(api.read().loaded&&Number.isFinite(v))void api.command('volume',{value:v/100}).catch(()=>{});
 });
 root.TablohNativeLocal=Object.freeze({...api,command:run});
 root.document.addEventListener('DOMContentLoaded',()=>void api.mount());
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)void api.refresh()});
 root.addEventListener('pageshow',()=>void api.mount());
 root.addEventListener('pagehide',()=>void api.unmount());
})(typeof globalThis==='undefined'?this:globalThis);
