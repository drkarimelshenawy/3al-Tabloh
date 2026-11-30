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
 const old=fs.readFileSync(file,'utf8');
 if(check){if(old!==updated)throw Error('Drive HOME integration out of date: '+file);}
 else if(old!==updated)fs.writeFileSync(file,updated);
}
let xml=fs.readFileSync(manifest,'utf8');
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
verifyOrWrite(manifest,xml);
let java=fs.readFileSync(activity,'utf8').replaceAll('https://localhost/cockpit/index.html"','https://localhost/cockpit/index.html?mode=autohome"');
const begin='// 3al-Tabloh AutoHome HOME intent dispatch';
const dispatch=`
        ${begin}
        if (getIntent() != null && getIntent().hasCategory(android.content.Intent.CATEGORY_HOME)
                && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() ->
                getBridge().getWebView().loadUrl("https://localhost/cockpit/index.html?mode=autohome"));
        }
`;
if(!java.includes(begin)){
 if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('Capacitor MainActivity onCreate not found');
 java=java.replace('super.onCreate(savedInstanceState);','super.onCreate(savedInstanceState);'+dispatch);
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
const newIntentMarker='// 3al-Tabloh AutoHome HOME onNewIntent';
if(!java.includes(newIntentMarker)){
 const last=java.lastIndexOf('}');
 if(last<0)throw Error('MainActivity Java closing brace not found');
 const method=`
    ${newIntentMarker}
    @Override public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.hasCategory(android.content.Intent.CATEGORY_HOME)
                && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() ->
                getBridge().getWebView().loadUrl("https://localhost/cockpit/index.html?mode=autohome"));
        }
    }
`;
 java=java.slice(0,last)+method+java.slice(last);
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
verifyOrWrite(activity,java);
require('./configure-trip-native.cjs');
console.log('PASS: optional HOME, trips and navigation native bridges configured.');
