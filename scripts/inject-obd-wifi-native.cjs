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
const manifest=path.join(base,'AndroidManifest.xml');
const check=process.argv.includes('--check');
for(const file of [activity,source,manifest])if(!fs.existsSync(file))throw Error('Missing required Android native source: '+path.basename(file));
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
let xml=fs.readFileSync(manifest,'utf8');
for(const name of ['INTERNET','ACCESS_NETWORK_STATE']){
 const value='android.permission.'+name;
 if(!xml.includes('android:name="'+value+'"')){
  if(!xml.includes('<application'))throw Error('Android manifest missing application');
  xml=xml.replace('<application','<uses-permission android:name="'+value+'" />\n    <application');
 }
}
transform(manifest,xml);
console.log('PASS read-only Wi-Fi OBD plugin registered; no BLE/BT/USB permission or persistent service.');
