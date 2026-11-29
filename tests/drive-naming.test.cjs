'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('official app name is 3al-Tabloh across Android and PWA',()=>{
 const cap=JSON.parse(read('capacitor.config.json'));
 const web=JSON.parse(read('manifest.webmanifest'));
 assert.equal(cap.appName,'3al-Tabloh');
 assert.equal(cap.appId,'com.altabloh.app');
 assert.equal(web.name,'3al-Tabloh');
 assert.equal(web.short_name,'3al-Tabloh');
 assert.equal(web.start_url,'./#/home');
 assert.equal(web.id,'./');
 assert.match(read('index.html'),/<title>3al-Tabloh\b/);
 const android=read('scripts/configure-android.cjs');
 assert.match(android,/updateName\('app_name'\)/);
 assert.match(android,/updateName\('title_activity_main'\)/);
 assert.match(android,/3al-Tabloh/);
});
test('optional Android HOME picker shows 3al-Tabloh AutoHome',()=>{
 const setup=read('scripts/configure-drive-launcher.cjs');
 const alias=setup.slice(setup.indexOf('const alias='),setup.indexOf('if(!xml.includes(marker))'));
 assert.match(alias,/android:label="3al-Tabloh AutoHome"/);
 assert.match(alias,/android.intent.category.HOME/);
 assert.doesNotMatch(alias,/android.intent.category.LAUNCHER/);
 assert.match(read('cockpit/drive-launcher.js'),/3al-Tabloh AutoHome/);
});
test('in-app driving name is 3al-Tabloh Drive Mode, independent of HOME',()=>{
 const cockpit=read('cockpit/index.html');
 assert.match(cockpit,/<title>3al-Tabloh Drive Mode \| 3al-Tabloh<\/title>/);
 assert.match(cockpit,/data-en="3al-Tabloh Drive Mode"/);
 assert.match(cockpit,/3al-Tabloh AutoHome/);
 assert.match(read('cockpit/drive-hub.js'),/3al-Tabloh Drive Mode/);
 assert.match(read('cockpit/drive-launcher.js'),/3al-Tabloh Drive Mode/);
});
