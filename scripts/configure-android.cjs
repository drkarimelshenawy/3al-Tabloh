'use strict';
/*
 * Android template hardening, idempotent and CI-verifiable.
 * Source of truth remains package.json and the Web/PWA; no user data touched.
 */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const android=path.join(root,'android','app');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const versionCode=require('./release-version.cjs').releaseCode(pkg.version);
const check=process.argv.includes('--check');
const gradle=path.join(android,'build.gradle');
const manifest=path.join(android,'src','main','AndroidManifest.xml');
if(!fs.existsSync(gradle)||!fs.existsSync(manifest))
 throw Error('Generated Android project missing; run cap add/sync before configuring');
function transformFile(filename,build){
 const old=fs.readFileSync(filename,'utf8');
 const updated=build(old);
 if(check){
  if(updated!==old)throw Error('Android config is not up to date: '+filename);
 }else if(updated!==old)fs.writeFileSync(filename,updated,'utf8');
}
transformFile(gradle,text=>{
 const identity='com.altabloh.app';
 for(const field of ['namespace','applicationId'])if(!new RegExp('\\b'+field+'\\s*(?:=\\s*)?["\\\']'+identity.replaceAll('.','\\.')+'["\\\']').test(text))throw Error('Incorrect Android '+field);
 const codeLine=/(\bversionCode\s+)\d+\b/;
 const nameLine=/(\bversionName\s+)["'][^"']+["']/;
 if(!codeLine.test(text)||!nameLine.test(text))throw Error('Capacitor template Gradle version fields changed');
 return text.replace(codeLine,(_,prefix)=>prefix+versionCode)
  .replace(nameLine,(_,prefix)=>prefix+'"'+pkg.version+'"');
});
transformFile(manifest,text=>{
 if(!/<application\b/.test(text))throw Error('App manifest has no application element');
 if(!/android:allowBackup="(?:true|false)"/.test(text))
  throw Error('Unknown Android allowBackup setting');
 let updated=text.replace(/android:allowBackup="(?:true|false)"/,
  'android:allowBackup="false"');
 if(!/android:dataExtractionRules=/.test(updated))
  updated=updated.replace(/<application\b/,'<application android:dataExtractionRules="@xml/tabloh_data_extraction_rules"');
 if(!/android:fullBackupContent=/.test(updated))
  updated=updated.replace(/<application\b/,'<application android:fullBackupContent="@xml/tabloh_full_backup_rules"');
 return updated;
});
const xmlDir=path.join(android,'src','main','res','xml');
const rules=[
 ['tabloh_data_extraction_rules.xml',
 '<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n    <cloud-backup><exclude domain="root" path="."/></cloud-backup>\n    <device-transfer><exclude domain="root" path="."/></device-transfer>\n</data-extraction-rules>\n'],
 ['tabloh_full_backup_rules.xml',
 '<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n    <exclude domain="root" path="."/>\n</full-backup-content>\n']
];
for(const [name,content] of rules){
 const dest=path.join(xmlDir,name);
 if(check){if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==content)
  throw Error('Android backup rule missing/different '+name)}
 else {fs.mkdirSync(xmlDir,{recursive:true});fs.writeFileSync(dest,content)}
}
console.log('PASS Android version '+pkg.version+' ('+versionCode+
 '), explicit cloud/D2D backup exclusions, and user-managed encrypted export policy');


