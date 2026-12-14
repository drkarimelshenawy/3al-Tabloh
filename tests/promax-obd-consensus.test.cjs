'use strict';
const test=require('node:test'),a=require('node:assert/strict'),core=require('../diagnostics/obd-pid-core.js');
test('conflicting controllers or repeated replies cannot become a live reading',()=>{
 for(const replies of [
  ['7E8 04 41 0C 1F 40','7E9 04 41 0C 20 00'],
  ['18DAF110 04 41 0C 1F 40','18DAF111 04 41 0C 20 00'],
  ['41 0C 1F 40','41 0C 20 00'],
  ['41 0C 1F 40','7E9 04 41 0C 20 00']
 ]){a.equal(core.decode('0C',replies.join('\r')),null);a.equal(core.decode('0C',replies.reverse().join('\r')),null)}
});
test('matching repeated measurements preserve genuine zero and calibrated readings',()=>{
 const zero=core.decode('0D','01 0D\r7E8 03 41 0D 00\r7E9 03 41 0D 00 00 00 00 00\r>');
 a.equal(zero.value,0);a.equal(zero.unit,'km/h');
 a.deepEqual(core.decode('0C','41 0C 1F 40\r7E8 04 41 0C 1F 40'),core.decode('0C','41 0C 1F 40'));
 a.equal(core.decode('5E','41 5E 00 90\r41 5E 00 90').value,7.2);
});
test('incomplete matching replies fail closed in either order',()=>{
 for(const bad of ['41 0C 1F','41 0C 1F 4','7E9 04 41 0C 1F','7E9 03 41 0C 1F 40','7E9 04 41 0C 1F 4','7E9 08 41 0C 1F 40']){
  a.equal(core.decode('0C','41 0C 1F 40\r'+bad),null);
  a.equal(core.decode('0C',bad+'\r41 0C 1F 40'),null);
 }
});
test('unrelated services, other PIDs and adapter echo do not create false conflicts',()=>{
 a.equal(core.decode('0D','01 0D\r42 0D 11\r41 05 50\rNO DATA\r41 0D 64').value,100);
 a.equal(core.decode('0D','41 05 50\rNO DATA'),null);
 a.equal(core.decode('0D','41 0D 00').value,0);
 a.throws(()=>core.command('FF'),/unsupported/);
});

test('29-bit CAN frames with valid padding retain the existing calibration',()=>{
 for(const raw of ['18 DA F1 10 03 41 0D 5A 00 00 00 00','18DAF11003410D5A','7E8 03 41 0D 5A','18DAF11003410D5A\r7E8 03 41 0D 5A'])a.equal(core.decode('0D',raw)?.value,90);
 a.equal(core.decode('0D','18DAF11003410D5A\r18DAF11103410D5B'),null);
 a.equal(core.decode('0D','18DAF11003410D\r7E8 03 41 0D 5A'),null);
});
