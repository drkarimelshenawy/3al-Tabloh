'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const policy=read('native-android/obd/ObdReadPolicy.java');
const plugin=read('native-android/obd/ObdNativePlugin.java');
test('native OBD bridge has independent allowlist and no destructive commands',()=>{
 assert.match(policy,/Collections\.unmodifiableSet/);
 for(const cmd of ['"ATZ"','"010C"','"03"','"07"','"0A"'])assert.ok(policy.includes(cmd));
 for(const forbidden of ['"04"','"14"','"2F"','"ATSH7E0"'])assert.ok(!policy.includes(forbidden));
 assert.match(plugin,/ObdReadPolicy\.allow\(call\.getString\("command",""\)\)/);
 assert.doesNotMatch(plugin,/sendRaw|writeFrame|clearDtc|eraseCodes|flashEcu/);
});
test('Android transport paths explicitly include Classic, BLE GATT, USB permission, and private Wi-Fi TCP only',()=>{
 for(const token of ['createRfcommSocketToServiceRecord','connectGatt','UsbSerialProber.getDefaultProber','requestPermission(device,pending)','new InetSocketAddress(host,port)'])assert.ok(plugin.includes(token),token);
 assert.match(plugin,/ObdReadPolicy\.localIpv4\(host\)/);
 assert.match(policy,/ip\[0\]==10/);assert.match(policy,/ip\[0\]==192&&ip\[1\]==168/);
 assert.match(plugin,/obd-bluetooth-permission-required/);
 assert.match(plugin,/obd-usb-permission-required/);
 assert.match(plugin,/MAX_RESPONSE=16384/);
 assert.match(plugin,/getPermissionState\("lan"\)/);
 assert.match(plugin,/requestPermissionForAliases/);
});
test('Capacitor bridge is unavailable on ordinary web and never calls a native plugin there',()=>{
 const api=require('../obd/obd-native.js');
 assert.equal(api.available(),false);
 assert.rejects(api.list('classic'),/obd-native-unavailable/);
 const context={
  AlTablohOBDCore:{assertCommand:x=>{if(x==='04')throw Error('not-allowed');return x}},
  Capacitor:{isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>({connect:async()=>({label:'Mock adapter'}),query:async()=>({response:'410C1AF8'}),disconnect:async()=>({})})}
 };
 context.globalThis=context;
 vm.runInNewContext(read('obd/obd-native.js'),context);
 assert.equal(context.AlTablohOBDNative.available(),true);
});
test('native controls are not displayed to non-native visitors; output is local and offline bundled',()=>{
 const html=read('obd/index.html'),ui=read('obd/obd.js'),sw=read('sw.js'),pkg=require('../package.json');
 assert.match(html,/id="nativePanel"[^>]*hidden/);
 assert.match(html,/src="obd-native\.js\?v=1"/);
 assert.match(ui,/native\?\.available\(\)/);assert.match(ui,/connect\('native',opts\)/);
 assert.match(sw,/obd\/obd-native\.js\?v=1/);
 assert.match(sw,/3al-tabloh-v0\.9\.10\.1-r10/);
 assert.match(pkg.scripts.check,/node --check obd\/obd-native\.js/);
 assert.equal(JSON.parse(read('capacitor.config.json')).webDir,'dist');
});