const firebaseConfig=path.join(root,'config','appcore-google-services.json');
const firebaseTarget=path.join(android,'google-services.json');
const firebaseJson=fs.readFileSync(firebaseConfig,'utf8');
const firebaseParsed=JSON.parse(firebaseJson);
if(firebaseParsed.project_info?.project_id!=='appcore-2026'||!Array.isArray(firebaseParsed.client)||firebaseParsed.client.filter(c=>c.client_info?.android_client_info?.package_name==='com.altabloh.app').length!==1)throw Error('Firebase identity mismatch');
if(check){if(!fs.existsSync(firebaseTarget)||fs.readFileSync(firebaseTarget,'utf8')!==firebaseJson)throw Error('Firebase config missing');}else fs.writeFileSync(firebaseTarget,firebaseJson);
transformFile(path.join(root,'android','build.gradle'),text=>{
 const dep="classpath 'com.google.firebase:firebase-crashlytics-gradle:3.0.3'";
 if(text.includes(dep))return text;
 if(!/dependencies\s*\{/.test(text))throw Error('Missing Gradle dependencies');
 return text.replace(/dependencies\s*\{/,m=>m+'\n        '+dep);
});
transformFile(gradle,text=>{
 const marker='// AppCore Firebase SDK';
 if(text.includes(marker))return text;
 return text+'\n'+marker+'\napply plugin: "com.google.firebase.crashlytics"\ndependencies {\n    implementation platform("com.google.firebase:firebase-bom:33.7.0")\n    implementation "com.google.firebase:firebase-analytics"\n    implementation "com.google.firebase:firebase-messaging"\n    implementation "com.google.firebase:firebase-crashlytics"\n}\n';
});

// AppCore opt-in telemetry and test notification bridge; generated Android only.
const javaDir=path.join(android,'src','main','java','com','altabloh','app');
const activity=path.join(javaDir,'MainActivity.java');
const nativeSource=path.join(root,'src','native','android','TablohAppCorePlugin.java');
const nativeTarget=path.join(javaDir,'TablohAppCorePlugin.java');
const nativeText=fs.readFileSync(nativeSource,'utf8');
if(!nativeText.startsWith('package com.altabloh.app;'))throw Error('AppCore native identity mismatch');
if(check){if(!fs.existsSync(nativeTarget)||fs.readFileSync(nativeTarget,'utf8')!==nativeText)throw Error('AppCore native plugin missing');}else fs.writeFileSync(nativeTarget,nativeText);
transformFile(activity,text=>{
 const call='registerPlugin(TablohAppCorePlugin.class);';if(text.includes(call))return text;
 const anchor='super.onCreate(savedInstanceState);';if(text.split(anchor).length!==2)throw Error('Unknown MainActivity; run existing OBD injector first');
 return text.replace(anchor,call+'\n        '+anchor);
});
transformFile(gradle,text=>{
 const dep='implementation "com.google.firebase:firebase-perf"';if(text.includes(dep))return text;
 const anchor='implementation "com.google.firebase:firebase-crashlytics"';if(text.split(anchor).length!==2)throw Error('Missing Firebase Gradle dependency');
 return text.replace(anchor,anchor+'\n    '+dep);
});
transformFile(manifest,text=>{
 for(const name of ['firebase_analytics_collection_enabled','firebase_crashlytics_collection_enabled','firebase_messaging_auto_init_enabled','firebase_performance_collection_enabled']){
  const entry='<meta-data android:name="'+name+'" android:value="false" />';
  if(text.includes('android:name="'+name+'"')){if(!text.includes(entry))throw Error('Conflicting Firebase default: '+name);}else text=text.replace('</application>','    '+entry+'\n    </application>');
 }
 if(!text.includes('android:name="android.permission.MODIFY_AUDIO_SETTINGS"'))text=text.replace('<application','<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <application');
 if(!text.includes('android:name="android.permission.POST_NOTIFICATIONS"'))text=text.replace('<application','<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application');
 return text;
});
// Installer permission is only used following an explicit user action. The OS confirms installation.
transformFile(manifest,text=>{
 const permission='<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />';
 if(!text.includes('android:name="android.permission.REQUEST_INSTALL_PACKAGES"'))text=text.replace('<application',permission+'\n    <application');
 const provider='<provider android:name="com.altabloh.app.TablohAppCorePlugin$UpdateFileProvider" android:authorities="com.altabloh.app.appcore.update" android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/tabloh_update_paths" /></provider>';
 if(!text.includes('android:authorities="com.altabloh.app.appcore.update"'))text=text.replace('</application>','    '+provider+'\n    </application>');
 else if(!text.includes(provider))throw Error('Conflicting update file provider');
 return text;
});
const updatePaths=path.join(xmlDir,'tabloh_update_paths.xml');
const updatePathsXML='<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="verified_apk" path="appcore-update-private/" /></paths>\n';
if(check){if(!fs.existsSync(updatePaths)||fs.readFileSync(updatePaths,'utf8')!==updatePathsXML)throw Error('Update path missing');}
else fs.writeFileSync(updatePaths,updatePathsXML);

// A user-started dataSync foreground service owns the APK transfer lifetime.
transformFile(manifest,text=>{
 for(const name of ['android.permission.FOREGROUND_SERVICE','android.permission.FOREGROUND_SERVICE_DATA_SYNC']){
  if(!text.includes('android:name="'+name+'"'))text=text.replace('<application','<uses-permission android:name="'+name+'" />\n    <application');
 }
 const name='com.altabloh.app.AppCoreUpdateDownloadService';
 const service='<service android:name="'+name+'" android:exported="false" android:foregroundServiceType="dataSync" />';
 if(!text.includes('android:name="'+name+'"'))text=text.replace('</application>','    '+service+'\n    </application>');
 else if(!text.includes(service))throw Error('Unexpected APK transfer service');
 return text;
});
const transferService='AppCoreUpdateDownloadService.java';
const transferServiceText=fs.readFileSync(path.join(root,'src','native','android',transferService),'utf8');
const transferServiceTarget=path.join(javaDir,transferService);
if(check){if(!fs.existsSync(transferServiceTarget)||fs.readFileSync(transferServiceTarget,'utf8')!==transferServiceText)throw Error('APK transfer service missing');}
else fs.writeFileSync(transferServiceTarget,transferServiceText);

// Private APK transfer source, isolated from all user files.
const transferSource=path.join(root,'src','native','android','AppCoreApkTransfer.java');
const transferTarget=path.join(javaDir,'AppCoreApkTransfer.java');
const transferText=fs.readFileSync(transferSource,'utf8');
if(!transferText.startsWith('package com.altabloh.app;'))throw Error('Wrong APK transfer identity');
if(check){if(!fs.existsSync(transferTarget)||fs.readFileSync(transferTarget,'utf8')!==transferText)throw Error('APK transfer native file missing');}
else fs.writeFileSync(transferTarget,transferText);

// Managed FCM topics are isolated from the legacy test topic and the device registry.
for(const name of ['AppCoreNotificationTopics.java','AppCoreManagedNotifications.java','AppCoreDirectPush.java','AppCoreUpdateNotice.java','AppCoreUpdateNoticePolicy.java','AppCoreFuelPriceNotice.java','AppCoreGeneralNotice.java','AppCoreGeneralNoticePolicy.java','AppCoreNotificationArtwork.java']){
 const source=path.join(root,'src','native','android',name),target=path.join(javaDir,name),content=fs.readFileSync(source,'utf8');
 if(!content.startsWith('package com.altabloh.app;'))throw Error('Notification identity mismatch');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('Managed notification native file missing '+name);}
 else fs.writeFileSync(target,content);
}

// Data-only FCM update notices, using the existing Firebase SDK and consent.
transformFile(manifest,text=>{
 const name='com.altabloh.app.AppCoreUpdateNotice';
 const entry='<service android:name="'+name+'" android:exported="false"><intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT" /></intent-filter></service>';
 if(!text.includes('android:name="'+name+'"'))text=text.replace('</application>','    '+entry+'\n    </application>');
 else if(!text.includes(entry))throw Error('Unexpected AppCore update notice service');
 return text;
});
// Google user-account OAuth is separate from AppCore's Firebase project.
for(const name of ['TablohGooglePlugin.java','TablohGoogleAuthorizationActivity.java','AppCoreRegisteredAccountClient.java']){
 const source=path.join(root,'src','native','android',name),target=path.join(javaDir,name),content=fs.readFileSync(source,'utf8');
 if(!content.startsWith('package com.altabloh.app;'))throw Error('Google native identity mismatch');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('Google native source missing '+name);}
 else fs.writeFileSync(target,content);
}
transformFile(activity,text=>{
 const call='registerPlugin(TablohGooglePlugin.class);';if(text.includes(call))return text;
 const anchor='super.onCreate(savedInstanceState);';if(text.split(anchor).length!==2)throw Error('Unknown MainActivity');
 return text.replace(anchor,call+'\n        '+anchor);
});
transformFile(gradle,text=>{
 for(const dependency of ['androidx.credentials:credentials:1.5.0','androidx.credentials:credentials-play-services-auth:1.5.0','com.google.android.libraries.identity.googleid:googleid:1.1.1','com.google.android.gms:play-services-auth:22.0.0']){
  const line='implementation "'+dependency+'"';
  if(!text.includes(line)){const anchor='implementation "com.google.firebase:firebase-perf"';if(text.split(anchor).length!==2)throw Error('Missing dependency anchor');text=text.replace(anchor,anchor+'\n    '+line)}
 }return text;
});
transformFile(manifest,text=>{
 const name='com.altabloh.app.TablohGoogleAuthorizationActivity';
 const entry='<activity android:name="'+name+'" android:exported="false" />';
 if(!text.includes('android:name="'+name+'"'))text=text.replace('</application>','    '+entry+'\n    </application>');
 else if(!text.includes(entry))throw Error('Unexpected Google authorization activity');
 return text;
});
const sharedGoogleSource=fs.readFileSync(path.join(root,'src','app','01-foundation-routing.part'),'utf8');
const oauth=sharedGoogleSource.match(/const GOOGLE_CLIENT_ID='([0-9]+-[a-z0-9]+[.]apps[.]googleusercontent[.]com)';/);
if(!oauth)throw Error('Official Google OAuth client ID missing');
const oauthResource=path.join(android,'src','main','res','values','tabloh_google_oauth.xml');
const oauthXML='<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="tabloh_google_oauth_web_client_id" translatable="false">'+oauth[1]+'</string></resources>\n';
if(check){if(!fs.existsSync(oauthResource)||fs.readFileSync(oauthResource,'utf8')!==oauthXML)throw Error('Google OAuth resource mismatch');}
else fs.writeFileSync(oauthResource,oauthXML);

