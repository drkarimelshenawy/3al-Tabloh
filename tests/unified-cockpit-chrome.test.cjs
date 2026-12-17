'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {normalize,key}=require('../cockpit/unified-chrome.js');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
test('dock state is isolated by mode and stays bounded and launchable',()=>{
 const app={packageName:'app.music.example',label:'  Music  '};
 assert.notEqual(key('drive'),key('autohome'));
 assert.deepEqual(normalize({position:'side',music:'https://x.test',apps:[app,app,{packageName:'com.altabloh.app',label:'Self'}]}),{position:'bottom',music:'',musicLabel:'',apps:[{label:'Music',packageName:'app.music.example'}]});
 for(const position of ['bottom','left','right','compact','hidden'])assert.equal(normalize({position}).position,position);
 assert.equal(normalize({apps:Array.from({length:20},(_,i)=>({packageName:'app.test'+i,label:'App'}))}).apps.length,10);
});
test('both runtime surfaces load the same offline chrome and Android exposes read-only signals',()=>{
 const html=read('cockpit/index.html'),sw=read('sw.js'),android=read('src/native/android/TablohDrivePlugin.java');
 for(const asset of ['unified-chrome.css','unified-chrome.js','pro-autohome-layout.js']){
  const urls=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]).filter(url=>url.startsWith(asset+'?v='));
  assert.equal(urls.length,1,asset+' must load exactly once');assert.ok(sw.includes("'./cockpit/"+urls[0]+"'"),asset+' exact URL is precached');
 }
 assert.match(android,/cockpitSignals\(PluginCall call\)/);
 assert.match(android,/NET_CAPABILITY_VALIDATED/);
 assert.match(android,/ACTION_BLUETOOTH_SETTINGS/);
 assert.match(android,/ACTION_LOCATION_SOURCE_SETTINGS/);
 assert.match(android,/COCKPIT_SETTINGS_UNAVAILABLE/);
});
test('the connection slot distinguishes mobile data, Wi-Fi and unidentified networks',()=>{
 const {connectionIcon}=require('../cockpit/unified-chrome.js');
 assert.equal(connectionIcon('wifi'),'wifi');assert.equal(connectionIcon('noInternet'),'wifi');
 assert.equal(connectionIcon('cellular'),'cellular');assert.equal(connectionIcon('cellularNoInternet'),'cellular');
 for(const state of ['online','offline','unknown','fake-vpn',undefined])assert.equal(connectionIcon(state),'internet');
 const android=read('src/native/android/TablohDrivePlugin.java');
 assert.match(android,/getActiveNetwork\(\)/);
 assert.match(android,/TRANSPORT_CELLULAR/);
 assert.match(android,/cellular && !wifi/);
});
