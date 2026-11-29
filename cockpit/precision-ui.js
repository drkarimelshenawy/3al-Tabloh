/* Reference geometry layer; no native lifecycle or sensor implementation changes. */
(function(){'use strict';
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(()=>{
 const body=document.body;if(!body.classList.contains('sovereign-ui'))return;
 body.classList.add('precision-ui');
 const en=document.documentElement.lang==='en',say=(ar,enText)=>en?enText:ar,mode=body.dataset.runtime;
 const main=document.getElementById('cockpit'),bar=document.querySelector('.auto-status'),cluster=document.getElementById('autoCluster');
 bar.querySelector('strong').textContent=mode==='autohome'?'AUTOHOME':'DRIVE MODE';
 const dial=cluster.querySelector('.dial');
 if(dial){
  // Only the graduated bezel is decorative. The controller retains the live speed nodes.
  const road=document.createElement('div');
  road.className='precision-dial-road';
  road.setAttribute('aria-hidden','true');
  dial.prepend(road);
  const scale=dial.querySelector('.auto-scale');
  if(scale){
   const ticks=Array.from({length:51},(_,i)=>{
    const major=i%5===0;
    return '<path d="M50 5v'+(major?5:2)+'" transform="rotate('+(-125+i*5)+' 50 50)" stroke-width="'+(major ? .65 : .32)+'"/>';
   }).join('');
   scale.innerHTML='<defs><linearGradient id="bezelArc"><stop stop-color="#ebcf98"/><stop offset=".2" stop-color="#64e9ff"/><stop offset=".72" stop-color="#64e9ff"/><stop offset="1" stop-color="#ba9869"/></linearGradient></defs><path d="M13.1 75.8A45 45 0 1 1 86.9 75.8" fill="none" stroke="url(#bezelArc)" stroke-width="1.2"/><g stroke="currentColor">'+ticks+'</g>';
  }
  const slot=document.createElement('div');
  slot.className='precision-dial-slot';
  dial.replaceWith(slot);
  slot.append(dial);
 }
 const nav=document.querySelector('.auto-nav');nav.querySelector('.nav-compass').classList.add('precision-nav-art');
 nav.querySelector('h2').textContent=say('اختر وجهتك','Choose your destination');
 nav.querySelector('p').textContent=say('تُفتح الملاحة عند اختيار الوجهة','Navigation opens after choosing a destination');
 const media=document.querySelector('.auto-media'),transport=media.querySelector('.auto-transport'),player=document.getElementById('mediaPlayer');
 // Static album artwork, independent of playback state and audio samples.
 media.querySelector('.media-art svg').innerHTML='<g fill="none" stroke-linecap="round" stroke-width="1.6"><path stroke="#49d8ed" d="M3 10v4m3-8v12m3-9v6m3-12v18"/><path stroke="#a59cf5" d="M15 7v10m3-8v6m3-4v2"/></g>';
 const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='100';seek.value='0';seek.disabled=true;seek.className='precision-seek';seek.setAttribute('aria-label',say('موضع تشغيل الوسائط','Media playback position'));media.insertBefore(seek,transport);
 player.removeAttribute('controls');
 const update=()=>{const valid=Number.isFinite(player.duration)&&player.duration>0;seek.disabled=!valid;seek.value=valid?String(player.currentTime/player.duration*100):'0';const button=transport.querySelector('[data-auto-action="play"]');button.setAttribute('aria-pressed',String(!player.paused));button.setAttribute('aria-label',player.paused?say('تشغيل','Play'):say('إيقاف مؤقت','Pause'));const path=button.querySelector('path');if(path)path.setAttribute('d',player.paused?'m9 5 11 7-11 7Z':'M8 5v14M16 5v14')};['timeupdate','loadedmetadata','emptied','play','pause'].forEach(e=>player.addEventListener(e,update));seek.addEventListener('input',()=>{if(Number.isFinite(player.duration)&&player.duration>0)player.currentTime=+seek.value/100*player.duration});update();
 const vehicle=document.querySelector('.auto-vehicle');const info=document.createElement('div');info.className='precision-telemetry';info.innerHTML='<span>'+say('الوقود','Fuel')+' <b>—</b></span><span>'+say('الحرارة','Temp')+' <b>—</b></span><span>'+say('البطارية','Battery')+' <b>—</b></span>';info.setAttribute('aria-label',say('لا توجد قراءات للمركبة','No vehicle readings available'));vehicle.append(info);
 const trip=document.createElement('button');trip.type='button';trip.className='precision-trip';trip.textContent=say('الرحلة','Trip');trip.onclick=()=>location.assign('../trips/index.html');document.querySelector('.auto-stage').append(trip);
 if(mode==='autohome'){
  const glass=document.createElement('section');glass.className='precision-home-clock';glass.append(document.getElementById('time'),document.getElementById('today'));document.querySelector('.auto-stage').append(glass);
  const side=document.createElement('nav');side.className='precision-sidebar';side.setAttribute('aria-label',say('تنقل AutoHome','AutoHome navigation'));
  for(const action of ['launcher','navigation','media','phone','apps','design']){const original=document.querySelector('.auto-dock [data-auto-action="'+action+'"]')||document.querySelector('.auto-home-actions [data-auto-action="'+action+'"]');if(original){const b=original.cloneNode(true);side.append(b)}}
  main.append(side);
  const welcome=document.querySelector('.auto-home-welcome');if(welcome)welcome.hidden=true;
 }
})));
})();