// Anonymous installation registration (separate Firebase App; Android only).
const registrySource=path.join(root,'src','native','android','AppCoreRegistry.java');
const registryTarget=path.join(javaDir,'AppCoreRegistry.java');
const registryText=fs.readFileSync(registrySource,'utf8');
if(!registryText.startsWith('package com.altabloh.app;'))throw Error('Wrong registry identity');
if(check){if(!fs.existsSync(registryTarget)||fs.readFileSync(registryTarget,'utf8')!==registryText)throw Error('Registry native file missing');}else fs.writeFileSync(registryTarget,registryText);
transformFile(gradle,text=>{
 for(const dep of ['firebase-auth','firebase-firestore','firebase-appcheck-playintegrity']){
  const line='implementation "com.google.firebase:'+dep+'"';
  if(!text.includes(line)){const anchor='implementation "com.google.firebase:firebase-perf"';if(text.split(anchor).length!==2)throw Error('Missing Firebase anchor');text=text.replace(anchor,anchor+'\n    '+line);}
 }
 return text;
});

// Optional WorkManager queue, generated native project only.
for(const name of ['TablohReminderQueuePlugin.java','TablohReminderWorker.java','TablohChatUploadPlugin.java','TablohChatUploadWorker.java']){
 const source=path.join(root,'src','native','android',name),target=path.join(javaDir,name),content=fs.readFileSync(source,'utf8');
 if(!content.startsWith('package com.altabloh.app;'))throw Error('Reminder identity mismatch');
 if(check){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('Reminder native file missing '+name)}
 else fs.writeFileSync(target,content);
}
transformFile(activity,text=>{
 const call='registerPlugin(TablohReminderQueuePlugin.class);';if(text.includes(call))return text;
 const anchor='super.onCreate(savedInstanceState);';if(text.split(anchor).length!==2)throw Error('Unknown MainActivity');
 return text.replace(anchor,call+'\n        '+anchor);
});
transformFile(activity,text=>{
 const call='registerPlugin(TablohChatUploadPlugin.class);';if(text.includes(call))return text;
 const anchor='super.onCreate(savedInstanceState);';if(text.split(anchor).length!==2)throw Error('Unknown MainActivity');
 return text.replace(anchor,call+'\n        '+anchor);
});
transformFile(gradle,text=>{
 const dep='implementation "androidx.work:work-runtime:2.10.2"';if(text.includes(dep))return text;
 const anchor='implementation "com.google.firebase:firebase-perf"';if(text.split(anchor).length!==2)throw Error('Missing Gradle anchor');
 return text.replace(anchor,anchor+'\n    '+dep);
});

 // Notification identity resources: preserve launcher and user-selected channel settings.
 const notificationArt=path.join(root,'src','native','android','tabloh_notification_small.xml');
 const notificationDrawable=path.join(android,'src','main','res','drawable','tabloh_notification_small.xml');
 const notificationXML=fs.readFileSync(notificationArt,'utf8');
 if(check){if(!fs.existsSync(notificationDrawable)||fs.readFileSync(notificationDrawable,'utf8')!==notificationXML)throw Error('Notification icon missing');}
 else{fs.mkdirSync(path.dirname(notificationDrawable),{recursive:true});fs.writeFileSync(notificationDrawable,notificationXML);}
 transformFile(manifest,text=>{
  const metadata={
   'com.google.firebase.messaging.default_notification_icon':'android:resource="@drawable/tabloh_notification_small"',
   'com.google.firebase.messaging.default_notification_color':'android:resource="@color/tabloh_notification_accent"',
   'com.google.firebase.messaging.default_notification_channel_id':'android:value="tabloh-alerts-v1"'
  };
  for(const [name,attr] of Object.entries(metadata)){
   const entry='<meta-data android:name="'+name+'" '+attr+' />';
   if(!text.includes('android:name="'+name+'"'))text=text.replace('</application>','    '+entry+'\n    </application>');
   else if(!text.includes(entry))throw Error('Conflicting notification metadata: '+name);
  }
  return text;
 });
 const colorPath=path.join(android,'src','main','res','values','tabloh_notification_colors.xml');
 const colorXML='<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="tabloh_notification_accent">#F49A28</color></resources>\n';
 if(check){if(!fs.existsSync(colorPath)||fs.readFileSync(colorPath,'utf8')!==colorXML)throw Error('Notification color missing');}else fs.writeFileSync(colorPath,colorXML);

