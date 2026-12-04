/* Local video is deliberately separate from live navigation and Smart Media. */
(function(root){
 'use strict';
 const MAX_AGE=3500, DWELL=6000, NEAR_ZERO=.5, MIN_SAMPLES=3, MAX_BYTES=500*1024*1024;
 const TYPES=new Set(['video/mp4','video/webm','video/ogg','video/3gpp','video/quicktime','video/x-m4v','video/x-matroska']);
 function readingKey(x){
  if(x?.source==='obd'&&(x.producer===undefined||x.producer==='wifi'||x.producer==='transport'))return 'obd';
  return x?.source==='gps'&&['watch','navigation'].includes(x.producer)?'gps:'+x.producer:null;
 }
 function createParkGate(){
  const sessions=new Map(),lastTimes=new Map();
  let holdUntil=0,visibleSince=0;
  function reset(now=0){sessions.clear();lastTimes.clear();visibleSince=now;}
  function accept(x,now){
   const key=readingKey(x);if(!key)return;
   const fresh=Number.isFinite(now)&&Number.isFinite(x.timestamp)&&x.timestamp>=visibleSince&&x.timestamp<=now&&now-x.timestamp<MAX_AGE;
   if(!fresh||!Number.isFinite(x.kmh)||x.kmh<0||x.kmh>360){sessions.delete(key);return;}
   const last=lastTimes.get(key);
   // Any fresh movement invalidates qualification for every source. Never let
   // a stationary reading from a different source hide actual motion.
   if(x.kmh>NEAR_ZERO){sessions.clear();holdUntil=Math.max(holdUntil,now+DWELL);lastTimes.set(key,Math.max(last??0,x.timestamp));return;}
   if(last!==undefined&&x.timestamp<=last)return;
   lastTimes.set(key,x.timestamp);
   const prior=sessions.get(key);
   if(prior&&x.timestamp-prior.last<MAX_AGE) sessions.set(key,{first:prior.first,last:x.timestamp,count:prior.count+1});
   else sessions.set(key,{first:x.timestamp,last:x.timestamp,count:1});
  }
  function allowed(now){
   if(!Number.isFinite(now)||now<holdUntil||now<visibleSince)return false;
   let ready=false;
   for(const [key,s] of sessions){
    if(s.last>now||now-s.last>=MAX_AGE){sessions.delete(key);continue;}
    if(s.count>=MIN_SAMPLES&&s.last-s.first>=DWELL)ready=true;
   }
   return ready;
  }
  return {reset,accept,allowed};
 }
 function allowedFile(file){return !!file&&Number.isFinite(file.size)&&file.size>0&&file.size<=MAX_BYTES&&TYPES.has(file.type);}
 if(typeof module==='object'&&module.exports)module.exports={createParkGate,allowedFile,MAX_AGE,DWELL,NEAR_ZERO};
 const doc=root.document;if(!doc)return;
 function init(){
  if(!['drive','autohome'].includes(doc.body.dataset.runtime))return;
  const card=doc.querySelector('.auto-nav');if(!card)return;
  const gate=createParkGate(),t=(a,b)=>doc.documentElement.lang==='en'?b:a;
  gate.reset(Date.now());
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
  const btn=(text)=>{const n=el('button',text);n.type='button';return n;};
  const entry=btn(t('فيديو أثناء التوقّف','Parked video'));
  entry.className='parked-video-entry';entry.hidden=true;entry.setAttribute('aria-controls','parked-video-panel');entry.setAttribute('aria-expanded','false');
  const panel=el('section');panel.id='parked-video-panel';panel.className='parked-video-panel';panel.hidden=true;
  panel.setAttribute('aria-labelledby','parked-video-title');
  const heading=el('h2',t('فيديو أثناء التوقّف','Parked video'));heading.id='parked-video-title';
  const pick=btn(t('اختيار فيديو','Choose video'));
  const closeButton=btn(t('العودة للخريطة','Back to map'));
  const picker=el('input');picker.type='file';picker.accept=[...TYPES].join(',');picker.hidden=true;
  const video=el('video');video.setAttribute('aria-label',t('مشغّل الفيديو المحلي','Local video player'));video.controls=true;video.playsInline=true;video.preload='none';video.disablePictureInPicture=true;video.disableRemotePlayback=true;video.hidden=true;
  video.setAttribute('playsinline','');video.setAttribute('controlslist','nofullscreen nodownload noremoteplayback');
  const status=el('div');status.className='parked-video-status';status.setAttribute('role','status');
  const tool=el('div');tool.className='parked-video-actions';tool.append(pick,closeButton);
  panel.append(heading,tool,picker,status,video);card.append(entry,panel);
  let url=null,chooserAt=0,deferred=null,visible=!doc.hidden;
  const allowed=()=>visible&&!doc.hidden&&doc.body.dataset.drivingSafety!=='active'&&gate.allowed(Date.now());
  function unload(){
   video.pause();
   if(video.hasAttribute('src')){video.removeAttribute('src');video.load();}
   video.hidden=true;
   if(url){root.URL.revokeObjectURL(url);url=null;}
  }
  function close(restore=false){
   const wasOpen=!panel.hidden,focusInside=panel.contains(doc.activeElement);
   panel.hidden=true;entry.setAttribute('aria-expanded','false');unload();picker.value='';status.textContent='';
   if(wasOpen&&restore&&allowed())entry.focus();
   else if(wasOpen&&focusInside&&visible&&!doc.hidden)card.querySelector('[data-auto-action="navigation"]')?.focus();
  }
  function update(){
   const ready=allowed();
   entry.hidden=!ready;
   if(!ready&&!panel.hidden)close();
   if(deferred&&Date.now()-deferred.at>30000)deferred=null;
  }
  function attachFile(file){
   if(panel.hidden||!allowed())return;
   unload();
   if(!allowedFile(file)){status.textContent=t('اختر فيديو مدعومًا أصغر من ٥٠٠ ميجابايت.','Choose a supported video up to 500 MB.');return;}
   try{url=root.URL.createObjectURL(file);video.src=url;video.hidden=false;status.textContent=file.name||'';}
   catch{unload();status.textContent=t('تعذر فتح الفيديو.','Could not open the video.');}
  }
  entry.onclick=()=>{
   if(!allowed())return;
   panel.hidden=false;entry.setAttribute('aria-expanded','true');
   status.textContent=t('اختر فيديو من جهازك. التشغيل لا يبدأ تلقائيًا.','Choose a video from your device. Playback does not start automatically.');
   if(deferred){const file=deferred.file;deferred=null;attachFile(file);}
   closeButton.focus();
  };
  closeButton.onclick=()=>{chooserAt=0;deferred=null;close(true);};
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();closeButton.onclick();}});
  pick.onclick=()=>{if(!panel.hidden&&allowed()){picker.value='';chooserAt=Date.now();picker.click();}};
  picker.addEventListener('change',()=>{
   const file=picker.files?.[0],at=chooserAt;chooserAt=0;picker.value='';
   if(!file||!at||Date.now()-at>30000)return;
   if(!panel.hidden&&allowed()){attachFile(file);return;}
   // The Android picker may cover this activity. If so, never rebuild the
   // player automatically: the user must qualify again and open the panel.
   if(allowedFile(file))deferred={file,at:Date.now()};
  });
  video.addEventListener('play',()=>{if(panel.hidden||!allowed())close();});
  video.addEventListener('error',()=>{if(video.hasAttribute('src')&&!panel.hidden){unload();status.textContent=t('هذه الصيغة غير مدعومة على جهازك.','This device could not decode that video.');}});
  root.addEventListener('tabloh-speed-reading',event=>{
   if(!visible||doc.hidden)return;
   const x=event.detail;
   if(readingKey(x)&&Number.isFinite(x.kmh)&&x.kmh>NEAR_ZERO){chooserAt=0;deferred=null;}
   gate.accept(x,Date.now());update();
  });
  root.addEventListener('tabloh-speed',update);
  function invalidate(now=Date.now()){
   visible=false;gate.reset(now);entry.hidden=true;close();
  }
  doc.addEventListener('visibilitychange',()=>{
   invalidate();
   if(!doc.hidden){visible=true;gate.reset(Date.now());}
  });
  root.addEventListener('pagehide',()=>{chooserAt=0;deferred=null;invalidate();});
  root.addEventListener('pageshow',()=>{if(!doc.hidden){visible=true;gate.reset(Date.now());update();}});
  let interval=null;
  function syncTimer(){
   if(visible&&!doc.hidden){if(interval===null)interval=root.setInterval(update,250);}
   else if(interval!==null){root.clearInterval(interval);interval=null;}
  }
  doc.addEventListener('visibilitychange',syncTimer);
  root.addEventListener('pagehide',syncTimer);
  root.addEventListener('pageshow',syncTimer);
  syncTimer();
 }
 doc.addEventListener('DOMContentLoaded',()=>root.requestAnimationFrame(()=>root.requestAnimationFrame(init)));
})(typeof globalThis!=='undefined'?globalThis:this);
