'use strict';
// Safely integrate the plugin in a disposable Capacitor 8-generated Android project.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),app=path.join(root,'android','app');
const javaRoot=path.join(app,'src','main','java');
const config=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
if(!/^eg\.altabloh\.[a-z][a-z0-9]*$/.test(config.appId))throw Error('Unexpected package id');
const main=path.join(javaRoot,...config.appId.split('.'),'MainActivity.java');
const manifest=path.join(app,'src','main','AndroidManifest.xml');
const appGradle=path.join(app,'build.gradle'),projectGradle=path.join(root,'android','build.gradle');
const sources=['ObdReadPolicy.java','ObdNativePlugin.java'];
for(const file of [main,manifest,appGradle,projectGradle,...sources.map(x=>path.join(root,'native-android','obd',x))])
 if(!fs.existsSync(file))throw Error('Android integration: required file missing: '+file);
let mainJava=fs.readFileSync(main,'utf8');
let manifestXml=fs.readFileSync(manifest,'utf8');
let appGroovy=fs.readFileSync(appGradle,'utf8');
let rootGroovy=fs.readFileSync(projectGradle,'utf8');
function once(src,anchor,replacement,label){
 const i=src.indexOf(anchor);
 if(i<0||src.indexOf(anchor,i+anchor.length)>=0)throw Error('Unexpected Android template: '+label);
 return src.slice(0,i)+replacement+src.slice(i+anchor.length);
}
if(!mainJava.includes('registerPlugin(eg.altabloh.obd.ObdNativePlugin.class)')){
 if(mainJava.includes('void onCreate('))throw Error('Existing MainActivity onCreate; integrate explicitly');
 mainJava=once(mainJava,'public class MainActivity extends BridgeActivity {',
  'public class MainActivity extends BridgeActivity {\n  @Override public void onCreate(android.os.Bundle state) {\n    registerPlugin(eg.altabloh.obd.ObdNativePlugin.class);\n    super.onCreate(state);\n  }','MainActivity');
}
const grants=[
 ['android.permission.INTERNET',''],
 ['android.permission.ACCESS_NETWORK_STATE',''],
 ['android.permission.BLUETOOTH',' android:maxSdkVersion="30"'],
 ['android.permission.BLUETOOTH_ADMIN',' android:maxSdkVersion="30"'],
 ['android.permission.BLUETOOTH_CONNECT',''],
 ['android.permission.BLUETOOTH_SCAN',' android:usesPermissionFlags="neverForLocation"'],
 ['android.permission.ACCESS_FINE_LOCATION',' android:maxSdkVersion="30"']
];
const permissions=grants.filter(x=>!manifestXml.includes('android:name="'+x[0]+'"'))
 .map(x=>'    <uses-permission android:name="'+x[0]+'"'+x[1]+'/>').join('\n');
const usbFeature='<uses-feature android:name="android.hardware.usb.host" android:required="false"/>';
const additions=[permissions,manifestXml.includes('android.hardware.usb.host')?'':'    '+usbFeature].filter(Boolean).join('\n');
if(additions)manifestXml=once(manifestXml,'<application',additions+'\n    <application','Manifest');
const dep="implementation 'com.github.mik3y:usb-serial-for-android:3.12.0'";
if(!appGroovy.includes(dep))appGroovy=once(appGroovy,'dependencies {','dependencies {\n    '+dep,'Gradle app dependencies');
if(!rootGroovy.includes('https://jitpack.io')){
 const start=rootGroovy.indexOf('allprojects {');
 if(start<0)throw Error('Gradle root: allprojects missing');
 const anchor='repositories {',i=rootGroovy.indexOf(anchor,start+12);
 if(i<0)throw Error('Gradle root: repositories missing');
 rootGroovy=rootGroovy.slice(0,i)+anchor+"\n        maven { url 'https://jitpack.io' }"+rootGroovy.slice(i+anchor.length);
}
const target=path.join(javaRoot,'eg','altabloh','obd');
fs.mkdirSync(target,{recursive:true});
for(const file of sources)fs.copyFileSync(path.join(root,'native-android','obd',file),path.join(target,file));
for(const [file,content] of [[main,mainJava],[manifest,manifestXml],[appGradle,appGroovy],[projectGradle,rootGroovy]])fs.writeFileSync(file,content);
console.log('Native OBD plugin integrated into generated Capacitor Android shell');
