'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {scanTransition}=require('../cockpit/smart-obd-alerts.js');
const source=fs.readFileSync(require.resolve('../cockpit/smart-obd-alerts.js'),'utf8');
const scan=(codes,extra={})=>({vehicleId:'qa-car',storedDtc:codes,storedPartial:false,mil:false,...extra});
test('compares code identity, not count; first or unchanged scan is not a change',()=>{
 const first=scanTransition(null,scan(['P0133','P0300']));
 assert.equal(first.notice,null);
 assert.equal(scanTransition(first.baseline,scan(['P0300','P0133','P0133'])).notice,null);
 assert.equal(scanTransition(first.baseline,scan(['P0300'])).notice,null);
 assert.equal(scanTransition(first.baseline,scan(['P0300','P0420'])).notice,'new-codes');
});
test('partial, unverified and malformed scans cannot set or replace a baseline',()=>{
 const known=scanTransition(null,scan(['P0133','P0300']));
 for(const uncertain of [scan(['P0133'],{storedPartial:true}),scan(['P0133'],{storedPartial:undefined}),scan(null),scan(['P0133','bad']),scan(Array(2)),scan(Array(1000).fill('P0133'))]){
  assert.equal(scanTransition(null,uncertain).baseline.codes,null);
  const result=scanTransition(known.baseline,uncertain);
  assert.equal(result.notice,null);
  assert.deepEqual(result.baseline.codes,['P0133','P0300']);
  assert.equal(scanTransition(result.baseline,scan(['P0133','P0300'])).notice,null);
 }
});
test('confirmed MIL survives missing evidence without duplicate notices or cross-vehicle comparisons',()=>{
 const first=scanTransition(null,scan(['P0133'],{mil:true,storedPartial:true}));
 assert.equal(first.notice,'mil');
 const unknown=scanTransition(first.baseline,scan(null,{mil:null}));
 assert.equal(unknown.baseline.mil,true);
 assert.equal(scanTransition(unknown.baseline,scan(null,{mil:true})).notice,null);
 const off=scanTransition(unknown.baseline,scan(['P0133'],{mil:false}));
 assert.equal(scanTransition(off.baseline,scan(['P0133'],{mil:true})).notice,'mil');
 assert.equal(scanTransition(off.baseline,scan(['P0300'],{vehicleId:'another-car'})).notice,null);
});
function fixture(){
 const docEvents={},events={},timers=new Map(),mailbox={setAttribute(){}};
 const register=target=>(name,fn)=>{target[name]=fn};
 const document={body:{dataset:{drivingSafety:'active'}},documentElement:{lang:'en'},hidden:false,
  createElement:()=>mailbox,querySelector:()=>({append(){}}),addEventListener:register(docEvents)};
 let seq=0;
 vm.runInNewContext(source,{document,addEventListener:register(events),setTimeout(fn){timers.set(++seq,fn);return seq},clearTimeout(id){timers.delete(id)}});
 docEvents['tabloh-cockpit-ready']();
 return {document,mailbox,cap:detail=>events['tabloh-obd-capabilities']({detail}),scan:detail=>events['tabloh-obd-scan-complete']({detail}),
  flush(){for(const [id,fn] of [...timers])if(timers.delete(id))fn()}};
}
test('presenter ignores capabilities counts, partial evidence and scans from other cars',()=>{
 const f=fixture();
 f.cap({vehicleId:'qa-car',connected:true,storedDtcCount:0,mil:false});
 f.cap({vehicleId:'qa-car',connected:true,storedDtcCount:40,mil:true});
 f.scan(scan(['P0133'],{vehicleId:'other-car',mil:true}));
 f.scan(scan(['P0133']));
 f.scan(scan(['P0133','P0300'],{storedPartial:true}));
 assert.equal(f.mailbox.hidden,true);
 f.scan(scan(['P0300']));
 assert.equal(f.mailbox.hidden,false);
 assert.match(f.mailbox.textContent,/not seen in previous scan/);
 assert.doesNotMatch(f.mailbox.textContent,/P0300|qa-car/);
});
test('reconnection resets the baseline and cancels the pending disconnect notice',()=>{
 const f=fixture();
 f.cap({vehicleId:'qa-car',connected:true});f.scan(scan(['P0133']));
 f.cap({vehicleId:null,connected:false});f.cap({vehicleId:'qa-car',connected:true});
 f.flush();f.scan(scan(['P0300']));
 assert.equal(f.mailbox.hidden,true);
 f.cap({vehicleId:null,connected:false});f.document.body.dataset.drivingSafety='inactive';f.flush();
 assert.equal(f.mailbox.hidden,true);
});