test('USB rate is explicitly selected and checked by Android, Bluetooth pending connect can be cancelled',()=>{
 const html=read('obd/index.html'),ui=read('obd/obd.js'),bridge=read('obd/obd-native.js');
 assert.match(policy,/validBaud\(int rate\)/);
 assert.match(plugin,/ObdReadPolicy\.validBaud\(baud\)/);
 assert.match(plugin,/serial\.setParameters\(baud/);
 for(const rate of ['9600','19200','38400','57600','115200','230400'])assert.ok(html.includes('value="'+rate+'"'));
 assert.match(ui,/opts\.baud=Number\(\$\('nativeBaud'\)\.value\)/);
 assert.match(bridge,/baud:type==='usb'/);
 assert.match(plugin,/pendingClassic=socket/);
 assert.match(plugin,/handler\.postDelayed\(abort,12000\)/);
 assert.match(plugin,/bt\.cancelDiscovery\(\)/);
 assert.match(plugin,/abortPendingConnections\(\)/);
 assert.match(bridge,/cancelConnect/);
 assert.match(ui,/pendingNative/);
 assert.doesNotMatch(plugin,/Mode04|clearDtc|flashEcu/);
});

test('Wi-Fi OBD binds its socket to the connected Wi-Fi network rather than mobile data',()=>{
 const installer=read('scripts/install-native-obd.cjs');
 assert.match(plugin,/ConnectivityManager manager=/);
 assert.match(plugin,/NetworkCapabilities\.TRANSPORT_WIFI/);
 assert.match(plugin,/network\.getSocketFactory\(\)\.createSocket\(\)/);
 assert.match(plugin,/Socket socket=wifiBoundSocket\(\)/);
 assert.match(installer,/android\.permission\.ACCESS_NETWORK_STATE/);
 assert.match(plugin,/targetSdkVersion>=37/);
});

test('OBD debug app has isolated Android application ID, not the eventual production package',()=>{
 const config=JSON.parse(read('capacitor.config.json'));
 const installer=read('scripts/install-native-obd.cjs');
 assert.equal(config.appId,'eg.altabloh.obdpreview');
 assert.match(installer,/config\.appId\.split\('\.'\)/);
 assert.match(config.appName,/Preview/);
});

test('Android 8 through 11 BLE scan requires explicit location permission but never reads location',()=>{
 const installer=read('scripts/install-native-obd.cjs'),js=read('obd/obd-native.js'),html=read('obd/index.html');
 assert.match(plugin,/@Permission\(alias="legacyLocation"/);
 assert.match(plugin,/requestBleLegacyLocation\(PluginCall call\)/);
 assert.match(plugin,/Build.VERSION.SDK_INT<31&&getPermissionState\("legacyLocation"\)/);
 assert.match(installer,/ACCESS_FINE_LOCATION.*maxSdkVersion="30"/);
 assert.match(js,/p\.requestBleLegacyLocation\(\)/);
 assert.match(html,/Android 8/);
 assert.doesNotMatch(plugin,/getLastKnownLocation|getCurrentLocation|requestLocationUpdates/);
});
test('USB multiple-port interface selection propagates and validates port count',()=>{
 const ui=read('obd/obd.js'),bridge=read('obd/obd-native.js'),html=read('obd/index.html');
 assert.match(plugin,/portCount",driver\.getPorts\(\)\.size\(\)/);
 assert.match(plugin,/selected\.getPorts\(\)\.get\(serialPort\)/);
 assert.match(plugin,/obd-usb-port-unsupported/);
 assert.match(ui,/function updateUsbPorts\(\)/);
 assert.match(bridge,/serialPort:type==='usb'/);
 assert.match(html,/id="nativeUsbPort"/);
});

test('RFCOMM insecure mode is explicitly off by default and requires user consent',()=>{
 const ui=read('obd/obd.js'),html=read('obd/index.html'),bridge=read('obd/obd-native.js');
 assert.match(plugin,/call\.getBoolean\("insecure",false\)/);
 assert.match(plugin,/createInsecureRfcommSocketToServiceRecord/);
 assert.match(html,/id="nativeInsecure" type="checkbox"/);
 assert.match(ui,/opts\.insecure=\$\('nativeInsecure'\)\.checked===true/);
 assert.match(bridge,/insecure:type==='classic'&&opts\.insecure===true/);
 assert.match(html,/أقل أمانًا/);
});

test('Capacitor shell without ObdNative registration does not expose fake native functionality',()=>{
 const sandbox={Capacitor:{isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:()=>false}};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(read('obd/obd-native.js'),sandbox);
 assert.equal(sandbox.AlTablohOBDNative.available(),false);
 assert.rejects(sandbox.AlTablohOBDNative.connect({type:'usb'}),/obd-native-unavailable/);
});
test('Java and JavaScript read-only command policies remain byte-for-byte aligned',()=>{
 const core=require('../obd/obd-core.js');
 const group=policy.match(/Arrays\.asList\(([\s\S]*?)\)\)/);
 assert.ok(group,'Java command list missing');
 const java=Array.from(group[1].matchAll(/"([^"]+)"/g),m=>m[1]);
 assert.deepEqual([...java].sort(),[...core.COMMANDS].sort());
});
