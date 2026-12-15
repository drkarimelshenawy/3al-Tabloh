'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readingState,EXTRA}=require('../cockpit/obd-transports.js'),core=require('../diagnostics/obd-pid-core.js');

test('optional SAE Mode 01 measurements retain standard physical units',()=>{
 const cases=[
  ['04','410480',50.2,'%'],['06','410680',0,'%'],['07','410700',-100,'%'],
  ['08','4108C0',50,'%'],['09','410940',-50,'%'],['0A','410A64',300,'kPa'],
  ['0B','41 0B 65',101,'kPa'],['0E','410E9A',13,'°'],['10','41 10 01 2C',3,'g/s'],['14','411480FF',.64,'V'],
  ['1F','41 1F 01 2C',300,'s'],['33','41 33 65',101,'kPa'],['45','41 45 80',50.2,'%'],['46','41 46 4A',34,'°C'],['49','41 49 FF',100,'%'],['5C','41 5C 87',95,'°C'],
  ['5E','41 5E 00 75',5.85,'L/h']
 ];
 assert.deepEqual([...EXTRA].sort(),cases.map(c=>c[0]));
 for(const [pid,raw,value,unit] of cases){
  assert.equal(core.command(pid),'01'+pid);
  assert.equal(core.decode(pid,raw).value,value);
  assert.equal(core.decode(pid,raw).unit,unit);
  assert.equal(core.decode(pid,'NO DATA'),null);
 }
 assert.equal(core.decode('5E','41 5E 00'),null);
 assert.equal(core.decode('5E','41 11 41 5E 00 75'),null);
 assert.equal(core.decode('0D','01 0D\n41 0D 00>')?.value,0);
 assert.throws(()=>core.command('FF'),/unsupported/);
});

test('stale, unsupported and unavailable samples never look like live zero',()=>{
 const now=10000,sample={reading:{value:0},timestamp:now-5000};
 assert.equal(readingState(sample,true,true,now),'live');
 assert.equal(readingState(sample,true,true,now+1),'stale');
 assert.equal(readingState(sample,false,true,now),'unsupported');
 assert.equal(readingState(sample,null,false,now),'disconnected');
 assert.equal(readingState(undefined,null,true,now),'waiting');
 assert.equal(readingState({timestamp:now,reading:null},null,true,now),'missing');
 assert.equal(readingState({...sample,timestamp:now+1},null,true,now),'stale');
});

test('inspection snapshots retain missing vs empty data and exclude raw, adapter and unrelated data',()=>{
 const {normalizeInspection,compareInspections}=require('../assets/obd-profile-store.js');
 const sample={id:'fixture-0000001',at:1000,transport:'wifi',storedDtc:null,pendingDtc:[],permanentDtc:['P0300','P0300','junk'],raw:'VIN data',host:'192.0.2.10',
   freezeFrame:{'05':{unit:'°C',value:83},'0D':{unit:'fake',value:500},'02':{dtc:['P0101']}}};
 const n=normalizeInspection(sample);
 assert.equal(n.storedDtc,null);assert.deepEqual(n.pendingDtc,[]);assert.deepEqual(n.permanentDtc,['P0300']);
 assert.equal(n.raw,undefined);assert.equal(n.host,undefined);assert.equal(n.freezeFrame['0D'],undefined);
 assert.deepEqual(n.freezeFrame['05'],{unit:'°C',value:83});assert.equal(compareInspections(n,{storedDtc:[]}),null);
 assert.deepEqual(compareInspections({storedDtc:['P0300']},{storedDtc:['P0133']}),{added:['P0300'],notSeen:['P0133']});
 assert.equal(normalizeInspection({id:'fixture-0000002',at:1000,transport:'wifi',supportedPids:['0C']}),null);
});
