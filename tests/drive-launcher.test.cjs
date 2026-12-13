'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Drive native config and cockpit controller have valid JavaScript syntax',()=>{
 for(const p of ['scripts/configure-drive-launcher.cjs','cockpit/drive-launcher.js'])
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',path.join(root,p)]));
});
test('HOME role is opt-in and ordinary LAUNCHER remains unmodified',()=>{
 const s=read('scripts/configure-drive-launcher.cjs');
 assert.match(s,/android.intent.category.HOME/);
 assert.match(s,/android.intent.category.DEFAULT/);
 assert.match(s,/android:targetActivity=".MainActivity"/);
 const homeAlias=s.slice(s.indexOf('const alias='),s.indexOf('if(!xml.includes(marker))'));
 assert.doesNotMatch(homeAlias,/android.intent.category.LAUNCHER/);
 // MAIN/LAUNCHER also legitimately appears in the separate package-visibility query.
 assert.match(s,/android.intent.category.LAUNCHER/);
 assert.match(homeAlias,/3al-Tabloh AutoHome/);
 assert.match(s,/dispatchTablohCockpitIntent\(getIntent\(\)\)/);
 assert.match(s,/intent\.hasCategory\(android\.content\.Intent\.CATEGORY_HOME\)/);
 assert.match(s,/TablohDrivePlugin\.OPEN_AUTOHOME\.equals\(action\).*mode = "autohome"/);
 assert.match(s,/TablohDrivePlugin\.OPEN_DRIVE\.equals\(action\).*mode = "drive"/);
 assert.match(s,/onNewIntent/);
 assert.match(read('scripts/configure-android.cjs'),/configure-drive-launcher\.cjs/);
});
test('HOME settings bridge does not automatically change Android defaults',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/Settings.ACTION_HOME_SETTINGS/);
 assert.match(java,/getPackageManager\(\)\.resolveActivity/);
 assert.doesNotMatch(java,/setDefault|addPreferredActivity|WRITE_SECURE_SETTINGS/);
});
test('Drive UI shows honest non-native fallback and safety status',()=>{
 const page=read('cockpit/index.html');
 const control=read('cockpit/drive-launcher.js');
 assert.match(page,/id="driveLauncherPanel"/);
 assert.match(page,/drive-launcher\.js/);
 assert.match(control,/isNativePlatform/);
 assert.match(control,/openHomeSettings/);
 assert.match(control,/data-drive-status/);
});

test('Home shortcuts have distinct IDs, icons and deliberate Android confirmation',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/SHORTCUT_DRIVE = "tabloh-drive"/);
 assert.match(java,/SHORTCUT_AUTOHOME = "tabloh-autohome"/);
 assert.match(java,/OPEN_AUTOHOME : OPEN_DRIVE/);
 assert.match(java,/R\.drawable\.tabloh_shortcut_autohome : R\.drawable\.tabloh_shortcut_drive/);
 assert.match(java,/requestPinShortcut\(shortcut, null\)/);
 assert.match(java,/role\.createRequestRoleIntent\(RoleManager\.ROLE_HOME\)/);
 assert.match(java,/requestPermissionForAlias\("launcherNotifications",/);
});
test('Cockpit generator migrates the old HOME handler without duplicating the warm and cold hooks',()=>{
 const vm=require('node:vm'),dir=path.join(root,'scripts'),main='/android/app/src/main/';
 const activity=path.join(root,main,'java/com/altabloh/app/MainActivity.java'),manifest=path.join(root,main,'AndroidManifest.xml');
 const files=new Map([[activity,`class MainActivity {
    void onCreate(Object savedInstanceState) {
        super.onCreate(savedInstanceState);
        // 3al-Tabloh AutoHome HOME intent dispatch
        if (true) {
        }
    }
    // 3al-Tabloh AutoHome HOME onNewIntent
    @Override public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
    }
}`],[manifest,'<manifest><application><activity android:name=".MainActivity"><intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter></activity></application></manifest>']]);
 const memory={existsSync:p=>files.has(p)||fs.existsSync(p),readFileSync:(p,encoding)=>files.get(p)??fs.readFileSync(p,encoding),
  writeFileSync:(p,data)=>files.set(p,data),mkdirSync(){}};
 const run=check=>vm.runInNewContext(read('scripts/configure-drive-launcher.cjs'),{__dirname:dir,
  require:name=>name==='node:fs'?memory:name==='node:path'?path:name==='./configure-trip-native.cjs'?{}:require(name),
  process:{argv:check?['--check']:[]},console:{log(){}}});
 run(false);
 const generated=files.get(activity);
 assert.equal((generated.match(/void onNewIntent/g)||[]).length,1);
 assert.equal((generated.match(/dispatchTablohCockpitIntent\(getIntent\(\)\)/g)||[]).length,1);
 assert.match(generated,/if \(!url\.equals\(view\.getUrl\(\)\)\) view\.loadUrl\(url\)/);
 assert.match(generated,/else return;/);
 assert.ok(files.has(path.join(root,main,'res/drawable/tabloh_shortcut_autohome.xml')));
 const xml=files.get(manifest);
 const ordinary=xml.match(/<activity .*?<\/activity>/s)[0];
 const home=xml.match(/<activity-alias.*?<\/activity-alias>/s)[0];
 assert.match(ordinary,/android:name="android.app.shortcuts" android:resource="@xml\/tabloh_cockpit_shortcuts"/);
 assert.doesNotMatch(home,/android.app.shortcuts/);
 for (const pathName of ['res/xml/tabloh_cockpit_shortcuts.xml','res/values/tabloh_cockpit_shortcut_labels.xml','res/values-ar/tabloh_cockpit_shortcut_labels.xml']) assert.ok(files.has(path.join(root,main,pathName)));
 const stable=[...files];
 run(false);
 assert.deepEqual([...files],stable,'repeat generation must be idempotent');
 assert.doesNotThrow(()=>run(true));
});

