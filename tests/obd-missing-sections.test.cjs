'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const studio=require('../diagnostics/live-data-studio.js');
const centres=require('../diagnostics/parameter-centres.js');
const assistant=require('../diagnostics/diagnostic-assistant.js');
const sim=require('../diagnostics/obd-simulator.js');
const at=Date.UTC(2026,11,10,9);
const capture={startedAt:at,rows:[
 {at:at,pid:'05',value:80,unit:'°C'},{at:at+1000,pid:'05',value:90,unit:'°C'},{at:at+2000,pid:'05',value:100,unit:'°C'},
 {at:at,pid:'0C',value:900,unit:'rpm'},{at:at+1000,pid:'0C',value:1200,unit:'rpm'},{at:0,pid:'05',value:1,unit:'°C'}]};
test('the live studio reads a capture and never invents samples',()=>{
 assert.deepEqual(studio.series(capture,'05').map(point=>point.value),[80,90,100]);
 assert.deepEqual(studio.series(capture,'99'),[]);
 const view=studio.summarizeCapture(capture);
 assert.equal(view.samples,6);
 assert.equal(view.durationMs,2000);
 assert.deepEqual(view.pids.map(entry=>entry.pid),['05','0C']);
 assert.deepEqual(studio.stats(studio.series(capture,'05')),{count:3,min:80,max:100,avg:90});
 assert.equal(studio.stats([]),null);
 assert.equal(studio.chartPath([{at:at,value:1}]),'');
 assert.match(studio.chartPath(studio.series(capture,'05')),/^M[\d.]+ [\d.]+ L/);
 assert.equal(studio.summarizeCapture(null).samples,0);
});
test('the engine and fuel centres mark unread parameters instead of showing zero',()=>{
 const engine=centres.engineView({'05':90,'0C':1500},'en');
 assert.equal(engine.read,2);
 assert.ok(engine.missing.includes('Calculated load'));
 const row=engine.rows.find(entry=>entry.pid=='0B');
 assert.equal(row.value,null);
 assert.match(row.text,/Not read/);
 const fuel=centres.fuelView({'0D':100,'5E':8},'en');
 assert.equal(fuel.consumptionPer100,8);
 assert.equal(centres.fuelView({'0D':0,'5E':8},'en').consumptionPer100,null);
 assert.equal(centres.fuelView(null,'ar').read,0);
});
test('the transmission centre shows stored transmission codes and says live data is unavailable',()=>{
 const view=centres.transmissionView({storedDtc:['P0700','P0300'],pendingDtc:['P0741'],permanentDtc:[]},'en');
 assert.deepEqual(view.codes,['P0700','P0741']);
 assert.equal(view.live,false);
 assert.match(view.statement,/does not expose live transmission data/);
 assert.match(centres.transmissionView(null,'ar').empty,/مفيش/);
});
test('the assistant lists only steps the stored data supports',()=>{
 const none=assistant.steps({report:null},'en');
 assert.equal(none.steps.length,1);
 assert.equal(none.steps[0].id,'scan');
 const report={at,storedDtc:['P0300'],pendingDtc:[],permanentDtc:[],
  dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300']}]}},
  readiness:{mil:true,monitors:[{name:'Catalyst',complete:false},{name:'O2',complete:true}]}};
 const view=assistant.steps({report,voltage:11.1,causes:{P0300:['هواء دخيل','بوجيهات']}},'ar');
 const ids=view.steps.map(step=>step.id);
 assert.ok(ids.includes('rescan'));
 assert.ok(ids.includes('code:P0300'));
 assert.ok(ids.includes('monitors'));
 assert.ok(ids.includes('voltage'));
 const code=view.steps.find(step=>step.id==='code:P0300');
 assert.match(code.because,/هواء دخيل/);
 assert.match(view.limit,/ليست تشخيصًا/);
 assert.deepEqual(view.codes,['P0300']);
});
test('the assistant reports a clean scan without certifying vehicle health',()=>{
 const report={at,storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false,monitors:[{name:'Catalyst',complete:true}]}};
 const view=assistant.steps({report,voltage:12.4},'en');
 assert.equal(view.steps.length,1);
 assert.equal(view.steps[0].id,'clear');
 assert.match(view.steps[0].because,/no codes; this does not verify overall vehicle condition/);
});
test('the simulator is deterministic, bounded and clearly labelled',()=>{
 const one=sim.scenario({pids:['05','0C','99'],samples:4,stepMs:100,startAt:at,seed:42});
 const two=sim.scenario({pids:['05','0C','99'],samples:4,stepMs:100,startAt:at,seed:42});
 assert.deepEqual(one.rows,two.rows);
 assert.deepEqual(one.pids,['05','0C']);
 assert.equal(one.rows.length,8);
 assert.ok(one.rows.every(row=>row.simulated===true));
 for(const row of one.rows){
  const range=sim.RANGES[row.pid];
  assert.ok(row.value>=range[0]&&row.value<=range[1],row.pid+' out of range');
 }
 const big=sim.scenario({pids:['05'],samples:5000,startAt:at});
 assert.ok(big.rows.length<=600);
 assert.match(sim.banner('ar'),/محاكاة/);
 assert.match(sim.banner('en'),/Simulated data/);
 assert.equal(sim.valueFor('zz',()=>0.5),null);
});
