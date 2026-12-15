'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const health=require('../diagnostics/vehicle-health.js');
const report={id:'insp-000001',at:Date.UTC(2026,11,10,9),storedDtc:[],pendingDtc:[],permanentDtc:[],
 readiness:{mil:false,monitors:[{name:'Catalyst',supported:true,complete:true},{name:'O2',supported:true,complete:false},{name:'EVAP',supported:true,complete:true}]}};
test('the gauge arc follows the readiness the adapter reported',()=>{
 const gauge=health.readinessGauge(report);
 assert.equal(gauge.total,3);
 assert.equal(gauge.complete,2);
 assert.ok(Math.abs(gauge.fraction-2/3)<1e-9);
 const arc=health.gaugeArc(gauge.fraction);
 assert.ok(arc.d.startsWith('M'));
 assert.equal(arc.fraction,2/3);
 assert.equal(health.gaugeArc(-1).fraction,0);
 assert.equal(health.gaugeArc(5).fraction,1);
 assert.equal(health.gaugeArc(NaN).fraction,0);
});
test('readiness that was never read is not turned into a score',()=>{
 const empty=health.readinessGauge(null);
 assert.equal(empty.fraction,null);
 assert.equal(empty.total,0);
 assert.equal(health.verdict(empty,health.tyreDiagram(null,null,'ar'),null,'ar').state,'no-scan');
 assert.equal(health.verdict(empty,health.tyreDiagram(null,null,'ar'),{storedDtc:[],readiness:null},'en').state,'unknown');
});
test('a tire with no reading says so and is never assumed',()=>{
 const diagram=health.tyreDiagram(null,{kpa:230,at:1},'en');
 assert.equal(diagram.measured,0);
 assert.ok(diagram.rows.every(row=>row.status==='no-reading'));
 assert.equal(diagram.rows[0].kpa,null);
 assert.match(diagram.headline,/No tire pressure readings/);
});
test('a reading without a recorded sticker refuses the comparison instead of using a default',()=>{
 const row=health.tyreRow('fl',{kpa:240},null,'en');
 assert.equal(row.status,'no-sticker');
 assert.match(row.detail,/No sticker pressure recorded/);
 const diagram=health.tyreDiagram({fl:{kpa:240}},null,'en');
 assert.equal(diagram.stickerMissing,true);
 assert.equal(health.verdict(health.readinessGauge(report),diagram,report,'en').state,'partial');
});
test('the comparison uses the sticker with a real tolerance',()=>{
 const sticker=health.stickerValue({kpa:230,at:1});
 assert.equal(sticker.kpa,230);
 assert.equal(health.tyreRow('fl',{kpa:235},sticker,'ar').status,'ok');
 assert.equal(health.tyreRow('fl',{kpa:200},sticker,'ar').status,'low');
 assert.equal(health.tyreRow('fl',{kpa:280},sticker,'ar').status,'high');
 const low=health.tyreRow('fl',{kpa:200},sticker,'ar');
 assert.equal(low.delta,-30);
 assert.match(low.detail,/-30 kPa/);
});
test('a sticker pressure outside the plausible range is refused',()=>{
 assert.equal(health.stickerValue({kpa:50}),null);
 assert.equal(health.stickerValue({kpa:900}),null);
 assert.equal(health.stickerValue({kpa:'abc'}),null);
 assert.equal(health.stickerValue(null),null);
 assert.equal(health.stickerValue({kpa:250}).source,'user');
});
test('the verdict follows the data it has',()=>{
 const tyres=health.tyreDiagram(null,health.stickerValue({kpa:230}),'en');
 const clean={...report,readiness:{mil:false,monitors:[{complete:true},{complete:true}]}};
 assert.equal(health.verdict(health.readinessGauge(clean),tyres,clean,'en').state,'ok');
 assert.equal(health.verdict(health.readinessGauge(report),tyres,report,'en').state,'follow');
 const codes=health.verdict(health.readinessGauge(report),tyres,{storedDtc:['P0300']},'en');
 assert.equal(codes.state,'attention');
 assert.match(codes.text,/Codes observed/);
});
test('partial readiness never fills the gauge or returns a healthy verdict',()=>{
 const partial={...report,storedDtc:null,readiness:{mil:false,partial:true,monitors:[{complete:true}]}};
 const tyres=health.tyreDiagram(null,null,'en');
 const gauge=health.readinessGauge(partial);
 assert.equal(gauge.fraction,null);
 assert.equal(gauge.label.en,'Readiness response incomplete');
 assert.equal(health.verdict(gauge,tyres,partial,'en').state,'partial');
});
test('a missing stored-code read or unverified MIL cannot be interpreted as healthy',()=>{
 const clean={...report,readiness:{mil:false,monitors:[{complete:true}]}};
 const tyres=health.tyreDiagram(null,null,'en');
 const check=value=>health.verdict(health.readinessGauge(value),tyres,value,'en');
 assert.equal(check(clean).state,'ok');
 assert.equal(check({...clean,storedDtc:null}).state,'partial');
 assert.equal(check({...clean,dtcEvidence:{storedDtc:{partial:true}}}).state,'partial');
 assert.equal(check({...clean,readiness:{...clean.readiness,mil:null}}).state,'partial');
 const on=check({...clean,readiness:{...clean.readiness,mil:true}});
 assert.equal(on.state,'attention');
 assert.match(on.text,/Malfunction indicator/);
});

test('pending faults and incomplete permanent coverage remain distinct from a clean scan',()=>{
 const clean={...report,readiness:{mil:false,monitors:[{complete:true}]}};
 const check=r=>health.verdict(health.readinessGauge(r),health.tyreDiagram(null,null,'en'),r,'en').state;
 assert.equal(check({...clean,pendingDtc:['P0300']}),'attention');
 assert.equal(check({...clean,permanentDtc:null}),'partial');
 assert.equal(check({...clean,dtcEvidence:{permanentDtc:{partial:true}}}),'partial');
});
