'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readingState,EXTRA}=require('../cockpit/obd-transports.js'),core=require('../diagnostics/obd-pid-core.js');

test('optional SAE Mode 01 measurements retain standard physical units',()=>{
 const cases=[
  ['04','410480',50.2,'%'],['0B','41 0B 65',101,'kPa'],['10','41 10 01 2C',3,'g/s'],
  ['1F','41 1F 01 2C',300,'s'],['46','41 46 4A',34,'°C'],['5C','41 5C 87',95,'°C'],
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
