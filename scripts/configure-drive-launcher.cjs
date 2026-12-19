'use strict';
/* Optional Android HOME alias for 3al-Tabloh Drive.
 * The standard LAUNCHER activity remains unchanged; users select HOME in Android.
 * Called from configure-android.cjs on a generated Capacitor Android project.
 */
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..','android','app','src','main');
const manifest=path.join(base,'AndroidManifest.xml');
const activity=path.join(base,'java','com','altabloh','app','MainActivity.java');
const check=process.argv.includes('--check');
if(!fs.existsSync(manifest)||!fs.existsSync(activity))throw Error('Android project missing; generate and configure first');
function verifyOrWrite(file,updated){
 const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 if(check){if(old!==updated)throw Error('Drive HOME integration out of date: '+file);}
 else if(old!==updated)fs.writeFileSync(file,updated);
}
let xml=fs.readFileSync(manifest,'utf8');
if(!xml.includes('android.permission.BIND_APPWIDGET'))xml=xml.replace('<application','<uses-permission android:name="android.permission.BIND_APPWIDGET" />\n    <application');
if(!xml.includes('android.permission.USE_BIOMETRIC'))xml=xml.replace('<application','<uses-permission android:name="android.permission.USE_BIOMETRIC" />\n    <application');
const marker='<!-- 3al-Tabloh AutoHome optional HOME -->';
const alias=`    ${marker}
    <activity-alias
        android:name=".DriveHome"
        android:targetActivity=".MainActivity"
        android:enabled="true"
        android:exported="true"
        android:label="3al-Tabloh AutoHome">
        <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.HOME" />
            <category android:name="android.intent.category.DEFAULT" />
        </intent-filter>
    </activity-alias>
`;
if(!xml.includes(marker)){
 if(!xml.includes('</application>'))throw Error('Unknown Android application manifest');
 if(!/android:name="\.MainActivity"/.test(xml))throw Error('MainActivity not found in manifest');
 xml=xml.replace('</application>',alias+'    </application>');
}
// Android 11+ visibility: only apps with a standard launcher entry, no QUERY_ALL_PACKAGES.
const queriesMark='<!-- 3al-Tabloh AutoHome launcher app visibility -->';
if(!xml.includes(queriesMark)){
 const queries=`    ${queriesMark}
    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
    </queries>
`;
 if(!xml.includes('<application'))throw Error('Manifest application tag missing');
 xml=xml.replace('<application',queries+'    <application');
}
// Restrict Android 11+ package visibility to media-specific APIs, not all apps.
const mediaQueriesMarker='<!-- 3al-Tabloh media-specific package discovery -->';
if(!xml.includes(mediaQueriesMarker)){
 const additions="        <!-- 3al-Tabloh media-specific package discovery -->\n        <intent>\n            <action android:name=\"android.intent.action.MAIN\" />\n            <category android:name=\"android.intent.category.APP_MUSIC\" />\n        </intent>\n        <intent>\n            <action android:name=\"android.intent.action.MEDIA_SEARCH\" />\n        </intent>\n        <intent>\n            <action android:name=\"android.media.browse.MediaBrowserService\" />\n        </intent>\n";
 if(!xml.includes('</queries>'))throw Error('Android manifest queries block missing');
 xml=xml.replace('</queries>',additions+'    </queries>');
}
// MediaSession access is opt-in: the user explicitly enables the listener in Android.
// Same existing opt-in listener; the experimental lab can pull filtered navigation snapshots.
const mediaMarker='<!-- 3al-Tabloh optional media session access -->';
if(!xml.includes(mediaMarker)){
 const service=`    ${mediaMarker}
    <service
        android:name=".TablohMediaListenerService"
        android:label="3al-Tabloh Media Control"
        android:exported="false"
        android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
        <intent-filter>
            <action android:name="android.service.notification.NotificationListenerService" />
        </intent-filter>
    </service>
`;
 if(!xml.includes('</application>'))throw Error('Unknown Android manifest for MediaSession');
 xml=xml.replace('</application>',service+'    </application>');
}
// Declare the long-press entries only on the original MAIN/LAUNCHER icon, not the optional HOME alias.
const shortcutsMeta='<meta-data android:name="android.app.shortcuts" android:resource="@xml/tabloh_cockpit_shortcuts" />';
const mainActivity=/<activity\b[^>]*\bandroid:name="\.MainActivity"[^>]*>[\s\S]*?<\/activity>/;
const main=xml.match(mainActivity)?.[0];
if(!main||!/<category android:name="android.intent.category.LAUNCHER"\s*\/>/.test(main))throw Error('Main launcher entry missing');
if(!main.includes('android.app.shortcuts')){
 xml=xml.replace(mainActivity,block=>block.replace('</activity>',shortcutsMeta+'\n        </activity>'));
}else if(!main.includes(shortcutsMeta))throw Error('Conflicting launcher shortcuts metadata');
/* Optional, user-approved power-button equivalent for AutoHome Standby. */
xml=(text=>{
 const name='com.altabloh.app.TablohDrivePlugin$StandbyLockAdmin';
 const receiver='<receiver android:name="'+name+'" android:exported="true" android:permission="android.permission.BIND_DEVICE_ADMIN" android:label="@string/tabloh_standby_lock_label" android:description="@string/tabloh_standby_lock_description"><meta-data android:name="android.app.device_admin" android:resource="@xml/tabloh_standby_lock_admin" /><intent-filter><action android:name="android.app.action.DEVICE_ADMIN_ENABLED" /></intent-filter></receiver>';
 if(text.includes('android:name="'+name+'"')){
  if(!text.includes(receiver))throw Error('Conflicting Standby device-admin receiver');
  return text;
 }
 if(text.split('</application>').length!==2)throw Error('Unknown Android application manifest');
 return text.replace('</application>',()=> '    '+receiver+'\n    </application>');
})(xml);
const standbyResourceFiles=[
 [path.join(base,'res','xml'),'tabloh_standby_lock_admin.xml','<?xml version="1.0" encoding="utf-8"?>\n<device-admin xmlns:android="http://schemas.android.com/apk/res/android"><uses-policies><force-lock /></uses-policies></device-admin>\n'],
 [path.join(base,'res','values'),'tabloh_standby_lock.xml','<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="tabloh_standby_lock_label">AutoHome screen lock</string><string name="tabloh_standby_lock_description">Lets AutoHome lock the screen only when you press the lock button in Standby. Android may require your PIN, pattern, or password afterward.</string></resources>\n'],
 [path.join(base,'res','values-ar'),'tabloh_standby_lock.xml','<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="tabloh_standby_lock_label">قفل الشاشة في AutoHome</string><string name="tabloh_standby_lock_description">يسمح لـ AutoHome بقفل الشاشة عند الضغط على زر القفل في وضع الاستعداد فقط. قد يطلب أندرويد الرقم السري أو النمط أو كلمة المرور عند الفتح.</string></resources>\n'],
];
for(const [dir,name,content] of standbyResourceFiles){
 const dest=path.join(dir,name);
 if(check){if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==content)throw Error('Standby lock resource missing/different '+name);}
 else {fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dest,content);}
}
verifyOrWrite(manifest,xml);
let java=fs.readFileSync(activity,'utf8');
const legacyDispatch=/[\r\n]+        \/\/ 3al-Tabloh AutoHome HOME intent dispatch[\s\S]*?\n        }\r?\n/;
const legacyNewIntent=/[\r\n]+    \/\/ 3al-Tabloh AutoHome HOME onNewIntent[\s\S]*?\n    }\r?\n/;
java=java.replace(legacyDispatch,'\n').replace(legacyNewIntent,'\n');
const dispatch='dispatchTablohCockpitIntent(getIntent());';
if(!java.includes(dispatch)){
 if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('Capacitor MainActivity onCreate not found');
 java=java.replace('super.onCreate(savedInstanceState);','super.onCreate(savedInstanceState);\n        '+dispatch);
}
const diagnosticSource=path.resolve(__dirname,'..','src','native','android','TablohStartupDiagnostics.java');
const diagnosticTarget=path.join(base,'java','com','altabloh','app','TablohStartupDiagnostics.java');
verifyOrWrite(diagnosticTarget,fs.readFileSync(diagnosticSource,'utf8'));
const captureName='TablohJavaCrashCapture.java';
verifyOrWrite(path.join(base,'java','com','altabloh','app',captureName),
 fs.readFileSync(path.resolve(__dirname,'..','src','native','android',captureName),'utf8'));
