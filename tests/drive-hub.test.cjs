'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Drive Hub scripts have valid syntax',()=>{
 assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',path.join(root,'cockpit/drive-hub.js')]));
});
test('Drive Hub reuses existing modules without inventing vehicle sensor data',()=>{
 const page=read('cockpit/index.html'),logic=read('cockpit/drive-hub.js');
 assert.match(page,/id="driveHub"/);
 for(const name of ['drive-hub.js','drive-hub.css','navigationPanel','localMediaPanel','obdWifi','gpsPanel','driveLauncherPanel','driveGpsState','driveObdState'])
   assert.ok(page.includes(name)||logic.includes(name),name);
 for(const route of ['../trips/index.html','../roadside/index.html','../index.html#/maintenance','../index.html#/cars'])
   assert.ok(page.includes(route),route);
 assert.match(logic,/gpsStatus/);
 assert.match(logic,/obdStatus/);
 assert.doesNotMatch(logic,/getCurrentPosition|watchPosition|localStorage\.setItem|fetch\(/);
});
test('Drive Hub and launcher preserve safe offline home selection',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 const native=read('scripts/configure-drive-launcher.cjs');
 assert.match(java,/ACTION_HOME_SETTINGS/);
 assert.match(native,/intent\.hasCategory\(android\.content\.Intent\.CATEGORY_HOME\)/);
 assert.match(native,/cockpit\/index\.html/);
 assert.ok(!read('cockpit/drive-hub.js').includes('https://'));
});
