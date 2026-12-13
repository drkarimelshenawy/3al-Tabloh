'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {adaptivePreferences,adaptiveTheme,adaptiveSafe}=require('../cockpit/cockpit-theme-picker.js');
const {preferences,economyActive}=require('../cockpit/autohome-standby.js');
test('adaptive day/night is opt-in, supports system and midnight-spanning schedules',()=>{
 assert.equal(adaptivePreferences().source,'manual');
 assert.deepEqual(adaptivePreferences({source:'schedule',day:9,night:9}),{source:'schedule',day:6,night:18});
 assert.equal(adaptiveTheme('drive',{source:'manual'},{hour:22}),null);
 assert.equal(adaptiveTheme('drive',{source:'schedule'},{hour:6}),'day-sport');
 assert.equal(adaptiveTheme('drive',{source:'schedule'},{hour:18}),'night-gt');
 assert.equal(adaptiveTheme('autohome',{source:'schedule',day:22,night:6},{hour:0}),'studio');
 assert.equal(adaptiveTheme('autohome',{source:'system'},{dark:true}),'lounge');
 assert.equal(adaptiveTheme('drive',{source:'system'},{}),null);
});
test('adaptive changes require a fresh stationary observation and inactive safety mode',()=>{
 const s={source:'gps',kmh:0,timestamp:10000};
 assert.equal(adaptiveSafe(s,12000,false,false),true);
 assert.equal(adaptiveSafe(s,15001,false,false),false);
 assert.equal(adaptiveSafe(s,9999,false,false),false);
 assert.equal(adaptiveSafe({...s,kmh:30},12000,false,false),false);
 assert.equal(adaptiveSafe({...s,source:'unknown'},12000,false,false),false);
 assert.equal(adaptiveSafe(s,12000,true,false),false);
 assert.equal(adaptiveSafe(s,12000,false,true),false);
});
test('standby economy is off by default and low battery must be real and not charging',()=>{
 assert.equal(preferences().economy,'off');
 assert.equal(preferences({economy:'invalid'}).economy,'off');
 assert.equal(economyActive('manual',null),true);
 assert.equal(economyActive('low-battery',{level:.15,charging:false}),true);
 assert.equal(economyActive('low-battery',{level:.16,charging:false}),false);
 assert.equal(economyActive('low-battery',{level:.1,charging:true}),false);
 assert.equal(economyActive('low-battery',null),false);
 assert.equal(economyActive('low-battery',{level:-1,charging:false}),false);
 assert.equal(economyActive('off',{level:.1,charging:false}),false);
});
test('production uses original theme owner and only reduces standby clock updates',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const appearance=read('cockpit/cockpit-theme-picker.js'),standby=read('cockpit/autohome-standby.js');
 assert.ok(appearance.includes("temporaryTheme||prefs?.theme"));
 assert.ok(appearance.includes("source:'manual'});temporaryTheme=null"));
 assert.ok(standby.includes("highRate=shown.theme==='sport-analog'&&!saving"));
 assert.ok(standby.includes("removeEventListener?.('chargingchange',batteryChanged)"));
 assert.ok(standby.includes("step=highRate?1000:60000"));
});
