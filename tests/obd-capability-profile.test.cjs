const test=require('node:test'),assert=require('node:assert/strict');
const {capabilitySnapshot,scanDiagnostics}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/advanced-core.js');
const identity={vehicleId:'car-one',transport:'ble',connected:true,observedAt:123};
test('no mode support is inferred from a connected adapter',()=>{
 const profile=capabilitySnapshot(identity);
 assert.equal(profile.adapter,'ELM327-compatible');assert.equal(profile.transport,'ble');assert.equal(profile.protocol,null);
 assert.deepEqual(Object.values(profile.states),[...Array(9).fill('unknown'),'disabled']);
});
test('advertised and observed PIDs are proven differently; disconnected resets evidence',()=>{
 const evidence={...identity,advertised:['0D','0D','junk','0C'],observed:['05'],pidDiscoveryComplete:false};
 const profile=capabilitySnapshot(evidence);
 assert.deepEqual(profile.supportedPids,['0C','0D']);assert.deepEqual(profile.observedPids,['05']);
 assert.equal(profile.pidDiscoveryComplete,false);assert.equal(profile.states.mode01,'supported');
 const disconnected=capabilitySnapshot({...evidence,connected:false});
 assert.equal(disconnected.vehicleId,null);assert.equal(disconnected.observedAt,null);assert.deepEqual(disconnected.supportedPids,[]);assert.deepEqual(disconnected.observedPids,[]);
 assert.equal(disconnected.states.mode01,'unknown');
});
test('inspection sends only previously gated read commands and never treats silence as unsupported',async()=>{
 const calls=[];
 const canned={'0101':'41 01 81 07 00 00','03':'43 00 00','0A':'4A 01 33','020500':'42 05 00 7B'};
 const report=await scanDiagnostics(async command=>{calls.push(command);return canned[command]||'NO DATA';},decoder,['05']);
 assert.deepEqual(calls,['0101','03','07','0A','020200','020500','020C00','020D00']);
 const {states,mil,storedDtcCount}=capabilitySnapshot({...identity,report});
 assert.equal(mil,true);assert.equal(storedDtcCount,0);
 assert.equal(states.readiness,'supported');assert.equal(states.storedCodes,'supported');assert.equal(states.pendingCodes,'unknown');
 assert.equal(states.permanentCodes,'supported');assert.equal(states.freezeFrame,'supported');assert.equal(states.clearCodes,'disabled');
 assert.deepEqual(report.storedDtc,[]);assert.deepEqual(report.permanentDtc,['P0133']);
});

test('read-only additional probes accept only a valid headerless map and do not probe VIN by default',()=>{
 const mode06=decoder.modeSupport('0600\r46 00 80 00 00 01','mode06');
 const mode09=decoder.modeSupport('49 00 40 00 00 00','mode09');
 assert.deepEqual(mode06,{ids:['01'],hasNextPage:true});
 assert.deepEqual(mode09,{ids:['02'],hasNextPage:false});
 assert.equal(decoder.modeSupport('49 00 40 00 00','mode09'),null);
 assert.equal(decoder.modeSupport('49 02 40 00 00 00','mode09'),null);
 assert.equal(decoder.modeSupport('NO DATA','mode06'),null);
 assert.equal(decoder.modeSupport('45 00 80 00 00 00','mode05'),null);
 const {states}=capabilitySnapshot({...identity,extraModes:{mode06,mode09}});
 assert.equal(states.mode06,'supported');assert.equal(states.mode09,'supported');assert.equal(states.mode05,'unknown');
 const zero=decoder.modeSupport('46 00 00 00 00 00','mode06');
 assert.equal(capabilitySnapshot({...identity,extraModes:{mode06:zero}}).states.mode06,'unknown');
});

test('VIN requires one complete unambiguous documented 014 single-ECU response',()=>{
 const response='0902>014\r0: 49 02 01 31 44 34\r1: 47 50 30 30 52 35 35\r2: 42 31 32 33 34 35 36\r>';
 assert.equal(decoder.readVin(response),'1D4GP00R55B123456');
 for(const bad of [response.replace('014','013'),response.replace('2:','3:'),response+response,
  response.replace('31 44 34','49 44 34'),response.replace('35 36','35'),response.replace('014\r',''),
  response.replace('49 02 01','49 02 02'),'NO DATA','49 02 01 00 00 00 31'])
  assert.equal(decoder.readVin(bad),null);
});

test('read-only scan carries incomplete and controller evidence through all three DTC reads',async()=>{
 const raw={'03':'7E8 04 43 01 03 00\r7E9 04 43 01 04','07':'7E8 02 47 00\r7E9 04 47 01 03','0A':'NO DATA'};
 const commands=[];
 const report=await scanDiagnostics(async command=>{commands.push(command);return raw[command]||'NO DATA'},decoder,[]);
 assert.deepEqual(commands,['0101','03','07','0A','020200','020500','020C00','020D00']);
 assert.deepEqual(report.storedDtc,['P0300']);
 assert.deepEqual(report.dtcEvidence.storedDtc.controllers,[{source:'7E8',codes:['P0300']}]);
 assert.equal(report.dtcEvidence.storedDtc.partial,true);
 assert.equal(report.pendingDtc,null);
 assert.deepEqual(report.dtcEvidence.pendingDtc,{codes:null,controllers:[],partial:true});
 assert.equal(report.permanentDtc,null);
 assert.equal(report.dtcEvidence.permanentDtc,undefined);
});
