'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const wifi=require('../cockpit/obd-wifi.js');
const parser=require('../diagnostics/obd-pid-core.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('Wi-Fi OBD accepts only local numeric RFC1918 adapter endpoints',()=>{
 for(const host of ['192.168.0.10','192.168.4.1','10.10.10.5','172.16.0.50','172.31.255.1'])assert.equal(wifi.validHost(host),true,host);
 for(const host of ['127.0.0.1','8.8.8.8','1.1.1.1','192.168.0.0','192.168.0.255','192.168.01.1',
   '169.254.1.10','172.32.0.1','https://192.168.1.1','server.example','0xC0A80001','::1',''])assert.equal(wifi.validHost(host),false,host);
 assert.equal(wifi.validPort(35000),true);
 for(const n of [-1,0,65536,NaN,1.5,'35000'])assert.equal(wifi.validPort(n),false);
});
test('Web/PWA cannot claim access to a native car adapter',()=>{
 assert.equal(wifi.available({TablohNativeApp:false,Capacitor:{registerPlugin(){},isPluginAvailable(){return true}}}),false);
 assert.equal(wifi.available({TablohNativeApp:true,Capacitor:{registerPlugin(){},isPluginAvailable(){return false}}}),false);
 assert.equal(wifi.available({TablohNativeApp:true,Capacitor:{registerPlugin(){},isPluginAvailable(name){return name==='TablohObdWifi'}}}),true);
});
test('one user-triggered snapshot decodes the approved seven PIDs without fabricating values',async()=>{
 const values={'05':'41 05 7B','0C':'41 0C 1A F8','0D':'41 0D 5A','0F':'41 0F 50',
 '11':'41 11 FF','2F':'NO DATA','42':'41 42 36 B0'};
 const called=[];
 const plugin={async readPid({pid}){called.push(pid);return {pid,raw:values[pid]}}};
 const rows=await wifi.snapshot(plugin,parser);
 assert.deepEqual(called,[...wifi.PIDS]);assert.equal(rows.length,7);
 assert.equal(rows.find(x=>x.pid==='0D').reading.value,90);
 assert.equal(rows.find(x=>x.pid==='0C').reading.value,1726);
 assert.equal(rows.find(x=>x.pid==='2F').reading,null);
 await assert.rejects(wifi.snapshot({readPid:async()=>({pid:'FF',raw:'41 0D FF'})},parser),/mismatch/);
});
test('native Java restricts commands, connections and lifecycle while Web has zero uploads',()=>{
 const java=read('src/native/android/TablohObdWifiPlugin.java');
 assert.match(java,/privateIpv4\(host\)/);
 assert.match(java,/InetAddress\.getByAddress\(ip\)/);
 assert.match(java,/NetworkCapabilities\.TRANSPORT_WIFI/);
 assert.match(java,/NetworkCapabilities\.TRANSPORT_ETHERNET/);
 assert.match(java,/handleOnPause\(\)/);
 assert.match(java,/allowedPid\(pid\)/);
 assert.match(java,/"01" \+ pid/);
 assert.doesNotMatch(java,/getByName\(|sendBroadcast\(|ContentResolver|SharedPreferences/);
 const ui=read('cockpit/obd-wifi.js');
 assert.doesNotMatch(ui,/fetch\(|XMLHttpRequest|WebSocket|indexedDB|localStorage|setInterval\(/);
 assert.match(ui,/connect\.addEventListener\('click'/);
 assert.match(ui,/read\.addEventListener\('click'/);
 assert.match(ui,/visibilitychange/);
 assert.match(read('sw.js'),/cockpit\/obd-wifi\.js\?v=1/);
 assert.match(read('package.json'),/cockpit\/obd-wifi\.js/);
});
