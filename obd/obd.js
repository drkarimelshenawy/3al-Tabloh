/* User-driven, local-only OBD reader. No ECU-write or fault-clear commands. */
(function(){
'use strict';
const core=globalThis.AlTablohOBDCore,transport=globalThis.AlTablohOBDTransport,native=globalThis.AlTablohOBDNative,virtual=globalThis.AlTablohOBDVirtual;
const $=id=>document.getElementById(id);
const element=(name,cls,value)=>{const el=document.createElement(name);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el};
let arabic=true,connection=null,busy=false,auto=null,canProtocol=null,pendingNative=false,pidSupport=null,nativeDevices=[];
const t=(ar,en)=>arabic?ar:en;
function message(text){$('status').textContent=text}
function errorText(error){
 const messages={
  'obd-serial-unavailable':['Web Serial غير متاح في المتصفح الحالي. جرّب Chrome متوافقًا أو نسخة Android لاحقًا.','Web Serial unavailable in this browser. Try supported Chrome or a future Android build.'],
  'obd-ble-unavailable':['Web Bluetooth غير متاح هنا. تأكد من HTTPS ومتصفح متوافق.','Web Bluetooth unavailable. Check HTTPS and browser compatibility.'],
  'obd-ble-profile-unsupported':['المحول لا يستخدم أيًا من ملفات BLE المعروفة حاليًا؛ نحتاج مواصفاته.','The adapter uses an unsupported BLE GATT profile; its specifications are required.'],
  'obd-timeout':['المحول لم يُكمل الرد في المهلة. افصل وأعد الاتصال.','Adapter response timed out. Disconnect and reconnect.'],
  'obd-disconnected':['انقطع الاتصال بالمحول.','Adapter disconnected.'],
  'obd-ecu-unavailable':['تعذر الاتصال بوحدة السيارة، افحص الإشعال وتوافق البروتوكول.','Unable to reach the vehicle ECU. Check ignition and protocol compatibility.'],
  'obd-adapter-rejected':['المحول رفض الأمر؛ قد يكون غير متوافق.','Adapter rejected the command; it may be incompatible.'],
  'obd-protocol-unverified':['لم نتمكن من التحقق من بروتوكول السيارة، لذلك لن نعرض نتائج أعطال قد تكون خاطئة.','Vehicle protocol could not be verified; ambiguous trouble codes will not be shown.'],
  'obd-wifi-not-connected':['اتصل بشبكة Wi-Fi الخاصة بمحول OBD أولًا حتى لو ظهرت بلا إنترنت.','Join the OBD adapter Wi-Fi network first, even if it has no internet.'],
  'obd-connect-cancelled':['تم إلغاء محاولة الاتصال.','Connection attempt cancelled.'],
  'obd-legacy-ble-location-permission-denied':['أندرويد 8–11 يحتاج إذن الموقع لاكتشاف BLE؛ لن نقرأ موقعك ولن نخزنه.','Android 8–11 requires a location permission to discover BLE; location is never read or stored.'],
  'obd-usb-port-unsupported':['منفذ USB التسلسلي المحدد غير مدعوم.','Selected USB serial port is unavailable.']
 };
 const x=messages[String(error?.message||'')];
 return x?t(...x):t('تعذر إتمام العملية. افحص دعم المتصفح والمحول وحالة الإشعال.','Operation failed. Check browser support, adapter compatibility and ignition.');
}
function updateControls(){
 $('connectSerial').disabled=busy||!!connection||!navigator.serial?.requestPort||!isSecureContext;
 $('connectBle').disabled=busy||!!connection||!navigator.bluetooth?.requestDevice||!isSecureContext;
 $('disconnect').disabled=!connection&&!pendingNative;
 if(native?.available()){
  $('nativePanel').hidden=false;
  $('nativeConnect').disabled=busy||!!connection;
  $('nativeRefresh').disabled=busy||!!connection;
 }
 for(const id of ['readLive','readReadiness','readCodes','auto'])$(id).disabled=!connection||busy;
 $('demoConnect').disabled=busy||!!connection;
 $('demoBanner').hidden=connection?.type!=='demo';
 $('auto').textContent=auto?t('إيقاف المتابعة الحية','Stop live updates'):t('متابعة القراءات الحية','Live refresh');
 $('capSerial').textContent=t('Serial: ','Serial: ')+(navigator.serial?.requestPort&&isSecureContext?t('متاح في المتصفح','Browser API available'):t('غير متاح','Unavailable'));
 $('capBle').textContent=t('BLE: ','BLE: ')+(navigator.bluetooth?.requestDevice&&isSecureContext?t('متاح في المتصفح','Browser API available'):t('غير متاح','Unavailable'));
}
function translate(){
 document.documentElement.lang=arabic?'ar':'en';
 document.documentElement.dir=arabic?'rtl':'ltr';
 document.querySelectorAll('[data-ar][data-en]').forEach(x=>{x.textContent=x.getAttribute(arabic?'data-ar':'data-en')});
 $('lang').textContent=arabic?'English':'العربية';
 updateControls();
}
function stopAuto(){if(auto){clearInterval(auto);auto=null;updateControls()}}
async function disconnect(){
 stopAuto();
 if(pendingNative&&!connection){
  try{await native.cancelConnect();message(t('تم طلب إلغاء الاتصال.','Connection cancellation requested.'))}
  catch(error){message(errorText(error))}
  return;
 }
 const old=connection;connection=null;canProtocol=null;pidSupport=null;
 $('capabilityInfo').textContent='';
 updateControls();
 if(old)await old.close().catch(()=>{});
 message(t('غير متصل. لم تتغير أي بيانات في السيارة.','Disconnected. Vehicle data has not been changed.'));
}
async function connect(type,options=null){
 if(busy||connection)return;
 busy=true;pendingNative=type==='native';updateControls();
 message(t('اختر محول OBD من نافذة النظام، ثم نتحقق من الاتصال.','Choose the OBD adapter in the system prompt, then we will check its response.'));
 let link=null;
 try{
  link=type==='demo'?virtual.connect(options?.scenario):type==='native'?await native.connect(options):await transport.connect(type,options);
  for(const cmd of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0']){
   const response=await link.query(cmd,cmd==='ATZ'?6500:4500);
   if(response.includes('?'))throw Error('obd-adapter-rejected');
  }
  const identity=(await link.query('ATI',4500)).trim().slice(0,120);
  connection=link;canProtocol=null;pidSupport=null;
  $('device').textContent=link.label+' · '+(identity||'ELM-compatible');
  $('liveResults').replaceChildren();$('codeResults').replaceChildren();$('monitorResults').replaceChildren();
  message(link.type==='demo'?
   t('محاكاة محلية فقط — لا يوجد اتصال بسيارة أو محول حقيقي.','LOCAL DEMO ONLY — no real vehicle or adapter is connected.'):
   t('تم التواصل مع المحول. اضغط قراءة البيانات للتحقق من اتصال ECU.','Adapter responded. Read vehicle data to check the ECU link.'));
 }catch(error){
  if(link)await link.close().catch(()=>{});
  message(errorText(error));
 }finally{busy=false;pendingNative=false;updateControls()}
}
async function ensureProtocol(){
 if(canProtocol!==null&&pidSupport!==null)return;
 const probe=await connection.query('0100',30000);
 const mask=core.parsePid(probe,'00');
 if(mask===null)throw Error('obd-ecu-unavailable');
 const detected=core.parseProtocol(await connection.query('ATDPN',5000));
 if(detected===null)throw Error('obd-protocol-unverified');
 const blocks=new Map([[0,mask]]);
 if(core.supportsPid(mask,0,'20')){
  try{
   const next=core.parsePid(await connection.query('0120',6000),'20');
   if(next)blocks.set(32,next);
  }catch(error){
   if(!['obd-response-unrecognized','obd-response-incomplete','obd-ecu-unavailable'].includes(error.message))throw error;
  }
 }
 if(blocks.has(32)&&core.supportsPid(blocks.get(32),32,'40')){
  try{
   const next=core.parsePid(await connection.query('0140',6000),'40');
   if(next)blocks.set(64,next);
  }catch(error){
   if(!['obd-response-unrecognized','obd-response-incomplete','obd-ecu-unavailable'].includes(error.message))throw error;
  }
 }
 const supported=new Set();
 for(const pid of ['01',...core.LIVE.map(item=>item.pid)]){
  const n=parseInt(pid,16),base=Math.floor((n-1)/32)*32,section=blocks.get(base);
  if(section&&core.supportsPid(section,base,pid))supported.add(pid);
 }
 canProtocol=detected;pidSupport=supported;
 $('capabilityInfo').textContent=t('عدد القراءات المدعومة التي أعلنت عنها ECU: ','Reported supported readings: ')+supported.size+' / '+(core.LIVE.length+1);
}
function stat(key,value,unit,notSupported=false){
 const def=core.LIVE.find(x=>x.key===key);
 const card=element('article','reading');
 card.append(element('span','',arabic?def.ar:def.en),element('strong','',value===null?(notSupported?t('غير مدعوم','Not supported'):t('لا توجد قراءة','No reading')):String(value)+' '+unit));
 return card;
}
async function readLive(){
 if(busy||!connection)return;
 busy=true;updateControls();const out=$('liveResults');out.replaceChildren();
 message(t('جاري قراءة بيانات المحرك…','Reading vehicle data…'));
 try{
  await ensureProtocol();
  for(const item of core.LIVE){
   if(!pidSupport.has(item.pid)){out.append(stat(item.key,null,item.unit,true));continue}
   let value=null;
   try{value=core.parsePid(await connection.query(item.command,5000),item.pid);}
   catch(error){if(error.message==='obd-ecu-unavailable'||error.message==='obd-response-unrecognized'||error.message==='obd-response-incomplete')value=null;else throw error}
   out.append(stat(item.key,value,item.unit));
  }
  message(t('القراءات لحظية وفق رد ECU، وليست تشخيصًا نهائيًا.','Snapshot received from ECU; this is not a final diagnosis.'));
 }catch(error){message(errorText(error));if(error.message==='obd-timeout'||error.message==='obd-disconnected')await disconnect()}
 finally{busy=false;updateControls()}
}
async function readReadiness(){
 if(busy||!connection)return;
 busy=true;updateControls();
 const out=$('monitorResults');out.replaceChildren();
 message(t('جاري قراءة حالة لمبة المحرك وعدد الأكواد المبلغ عنها…','Reading MIL status and ECU-reported trouble code count…'));
 try{
  await ensureProtocol();
  if(!pidSupport.has('01')){
   out.append(element('p','hint',t('السيارة لم تعلن دعم PID 0101؛ لا نستنتج حالة اللمبة.','ECU does not advertise PID 0101; MIL state is unknown.')));
   return;
  }
  const data=core.parsePid(await connection.query('0101',6000),'01');
  if(!data){out.append(element('p','hint',t('لم تُرجع ECU بيانات الحالة.','No readiness response from ECU.')));return}
  const mil=element('article','reading');
  mil.append(element('span','',t('لمبة فحص المحرك (MIL)','Check Engine Light (MIL)')),
    element('strong','',data.milOn?t('مضيئة حسب ECU','ON (ECU)'):t('غير مضيئة حسب ECU','OFF (ECU)')));
  const count=element('article','reading');
  count.append(element('span','',t('عدد الأكواد المُبلّغ عنها','ECU-reported DTC count')),
    element('strong','',String(data.reportedDtcCount)));
  out.append(mil,count);
  message(t('بيانات الحالة مرجعية ولا تثبت سلامة السيارة أو نجاح اختبار الانبعاثات.','Status is reference data, not proof of vehicle safety or emissions readiness.'));
 }catch(error){message(errorText(error))}
 finally{busy=false;updateControls()}
}
async function readCodes(){
 if(busy||!connection)return;
 busy=true;updateControls();const out=$('codeResults');out.replaceChildren();
 const names=[['03',t('الأعطال المخزنة','Stored')],['07',t('الأعطال المعلقة','Pending')],['0A',t('الأعطال الدائمة','Permanent')]];
 message(t('جاري طلب قراءة الأكواد فقط، بدون مسحها…','Reading trouble codes only. No clearing commands are sent.'));
 try{
  await ensureProtocol();
  for(const [mode,title] of names){
   const box=element('section','code-group'),heading=element('h3','',title);
   box.append(heading);
   try{
    const result=core.parseDtc(await connection.query(mode,6500),mode,canProtocol);
    if(result.status!=='ok')box.append(element('p','hint',t('ECU لم يرسل بيانات لهذا الوضع؛ لا يعني عدم وجود أعطال.','No ECU data for this mode; it does not confirm a fault-free vehicle.')));
    else if(!result.codes.length)box.append(element('p','hint',t('لم يرد كود من هذا الوضع.','No DTC returned for this mode.')));
    else{
     const list=element('div','code-list');
     for(const code of result.codes){const a=element('a','code',code);a.href='../diagnostics/?code='+encodeURIComponent(code);a.title=t('ابحث عن معنى الكود المرجعي','View reference description');list.append(a)}
     box.append(list);
    }
   }catch(error){
    if(error.message==='obd-ecu-unavailable'||error.message==='obd-response-unrecognized'||error.message==='obd-response-incomplete'||error.message==='obd-multiple-ecu-unresolved'||error.message==='obd-frame-sequence')box.append(element('p','hint',t('رد غير مكتمل أو غير مدعوم؛ لا تُعتبر النتيجة صفر أعطال.','Incomplete/unsupported response; do not treat this as zero faults.')));
    else throw error;
   }
   out.append(box);
  }
  message(connection?.type==='demo'?
  t('نتائج محاكاة فقط، وليست قراءة لعربية حقيقية.','SIMULATED results only; no real vehicle was scanned.'):
  t('اكتملت طلبات القراءة. اضغط أي كود للبحث عن وصفه المرجعي.','Read requests completed. Tap a code to look up its reference description.'));
 }catch(error){message(errorText(error));if(error.message==='obd-timeout'||error.message==='obd-disconnected')await disconnect()}
 finally{busy=false;updateControls()}
}

function nativeMode(){
 const wifi=$('nativeType').value==='wifi';
 $('nativeWifi').hidden=!wifi;
 $('nativeUsb').hidden=$('nativeType').value!=='usb';
 $('nativeClassicMode').hidden=$('nativeType').value!=='classic';
 $('nativePicker').hidden=wifi;
 nativeDevices=[];
 $('nativeDevice').replaceChildren(element('option','',t('ابحث عن جهاز أولًا','Discover an adapter first')));
 $('nativeDevice').disabled=true;
 updateUsbPorts();
 $('nativeStatus').textContent=wifi?t('اتصل بنقطة Wi-Fi الخاصة بالمحول، ثم أدخل عنوانه المحلي.','Join the adapter Wi-Fi hotspot and enter its local address.'):t('اضغط بحث / تحديث الأجهزة.','Tap Discover / refresh adapters.');
}
function updateUsbPorts(){
 const select=$('nativeUsbPort');select.replaceChildren();
 const selected=nativeDevices.find(x=>String(x.id)===$('nativeDevice').value);
 const total=$('nativeType').value==='usb'?Math.min(32,Math.max(0,Number(selected?.portCount)||0)):0;
 for(let i=0;i<total;i++){const option=element('option','',t('منفذ USB ','USB port ')+(i+1));option.value=String(i);select.append(option)}
 select.disabled=total===0;
}
async function nativeDiscover(){
 if(busy||connection||!native?.available())return;
 busy=true;updateControls();$('nativeStatus').textContent=t('جاري البحث عن الأجهزة بموافقتك…','Discovering devices with your permission…');
 try{
  const type=$('nativeType').value;
  if(type==='wifi'){nativeMode();return}
  const devices=await native.list(type),select=$('nativeDevice');
  nativeDevices=devices;
  select.replaceChildren();
  const empty=element('option','',t('اختر المحول','Choose adapter'));empty.value='';select.append(empty);
  for(const device of devices){
   const option=element('option','',String(device.label||device.id||'OBD'));
   option.value=String(device.id||'');select.append(option);
  }
  select.disabled=devices.length===0;
  updateUsbPorts();
  $('nativeStatus').textContent=devices.length?
    t('اختر جهازك من القائمة.','Select your adapter from the list.'):
    t('لم يتم العثور على أجهزة متوافقة حاليًا. افحص الاقتران أو OTG أو أذونات Bluetooth.','No compatible adapters found. Check pairing, OTG and Bluetooth permissions.');
 }catch(error){$('nativeStatus').textContent=errorText(error)}
 finally{busy=false;updateControls()}
}
function nativeConnect(){
 if(!native?.available()||busy||connection)return;
 const type=$('nativeType').value,opts={type};
 if(type==='wifi'){
  opts.host=$('nativeHost').value.trim();
  opts.port=Number($('nativePort').value);
  if(!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(opts.host)||!Number.isInteger(opts.port)||opts.port<1||opts.port>65535){
   $('nativeStatus').textContent=t('راجع عنوان IP المحلي ورقم المنفذ.','Check the local IP address and port.');return;
  }
 }else{
  opts.id=$('nativeDevice').value;
  if(!opts.id){$('nativeStatus').textContent=t('اختار المحول من القائمة أولًا.','Select an adapter first.');return}
  if(type==='usb'){
   opts.baud=Number($('nativeBaud').value);
   opts.serialPort=Number($('nativeUsbPort').value||0);
  }
  if(type==='classic')opts.insecure=$('nativeInsecure').checked===true;
 }
 connect('native',opts);
}
$('connectSerial').addEventListener('click',()=>connect('serial',{baud:Number($('webBaud').value)}));
$('connectBle').addEventListener('click',()=>connect('ble'));
$('disconnect').addEventListener('click',()=>disconnect());
$('nativeType').addEventListener('change',nativeMode);
$('nativeDevice').addEventListener('change',updateUsbPorts);
$('nativeRefresh').addEventListener('click',nativeDiscover);
$('nativeConnect').addEventListener('click',nativeConnect);
$('readLive').addEventListener('click',()=>readLive());
$('readReadiness').addEventListener('click',()=>readReadiness());
$('demoConnect').addEventListener('click',()=>connect('demo',{scenario:$('demoScenario').value}));
$('readCodes').addEventListener('click',()=>readCodes());
$('auto').addEventListener('click',()=>{
 if(auto){stopAuto();return}
 if(!connection)return;
 auto=setInterval(()=>{if(!document.hidden&&!busy&&connection)readLive()},4000);
 readLive();updateControls();
});
$('lang').addEventListener('click',()=>{arabic=!arabic;translate();if(connection)message(t('متصل بالمحول','Adapter connected'))});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()});
window.addEventListener('pagehide',()=>{stopAuto();if(connection)connection.close().catch(()=>{})});
translate();nativeMode();
message(t('ابدأ باختيار نوع الاتصال. يلزم منح الإذن من نافذة المتصفح.','Choose a connection type. Browser permission is required.'));
})();
