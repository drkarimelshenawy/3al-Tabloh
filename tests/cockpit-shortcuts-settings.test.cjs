'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const app=fs.readFileSync('src/app/05-vehicle-profile.part','utf8');
const functions=app.slice(app.indexOf('function cockpitShortcutBridge()'),app.indexOf('function settingsAppearance()'));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup({native=true,supported=true,disabledMode=''}={}){
 const status={},calls=[],buttons=['drive','autohome'].map(mode=>({dataset:{cockpitPin:mode},disabled:true}));
 let answer,title,markup;
 let result=new Promise(resolve=>{answer=resolve});
 const bridge={shortcutSetupStatus:async()=>({pinSupported:supported}),pinCockpitShortcut:async arg=>{calls.push(arg.mode);return result}};
 const world={window:{Capacitor:{isNativePlatform:()=>native,Plugins:{TablohDrive:bridge}}},
  document:{getElementById:()=>status,querySelectorAll:()=>buttons},
  managedSectionOpen:mode=>mode!==disabledMode,
  T:(_ar,en)=>en,settingsBack:(t,m)=>{title=t;markup=m}};
 vm.runInNewContext(functions+'\nsettingsCockpitShortcuts()',world);
 return {status,calls,buttons,answer,title,markup};
}
test('Settings can request each mode, prevents duplicate taps and never claims a confirmed installation',async()=>{
 const {status,calls,buttons,answer,markup}=setup();await tick();
 assert.match(markup,/Touch and hold the main 3al-Tabloh icon/);
 assert.deepEqual(buttons.map(b=>b.disabled),[false,false]);
 const first=buttons[0].onclick();
 await buttons[1].onclick();
 assert.deepEqual(calls,['drive']);
 answer({requested:true});await first;
 assert.match(status.textContent,/Confirm the pin request/);
 await buttons[1].onclick();assert.deepEqual(calls,['drive','autohome']);
});
test('Web cannot pin and an unsupported Android launcher cannot request pinning',async()=>{
 assert.match(setup({native:false}).markup,/Android app only/);
 const {buttons,status,calls}=setup({supported:false});await tick();
 assert.equal(buttons[0].disabled,true);
 assert.match(status.textContent,/not available on the current launcher/);
 await buttons[0].onclick();assert.deepEqual(calls,[]);
});
test('A remotely disabled mode cannot be pinned from in-app settings',async()=>{
 const {buttons,calls}=setup({disabledMode:'autohome'});await tick();
 await buttons[1].onclick();assert.deepEqual(calls,[]);
});
test('Static shortcut IDs and explicit actions match the native pinned shortcut and routing',()=>{
 const xml=fs.readFileSync('src/native/android/tabloh_cockpit_shortcuts.xml','utf8');
 const java=fs.readFileSync('src/native/android/TablohDrivePlugin.java','utf8');
 for(const [id,action] of [['drive','DRIVE'],['autohome','AUTOHOME']]){
  assert.match(xml,new RegExp('android:shortcutId="tabloh-'+id+'"[\\s\\S]*?android:action="com.altabloh.app.action.OPEN_'+action+'"'));
  assert.match(java,new RegExp('SHORTCUT_'+action+' = "tabloh-'+id+'"'));
  assert.match(java,new RegExp('OPEN_'+action+' = "com.altabloh.app.action.OPEN_'+action+'"'));
 }
 const diagnostic=fs.readFileSync('src/native/android/TablohStartupDiagnostics.java','utf8');
 const generator=fs.readFileSync('scripts/configure-drive-launcher.cjs','utf8');
 assert.match(xml,/android:shortcutId="tabloh-exit-diagnostics"[\s\S]*?android:action="com\.altabloh\.app\.action\.STARTUP_DIAGNOSTICS"/);
 assert.match(diagnostic,/getHistoricalProcessExitReasons\(activity\.getPackageName\(\), 0, 12\)/);
 assert.doesNotMatch(diagnostic,/getTraceInputStream|getDescription|java\.net/);
 assert.match(generator,/TablohStartupDiagnostics\.ACTION\.equals\(action\)[\s\S]*?TablohStartupDiagnostics\.show\(this\)/);
 assert.equal((xml.match(/android:targetClass="com.altabloh.app.MainActivity"/g)||[]).length,3);
});
test('The same branded notification mask is used in the local, Firebase default and trip paths',()=>{
 const icon=fs.readFileSync('src/native/android/tabloh_notification_small.xml','utf8');
 assert.match(icon,/<vector[\s\S]*android:viewportWidth="24"/);
 const colors=[...icon.matchAll(/android:(?:fillColor|strokeColor)="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(colors.includes('#FFFFFFFF')&&colors.every(c=>['#FFFFFFFF','#00000000'].includes(c)),
  'Android status icon uses only white and fully transparent pixels');
 assert.match(fs.readFileSync('src/native/native-platform.js','utf8'),/smallIcon:'tabloh_notification_small',largeIcon:'brand_splash_logo'/);
 assert.match(fs.readFileSync('scripts/configure-android.cjs','utf8'),/default_notification_icon.*@drawable\/tabloh_notification_small/);
 assert.match(fs.readFileSync('src/native/android/TablohTripService.java','utf8'),/setSmallIcon\(R.drawable.tabloh_notification_small\)/);
});
