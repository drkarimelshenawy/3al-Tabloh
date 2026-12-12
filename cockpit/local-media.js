/* Local, opt-in audio playback for the cockpit; no uploads, library scan or persistence. */
(function(root){
 'use strict';
 const MAX_BYTES=100*1024*1024;
 function eligible(file){return !!file&&typeof file.size==='number'&&file.size>0&&file.size<=MAX_BYTES&&typeof file.type==='string'&&file.type.startsWith('audio/');}
 function safeSeekOffset(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.min(60,Math.max(1,n)):10;}
 function init(){
  const doc=root.document;if(!doc)return;
  const picker=doc.getElementById('mediaLocalFile'),player=doc.getElementById('mediaPlayer'),status=doc.getElementById('mediaStatus'),clear=doc.getElementById('mediaClear');
  if(!picker||!player||!status||!clear)return;
  const en=doc.documentElement.lang==='en';let url=null;const isRadio=()=>player.dataset.kind==='radio';
  const radioChanged=()=>root.dispatchEvent(new CustomEvent('tabloh-radio-source'));
  const speed=doc.getElementById('mediaSpeed'),repeat=doc.getElementById('mediaRepeat');
  if(speed){speed.addEventListener('change',()=>{const rate=Number(speed.value);player.playbackRate=[0.75,1,1.25,1.5,2].includes(rate)?rate:1;});}
  if(repeat){repeat.addEventListener('change',()=>{player.loop=repeat.checked;});}
  const session=root.navigator?.mediaSession;
  const resetSession=()=>{if(!session)return;session.playbackState='none';session.metadata=null;};
  const syncPlayback=()=>{if(session)session.playbackState=!player.getAttribute('src')?'none':player.paused?'paused':'playing';};
  if(session){
   const seek=(offset)=>{if(url&&!isRadio()&&Number.isFinite(player.duration)&&player.duration>0)player.currentTime=Math.max(0,Math.min(player.duration,(player.currentTime||0)+offset));};
   const handlers=[
    ['play',()=>{if(player.getAttribute('src'))player.play().catch(()=>{});}],
    ['pause',()=>{if(player.getAttribute('src'))player.pause();}],
    ['seekbackward',details=>seek(-safeSeekOffset(details?.seekOffset))],
    ['seekforward',details=>seek(safeSeekOffset(details?.seekOffset))],
    ['seekto',details=>{if(url&&!isRadio()&&Number.isFinite(details?.seekTime)&&Number.isFinite(player.duration)&&player.duration>0)player.currentTime=Math.max(0,Math.min(player.duration,details.seekTime));}]
   ];
   for(const [action,handler] of handlers){try{session.setActionHandler(action,handler);}catch{/* Action unsupported by this WebView. */}}
  }
  function clearType(){
   delete player.dataset.kind;delete player.dataset.name;
   if(repeat)repeat.disabled=false;if(speed)speed.disabled=false;
  }
  const release=()=>{const wasRadio=isRadio();player.pause();player.removeAttribute('src');player.load();if(url){root.URL.revokeObjectURL(url);url=null;}clearType();resetSession();if(wasRadio)radioChanged();};
  root.TablohLocalMedia={...api,setRadio(entry){
   entry=root.TablohRadio?.station?.(entry?.name,entry?.url);
   if(!entry||doc.hidden||doc.body.dataset.drivingSafety==='active')return false;
   release();picker.value='';player.loop=false;player.playbackRate=1;
   if(repeat){repeat.checked=false;repeat.disabled=true}if(speed){speed.value='1';speed.disabled=true}
   player.dataset.kind='radio';player.dataset.name=entry.name;
   player.src=entry.url;clear.disabled=false;
   if(session&&typeof root.MediaMetadata==='function')session.metadata=new root.MediaMetadata({title:entry.name,artist:en?'Internet radio':'راديو إنترنت'});
   syncPlayback();status.textContent=(en?'Internet radio: ':'راديو إنترنت: ')+entry.name;
   radioChanged();return true;
  },clearRadio(){
   if(!isRadio())return;
   release();clear.disabled=true;status.textContent=en?'Stream stopped.':'اتوقف البث.';
  }};
  picker.addEventListener('change',()=>{
   release();const file=picker.files?.[0];
   if(!file){status.textContent=en?'No audio selected.':'لم يتم اختيار ملف صوتي.';clear.disabled=true;return;}
   if(!eligible(file)){status.textContent=en?'Choose an audio file up to 100 MB.':'اختر ملفًا صوتيًا حتى 100 ميجابايت.';picker.value='';clear.disabled=true;return;}
   url=root.URL.createObjectURL(file);player.src=url;player.dataset.name=file.name;clear.disabled=false;
   if(session&&typeof root.MediaMetadata==='function')session.metadata=new root.MediaMetadata({title:file.name,artist:en?'Local file':'ملف محلي'});
   status.textContent=(en?'Ready: ':'جاهز: ')+file.name;
  });
  clear.addEventListener('click',()=>{release();picker.value='';clear.disabled=true;status.textContent=en?'Audio cleared.':'تم إيقاف الملف وإزالته.';});
  player.addEventListener('play',syncPlayback);
  player.addEventListener('pause',syncPlayback);
  player.addEventListener('ended',syncPlayback);
  player.addEventListener('error',()=>{status.textContent=isRadio()?(en?'This internet stream could not be played.':'تعذر تشغيل البث.'):en?'This audio format could not be played.':'تعذر تشغيل صيغة الملف الصوتي.';});
  root.addEventListener('pagehide',()=>{release();if(session){for(const action of ['play','pause','seekbackward','seekforward','seekto']){try{session.setActionHandler(action,null);}catch{/* Unsupported action. */}}}},{once:true});
 }
 const api={eligible,safeSeekOffset,MAX_BYTES};root.TablohLocalMedia=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
