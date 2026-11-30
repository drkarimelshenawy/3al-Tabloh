/* User-initiated, read-only Wi-Fi ELM327 diagnostics preview.
   No polling, tracking, background work or persistence. Web stays inert. */
(function(root){'use strict';
 const PIDS=Object.freeze(['05','0C','0D','0F','11','2F','42']);
 const LABELS=Object.freeze({
  '05':['حرارة التبريد','Coolant'],
  '0C':['دورات المحرك','RPM'],
  '0D':['السرعة','Speed'],
  '0F':['حرارة السحب','Intake temperature'],
  '11':['فتحة الخانق','Throttle'],
  '2F':['مستوى الوقود','Fuel level'],
  '42':['جهد النظام','Voltage']
 });
 function validHost(host){
  if(typeof host!=='string'||!/^[0-9.]{7,15}$/.test(host))return false;
  const parts=host.split('.');
  if(parts.length!==4||parts.some(p=>!p||p.length>3||(p.length>1&&p[0]==='0')))return false;
  const a=parts.map(Number);
  if(a.some(x=>!Number.isInteger(x)||x<0||x>255)||a[3]===0||a[3]===255)return false;
  return a[0]===10||(a[0]===172&&a[1]>=16&&a[1]<=31)||
   (a[0]===192&&a[1]===168);
 }
 function validPort(port){return Number.isInteger(port)&&port>=1&&port<=65535}
 function nativeHost(w){if((w?.TablohNativeApp||w?.Capacitor?.isNativePlatform?.()===true)&&typeof w.Capacitor?.registerPlugin==='function')return w;try{const p=w?.parent;if(p&&p!==w&&p.location.origin===w.location.origin&&p.TablohNativeApp&&typeof p.Capacitor?.registerPlugin==='function')return p}catch{}return null}
 function available(w){const host=nativeHost(w);return !!(host?.Capacitor?.isPluginAvailable?.('TablohObdWifi')===true)}
 async function snapshot(plugin,decoder,onReading=null){
  if(!plugin||!decoder||typeof decoder.decode!=='function')throw Error('obd-plugin-unavailable');
  const rows=[];
  for(const pid of PIDS){
   const response=await plugin.readPid({pid});
   if(response?.pid!==pid||typeof response.raw!=='string')throw Error('obd-response-mismatch');
   rows.push({pid,reading:decoder.decode(pid,response.raw),timestamp:Date.now()});if(onReading)onReading([...rows]);
  }
  return rows;
 }
 function init(){
  const doc=root.document;if(!doc)return;
  const host=doc.getElementById('obdHost');if(!host||doc.getElementById('obdTransport'))return;
  const el=id=>doc.getElementById(id);
  const connect=el('obdConnect'),read=el('obdRead'),disconnect=el('obdDisconnect'),status=el('obdStatus'),results=el('obdResults');
  const lang=doc.documentElement.lang==='en'?'en':'ar';
  const t=(ar,en)=>lang==='ar'?ar:en;
  let plugin=null,connected=false,busy=false,nonce=0,freshness=null;
  root.addEventListener('tabloh-before-vehicle-change',event=>{
   if(!connected&&!busy)return;
   event.preventDefault();
   status.textContent=t('افصل محول OBD قبل تبديل المركبة.','Disconnect the OBD adapter before changing vehicle.');
  });
  const canUse=available(root);
  if(canUse)plugin=nativeHost(root).Capacitor.registerPlugin('TablohObdWifi');
  const announce=msg=>{status.textContent=msg};
  const updateButtons=()=>{
   connect.disabled=!canUse||busy||connected;
   read.disabled=!connected||busy;
   disconnect.disabled=!connected&&!busy;
  };
  const draw=rows=>{
   const now=Date.now();rows=rows?.map(row=>now-row.timestamp>=0&&now-row.timestamp<=5000?row:{...row,reading:null});clearTimeout(freshness);const expiries=(rows||[]).filter(row=>row.reading).map(row=>row.timestamp+5000);if(expiries.length){const held=rows;freshness=setTimeout(()=>draw(held),Math.max(1,Math.min(...expiries)-now+1));}

   const speed=rows?.find(x=>x.pid==='0D');
   root.dispatchEvent?.(new CustomEvent('tabloh-speed-reading',{detail:{source:'obd',kmh:speed?.reading?.value??null,timestamp:speed?.timestamp??0}}));
   results.replaceChildren();
   for(const pid of PIDS){
    const reading=rows?.find(x=>x.pid===pid)?.reading||null;
    const card=doc.createElement('article');card.className='obd-reading';
    const label=doc.createElement('span');label.textContent=LABELS[pid][lang==='ar'?0:1];
    const value=doc.createElement('strong');
    value.textContent=reading&&Number.isFinite(reading.value)
      ?String(reading.value)+' '+reading.unit:t('— غير متاح','— Unavailable');
    card.append(label,value);results.append(card);
   }
  };
  async function close(message){
   nonce++;connected=false;busy=false;draw(null);updateButtons();
   if(plugin){try{await plugin.disconnect()}catch{/* Never claim connection after lost link. */}}
   announce(message||t('تم فصل الاتصال.','Disconnected.'));
  }
  connect.addEventListener('click',async()=>{
   if(!plugin||connected||busy)return;
   const address=host.value.trim(),port=Number(el('obdPort').value);
   if(!validHost(address)||!validPort(port)){
    announce(t('اكتب عنوان IPv4 محليًا صحيحًا ورقم منفذ صالحًا.','Use a valid private IPv4 address and TCP port.'));
    return;
   }
   busy=true;const request=++nonce;updateButtons();
   announce(t('محاولة الاتصال بمحول ELM327 عبر Wi-Fi…','Connecting to Wi-Fi ELM327 adapter…'));
   try{
    const info=await plugin.connect({host:address,port});
    if(request!==nonce){await plugin.disconnect();return}
    if(info?.connected!==true)throw Error('adapter-not-connected');
    busy=false;connected=true;updateButtons();draw(null);
    announce(t('تم فتح الاتصال بالمحول. اضغط «قراءة مرة واحدة»؛ لم تُقرأ أي بيانات بعد.',
      'Adapter socket connected. Press Read once; no data has been read yet.'));
   }catch{
    if(request!==nonce)return;
    busy=false;connected=false;updateButtons();draw(null);
    announce(t('تعذر الاتصال. تأكد من شبكة Wi-Fi وعنوان المحول، واترك السيارة متوقفة.',
      'Connection failed. Check adapter Wi-Fi and address while parked.'));
   }
  });
  read.addEventListener('click',async()=>{
   if(!connected||busy||!plugin)return;
   busy=true;const request=++nonce;updateButtons();
   announce(t('جارٍ طلب سبع قراءات للعرض فقط…','Requesting seven read-only measurements…'));
   try{
    const rows=await snapshot(plugin,root.TablohObdReadOnly,partial=>{if(request===nonce)draw(partial)});
    if(request!==nonce)return;
    draw(rows);announce(t('قراءة واحدة فقط؛ البيانات غير المسندة تظهر «غير متاح».',
       'One snapshot only; unavailable metrics are never fabricated.'));
   }catch{
    if(request===nonce)void close(t('انقطع الاتصال أو انتهت مهلة الرد.','Connection lost or timed out.'));
   }finally{if(request===nonce){busy=false;updateButtons()}}
  });
  disconnect.addEventListener('click',()=>{if(plugin)void close()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&plugin)void close(t('فُصل الاتصال عند مغادرة الشاشة.','Disconnected when hidden.'))});
  root.addEventListener?.('pagehide',()=>{if(plugin)void close()});
  draw(null);updateButtons();
  announce(canUse?t('الوحدة تجريبية. الاتصال يدوي، ولا يوجد تسجيل أو رفع للبيانات.',
    'Experimental manual connection. No data upload or recording.'):
   t('اتصال Wi-Fi OBD غير متاح في نسخة الويب أو على هذا الجهاز.',
     'Wi-Fi OBD unavailable on web or this Android build.'));
 }
 const api=Object.freeze({PIDS,LABELS,validHost,validPort,available,snapshot});
 root.TablohObdWifiPreview=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
