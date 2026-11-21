/* User-driven, local-only OBD reader. No ECU-write or fault-clear commands. */
(function(){
'use strict';
const core=globalThis.AlTablohOBDCore,transport=globalThis.AlTablohOBDTransport,native=globalThis.AlTablohOBDNative;
const $=id=>document.getElementById(id);
const element=(name,cls,value)=>{const el=document.createElement(name);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el};
let arabic=true,connection=null,busy=false,auto=null,canProtocol=null,pendingNative=false;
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
  'obd-connect-cancelled':['تم إلغاء محاولة الاتصال.','Connection attempt cancelled.']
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
 for(const id of ['readLive','readCodes','auto'])$(id).disabled=!connection||busy;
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
 const old=connection;connection=null;canProtocol=null;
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
  link=type==='native'?await native.connect(options):await transport.connect(type);
  for(const cmd of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0']){
   const response=await link.query(cmd,cmd==='ATZ'?6500:4500);
   if(response.includes('?'))throw Error('obd-adapter-rejected');
  }
  const identity=(await link.query('ATI',4500)).trim().slice(0,120);
  connection=link;
  $('device').textContent=link.label+' · '+(identity||'ELM-compatible');
  message(t('تم التواصل مع المحول. اضغط قراءة البيانات للتحقق من اتصال ECU.','Adapter responded. Read vehicle data to check the ECU link.'));
 }catch(error){
  if(link)await link.close().catch(()=>{});
  message(errorText(error));
 }finally{busy=false;pendingNative=false;updateControls()}
}
async function ensureProtocol(){
 if(canProtocol!==null)return;
 const probe=await connection.query('0100',30000);
 if(core.parsePid(probe,'00')===null)throw Error('obd-ecu-unavailable');
 const detected=core.parseProtocol(await connection.query('ATDPN',5000));
 if(detected===null)throw Error('obd-protocol-unverified');
 canProtocol=detected;
}
function stat(key,value,unit){
 const def=core.LIVE.find(x=>x.key===key);
 const card=element('article','reading');
 card.append(element('span','',arabic?def.ar:def.en),element('strong','',value===null?t('غير متاح','Not available'):String(value)+' '+unit));
 return card;
}
async function readLive(){
 if(busy||!connection)return;
 busy=true;updateControls();const out=$('liveResults');out.replaceChildren();
 message(t('جاري قراءة بيانات المحرك…','Reading vehicle data…'));
 try{
  await ensureProtocol();
  for(const item of core.LIVE){
   let value=null;
   try{value=core.parsePid(await connection.query(item.command,5000),item.pid);}
   catch(error){if(error.message==='obd-ecu-unavailable'||error.message==='obd-response-unrecognized'||error.message==='obd-response-incomplete')value=null;else throw error}
   out.append(stat(item.key,value,item.unit));
  }
  message(t('القراءات لحظية وفق رد ECU، وليست تشخيصًا نهائيًا.','Snapshot received from ECU; this is not a final diagnosis.'));
 }catch(error){message(errorText(error));if(error.message==='obd-timeout'||error.message==='obd-disconnected')await disconnect()}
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
  message(t('اكتملت طلبات القراءة. اضغط أي كود للبحث عن وصفه المرجعي.','Read requests completed. Tap a code to look up its reference description.'));
 }catch(error){message(errorText(error));if(error.message==='obd-timeout'||error.message==='obd-disconnected')await disconnect()}
 finally{busy=false;updateControls()}
}

function nativeMode(){
 const wifi=$('nativeType').value==='wifi';
 $('nativeWifi').hidden=!wifi;
 $('nativeUsb').hidden=$('nativeType').value!=='usb';
 $('nativePicker').hidden=wifi;
 $('nativeDevice').replaceChildren(element('option','',t('ابحث عن جهاز أولًا','Discover an adapter first')));
 $('nativeDevice').disabled=true;
 $('nativeStatus').textContent=wifi?t('اتصل بنقطة Wi-Fi الخاصة بالمحول، ثم أدخل عنوانه المحلي.','Join the adapter Wi-Fi hotspot and enter its local address.'):t('اضغط بحث / تحديث الأجهزة.','Tap Discover / refresh adapters.');
}
async function nativeDiscover(){
 if(busy||connection||!native?.available())return;
 busy=true;updateControls();$('nativeStatus').textContent=t('جاري البحث عن الأجهزة بموافقتك…','Discovering devices with your permission…');
 try{
  const type=$('nativeType').value;
  if(type==='wifi'){nativeMode();return}
  const devices=await native.list(type),select=$('nativeDevice');
  select.replaceChildren();
  const empty=element('option','',t('اختر المحول','Choose adapter'));empty.value='';select.append(empty);
  for(const device of devices){
   const option=element('option','',String(device.label||device.id||'OBD'));
   option.value=String(device.id||'');select.append(option);
  }
  select.disabled=devices.length===0;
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
  if(type==='usb')opts.baud=Number($('nativeBaud').value);
 }
 connect('native',opts);
}
$('connectSerial').addEventListener('click',()=>connect('serial'));
$('connectBle').addEventListener('click',()=>connect('ble'));
$('disconnect').addEventListener('click',()=>disconnect());
$('nativeType').addEventListener('change',nativeMode);
$('nativeRefresh').addEventListener('click',nativeDiscover);
$('nativeConnect').addEventListener('click',nativeConnect);
$('readLive').addEventListener('click',()=>readLive());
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
