'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const decoder=require('../diagnostics/advanced-core.js');
const {probeExtendedModes,capabilitySnapshot}=require('../cockpit/obd-transports.js');
const fixture={'0100':'41 00 80 00 00 00','ATDPN':'A6','0600':'46 00 80 00 00 01','0620':'46 20 80 00 00 00','0900':'49 00 40 00 00 00'};
function transport(overrides={}){
 const calls=[],responses={...fixture,...overrides};
 return {calls,read:async cmd=>{calls.push(cmd);return responses[cmd]??'NO DATA'}};
}
test('protocol parser accepts exact reported standard IDs and rejects ambiguity',()=>{
 for(const raw of ['A6','ATDPN\rA6>','6'])assert.deepEqual(decoder.adapterProtocol(raw),{id:'6',name:'ISO 15765-4 CAN 11 bit 500 kbit/s',can:true});
 assert.equal(decoder.adapterProtocol('A3').can,false);
 for(const raw of ['A0','A6\rA7','NO DATA','AA','6 OK',''])assert.equal(decoder.adapterProtocol(raw),null);
});
test('CAN probe follows advertised pages and never queries a monitor result automatically',async()=>{
 const f=transport(),e=await probeExtendedModes(f.read,decoder);
 assert.deepEqual(f.calls,['0100','ATDPN','0600','0620','0900']);
 assert.deepEqual(e.mode06,{ids:['01','21'],pages:['00','20'],hasNextPage:false,partial:false});
 assert.equal(capabilitySnapshot({vehicleId:'car',transport:'wifi',connected:true,protocol:e.protocol.name,extraModes:e}).protocol,e.protocol.name);
});
test('non-CAN, no basic response, and ambiguous protocol never query Mode 06',async()=>{
 for(const [overrides,calls] of [[{ATDPN:'A3'},['0100','ATDPN','0900']],[{ATDPN:'A6\rA7'},['0100','ATDPN','0900']],[{'0100':'NO DATA'},['0100','0900']]]){
  const f=transport(overrides),e=await probeExtendedModes(f.read,decoder);
  assert.deepEqual(f.calls,calls);assert.equal(e.mode06,null);
 }
});
test('missing continuation preserves verified first page, not complete coverage',async()=>{
 const f=transport({'0620':'NO DATA'}),e=await probeExtendedModes(f.read,decoder);
 assert.deepEqual(e.mode06,{ids:['01'],pages:['00'],hasNextPage:true,partial:true});
 assert.deepEqual(f.calls,['0100','ATDPN','0600','0620','0900']);
});
test('probe cancellation issues no additional requests',async()=>{
 let active=true;const calls=[];
 await assert.rejects(()=>probeExtendedModes(async cmd=>{calls.push(cmd);active=false;return fixture[cmd]},decoder,()=>active),/probe-cancelled/);
 assert.deepEqual(calls,['0100']);
});
test('Mode 06 result parser keeps raw words and rejects incomplete or wrong MID records',()=>{
 const good='00A\r0: 46 21 80 24 00 64\r1: 00 00 00 C8';
 const record={mid:'21',tid:'80',uasid:'24',rawValue:'0064',rawMin:'0000',rawMax:'00C8',source:null};
 assert.deepEqual(decoder.mode06Tests(good,'21'),{tests:[record],partial:false});
 assert.deepEqual(decoder.mode06Tests(good+'\r46 21 80 24 00','21'),{tests:[record],partial:true});
 assert.equal(decoder.mode06Tests('00A\r0: 46 21 80 24 00 64','21'),null);
 assert.equal(decoder.mode06Tests(good,'22'),null);
 assert.equal(decoder.mode06Tests('46 21 80 24 00 64 00 00 00 C8 22 81 24 00 64 00 00 00 C8','21'),null);
 assert.equal(decoder.mode06Tests('46 20 80 00 00 00','20'),null);
});
test('native bridge source keeps clearing disabled and only expands exact read queries',()=>{
 const fs=require('node:fs');
 for(const name of ['Wifi','Serial','Ble']){
  const source=fs.readFileSync(require.resolve('../src/native/android/TablohObd'+name+'Plugin.java'),'utf8');
  assert.match(source,/if\("04"\.equals\(command\)\)return false/);
  assert.ok(source.includes('command.matches("(?:01|06)[0-9A-F]{2}")'));
  assert.ok(source.includes('Arrays.asList("ATDPN",'));
 }
});
