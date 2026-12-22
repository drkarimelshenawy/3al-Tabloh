'use strict';
// Run only AFTER normal generation and --check; production identifiers remain untouched.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),app=path.join(root,'android/app');
const visual=process.env.TABLOH_DRIVE_QA_VISUAL==='1';
const id=visual?'com.altabloh.app.driveqa.visual':process.env.TABLOH_DRIVE_QA_INTEGRATED==='1'?'com.altabloh.app.driveqa.integrated':'com.altabloh.app.driveqa';
function edit(file,fn){const p=path.join(app,file),before=fs.readFileSync(p,'utf8'),after=fn(before);fs.writeFileSync(p,after);}
edit('build.gradle',s=>{
 if(!s.includes('applicationId "com.altabloh.app"'))throw Error('Unexpected base applicationId');
 return s.replace('applicationId "com.altabloh.app"','applicationId "'+id+'"')
 .replace(/versionName "[^"]+"/,'versionName "'+(visual?'1.2.4-driveqa-visual':'1.2.4-driveqa-integrated')+'"');
});
edit('src/main/AndroidManifest.xml',s=>{
 if(!s.includes('android:name=".DriveModeActivity"'))throw Error('Missing native foundation');
 return s.replace('android:authorities="com.altabloh.app.appcore.update"','android:authorities="'+id+'.appcore.update"')
 .replace('android:label="3al-Tabloh AutoHome"','android:label="3al-Tabloh QA AutoHome"')
 .replace('</application>',`<activity-alias android:name="com.altabloh.app.DriveNativeQaEntry"
 android:targetActivity="com.altabloh.app.DriveModeActivity" android:exported="true" android:label="${visual?'Drive Native Visual QA':'Drive Native QA'}">
 <intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
 </activity-alias></application>`);
});
edit('src/main/res/values/strings.xml',s=>s.replaceAll('>3al-Tabloh<',visual?'>3al-Tabloh Drive Visual QA<':'>3al-Tabloh Drive QA<').replaceAll('>com.altabloh.app<','>'+id+'<'));
edit('src/main/res/xml/tabloh_cockpit_shortcuts.xml',s=>s.replaceAll('android:targetPackage="com.altabloh.app"','android:targetPackage="'+id+'"'));
// Keep initialization resources for existing services. QA is not a registered production
// Firebase client; production account/sign-in, push and updater must not be tested with it.
edit('google-services.json',s=>{
 const config=JSON.parse(s),client=config.client.find(c=>c.client_info.android_client_info.package_name==='com.altabloh.app');
 if(!client)throw Error('Missing base Firebase client');
 client.client_info.android_client_info.package_name=id;
 return JSON.stringify(config,null,2);
});
console.log('QA applicationId: '+id+'; independent Native launcher entry added.');
