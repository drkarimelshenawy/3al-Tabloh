'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const {routeView}=require('../cockpit/pro-drive-status.js');
const ar=(ar,_en)=>ar,en=(_ar,en)=>en;
test('only real active navigation becomes a compact cue and a full mixed-language street label is retained',()=>{
 assert.equal(routeView(null,en),null);
 assert.equal(routeView({phase:'preview',tripLabel:'42 min'},en),null);
 const input={phase:'guidance',instruction:'انعطف يسارًا على طريق أبو المطامير، دمنهور ثم شارع Long English Road',
  turnLabel:'لف شمال',distanceLabel:'٦٨٥ م',tripLabel:'٣٥٫٧ كم · ٤٤ دقيقة',turnKey:'valid:2',turnDirection:'left'};
 assert.deepEqual(routeView(input,ar),{phase:'guidance',instruction:input.instruction,icon:'left',
  distance:input.distanceLabel,trip:input.tripLabel,announceKey:'valid:2'});
});
test('waiting and rerouting clear ETA and turn; arrived has no guessed location',()=>{
 assert.deepEqual(routeView({phase:'waiting',turnDirection:'right',distanceLabel:'30 m',tripLabel:'2 min'},en),
  {phase:'waiting',instruction:'Waiting for a fresh location fix',icon:'',distance:'',trip:'',announceKey:'waiting'});
 assert.equal(routeView({phase:'rerouting'},ar).instruction,'جارٍ إعادة التوجيه');
 assert.equal(routeView({phase:'arrived'},ar).instruction,'وصلت إلى الوجهة');
});
test('the full map keeps its guard; layout visibility only suspends compact map rendering',()=>{
 const hybrid=fs.readFileSync('cockpit/hybrid-navigation.js','utf8'),compact=fs.readFileSync('cockpit/cockpit-v4.js','utf8');
 assert.match(hybrid,/compact&&liveCard&&!panel\.open&&doc\.body\.dataset\.proMapVisible!==/);
 assert.match(hybrid,/compact\?null:mapBox/);
 assert.match(hybrid,/tabloh-pro-layout-changed',resizeMap/);
 assert.match(compact,/isDrive&&doc\.body\.dataset\.proMapVisible==='false'/);
 assert.match(compact,/tabloh-pro-layout-changed',draw/);
});