// Keep the normal Android app icon label distinct from the optional HOME alias.
const stringsPath=path.join(android,'src','main','res','values','strings.xml');
transformFile(stringsPath,text=>{
 const updateName=name=>{
  const pattern=new RegExp('(<string\\s+name=["\\\']'+name+'["\\\'][^>]*>)[^<]*(<\\/string>)');
  if(!pattern.test(text)){
   if(name==='app_name')throw Error('Android app_name resource missing');
   return;
  }
  text=text.replace(pattern,(_,start,end)=>start+'3al-Tabloh'+end);
 };
 updateName('app_name');
 updateName('title_activity_main');
 // Capacitor's package and URL scheme are Android identifiers, not labels.
 for(const name of ['package_name','custom_url_scheme']){
  const pattern=new RegExp('(<string\\s+name="'+name+'")([^>]*>)');
  if(pattern.test(text))text=text.replace(pattern,(_,key,tail)=>key+' translatable="false"'+tail.replace(/\s+translatable="[^"]*"/g,''));
 }
 return text;
});
const arabicAppLabels=path.join(android,'src','main','res','values-ar','tabloh_app_labels.xml');
const arabicLabelsXML='<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">ع التابلوه</string>\n    <string name="title_activity_main">ع التابلوه</string>\n</resources>\n';
if(check){
 if(!fs.existsSync(arabicAppLabels)||fs.readFileSync(arabicAppLabels,'utf8')!==arabicLabelsXML)
  throw Error('Arabic Android app labels missing');
}else{
 fs.mkdirSync(path.dirname(arabicAppLabels),{recursive:true});
 fs.writeFileSync(arabicAppLabels,arabicLabelsXML,'utf8');
}
// Optional Android HOME entry for 3al-Tabloh AutoHome; keeps normal app launch intact.
// Only the owner comparison build enables the already-used OSRM demo for both
// renderers. This is not a default production routing service.
if(process.env.TABLOH_ROUTING_OWNER_QA==='1'){
 const target=path.join(android,'src','main','assets','capacitor.config.json');
 transformFile(target,text=>{
  const config=JSON.parse(text);
  if(config.appId!=='com.altabloh.app')throw Error('Routing QA app ID mismatch');
  config.plugins??={};
  config.plugins.TablohNavigation={...config.plugins.TablohNavigation,osrmBase:'https://router.project-osrm.org'};
  return JSON.stringify(config,null,2)+'\n';
 });
}
require('./configure-valhalla-routing.cjs').configureAndroidRouting(
 path.join(android,'src','main','assets'), process.env.TABLOH_VALHALLA_ENDPOINT, {check});
require('./configure-geoapify-routing.cjs').configureAndroidGeoapify(
 path.join(android,'src','main','assets'), process.env.TABLOH_GEOAPIFY_ENDPOINT, {check});
require('./configure-drive-launcher.cjs');

require('./configure-local-media.cjs');

// Independent parked-only Drive Mode foundation; no HOME alias or route changes.
require('./configure-drive-native.cjs').configure(root,{check});