const crashInstall='TablohStartupDiagnostics.install(this);';
if(!java.includes(crashInstall)){
 const onCreate=/(\bvoid\s+onCreate\s*\([^)]*\)\s*\{)/;
 if(!onCreate.test(java))throw Error('MainActivity onCreate not found for crash recording');
 java=java.replace(onCreate,'$1\n        '+crashInstall);
}

const pluginSource=path.resolve(__dirname,'..','src','native','android','TablohDrivePlugin.java');
const pluginTarget=path.join(base,'java','com','altabloh','app','TablohDrivePlugin.java');
if(!fs.existsSync(pluginSource))throw Error('Drive native plugin source missing');
const plugin=fs.readFileSync(pluginSource,'utf8');
if(!plugin.startsWith('package com.altabloh.app;'))throw Error('Drive plugin package mismatch');
if(check){if(!fs.existsSync(pluginTarget)||fs.readFileSync(pluginTarget,'utf8')!==plugin)throw Error('Drive plugin missing from native build');}
else fs.writeFileSync(pluginTarget,plugin);
const mediaServiceSource=path.resolve(__dirname,'..','src','native','android','TablohMediaListenerService.java');
const mediaServiceTarget=path.join(base,'java','com','altabloh','app','TablohMediaListenerService.java');
if(!fs.existsSync(mediaServiceSource))throw Error('Android media listener source missing');
const mediaSource=fs.readFileSync(mediaServiceSource,'utf8');
if(!mediaSource.startsWith('package com.altabloh.app;'))throw Error('Media listener package mismatch');
if(check){
 if(!fs.existsSync(mediaServiceTarget)||fs.readFileSync(mediaServiceTarget,'utf8')!==mediaSource)
  throw Error('Media listener missing from native build');
}else fs.writeFileSync(mediaServiceTarget,mediaSource);
const call='registerPlugin(TablohDrivePlugin.class);';
if(!java.includes(call)){
 if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('Cannot register Drive plugin');
 java=java.replace('super.onCreate(savedInstanceState);',call+'\n        super.onCreate(savedInstanceState);');
}
const intentMarker='// 3al-Tabloh explicit cockpit destinations';
if(!java.includes(intentMarker)){
 const last=java.lastIndexOf('}');
 if(last<0||/void\s+onNewIntent\s*\(/.test(java))throw Error('Unknown MainActivity intent handler');
 const method=`
    ${intentMarker}
    private void dispatchTablohCockpitIntent(android.content.Intent intent) {
        if (intent == null) return;
        final String action = intent.getAction();
        if (TablohStartupDiagnostics.ACTION.equals(action)) {
            new android.os.Handler(android.os.Looper.getMainLooper())
                .post(() -> TablohStartupDiagnostics.show(this));
            return;
        }
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final String mode;
        if (intent.hasCategory(android.content.Intent.CATEGORY_HOME)
                || TablohDrivePlugin.OPEN_AUTOHOME.equals(action)) mode = "autohome";
        else if (TablohDrivePlugin.OPEN_DRIVE.equals(action) || TablohOfflineUpdateWorker.ACTION.equals(action)) mode = "drive";
        else return;
        final String url = "https://localhost/cockpit/index.html?mode=" + mode
            + (TablohOfflineUpdateWorker.ACTION.equals(action) ? "&navigationSettings=1&offlineMaps=1&packUpdates=1" : "");
        final android.webkit.WebView view = getBridge().getWebView();
        view.post(() -> { if (!url.equals(view.getUrl())) view.loadUrl(url); });
    }

    @Override public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        dispatchTablohCockpitIntent(intent);
    }
`;
 java=java.slice(0,last)+method+java.slice(last);
}
java=java.replace('else if (TablohDrivePlugin.OPEN_DRIVE.equals(action)) mode = "drive";','else if (TablohDrivePlugin.OPEN_DRIVE.equals(action) || TablohOfflineUpdateWorker.ACTION.equals(action)) mode = "drive";')
 .replace('final String url = "https://localhost/cockpit/index.html?mode=" + mode;',
 'final String url = "https://localhost/cockpit/index.html?mode=" + mode\n            + (TablohOfflineUpdateWorker.ACTION.equals(action) ? "&navigationSettings=1&offlineMaps=1&packUpdates=1" : "");');
for(const [name,asset] of [['tabloh_shortcut_drive','drive-mode'],['tabloh_shortcut_autohome','autohome']]){
 const imageSource=path.resolve(__dirname,'..','src','native','android','shortcut-icons',asset+'.png');
 const imageTarget=path.join(base,'res','drawable-nodpi',name+'_art.png');
 const bytes=fs.readFileSync(imageSource);
 if(check){if(!fs.existsSync(imageTarget)||!fs.readFileSync(imageTarget).equals(bytes))throw Error('Missing cockpit shortcut artwork '+name);}
 else{fs.mkdirSync(path.dirname(imageTarget),{recursive:true});fs.writeFileSync(imageTarget,bytes);}
 const source=path.resolve(__dirname,'..','src','native','android',name+'.xml');
 const target=path.join(base,'res','drawable',name+'.xml');
 const art=fs.readFileSync(source,'utf8');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==art)throw Error('Missing cockpit shortcut icon '+name);}
 else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,art);}
}
for(const [name,folder] of [
 ['tabloh_cockpit_shortcuts.xml','xml'],
 ['tabloh_cockpit_shortcut_labels.xml','values'],
 ['tabloh_cockpit_shortcut_labels_ar.xml','values-ar'],
]){
 const source=path.resolve(__dirname,'..','src','native','android',name);
 const target=path.join(base,'res',folder,name.replace('_ar.xml','.xml'));
 const content=fs.readFileSync(source,'utf8');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('Missing cockpit shortcuts resource '+target);}
 else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);}
}
// Optional experimental bridge; existing Drive, HOME and trip registration remain unchanged.
for(const name of ['TablohIntegrationPlugin.java','TablohIntegrationPolicy.java']){
 const source=path.resolve(__dirname,'..','src','native','android',name);
 const target=path.join(base,'java','com','altabloh','app',name);
 const content=fs.readFileSync(source,'utf8');
 if(!content.startsWith('package com.altabloh.app;'))throw Error('Integration package mismatch');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('Integration bridge missing '+name);}
 else fs.writeFileSync(target,content);
}
const integrationCall='registerPlugin(TablohIntegrationPlugin.class);';
if(!java.includes(integrationCall))java=java.replace('super.onCreate(savedInstanceState);',integrationCall+'\n        super.onCreate(savedInstanceState);');
const widgetHostName='TablohWidgetsPlugin.java';
const widgetHostSource=path.resolve(__dirname,'..','src','native','android',widgetHostName);
verifyOrWrite(path.join(base,'java','com','altabloh','app',widgetHostName),fs.readFileSync(widgetHostSource,'utf8'));
const widgetRegistration='registerPlugin(TablohWidgetsPlugin.class);';
if(!java.includes(widgetRegistration))java=java.replace('super.onCreate(savedInstanceState);',widgetRegistration+'\n        super.onCreate(savedInstanceState);');
const widgetCallback='// 3al-Tabloh Android widget provider configuration result';
if(!java.includes(widgetCallback)){
 const last=java.lastIndexOf('}');
 if(last<0||/void\s+onActivityResult\s*\(/.test(java))throw Error('Unknown MainActivity activity result handler');
 const method=`
    ${widgetCallback}
    @Override public void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != TablohWidgetsPlugin.CONFIGURE_REQUEST || getBridge() == null) return;
        com.getcapacitor.PluginHandle handle = getBridge().getPlugin("TablohWidgets");
        if (handle != null && handle.getInstance() instanceof TablohWidgetsPlugin) {
            ((TablohWidgetsPlugin)handle.getInstance()).configurationResult(resultCode, data);
        }
    }
`;
 java=java.slice(0,last)+method+java.slice(last);
}
verifyOrWrite(activity,java);
require('./configure-trip-native.cjs');
console.log('PASS: optional HOME, trips and navigation native bridges configured.');
