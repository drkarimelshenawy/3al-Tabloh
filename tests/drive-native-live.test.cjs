'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {speedSample,rpmSample,mediaSample,tripSample,snapshot,commandAllowed}=require('../cockpit/drive-native-live.js');
const now=10000;
test('speed and RPM carry actual acquisition timestamps, not repaint times',()=>{
 const speed=speedSample({source:'gps',kmh:12,timestamp:8000});
 const rpm=rpmSample({connected:true,live:true,rows:[{pid:'0C',reading:{value:850},timestamp:8300}]});
 assert.deepEqual(snapshot({speed,rpm},now,true),{guard:true,speed,rpm,media:null,trip:null});
 assert.equal(snapshot({speed,rpm},15000,true).speed,null);
 assert.equal(snapshot({speed,rpm},15000,true).rpm,null);
 assert.equal(speedSample({source:'gps',kmh:null,timestamp:8000}),null);
 assert.equal(rpmSample({connected:false,live:true,rows:[{pid:'0C',reading:{value:850},timestamp:8300}]}),null);
});
test('future, stale and invalid telemetry is discarded',()=>{
 assert.equal(snapshot({speed:speedSample({source:'obd',kmh:0,timestamp:10001})},now,true).speed,null);
 assert.equal(snapshot({speed:speedSample({source:'obd',kmh:0,timestamp:6000})},now,true).speed,null);
 assert.equal(speedSample({source:'fake',kmh:0,timestamp:now}),null);
});
test('media actions reflect real capability, current identity and freshness',()=>{
 const m=mediaSample({id:'a',title:'track',playing:true,canPause:true,canNext:true},now);
 assert.equal(commandAllowed(m,{id:'a',action:'pause'},now),true);
 assert.equal(commandAllowed(m,{id:'a',action:'play'},now),false);
 assert.equal(commandAllowed(m,{id:'b',action:'pause'},now),false);
 assert.equal(commandAllowed(m,{id:'a',action:'next'},now+6001),false);
 assert.equal(commandAllowed(m,{id:'a',action:'seek'},now),false);
 assert.equal(snapshot({media:m},now+6001,false).media,null);
});
test('trip statistics respect existing privacy flags',()=>{
 assert.deepEqual(tripSample({phase:'running',statistics:false,distanceM:300,durationMs:1200},now),{phase:'running',at:now});
 assert.equal(tripSample({phase:'running',error:true},now),null);
 assert.equal(tripSample({phase:'running',statistics:true,distanceM:300,durationMs:1200},now).distanceM,300);
});
test('preview observes owner events and does not create driving sessions',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const native=read('src/native/android/DriveNativeDashboard.java'),plugin=read('src/native/android/DriveNativePreviewPlugin.java'),js=read('cockpit/drive-native-live.js'),media=read('cockpit/smart-media.js');
 assert.doesNotMatch(native+plugin,/watchPosition|requestLocationUpdates|startForegroundService|startService\(|new WebView|BluetoothAdapter|MediaSessionManager|startActivity\(/);
 assert.match(plugin,/handleOnPause\(\)\{closeDashboard/);
 assert.match(js,/tabloh-media-transport/);assert.match(js,/tabloh-obd-readings/);assert.match(js,/tabloh-trip-summary/);
 assert.match(media,/if\(drive&&root.TablohNativeWidgetMediaActive===true\)/);
 assert.match(native,/prefs\.edit\(\)\.putString\(key\(\),layout\.encode\(\)\)/);
});
