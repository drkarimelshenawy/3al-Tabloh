'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),base=path.join(root,'android/app/src/main'),check=process.argv.includes('--check');
function update(file,value){if(check){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==value)throw Error('Trip integration out of date: '+file)}else fs.writeFileSync(file,value)}
const manifest=path.join(base,'AndroidManifest.xml'),activity=path.join(base,'java/com/altabloh/app/MainActivity.java');
let xml=fs.readFileSync(manifest,'utf8');
for(const permission of ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_LOCATION','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','POST_NOTIFICATIONS'])if(!xml.includes('android.permission.'+permission+'"'))xml=xml.replace('<application','<uses-permission android:name="android.permission.'+permission+'" />\n    <application');
if(!xml.includes('android:name=".TablohTripService"'))xml=xml.replace('</application>','<service android:name=".TablohTripService" android:exported="false" android:foregroundServiceType="location" android:stopWithTask="false" />\n    </application>');
update(manifest,xml);
let java=fs.readFileSync(activity,'utf8');
if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('MainActivity onCreate hook missing; run configure-android first');
if(!java.includes('registerPlugin(TablohTripPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohTripPlugin.class);\n        super.onCreate(savedInstanceState);');
if(!java.includes('registerPlugin(TablohNavigationPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohNavigationPlugin.class);\n        super.onCreate(savedInstanceState);');
update(activity,java);
for(const name of ['TablohTripPlugin.java','TablohTripService.java','TablohNavigationPlugin.java'])update(path.join(base,'java/com/altabloh/app',name),fs.readFileSync(path.join(root,'src/native/android',name),'utf8'));

for(const name of ['TripServiceTest.java','ObdDiagnosticPolicyTest.java']){const testSource=path.join(root,'src/native/tests',name),testTarget=path.join(base,'..','test/java/com/altabloh/app',name);if(!check)fs.mkdirSync(path.dirname(testTarget),{recursive:true});update(testTarget,fs.readFileSync(testSource,'utf8'));}
const appGradle=path.join(root,'android/app/build.gradle');let gradle=fs.readFileSync(appGradle,'utf8');
if(!gradle.includes("org.robolectric:robolectric:4.14.1"))gradle=gradle.replace('dependencies {',"dependencies {\n    testImplementation 'org.robolectric:robolectric:4.14.1'");
if(!gradle.includes('unitTests.includeAndroidResources'))gradle=gradle.replace('android {','android {\n    testOptions { unitTests.includeAndroidResources = true }');
update(appGradle,gradle);
