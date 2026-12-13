'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSpeedWarning}=require('../cockpit/speed-source.js');
const sample=(at,kmh=110,source='gps')=>({source,kmh,timestamp:at});
test('personal warning requires three distinct fresh samples and sustained excess',()=>{
 const w=createSpeedWarning(),t=100000;
 assert.equal(w.observe(sample(t),100,t).state,'checking');
 assert.equal(w.observe(sample(t),100,t+4000).active,false);
 assert.equal(w.observe(sample(t+2000),100,t+2000).active,false);
 assert.equal(w.observe(sample(t+4000),100,t+4000).active,true);
 assert.equal(w.observe(sample(t+4000),100,t+4000).active,true);
});
test('hysteresis avoids repeated warning at threshold; fresh sustained recovery clears it',()=>{
 const w=createSpeedWarning(),t=100000;
 for(const delta of [0,1500,3000])w.observe(sample(t+delta),100,t+delta);
 assert.equal(w.observe(sample(t+4000,99),100,t+4000).active,true);
 assert.equal(w.observe(sample(t+5000,97),100,t+5000).active,true);
 assert.equal(w.observe(sample(t+5000,97),100,t+7000).active,true);
 assert.equal(w.observe(sample(t+7000,97),100,t+7000).active,false);
});
test('source, threshold, gaps and invalid readings reset evidence without fake zero',()=>{
 const w=createSpeedWarning(),t=100000;
 w.observe(sample(t),100,t);w.observe(sample(t+2000),100,t+2000);
 assert.equal(w.observe(sample(t+4000,110,'obd'),100,t+4000).state,'checking');
 assert.equal(w.observe(sample(t+5000,110,'obd'),95,t+5000).active,false);
 assert.equal(w.observe(sample(t+11000,110,'obd'),95,t+11000).active,false);
 assert.equal(w.observe(sample(t+11000,110,'obd'),95,t+16001).state,'unavailable');
 assert.equal(w.observe(sample(t+16002),95,t+16001).state,'unavailable');
 assert.equal(w.observe(null,95,t+16002).state,'unavailable');
 assert.equal(w.observe(sample(t),null,t).state,'disabled');
 assert.equal(w.observe(sample(t),161,t).state,'disabled');
});
test('production integration uses existing selected speed and opt-in local preferences',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const s=fs.readFileSync(path.join(__dirname,'../cockpit/speed-source.js'),'utf8');
 assert.ok(s.includes('warningPrefs={enabled:false,threshold:100}'));
 assert.ok(s.includes('Personal threshold km/h'));
 assert.ok(s.includes('not the legal road limit'));
 assert.ok(s.includes('warning.observe(allowed?selectedSample:null'));
 assert.ok(s.includes("timestamp:readings[current.source].timestamp"));
 assert.ok(s.includes('warning.reset();warningDisplay.hidden=true'));
});

test('automatic source fallback is immediate; return to OBD requires sustained fresh samples',()=>{
 const {createArbitrator}=require('../cockpit/speed-source.js'),a=createArbitrator(),t=100000;
 const gps={kmh:25,timestamp:t};
 const choose=(at,obd)=>a.select('auto',{gps,obd},at);
 assert.equal(choose(t,null).source,'gps');
 const first={kmh:30,timestamp:t+1000};
 assert.equal(choose(t+1000,first).source,'gps');
 assert.equal(choose(t+3000,first).source,'gps');
 assert.equal(choose(t+3000,{kmh:30,timestamp:t+3000}).source,'gps');
 assert.equal(choose(t+4000,{kmh:30,timestamp:t+4000}).source,'obd');
 assert.equal(choose(t+10000,{kmh:30,timestamp:t+4000}).source,'gps');
 assert.equal(a.select('obd',{gps},t+10000),null);
 a.reset();assert.equal(a.select('auto',{gps,obd:first},t+1000).source,'obd');
});
