'use strict';
// Generated Android Debug-only QA identity. Never alters the official app ID.
const fs=require('node:fs');
const path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const APP=path.join(ROOT,'android','app');
const GRADLE=path.join(APP,'build.gradle');
const DEBUG_MANIFEST=path.join(APP,'src','debug','AndroidManifest.xml');
const DEBUG_FIREBASE=path.join(APP,'src','debug','google-services.json');
// Explicitly nonfunctional local QA Firebase config; never copy a real project
// client or API key. Google Services uses this only for the DEBUG variant.
const QA_FIREBASE=JSON.stringify({
 project_info:{
  project_number:'999000000001',
  project_id:'tabloh-qa-offline-invalid',
  storage_bucket:'tabloh-qa-offline-invalid.invalid'
 },
 client:[{
  client_info:{
   mobilesdk_app_id:'1:999000000001:android:0000000000000001',
   android_client_info:{package_name:'com.altabloh.app.qa'}
  },
  api_key:[{current_key:'QA_OFFLINE_NO_REAL_FIREBASE_API_KEY'}]
 }],
 configuration_version:'1'
},null,2)+'\\n';
const MARK='// 3al-Tabloh isolated QA debug build';
const PROD='com.altabloh.app';
const QA='com.altabloh.app.qa';
const OVERLAY=`<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
          xmlns:tools="http://schemas.android.com/tools">
    <!-- Debug only. The official application and HOME stay unchanged. -->
    <application android:label="3al-Tabloh QA"
                 tools:replace="android:label">
        <activity-alias android:name="com.altabloh.app.DriveHome"
                        android:targetActivity="com.altabloh.app.MainActivity"
                        android:label="3al-Tabloh QA AutoHome"
                        tools:replace="android:label" />
    </application>
</manifest>
`;
function patchedGradle(text){
 if(typeof text!=='string'||!/\bapplicationId\s*(?:=\s*)?['"]com\.altabloh\.app['"]/.test(text))throw Error('Unexpected original Android applicationId; QA patch refused');
 if(!/\bnamespace\s*(?:=\s*)?['"]com\.altabloh\.app['"]/.test(text))throw Error('Unexpected Android namespace; QA patch refused');
 if(text.includes(MARK)){
  if(!/applicationIdSuffix\s*(?:=\s*)?['"]\.qa['"]/.test(text))throw Error('Invalid existing QA applicationIdSuffix');
  return text;
 }
 if(/\bdebug\s*\{/.test(text))throw Error('Existing debug build type requires review before adding QA suffix');
 const match=/\bbuildTypes\s*\{/.exec(text);
 if(!match)throw Error('Generated Android Gradle buildTypes block not found');
 const start=match.index+match[0].length;
 const debug=`
        debug {
            ${MARK}
            applicationIdSuffix ".qa"
        }
`;
 return text.slice(0,start)+debug+text.slice(start);
}
function writeOrCheck(file,next,check){
 const previous=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 // Never overwrite an unrelated developer-maintained debug manifest.
 if(file===DEBUG_FIREBASE&&previous!==null&&previous!==next){
  let prevProject='';
  try{prevProject=JSON.parse(previous).project_info?.project_id||''}catch{}
  if(prevProject!=='tabloh-qa-offline-invalid')
   throw Error('Existing Firebase debug configuration found; refuse to overwrite it');
 }
 if(file===DEBUG_MANIFEST&&previous!==null&&previous!==next&&!previous.includes('3al-Tabloh QA AutoHome'))
  throw Error('Existing custom debug manifest found; manual merge required');
 if(check){
  if(previous!==next)throw Error('QA configuration out of date: '+path.relative(ROOT,file));
 }else if(previous!==next){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,next,'utf8');
 }
}
function main(){
 const check=process.argv.includes('--check');
 const capacitor=JSON.parse(fs.readFileSync(path.join(ROOT,'capacitor.config.json'),'utf8'));
 if(capacitor.appId!==PROD)throw Error('Capacitor application identity changed');
 if(!fs.existsSync(GRADLE))throw Error('Generate Android project before QA configuration');
 writeOrCheck(GRADLE,patchedGradle(fs.readFileSync(GRADLE,'utf8')),check);
 writeOrCheck(DEBUG_MANIFEST,OVERLAY,check);
 writeOrCheck(DEBUG_FIREBASE,QA_FIREBASE,check);
 console.log('PASS: '+(check?'verified':'configured')+' '+QA+' debug identity; official app '+PROD+' untouched');
}
if(require.main===module)main();
module.exports=Object.freeze({PROD,QA,MARK,OVERLAY,QA_FIREBASE,DEBUG_FIREBASE,patchedGradle});