test('only visible native Drive Mode or active AutoHome Standby keep the screen on; exit and navigation release it',()=>{
 const native=fs.readFileSync('src/native/android/TablohDrivePlugin.java','utf8');
 const runtime=fs.readFileSync('cockpit/drive-runtime.js','utf8');
 assert.match(native,/"https"\.equals\(page\.getScheme\(\)\)[\s\S]*"localhost"\.equals\(page\.getAuthority\(\)\)[\s\S]*"\/cockpit\/index\.html"\.equals\(page\.getPath\(\)\)[\s\S]*"drive"\.equals\(page\.getQueryParameter\("mode"\)\)/);
 assert.match(native,/setKeepScreenOn\(foreground && \(\(driveScreenRequested && isDriveScreen\(url\)\)\s*\|\| \(standbyScreenRequested && isAutoHomeScreen\(url\)\)\)\)/);
 assert.match(native,/isAutoHomeScreen\(String url\)[\s\S]*?"autohome"\.equals\(page\.getQueryParameter\("mode"\)\)/);
 assert.match(native,/handleOnResume\(\) \{[\s\S]*?foreground = true;\s+updateDriveScreen\(\)/);
 assert.match(native,/handleOnPause\(\) \{\s+foreground = false;\s+standbyScreenRequested = false;\s+updateDriveScreen\(\)/);
 assert.match(native,/onPageStarted\(WebView view\) \{[\s\S]*?driveScreenRequested = false;\s+standbyScreenRequested = false;\s+view\.setKeepScreenOn\(false\)/);
 assert.match(native,/handleOnResume\(\) \{[\s\S]*?if \(!driveScreenListenerRegistered\) \{\s+getBridge\(\)\.addWebViewListener\(driveScreenNavigation\);\s+driveScreenListenerRegistered = true;/);
 assert.match(native,/handleOnDestroy\(\)\{\s+foreground = false;\s+driveScreenRequested = false;\s+standbyScreenRequested = false;\s+updateDriveScreen\(\)/);
 assert.match(native,/driveScreenRequested = driving && isDriveScreen\(getBridge\(\)\.getWebView\(\)\.getUrl\(\)\);\s+updateDriveScreen\(\)/);
 assert.match(runtime,/addEventListener\('tabloh-cockpit-visible',\(\)=>\{active=true;chrome\(true\)\}/);
 assert.match(runtime,/addEventListener\('pagehide',[^\n]*chrome\(false\)/);
});
