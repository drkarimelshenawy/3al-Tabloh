'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {compareSavedPair}=require('../diagnostics/smart-obd-reports.js'),profiles=require('../assets/obd-profile-store.js');
const before={id:'before-saved-01',at:Date.UTC(2026,11,11),transport:'wifi',storedDtc:['P0300','P0133'],pendingDtc:['P0101'],permanentDtc:null,readiness:{mil:true}};
const after={id:'after-saved-002',at:Date.UTC(2026,11,12),transport:'wifi',storedDtc:['P0300','P0420'],pendingDtc:[],permanentDtc:['P0A80'],readiness:{mil:false}};
test('compares any chronological saved pair by category and independently reports the warning light',()=>{
 const pair=compareSavedPair([after,before],before.id,after.id);
 assert.deepEqual(pair.modes.map(({key,added,notSeen,repeated})=>[key,added,notSeen,repeated]),[
  ['storedDtc',['P0420'],['P0133'],['P0300']],['pendingDtc',[],['P0101'],[]],['permanentDtc',null,null,null]
 ]);
 assert.equal(pair.priorMil,'on');assert.equal(pair.nextMil,'off');
});
test('partial, malformed, and missing responses cannot be treated as complete',()=>{
 const old={...before,dtcEvidence:{storedDtc:{partial:true}}};
 const newer={...after,pendingDtc:['bad'],readiness:{mil:false,partial:true}};
 const v=compareSavedPair([newer,old],old.id,newer.id);
 assert.equal(v.nextMil,'unverified');assert.equal(v.modes[0].added,null);assert.deepEqual(v.modes[0].notSeen,['P0133']);
 assert.equal(v.modes[1].notSeen,null);assert.equal(v.modes[1].nextComplete,false);
 const partial=compareSavedPair([{...after,dtcEvidence:{storedDtc:{partial:true}}},before],before.id,after.id);
 assert.deepEqual(partial.modes[0].added,['P0420']);assert.equal(partial.modes[0].notSeen,null);
});
test('rejects missing, same, reversed, ambiguous-time and cross-vehicle selections',()=>{
 assert.equal(compareSavedPair([before],before.id,after.id),null);
 assert.equal(compareSavedPair([before,after],before.id,before.id),null);
 assert.equal(compareSavedPair([before,after],after.id,before.id),null);
 assert.equal(compareSavedPair([before,{...after,at:before.at}],before.id,after.id),null);
 assert.equal(compareSavedPair([{...before,vehicleId:'one'},{...after,vehicleId:'two'}],before.id,after.id),null);
});
test('the saved history UI compares selected nonadjacent records with an explicit no-repair note',async()=>{
 const latest={...after,id:'latest-saved-03',at:after.at+86400000,storedDtc:['P0113']};
 const elements=[],handlers={};
 const node=tag=>{
  const n={tag,children:[],append(...e){this.children.push(...e)},replaceChildren(){this.children=[];this.textContent=''},setAttribute(){}};
  elements.push(n);return n
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../diagnostics/smart-obd-reports.js'),'utf8'),{
  document:{readyState:'complete',documentElement:{lang:'en'},getElementById:()=>node('main'),createElement:node},
  TablohActiveVehicle:{open:async()=>({close(){}}),list:async()=>({active:{id:'demo',name:'QA'}})},
  TablohObdProfiles:{...profiles,listInspections:async()=>[latest,after,before].map(profiles.normalizeInspection),listCoverage:async()=>[]},
  addEventListener:(type,fn)=>{handlers[type]=fn},setTimeout(){}
 });
 await new Promise(setImmediate);
 const select=elements.filter(x=>x.tag==='select'),button=elements.find(x=>x.tag==='button'&&x.textContent==='Compare inspections');
 assert.equal(select.length,2);assert.ok(button);
 select[0].value=before.id;button.onclick();
 assert.ok(elements.some(x=>x.textContent==='Reported in the later scan: P0113'));
 assert.ok(elements.some(x=>x.textContent==='A code not reported again is not proof of repair.'));
});
