'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const qa=require('../scripts/configure-qa-debug.cjs');
const {verify}=require('../scripts/verify-qa-apk.cjs');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const GRADLE=`plugins { id 'com.android.application' }
android {
    namespace "com.altabloh.app"
    defaultConfig {
        applicationId "com.altabloh.app"
        versionCode 1000500
        versionName "1.0.5.0"
    }
    buildTypes {
        release {
            minifyEnabled false
        }
    }
}
`;
test('QA debug variant differs from official without changing release or namespace',()=>{
 assert.equal(qa.PROD,'com.altabloh.app');
 assert.equal(qa.QA,'com.altabloh.app.qa');
 const patched=qa.patchedGradle(GRADLE);
 assert.match(patched,/debug\s*\{\s*\/\/ 3al-Tabloh isolated QA debug build/);
 assert.match(patched,/applicationIdSuffix "\.qa"/);
 assert.match(patched,/release\s*\{\s*minifyEnabled false/);
 assert.match(patched,/namespace "com.altabloh.app"/);
 assert.match(patched,/applicationId "com.altabloh.app"/);
 assert.equal(qa.patchedGradle(patched),patched,'must be idempotent');
 assert.equal(JSON.parse(read('capacitor.config.json')).appId,qa.PROD);
});
test('QA config refuses unexpected source identities and pre-existing custom debug blocks',()=>{
 assert.throws(()=>qa.patchedGradle(GRADLE.replaceAll('com.altabloh.app','com.example.other')),/Unexpected/);
 assert.throws(()=>qa.patchedGradle(GRADLE.replace('buildTypes {','buildTypes { debug { }')),/requires review/);
});
test('QA manifest overlay marks both app icon label and optional HOME',()=>{
 assert.match(qa.OVERLAY,/android:label="3al-Tabloh QA"/);
 assert.match(qa.OVERLAY,/android:label="3al-Tabloh QA AutoHome"/);
 assert.match(qa.OVERLAY,/com\.altabloh\.app\.DriveHome/);
 assert.match(qa.OVERLAY,/tools:replace="android:label"/);
 assert.doesNotMatch(qa.OVERLAY,/QUERY_ALL_PACKAGES|uses-permission|android:allowBackup="true"/);
});
test('QA artifact verifier refuses official APK and verifies debug package metadata',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-qa-'));
 try{
  const apk=path.join(temp,'app-debug.apk');
  fs.writeFileSync(apk,Buffer.alloc(100100,0));
  const metadata={
   applicationId:'com.altabloh.app',variantName:'debug',
   elements:[{outputFile:'app-debug.apk',versionName:require('../package.json').version}]
  };
  assert.throws(()=>verify(metadata,apk),/Unsafe APK identity/);
  metadata.applicationId=qa.QA;
  assert.doesNotThrow(()=>verify(metadata,apk));
  metadata.variantName='release';
  assert.throws(()=>verify(metadata,apk),/Expected debug/);
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
test('Termux QA copies verified isolated APK into Downloads, never auto-installs',()=>{
 const sh=read('scripts/drive-termux-qa.sh');
 assert.match(sh,/node scripts\/configure-qa-debug\.cjs/);
 assert.match(sh,/node scripts\/configure-qa-debug\.cjs --check/);
 assert.match(sh,/node scripts\/verify-qa-apk\.cjs/);
 assert.match(sh,/storage\/downloads/);
 assert.doesNotMatch(sh,/\b(?:adb install|pm install|am start)\b/);
});

test('debug Google Services config is QA-only and cannot point to AppCore production',()=>{
 const config=JSON.parse(qa.QA_FIREBASE);
 assert.equal(config.client.length,1);
 assert.equal(config.client[0].client_info.android_client_info.package_name,qa.QA);
 assert.equal(config.project_info.project_id,'tabloh-qa-offline-invalid');
 assert.notEqual(config.project_info.project_id,'appcore-2026');
 assert.doesNotMatch(qa.QA_FIREBASE,/appcore-2026|com\.exmore\.app|firebasestorage\.app|appcore_google_services/);
 assert.match(qa.DEBUG_FIREBASE,/android[\\/]app[\\/]src[\\/]debug[\\/]google-services\.json$/);
 assert.match(read('scripts/drive-termux-qa.sh'),/configure-qa-debug\.cjs/);
 assert.equal(JSON.parse(read('capacitor.config.json')).appId,qa.PROD);
});
