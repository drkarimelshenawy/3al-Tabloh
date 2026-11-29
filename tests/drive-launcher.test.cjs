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
 assert.doesNotMatch(s,/android.intent.category.LAUNCHER/);
 assert.match(s,/getIntent\(\).*hasCategory/);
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
