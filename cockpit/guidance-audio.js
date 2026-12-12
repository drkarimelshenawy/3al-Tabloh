/* Owns the lifecycle of actual web navigation speech. Android TTS owns Android audio focus. */
(function(root){'use strict';
 function create({synthesis,begin,onUnavailable=()=>{},schedule=setTimeout,clear=clearTimeout}){
  let current=null;
  function finish(job){
   if(current!==job)return false;
   current=null;clear(job.timer);job.release?.();
   return true;
  }
  function cancel(){
   if(current)finish(current);
   synthesis.cancel();
  }
  function speak(message){
   cancel();
   if(message.volume===0)return;
   const deadline=Math.min(20000,5000+110*message.text.length);
   const job={};current=job;
   message.onstart=()=>{if(current===job&&!job.release)job.release=begin?.(deadline)};
   message.onend=()=>{finish(job)};
   message.onerror=()=>{if(finish(job))onUnavailable()};
   job.timer=schedule(()=>{
    if(finish(job)){synthesis.cancel();onUnavailable()}
   },deadline);
   try{synthesis.speak(message)}
   catch{if(finish(job))onUnavailable()}
  }
  return {speak,cancel};
 }
 const api={create};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TablohGuidanceAudio=api;
})(typeof globalThis!=='undefined'?globalThis:this);
