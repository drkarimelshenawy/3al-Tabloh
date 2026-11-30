/* Unified read-only OBD transport controller; never connects automatically. */
(function(root){'use strict';
 const TRANSPORTS=Object.freeze({wifi:'TablohObdWifi',classic:'TablohObdSerial',ble:'TablohObdBle',usb:'TablohObdSerial'});
 const PIDS=Object.freeze(['05','0C','0D','0F','11','2F','42']);
 const LABELS=Object.freeze({'05':['حرارة التبريد','Coolant'],'0C':['دورات المحرك','RPM'],
  '0D':['السرعة','Speed'],'0F':['حرارة السحب','Intake temperature'],'11':['دواسة البنزين','Throttle'],
  '2F':['مستوى الوقود','Fuel level'],'42':['جهد النظام','Voltage']});
 function nativeHost(w){if((w?.TablohNativeApp||w?.Capacitor?.isNativePlatform?.()===true)&&typeof w.Capacitor?.registerPlugin==='function')return w;try{const p=w?.parent;if(p&&p!==w&&p.location.origin===w.location.origin&&p.TablohNativeApp&&typeof p.Capacitor?.registerPlugin==='function')return p}catch{}return null}
 function available(w,kind){const host=nativeHost(w);return !!(Object.hasOwn(TRANSPORTS,kind)&&host?.Capacitor?.isPluginAvailable?.(TRANSPORTS[kind])===true)}
 function options(kind,params){
  if(!Object.hasOwn(TRANSPORTS,kind))throw Error('invalid-transport');
  if(kind==='wifi'){
   const helpers=root.TablohObdWifiPreview||(typeof require==='function'?require('./obd-wifi.js'):null);
   if(!helpers?.validHost(params.host)||!helpers?.validPort(params.port))throw Error('invalid-endpoint');
   return {host:params.host,port:params.port};
  }
  if(typeof params.id!=='string'||!params.id)throw Error('select-device');
  if(kind==='usb'){
   if(!/^\d{1,10}$/.test(params.id)||![9600,38400,115200].includes(params.baud))throw Error('invalid-usb');
   return {transport:'usb',id:params.id,baud:params.baud};
  }
  if(!/^(?:[a-fA-F0-9]{2}:){5}[a-fA-F0-9]{2}$/.test(params.id))throw Error('invalid-bt-id');
  return kind==='classic'?{transport:'classic',id:params.id}:{id:params.id};
 }
 async function snapshot(plugin,decoder,active=()=>true,supported=null,onReading=null){
  if(!plugin?.readPid||typeof decoder?.decode!=='function')throw Error('missing-decoder');
  const rows=[];
  for(const pid of PIDS){
   if(!active())throw Error('read-cancelled');
   if(supported&&!supported.has(pid)){rows.push({pid,reading:null,timestamp:Date.now()});continue}
   const raw=await plugin.readPid({pid});
   if(!active())throw Error('read-cancelled');
   if(raw?.pid!==pid||typeof raw.raw!=='string')throw Error('invalid-pid-response');
   rows.push({pid,reading:decoder.decode(pid,raw.raw),timestamp:Date.now()});if(onReading)onReading([...rows]);
  }
  return rows;
 }

 // Explicit offline decoder fixture. Never touches the real transport, never
 // renders synthetic values in the live OBD cards and never persists results.
 async function selfTest(decoder){
  const examples={'05':['41 05 7B',83],'0C':['41 0C 1F 40',2000],'0D':['41 0D 5A',90],'0F':['41 0F 50',40],'11':['41 11 80',50.2],'2F':['41 2F 40',25.1],'42':['41 42 36 B0',14]};
  const rows=await snapshot({readPid:async({pid})=>({pid,raw:examples[pid][0]})},decoder);
  const cases=rows.map(x=>({pid:x.pid,pass:x.reading?.value===examples[x.pid][1]}));
  cases.push({pid:'NO DATA',pass:decoder.decode('0D','NO DATA')===null});
  cases.push({pid:'truncated',pass:decoder.decode('0C','41 0C 1F')===null});
  return {passed:cases.filter(x=>x.pass).length,total:cases.length,simulation:true,cases};
 }
 function init(){
  const doc=root.document;if(!doc?.getElementById('obdTransport'))return;
  const el=id=>doc.getElementById(id),mode=el('obdTransport'),devices=el('obdDevices');
  const scan=el('obdDiscover'),connect=el('obdConnect'),read=el('obdRead'),disconnect=el('obdDisconnect');
  const results=el('obdResults'),status=el('obdStatus'),wifi=el('obdWifiFields'),other=el('obdDeviceFields'),baud=el('obdBaud');
  const language=()=>doc.documentElement.lang==='en'?'en':'ar';
  const t=(a,e)=>language()==='ar'?a:e;
  let plugin=null,connected=false,busy=false,token=0,live=false,timer=null,closing=false,freshness=null,supportedSet=null,lastChartStamp=null;
  root.addEventListener('tabloh-before-vehicle-change',event=>{
   if(!connected&&!busy&&!closing)return;
   event.preventDefault();
   status.textContent=t('افصل محول OBD قبل تبديل المركبة.','Disconnect the OBD adapter before changing vehicle.');
  });
  const liveButton=el('obdLive'),selfButton=el('obdSelfTest'),selfResult=el('obdSelfResult');
  let sessionVehicle=null,retryCount=0,retryTimer=null,retrying=false,profileGeneration=0;
  const reconnect=doc.createElement('input'),reconnectLabel=doc.createElement('label');reconnect.type='checkbox';reconnectLabel.append(reconnect,doc.createTextNode(t('إعادة اتصال اختيارية، 3 محاولات بحد أقصى','Optional reconnect, maximum 3 attempts')));el('obdWifi').append(reconnectLabel);
  async function loadProfile(){const mark=++profileGeneration;if(connected||busy||closing)return;clearDevices();reconnect.checked=false;mode.value='wifi';el('obdHost').value='';el('obdPort').value='35000';controls();idle();try{const store=root.TablohObdProfiles;if(!store)return;const id=await store.current(),p=await store.read(id);if(mark!==profileGeneration||busy||connected||closing)return;if(!p)return;mode.value=p.kind;el('obdHost').value=p.host;el('obdPort').value=p.port;baud.value=p.baud;if(p.id){const option=doc.createElement('option');option.value=p.id;option.textContent=p.label||p.id;devices.append(option);devices.value=p.id}reconnect.checked=p.reconnect===true;controls()}catch{/* No saved adapter yet. */}}
  function scheduleReconnect(){if(!reconnect.checked||doc.hidden||retryCount>=3||!sessionVehicle)return;clearTimeout(retryTimer);const vehicle=sessionVehicle,mark=profileGeneration;retryTimer=setTimeout(async()=>{try{if(await root.TablohObdProfiles.current()!==vehicle)return;if(mark!==profileGeneration||sessionVehicle!==vehicle||doc.hidden||!reconnect.checked||busy||connected||closing)return;retryCount++;retrying=true;connect.click()}catch{}},[2000,5000,10000][retryCount]);}
  root.addEventListener('tabloh-active-vehicle',()=>{clearTimeout(retryTimer);retryCount=0;sessionVehicle=null;void loadProfile()});

  const advanced=doc.createElement('section'),advancedStatus=doc.createElement('p'),advancedResults=doc.createElement('pre');
  const diagnosticButton=doc.createElement('button'),clearButton=doc.createElement('button');
  diagnosticButton.type=clearButton.type='button';diagnosticButton.textContent=t('فحص التشخيص المتقدم','Read advanced diagnostics');clearButton.textContent=t('مسح أكواد الأعطال…','Clear DTCs…');
  const rawPid=doc.createElement('select'),rawRead=doc.createElement('button');rawPid.setAttribute('aria-label',t('PID مدعوم','Supported PID'));rawRead.type='button';rawRead.textContent=t('قراءة PID المختار (رد خام)','Read selected PID (raw response)');
  rawRead.onclick=async()=>{const pid=rawPid.value;if(busy||live||!connected||!supportedSet?.has(pid))return;busy=true;controls();try{const raw=await diagnostic('01'+pid),valid=root.TablohAdvancedObd?.payload(raw,'41'+pid);advancedStatus.textContent=valid?('PID '+pid+' · '+t('رد خام موثّق؛ لا تخمين للوحدات: ','Raw response; units are not inferred: ')+String(raw).slice(0,4096)):t('لا يوجد رد صالح لهذا PID','No valid response for this PID')}catch(error){await close();advancedStatus.textContent=error.message}finally{busy=false;controls()}};
  advanced.append(diagnosticButton,clearButton,rawPid,rawRead,advancedStatus,advancedResults);el('obdWifi').append(advanced);
  async function diagnostic(command,confirmed=false){
   if(!plugin?.diagnostic||!connected)throw Error('diagnostic-unavailable');
   const mark=token,result=await plugin.diagnostic({command,confirmed});
   if(mark!==token||result?.command!==command)throw Error('diagnostic-session-changed');return result.raw;
  }
  diagnosticButton.onclick=async()=>{
   if(busy||!connected||live)return;busy=true;controls();diagnosticButton.disabled=clearButton.disabled=true;
   try{
    const decoder=root.TablohAdvancedObd;if(!decoder)throw Error('decoder-unavailable');
    const report={supportedPids:[],readiness:null,storedDtc:null,pendingDtc:null,permanentDtc:null,freezeFrame:{}};
    let discovered=false;for(const base of [0,32,64,96,128,160,192,224]){const rows=decoder.supported(await diagnostic('01'+base.toString(16).padStart(2,'0').toUpperCase()),base);if(!rows)break;discovered=true;report.supportedPids.push(...rows);if(!rows.includes((base+32).toString(16).padStart(2,'0').toUpperCase()))break}
    if(discovered)supportedSet=new Set(report.supportedPids);
    rawPid.replaceChildren();for(const pid of report.supportedPids.filter(p=>parseInt(p,16)%32)){const option=doc.createElement('option');option.value=option.textContent=pid;rawPid.append(option)}
    report.readiness=decoder.readiness(await diagnostic('0101'));
    for(const [key,command,response] of [['storedDtc','03','43'],['pendingDtc','07','47'],['permanentDtc','0A','4A']])report[key]=decoder.dtc(await diagnostic(command),response);
    for(const pid of ['02','05','0C','0D'])report.freezeFrame[pid]=decoder.freeze(pid,await diagnostic('02'+pid+'00'));
    const unavailable=t('غير متاح / غير مدعوم','Unavailable / unsupported'),empty=t('لا توجد أكواد في الرد','No codes in response');
    const summary=[report.readiness?'MIL: '+(report.readiness.mil?'ON':'OFF')+' · DTC '+(report.readiness.reportedDtcCounts?report.readiness.reportedDtcCounts.join(' / '):report.readiness.dtcCount):'MIL: '+unavailable,
     t('أكواد محفوظة: ','Stored codes: ')+(report.storedDtc===null?unavailable:report.storedDtc.join(', ')||empty),
     t('أكواد معلقة: ','Pending codes: ')+(report.pendingDtc===null?unavailable:report.pendingDtc.join(', ')||empty),
     t('أكواد دائمة: ','Permanent codes: ')+(report.permanentDtc===null?unavailable:report.permanentDtc.join(', ')||empty),
     ...(report.readiness?.monitors||[]).map(m=>m.name+': '+(!m.supported?unavailable:m.complete?t('جاهز','Ready'):t('غير مكتمل','Incomplete'))),
     t('اللقطة المجمدة: ','Freeze Frame: ')+JSON.stringify(report.freezeFrame),
     'PID: '+report.supportedPids.join(', ')];advancedResults.textContent=summary.join('\n');advancedStatus.textContent=t('قراءات فعلية. null تعني ردًا غير متاح أو غير مدعوم؛ [] تعني عدم وجود أكواد في رد صالح.','Actual responses. null means unavailable/unsupported; [] means no codes in a valid response.');
   }catch(error){await close();advancedStatus.textContent=t('تعذر الفحص: ','Diagnostic failed: ')+error.message}
   finally{busy=false;diagnosticButton.disabled=clearButton.disabled=false;controls()}
  };
  clearButton.onclick=async()=>{
   if(busy||!connected||live)return;
   if(!root.confirm(t('مسح DTC يمحو معلومات التشخيص وقد يعيد اختبارات الجاهزية. احتفظ بالتقرير أولًا. هل تطلب المسح صراحة؟','Clearing DTCs erases diagnostic information and may reset readiness. Save your report first. Explicitly request clearing?')))return;
   busy=true;controls();diagnosticButton.disabled=clearButton.disabled=true;
   try{const raw=await diagnostic('04',true);const accepted=root.TablohAdvancedObd?.payload(raw,'44');advancedStatus.textContent=Array.isArray(accepted)?t('استلمنا إقرار المسح؛ أعد قراءة الأكواد للتأكد.','Clear acknowledgment received. Read codes again to verify.'):t('لم يثبت المسح من الرد.','Clear was not confirmed by the response.');}
   catch(error){advancedStatus.textContent=t('تعذر المسح: ','Clear failed: ')+error.message}
   finally{busy=false;diagnosticButton.disabled=clearButton.disabled=false;controls()}
  };

  selfButton?.addEventListener('click',async()=>{
   selfButton.disabled=true;try{const result=await selfTest(root.TablohObdReadOnly),ready=Object.keys(TRANSPORTS).map(k=>k+': '+(available(root,k)?t('وحدة متاحة','plugin ready'):t('غير متاحة','unavailable'))).join(' · ');
    if(selfResult)selfResult.textContent=t('اختبار محاكاة فقط: ','Simulation only: ')+result.passed+'/'+result.total+' · '+ready+' · '+t('لم يتم اختبار محول حقيقي.','No real adapter was tested.');
   }catch{if(selfResult)selfResult.textContent=t('فشل الاختبار البرمجي','Software self-test failed')}finally{selfButton.disabled=false}
  });
  function stopLive(){live=false;clearTimeout(timer);timer=null;}
  const announce=s=>{status.textContent=s;el('deviceStatus').textContent=s};
  const chart=doc.createElementNS('http://www.w3.org/2000/svg','svg'),line=doc.createElementNS('http://www.w3.org/2000/svg','polyline'),series=[];
  chart.setAttribute('viewBox','0 0 300 100');chart.setAttribute('role','img');chart.setAttribute('aria-label',t('سجل آخر قراءات السرعة في هذه الجلسة؛ ليس قراءة حية','Recent speed history for this session; not a live reading'));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2');chart.append(line);el('obdWifi').append(chart);
  const chartMetric=doc.createElement('select'),chartLabel=doc.createElement('p');chartMetric.setAttribute('aria-label',t('قراءة الرسم البياني','Chart metric'));
  for(const pid of PIDS){const option=doc.createElement('option');option.value=pid;option.textContent=LABELS[pid][language()==='ar'?0:1];chartMetric.append(option)}chartMetric.value='0D';el('obdWifi').append(chartMetric,chartLabel);chartMetric.onchange=()=>{series.length=0;lastChartStamp=null;line.setAttribute('points','');chartLabel.textContent=t('انتظار قياسات حديثة للرسم المختار','Waiting for fresh samples for this chart')};
  const render=rows=>{
   const now=Date.now();rows=rows?.map(row=>now-row.timestamp>=0&&now-row.timestamp<=5000?row:{...row,reading:null});
   root.dispatchEvent?.(new CustomEvent('tabloh-obd-readings',{detail:{rows:rows||[],connected}}));
   clearTimeout(freshness);const expiries=(rows||[]).filter(row=>row.reading&&Number.isFinite(row.timestamp)).map(row=>row.timestamp+5000);if(expiries.length){const held=rows;freshness=setTimeout(()=>{render(held);announce(t('بعض القياسات انتهت صلاحيتها؛ اطلب قراءة حديثة.','Some readings expired; request a fresh sample.'))},Math.max(1,Math.min(...expiries)-now+1));}
   const speed=rows?.find(x=>x.pid==='0D');
   const chartRow=rows?.find(x=>x.pid===chartMetric.value),sample=chartRow?.reading;if(Number.isFinite(sample?.value)&&lastChartStamp!==chartRow.timestamp){lastChartStamp=chartRow.timestamp;series.push(sample.value);if(series.length>120)series.shift();const min=Math.min(...series),max=Math.max(...series),range=Math.max(1,max-min);line.setAttribute('points',series.map((v,i)=>(i*300/Math.max(1,series.length-1)).toFixed(2)+','+(100-(v-min)*100/range).toFixed(2)).join(' '));chartLabel.textContent=t('سجل الجلسة: ','Session history: ')+min+' — '+max+' '+sample.unit}
   root.dispatchEvent?.(new CustomEvent('tabloh-speed-reading',{detail:{source:'obd',kmh:speed?.reading?.value??null,timestamp:speed?.timestamp??0}}));
   results.replaceChildren();
   const summary=el("obdSummary");if(summary){const speed=rows?.find(x=>x.pid==="0D")?.reading?.value,rpm=rows?.find(x=>x.pid==="0C")?.reading?.value;summary.textContent=t("سرعة OBD: ","OBD speed: ")+(Number.isFinite(speed)?speed+" km/h":"—")+" · RPM: "+(Number.isFinite(rpm)?rpm:"—");}
   for(const pid of PIDS){
    const reading=rows?.find(x=>x.pid===pid)?.reading;
    const card=doc.createElement('article'),heading=doc.createElement('span'),value=doc.createElement('strong');
    card.className='obd-reading';heading.textContent=LABELS[pid][language()==='ar'?0:1];
    value.textContent=reading&&Number.isFinite(reading.value)?reading.value+' '+reading.unit:t('— غير متاح','— Unavailable');
    card.append(heading,value);results.append(card);
   }
  };
  const clearDevices=()=>{
   devices.replaceChildren();const empty=doc.createElement('option');empty.value='';
   empty.textContent=t('ابحث أولًا واختر جهازًا','Discover and select an adapter');devices.append(empty);
  };
  const controls=()=>{
   const kind=mode.value,enabled=available(root,kind),onWifi=kind==='wifi';
   wifi.hidden=!onWifi;other.hidden=false;el('obdBaudLabel').hidden=kind!=='usb';
   mode.disabled=busy||connected||closing;
   scan.disabled=busy||connected||closing||!enabled;connect.disabled=busy||connected||closing||!enabled;
   diagnosticButton.disabled=clearButton.disabled=!connected||busy||live||closing;
   rawRead.disabled=!connected||busy||live||!rawPid.options.length;rawPid.disabled=rawRead.disabled;
   read.disabled=!connected||busy||live;
   if(liveButton){liveButton.disabled=!connected||(!live&&busy);liveButton.textContent=live?t('إيقاف القراءات الحية','Stop live readings'):t('قراءات حية','Live readings');}disconnect.disabled=!connected&&!busy;
   devices.disabled=busy||connected;baud.disabled=busy||connected;
   el('obdHost').disabled=busy||connected;el('obdPort').disabled=busy||connected;
  };
  const use=kind=>{const host=nativeHost(root);return available(root,kind)?host.Capacitor.registerPlugin(TRANSPORTS[kind]):null};
  async function close(message){
   if(closing)return;closing=true;rawPid.replaceChildren();supportedSet=null;lastChartStamp=null;series.length=0;line.setAttribute('points','');stopLive();token++;const old=plugin;plugin=null;connected=false;busy=false;
   render(null);controls();
   try{await old?.disconnect?.()}catch{}
   finally{closing=false;controls()}
   if(message)announce(message);
  }
  const idle=()=>announce(available(root,mode.value)?
    t('الوحدة جاهزة للاتصال اليدوي. لا توجد قياسات حية.','Ready for manual connection. No live data.') :
    t('الوسيلة غير مدعومة في هذه النسخة.','Transport unavailable in this build.'));
  function cancelPendingRetry(){clearTimeout(retryTimer);retryCount=0;retrying=false;profileGeneration++}
  mode.addEventListener('change',()=>{cancelPendingRetry();if(busy||connected){void close();return}clearDevices();controls();idle()});
  for(const field of [devices,el('obdHost'),el('obdPort'),baud,reconnect])field.addEventListener('input',cancelPendingRetry);
  scan.addEventListener('click',async()=>{
   const kind=mode.value;if(busy||connected||closing)return;cancelPendingRetry();
   const adapter=use(kind);if(!adapter)return idle();
   const mark=++token;plugin=adapter;busy=true;clearDevices();controls();
   announce(t('البحث عن أجهزة OBD…','Discovering OBD devices…'));
   try {
    const result=kind==='wifi'?await adapter.discover():kind==='ble'?await adapter.scan():await adapter.listDevices({transport:kind});
    if(mark!==token)return;
    const ids=new Set();
    for(const item of Array.isArray(result?.devices)?result.devices:[]){
     if(typeof item?.id!=='string'||!item.id||ids.has(item.id))continue;
     ids.add(item.id);const option=doc.createElement('option');option.value=item.id;
     option.textContent=String(item.name||'OBD adapter').slice(0,70)+' · '+item.id;if(kind==='wifi'&&root.TablohObdWifiPreview.validHost(item.host)&&root.TablohObdWifiPreview.validPort(item.port)){option.dataset.host=item.host;option.dataset.port=String(item.port)}devices.append(option);
    }
    if(ids.size===1){devices.selectedIndex=1;devices.dispatchEvent(new Event('change'))}
    announce(ids.size?t('اختر الجهاز واضغط اتصال.','Select adapter and connect.'):
     kind==='wifi'?t('لم يظهر محول يعلن mDNS ELM327. أدخل العنوان والمنفذ يدويًا؛ كثير من المحولات لا تعلن خدمة اكتشاف.','No mDNS ELM327 advertiser found. Enter host/port manually; many adapters do not advertise discovery.'):t('لم يُعثر على أجهزة؛ راجع الصلاحيات والاقتران وOTG.','No adapters found; check permission, pairing and OTG.'));
   }catch{if(mark===token)announce(t('تعذر البحث أو رُفضت الصلاحية.','Discovery failed or permission denied.'))}
   finally{if(mark===token){busy=false;if(!connected)plugin=null;controls()}}
  });
  devices.addEventListener('change',()=>{if(mode.value!=='wifi')return;const option=devices.selectedOptions?.[0];if(option?.dataset.host){el('obdHost').value=option.dataset.host;el('obdPort').value=option.dataset.port}});
  connect.addEventListener('click',async()=>{
   const automatic=retrying;retrying=false;if(!automatic){retryCount=0;clearTimeout(retryTimer)}
   profileGeneration++;
   if(busy||connected||closing)return;
   const kind=mode.value,adapter=use(kind);if(!adapter)return idle();
   let opts;
   try{opts=options(kind,{
    host:el('obdHost').value.trim(),port:Number(el('obdPort').value),id:devices.value,baud:Number(baud.value)
   })}catch{announce(t('اختر محولًا أو عنوانًا صحيحًا.','Select a valid adapter or address.'));return}
   plugin=adapter;busy=true;const mark=++token;controls();
   announce(t('جارٍ الاتصال… احتفظ بالسيارة متوقفة.','Connecting… Keep vehicle parked.'));
   try{
    sessionVehicle=await root.TablohObdProfiles.current();
    if(mark!==token||doc.hidden)return;
    const r=await adapter.connect(opts);
    if(mark!==token){await adapter.disconnect();return}
    if(r?.connected!==true)throw Error('failed');
    connected=true;busy=false;render(null);controls();
    void root.TablohObdProfiles.write(sessionVehicle,{kind,...opts,id:devices.value,host:el('obdHost').value,port:el('obdPort').value,baud:baud.value,label:devices.selectedOptions?.[0]?.textContent||'',reconnect:reconnect.checked}).catch(()=>announce(t('متصل، لكن تعذر حفظ المحول للمركبة.','Connected, but adapter profile could not be saved.')));
    announce(t('متصل بالمحول. اضغط قراءة مرة واحدة.','Connected. Press Read once.'));
   }catch{if(mark===token)void close(t('فشل الاتصال؛ راجع الجهاز والصلاحيات.','Connection failed; check adapter and permissions.')).then(scheduleReconnect)}
  });
  async function readOnce(){
   if(!plugin||!connected||busy)return;
   const adapter=plugin,mark=++token;busy=true;controls();
   announce(t('قراءة القياسات للعرض فقط…','Requesting read-only measurements…'));
   try{
    const rows=await snapshot(adapter,root.TablohObdReadOnly,()=>mark===token,supportedSet,partial=>{if(mark===token)render(partial)});
    if(mark!==token)return;
    render(rows);announce(live?t('قراءات حية؛ — تعني غير متاح.','Live readings; — means unavailable.'):t('قراءة واحدة؛ — تعني غير متاح.','Single snapshot; — means unavailable.'));
   }catch{if(mark===token)void close(t('تعذرت القراءة؛ تم الفصل.','Read failed; disconnected.')).then(scheduleReconnect)}
   finally{if(mark===token){busy=false;controls()}}
  }
  read.addEventListener('click',()=>void readOnce());
  async function tick(){if(!live||!connected||doc.hidden)return;await readOnce();if(live&&connected&&!doc.hidden)timer=setTimeout(tick,2000);}
  liveButton?.addEventListener('click',()=>{if(live){stopLive();controls();return;}if(!connected||busy||doc.hidden)return;live=true;controls();void tick();});
  disconnect.addEventListener('click',()=>{clearTimeout(retryTimer);sessionVehicle=null;void close(t('تم فصل الاتصال.','Disconnected.'))});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&(busy||plugin))void close(t('فصل تلقائي عند إخفاء التطبيق.','Disconnected when hidden.'))});
  root.addEventListener?.('pagehide',()=>{clearTimeout(freshness);if(busy||plugin)void close()});
  render(null);clearDevices();controls();idle();void loadProfile();
  root.addEventListener('pagehide',()=>clearTimeout(retryTimer));
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearTimeout(retryTimer)});
 }
 const api=Object.freeze({TRANSPORTS,PIDS,available,options,snapshot,selfTest});
 root.TablohObdTransports=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
