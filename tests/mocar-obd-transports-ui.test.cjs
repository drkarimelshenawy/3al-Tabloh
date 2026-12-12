'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=x=>fs.readFileSync(path.join(root,x),'utf8');
const ui=require('../cockpit/obd-transports.js'),decoder=require('../diagnostics/obd-pid-core.js');
test('all four interfaces use supported native plugins only',()=>{
 assert.deepEqual(Object.keys(ui.TRANSPORTS),['wifi','classic','ble','usb']);
 assert.equal(ui.TRANSPORTS.wifi,'TablohObdWifi');
 assert.equal(ui.TRANSPORTS.classic,'TablohObdSerial');
 assert.equal(ui.TRANSPORTS.ble,'TablohObdBle');
 assert.equal(ui.TRANSPORTS.usb,'TablohObdSerial');
 for(const kind of Object.keys(ui.TRANSPORTS)){
  assert.equal(ui.available({TablohNativeApp:true,Capacitor:{registerPlugin(){},isPluginAvailable(){return true}}},kind),true);
  assert.equal(ui.available({TablohNativeApp:false,Capacitor:{registerPlugin(){},isPluginAvailable(){return true}}},kind),false);
 }
 assert.equal(ui.available({},'unknown'),false);
});
test('only valid private Wi-Fi address, Bluetooth MAC or USB serial device number accepted',()=>{
 assert.deepEqual(ui.options('wifi',{host:'192.168.0.10',port:35000}),{host:'192.168.0.10',port:35000});
 assert.deepEqual(ui.options('classic',{id:'0A:11:22:BB:CC:DD'}),{transport:'classic',id:'0A:11:22:BB:CC:DD'});
 assert.deepEqual(ui.options('ble',{id:'0A:11:22:BB:CC:DD'}),{id:'0A:11:22:BB:CC:DD'});
 assert.deepEqual(ui.options('usb',{id:'34',baud:38400}),{transport:'usb',id:'34',baud:38400});
 for(const [mode,args] of [['wifi',{host:'1.1.1.1',port:35000}],['classic',{id:'a/b'}],
  ['ble',{id:'not-a-mac'}],['usb',{id:'2/3',baud:38400}],['usb',{id:'3',baud:4800}],['bogus',{}]]){
  assert.throws(()=>ui.options(mode,args),mode);
 }
});
test('all transports read one snapshot only, using seven Mode 01 PIDs with no fabricated values',async()=>{
 const sent=[];
 const plugin={async readPid({pid}){sent.push(pid);return {pid,raw:pid==='0D'?'41 0D 5A':'NO DATA'}}};
 const rows=await ui.snapshot(plugin,decoder);
 assert.deepEqual(sent,['05','0C','0D','0F','11','2F','42']);
 assert.equal(rows.find(r=>r.pid==='0D').reading.value,90);
 assert.equal(rows.filter(r=>r.reading===null).length,6);
 await assert.rejects(ui.snapshot({async readPid(){return {pid:'FF',raw:'41 0D 5A'}}},decoder),/invalid-pid-response/);
});
test('no background polling, auto connect or leaking vehicle records',()=>{
 const js=read('cockpit/obd-transports.js'),html=read('cockpit/index.html');
 for(const s of ["connect.addEventListener('click'","scan.addEventListener('click'","read.addEventListener('click'","visibilitychange"])assert.ok(js.includes(s),s);
 for(const s of ['obdTransport','obdDiscover','obdDevices','obdBaud'])assert.ok(html.includes(s),s);
 assert.doesNotMatch(js,/fetch\(|WebSocket|indexedDB|localStorage|XMLHttpRequest|setInterval\(/);
 assert.doesNotMatch(read('cockpit/obd-wifi.js'),/BluetoothAdapter|USB_DEVICE/);
 for(const ext of ['js','css']){
  const url=new RegExp('obd-transports\\.'+ext+'\\?v=([0-9]+)').exec(html)?.[0];
  assert.ok(url&&read('sw.js').includes(url),ext+' cache version differs');
 }
 assert.match(read('package.json'),/node --check cockpit\/obd-transports\.js/);
});
test('diagnostics and cockpit pre-cache the exact Phase 05 assets their HTML requests',()=>{
 const sw=read('sw.js'),cockpit=read('cockpit/index.html'),diagnostics=read('diagnostics/index.html');
 const asset=(html,stem)=>[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(x=>x[1]).find(x=>x.split('?')[0].endsWith('/'+stem)||x.split('?')[0]===stem);
 const cockpitObd=asset(cockpit,'obd-transports.js'),diagnosticsObd=asset(diagnostics,'obd-transports.js');
 assert.ok(cockpitObd&&diagnosticsObd);
 assert.equal(cockpitObd.split('?')[1],diagnosticsObd.split('?')[1]);
 for(const [html,folder,stem] of [[cockpit,'cockpit','obd-transports.js'],[cockpit,'cockpit','smart-obd-alerts.js'],[diagnostics,'diagnostics','smart-obd-reports.js']]){
  const url=asset(html,stem);assert.match(url||'',/\?v=\d+$/);
  assert.ok(sw.includes('./'+folder+'/'+url),url);
 }
});
test('native bridge is reproducible and no scanner runs on app launch',()=>{
 const installer=read('scripts/inject-obd-wifi-native.cjs');
 for(const s of ['TablohObdSerialPlugin','TablohObdBlePlugin',"usb-serial-for-android:3.11.0",
  'registerPlugin(','BLUETOOTH_SCAN','BLUETOOTH_CONNECT','android.hardware.usb.host'])assert.ok(installer.includes(s),s);
 const ble=read('src/native/android/TablohObdBlePlugin.java');
 const serial=read('src/native/android/TablohObdSerialPlugin.java');
 assert.match(ble,/startScan\(/);assert.match(serial,/getBondedDevices\(\)/);
 assert.match(serial,/UsbSerialProber\.getDefaultProber\(\)/);
 for(const text of [ble,serial])assert.match(text,/validPid\(pid\)/);
 assert.doesNotMatch(ble+serial,/Firebase|HttpURLConnection|WebSocket|SharedPreferences|setInterval|DtcClear/);
});
