/* Reference geometry layer; no native lifecycle or sensor implementation changes. */
(function(){'use strict';
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>queueMicrotask(()=>{
 const body=document.body;if(!body.classList.contains('sovereign-ui'))return;
 body.classList.add('precision-ui');
 const en=document.documentElement.lang==='en',say=(ar,enText)=>en?enText:ar,mode=body.dataset.runtime;
 const main=document.getElementById('cockpit'),bar=document.querySelector('.auto-status'),cluster=document.getElementById('autoCluster');
 bar.querySelector('strong').textContent=mode==='autohome'?'AUTOHOME':'DRIVE MODE';
 const dial=cluster.querySelector('.dial');if(dial){const road=document.createElement('div');road.className='precision-dial-road';road.setAttribute('aria-hidden','true');dial.append(road);}
 const nav=document.querySelector('.auto-nav');nav.querySelector('.nav-compass').classList.add('precision-nav-art');
 nav.querySelector('h2').textContent=say('اختر وجهتك','Choose your destination');
 nav.querySelector('p').textContent=say('تُفتح الملاحة عند اختيار الوجهة','Navigation opens after choosing a destination');
 const media=document.querySelector('.auto-media'),transport=media.querySelector('.auto-transport'),player=document.getElementById('mediaPlayer');
 const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='100';seek.value='0';seek.disabled=true;seek.className='precision-seek';seek.setAttribute('aria-label',say('موضع تشغيل الوسائط','Media playback position'));media.insertBefore(seek,transport);
 player.removeAttribute('controls');
 const update=()=>{const valid=Number.isFinite(player.duration)&&player.duration>0;seek.disabled=!valid;seek.value=valid?String(player.currentTime/player.duration*100):'0';const button=transport.querySelector('[data-auto-action="play"]');button.setAttribute('aria-pressed',String(!player.paused));button.setAttribute('aria-label',player.paused?say('تشغيل','Play'):say('إيقاف مؤقت','Pause'));const path=button.querySelector('path');if(path)path.setAttribute('d',player.paused?'m9 5 11 7-11 7Z':'M8 5v14M16 5v14')};['timeupdate','loadedmetadata','emptied','play','pause'].forEach(e=>player.addEventListener(e,update));seek.addEventListener('input',()=>{if(Number.isFinite(player.duration)&&player.duration>0)player.currentTime=+seek.value/100*player.duration});update();
 const vehicle=document.querySelector('.auto-vehicle');const info=document.createElement('div');info.className='precision-telemetry';info.innerHTML='<span>'+say('الوقود','Fuel')+' <b>—</b></span><span>'+say('الحرارة','Temp')+' <b>—</b></span><span>'+say('البطارية','Battery')+' <b>—</b></span>';info.setAttribute('aria-label',say('لا توجد قراءات للمركبة','No vehicle readings available'));vehicle.append(info);
 const trip=document.createElement('button');trip.type='button';trip.className='precision-trip';trip.textContent=say('الرحلة  ↗','Trip  ↗');trip.onclick=()=>location.assign('../trips/index.html');document.querySelector('.auto-stage').append(trip);
 if(mode==='autohome'){
  const glass=document.createElement('section');glass.className='precision-home-clock';glass.append(document.getElementById('time'),document.getElementById('today'));document.querySelector('.auto-stage').append(glass);
  const side=document.createElement('nav');side.className='precision-sidebar';side.setAttribute('aria-label',say('تنقل AutoHome','AutoHome navigation'));
  for(const action of ['launcher','navigation','media','phone','apps','design']){const original=document.querySelector('.auto-dock [data-auto-action="'+action+'"]')||document.querySelector('.auto-home-actions [data-auto-action="'+action+'"]');if(original){const b=original.cloneNode(true);side.append(b)}}
  main.append(side);
  const welcome=document.querySelector('.auto-home-welcome');if(welcome)welcome.hidden=true;
 }
})));
})();
