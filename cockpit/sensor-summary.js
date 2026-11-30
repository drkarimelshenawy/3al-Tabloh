(function(root){'use strict';
 root.document?.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>{
  const doc=root.document,target=doc.querySelector('.auto-vehicle > div');if(!target)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a,summary=doc.createElement('p');summary.className='drive-sensor-summary';summary.setAttribute('aria-live','off');target.append(summary);
  let rows=[],connected=false,speed=null;
  function show(){const now=Date.now(),reading=pid=>{const row=rows.find(x=>x.pid===pid);return row&&Number.isFinite(row.timestamp)&&now-row.timestamp>=0&&now-row.timestamp<=5000&&Number.isFinite(row.reading?.value)?row.reading.value:'—'};
   summary.textContent=(speed?Math.round(speed.kmh)+' km/h · '+speed.source.toUpperCase():'— km/h')+' · RPM '+reading('0C')+' · '+reading('05')+' °C · '+(connected?say('متصل','Connected'):say('غير متصل','Disconnected'));
  }
  root.addEventListener('tabloh-speed',event=>{speed=event.detail;show()});
  root.addEventListener('tabloh-obd-readings',event=>{rows=Array.isArray(event.detail?.rows)?event.detail.rows:[];connected=event.detail?.connected===true;show()});
  let timer=setInterval(show,1000);root.addEventListener('pagehide',()=>{clearInterval(timer);timer=null});root.addEventListener('pageshow',()=>{if(!timer)timer=setInterval(show,1000)});show();
 }));
})(typeof globalThis!=='undefined'?globalThis:this);
