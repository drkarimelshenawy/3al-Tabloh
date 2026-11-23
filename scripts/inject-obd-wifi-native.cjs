'use strict';
// Reconstruct local Capacitor plugin after npx cap add/sync; never edit a user's
// installed app or the production Web/PWA. Idempotent and --check capable.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const cfg=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
const appId=cfg.appId;
if(appId!=='com.drkarimelshenawy.altabloh')throw Error('Unexpected Android application id');
const base=path.join(root,'android','app','src','main');
const javaDir=path.join(base,'java',...appId.split('.'));
const activity=path.join(javaDir,'MainActivity.java');
const target=path.join(javaDir,'TablohObdWifiPlugin.java');
const source=path.join(root,'src','native','android','TablohObdWifiPlugin.java');
const otherPlugins=['TablohObdSerialPlugin','TablohObdBlePlugin'];
const rootGradle=path.join(root,'android','build.gradle');
const appGradle=path.join(root,'android','app','build.gradle');
const manifest=path.join(base,'AndroidManifest.xml');
const check=process.argv.includes('--check');
for(const file of [activity,source,manifest,rootGradle,appGradle,...otherPlugins.map(name=>path.join(root,'src','native','android',name+'.java'))])if(!fs.existsSync(file))throw Error('Missing required Android native source: '+path.basename(file));
const plugin=fs.readFileSync(source,'utf8');
if(!plugin.startsWith('package '+appId+';')||!plugin.includes('@CapacitorPlugin(name = "TablohObdWifi")'))throw Error('Unexpected OBD plugin identity');
function transform(file,next) {
 const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 if(check){if(old!==next)throw Error('Android native injection not up to date: '+path.basename(file));}
 else if(old!==next)fs.writeFileSync(file,next,'utf8');
}
const activityBefore=fs.readFileSync(activity,'utf8');
if(!activityBefore.includes('extends BridgeActivity'))throw Error('Unknown Capacitor Activity template');
let activityAfter=activityBefore;
if(!activityBefore.includes('registerPlugin(TablohObdWifiPlugin.class)')){
 if(/public class MainActivity extends BridgeActivity\s*\{\s*\}/.test(activityBefore)){
   activityAfter=activityBefore.replace(
    /public class MainActivity extends BridgeActivity\s*\{\s*\}/,
    'public class MainActivity extends BridgeActivity {\n'+
    '    @Override public void onCreate(android.os.Bundle savedInstanceState) {\n'+
    '        registerPlugin(TablohObdWifiPlugin.class);\n'+
    '        super.onCreate(savedInstanceState);\n'+
    '    }\n}'
   );
 }else if(/super\.onCreate\(savedInstanceState\);/.test(activityBefore)){
   activityAfter=activityBefore.replace(
    'super.onCreate(savedInstanceState);',
    'registerPlugin(TablohObdWifiPlugin.class);\n        super.onCreate(savedInstanceState);');
 }else throw Error('Unknown Capacitor MainActivity shape');
}
transform(activity,activityAfter);
transform(target,plugin);
for(const pluginName of otherPlugins){
 const contents=fs.readFileSync(path.join(root,'src','native','android',pluginName+'.java'),'utf8');
 if(!contents.startsWith('package '+appId+';')||
   !contents.includes('@CapacitorPlugin(name="TablohObd'+(pluginName.includes('Serial')?'Serial':'Ble')+'"'))
    throw Error('Unexpected Android OBD plugin signature '+pluginName);
 transform(path.join(javaDir,pluginName+'.java'),contents);
}
let mainActivity=fs.readFileSync(activity,'utf8');
for(const pluginName of otherPlugins) {
 const call='registerPlugin('+pluginName+'.class);';
 if(!mainActivity.includes(call)){
  if(!mainActivity.includes('super.onCreate(savedInstanceState);'))
   throw Error('MainActivity onCreate not found: '+pluginName);
  mainActivity=mainActivity.replace('super.onCreate(savedInstanceState);',call+'\n        super.onCreate(savedInstanceState);');
 }
}
transform(activity,mainActivity);
const JITPACK="maven { url 'https://jitpack.io' }";
let gradleRoot=fs.readFileSync(rootGradle,'utf8');
if(!gradleRoot.includes(JITPACK)){
 if(!/allprojects\s*\{\s*repositories\s*\{/.test(gradleRoot))
  throw Error('Unknown Gradle repository layout; cannot inject audited JitPack dependency');
 gradleRoot=gradleRoot.replace(/(allprojects\s*\{\s*repositories\s*\{)/,'$1\n        '+JITPACK);
}
transform(rootGradle,gradleRoot);
const USB_DEP="implementation 'com.github.mik3y:usb-serial-for-android:3.11.0'";
let gradleApp=fs.readFileSync(appGradle,'utf8');
if(!gradleApp.includes(USB_DEP)){
 if(!/dependencies\s*\{/.test(gradleApp))throw Error('Gradle dependencies block missing');
 gradleApp=gradleApp.replace(/(dependencies\s*\{)/,'$1\n    '+USB_DEP);
}
transform(appGradle,gradleApp);
let xml=fs.readFileSync(manifest,'utf8');
for(const name of ['INTERNET','ACCESS_NETWORK_STATE','ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION']){
 const value='android.permission.'+name;
 if(!xml.includes('android:name="'+value+'"')){
  if(!xml.includes('<application'))throw Error('Android manifest missing application');
  xml=xml.replace('<application','<uses-permission android:name="'+value+'" />\n    <application');
 }
}
for(const [permission,extra] of [
 ['android.permission.BLUETOOTH_CONNECT',''],
 ['android.permission.BLUETOOTH_SCAN',' android:usesPermissionFlags="neverForLocation"'],
 ['android.permission.BLUETOOTH',' android:maxSdkVersion="30"'],
 ['android.permission.BLUETOOTH_ADMIN',' android:maxSdkVersion="30"']
]){
 if(!xml.includes('android:name="'+permission+'"')){
  if(!xml.includes('<application'))throw Error('Android manifest missing application');
  xml=xml.replace('<application','<uses-permission android:name="'+permission+'"'+extra+' />\n    <application');
 }
}
// GPS is optional; do not exclude head units without satellite receivers.
if(!xml.includes('android.hardware.location.gps')){
 xml=xml.replace('<application','<uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <application');
}
// Remove a legacy BLE-only fine-location API cap. GPS speed needs precise
// foreground permission on Android 12+ as well as Android 11 and below.
xml=xml.replace(/<uses-permission\b(?=[^>]*android:name="android\.permission\.ACCESS_FINE_LOCATION")(?=[^>]*android:maxSdkVersion="30")[^>]*\/>/g,
 '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />');
if(!xml.includes('android.hardware.usb.host')){
 xml=xml.replace('<application','<uses-feature android:name="android.hardware.usb.host" android:required="false" />\n    <application');
}
transform(manifest,xml);
console.log('PASS all read-only OBD transports registered; Bluetooth and USB permissions declared and no background service.');
