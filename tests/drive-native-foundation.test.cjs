'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {configure}=require('../scripts/configure-drive-native.cjs');
const names=['DriveModeActivity.java','DriveNativeLayout.java','DriveNativeDisplayPolicy.java','DriveNativePreviewPlugin.java','DriveNativeDashboard.java','DriveNativeLiveState.java','DriveNativeThemeCatalog.java','DriveNativeDesign.java','DriveNativeArt.java','DriveNativePhotoActivity.java','TablohJavaCrashCapture.java','TablohStartupDiagnostics.java'];
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'drive-native-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const base=path.join(root,'android/app/src/main'),java=path.join(base,'java/com/altabloh/app'),src=path.join(root,'src/native/android');
 fs.mkdirSync(java,{recursive:true});fs.mkdirSync(src,{recursive:true});
 for(const name of names)fs.copyFileSync(path.join(__dirname,'../src/native/android',name),path.join(src,name));
 const manifest=path.join(base,'AndroidManifest.xml'),activity=path.join(java,'MainActivity.java');
 fs.writeFileSync(manifest,'<manifest><application><activity-alias android:name=".DriveHome"><intent-filter><category android:name="android.intent.category.HOME" /></intent-filter></activity-alias></application></manifest>');
 fs.writeFileSync(activity,'class MainActivity { public void onCreate(android.os.Bundle savedInstanceState) { registerPlugin(TablohDrivePlugin.class); super.onCreate(savedInstanceState); } }');
 return {root,java,manifest,activity};
}
test('generated native activity is private; old HOME alias remains and configure is idempotent',t=>{
 const f=fixture(t),before=fs.readFileSync(f.manifest,'utf8');
 configure(f.root); const xml=fs.readFileSync(f.manifest,'utf8'),java=fs.readFileSync(f.activity,'utf8');
 assert.ok(xml.includes(before.slice(0,-'</application></manifest>'.length)));
 assert.match(xml,/android:name="\.DriveModeActivity" android:exported="false"/);
 assert.equal((xml.match(/android.intent.category.HOME/g)||[]).length,1);
 assert.match(java,/registerPlugin\(TablohDrivePlugin.class\)/);
 assert.match(java,/registerPlugin\(DriveNativePreviewPlugin.class\)/);
 for(const name of names)assert.equal(fs.readFileSync(path.join(f.java,name),'utf8'),fs.readFileSync(path.join(__dirname,'../src/native/android',name),'utf8'));
 configure(f.root);configure(f.root,{check:true});
 assert.equal(fs.readFileSync(f.manifest,'utf8'),xml);assert.equal(fs.readFileSync(f.activity,'utf8'),java);
});
test('check fails on missing or drifted generated files',t=>{
 const f=fixture(t);assert.throws(()=>configure(f.root,{check:true}));configure(f.root);
 fs.appendFileSync(path.join(f.java,names[0]),'\n// drift');assert.throws(()=>configure(f.root,{check:true}),/out of date/);
});
test('preview entry is restricted to Android Drive with the existing parked guard',()=>{
 const js=fs.readFileSync(path.join(__dirname,'../cockpit/drive-settings-deck.js'),'utf8');
 assert.match(js,/if\(drive&&cap\?\.getPlatform\?\.\(\)==='android'&&cap\.isPluginAvailable\?\.\('DriveNativePreview'\)\)/);
 const adapter=fs.readFileSync(path.join(__dirname,'../cockpit/drive-native-live.js'),'utf8');
 assert.match(adapter,/const openAllowed=\(\)=>guard\(\)\|\|parked\(\)/);
 assert.match(adapter,/TablohCockpitLayout\?\.canEditBoard\?\.\(\)===true/);
 assert.match(adapter,/cache.speed\?\.value===0&&fresh/);
 const plugin=fs.readFileSync(path.join(__dirname,'../src/native/android/DriveNativePreviewPlugin.java'),'utf8');
 assert.match(plugin,/getQueryParameter\("mode"\)/);assert.match(plugin,/new DriveNativeDashboard/);
});
test('preview does not start competing driving services or WebView',()=>{
 const activity=fs.readFileSync(path.join(__dirname,'../src/native/android/DriveModeActivity.java'),'utf8');
 assert.doesNotMatch(activity,/requestLocationUpdates|startService\(|startForegroundService\(|new WebView|MediaSessionManager|BluetoothAdapter/);
 assert.match(activity,/setOnClickListener\(v->finish\(\)\)/);
});
