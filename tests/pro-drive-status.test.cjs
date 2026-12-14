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
test('the full map stays available while the compact renderer follows the layout',()=>{
 const hybrid=fs.readFileSync('cockpit/hybrid-navigation.js','utf8');
 const layoutGuard=hybrid.match(/const compactLayoutAllowed=(.+);/);
 const slot=hybrid.match(/const slot=(compact&&liveCard[^\n]+);/);
 assert.ok(layoutGuard,'compact visibility is shared');
 assert.ok(slot,'the Compass slot is selected separately from the full-map slot');
 const chooseSlot=new Function('doc','compact','liveCard','panel','mapBox',
  'const compactLayoutAllowed='+layoutGuard[1]+'; return '+slot[1]);
 const mapBox={},compass={};
 const select=(dataset,compact=true,liveCard=true,open=false)=>
  chooseSlot({body:{dataset},querySelector:selector=>selector==='.precision-ui .nav-compass'?compass:null},
   compact,liveCard,{open},mapBox);
 assert.equal(select({}),compass);
 assert.equal(select({proMapVisible:'true'}),compass);
 assert.equal(select({proMapVisible:'false'}),null);
 assert.equal(select({proHomeLayout:'smart',proHomeMiniMap:'true'}),null);
 assert.equal(select({proHomeLayout:'minimal'}),null);
 assert.equal(select({},true,false),null);
 assert.equal(select({},true,true,true),null);
 assert.equal(select({proMapVisible:'false'},false,false,true),mapBox);
 assert.equal(select({proHomeLayout:'minimal'},false,false,true),mapBox);
 assert.match(hybrid,/else if\(nativeMap&&liveCard&&!panel\.open&&!doc\.hidden&&!standby&&compactLayoutAllowed\(\)\)nativeMap\.catchUpCompact/);
 assert.match(hybrid,/tabloh-pro-layout-changed',resizeMap/);
});
test('the separate cockpit mini-map honors both legacy Drive and Pro AutoHome visibility',()=>{
 const compact=fs.readFileSync('cockpit/cockpit-v4.js','utf8');
 const home=compact.match(/const hiddenByHomeLayout=(.+);/);
 const blocked=compact.match(/const blocked=(.+);/);
 assert.ok(home);
 assert.ok(blocked);
 const evaluate=new Function('doc','isDrive','fullMapVisible','vectorCardVisible','standbyVisible','compactSlotReplaced',
  'const hiddenByHomeLayout='+home[1]+'; const blocked='+blocked[1]+'; return blocked();');
 const isBlocked=(dataset,isDrive=false,full=false,vector=false,standby=false,replaced=false)=>
  evaluate({body:{dataset}},isDrive,full,vector,standby,()=>replaced);
 assert.equal(isBlocked({}),false);
 assert.equal(isBlocked({proHomeLayout:'smart',proHomeMiniMap:'true'}),false);
 assert.equal(isBlocked({proHomeLayout:'smart',proHomeMiniMap:'false'}),true);
 assert.equal(isBlocked({proHomeLayout:'minimal'}),true);
 assert.equal(isBlocked({proMapVisible:'false'},true),true);
 assert.equal(isBlocked({proMapVisible:'true'},true),false);
 assert.equal(isBlocked({},false,true),true);
 assert.equal(isBlocked({},false,false,true),true);
 assert.equal(isBlocked({},false,false,false,true),true);
 assert.equal(isBlocked({},false,false,false,false,true),true);
 assert.match(compact,/tabloh-pro-layout-changed',\(\)=>\{draw\(\);paintRoutePalette\(\)\}/);
});
