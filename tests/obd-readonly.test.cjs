'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=require('../obd/obd-core.js'),tr=require('../obd/obd-transports.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('whitelist forbids clear codes, active tests, arbitrary AT, ECU programming and injection',()=>{
 for(const x of ['04','14','08','2F','22F190','ATSH7E0','ATPP00','ATMA','010C\r04','03\n04'])assert.throws(()=>core.assertCommand(x),/not-allowed/);
 for(const x of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0','ATI','0100','010C','010D','03','07','0A'])assert.equal(core.assertCommand(x),x);
});
test('PID responses decode common real-world ASCII ELM framing without guessing',()=>{
 assert.equal(core.parsePid('010C\rSEARCHING...\r7E8 04 41 0C 1A F8\r>','0C'),1726);
 assert.equal(core.parsePid('41 0D 28\r>','0D'),40);
 assert.equal(core.parsePid('41057B\r>','05'),83);
 assert.equal(core.parsePid('410F50\r>','0F'),40);
 assert.equal(core.parsePid('410480\r>','04'),50.2);
 assert.equal(core.parsePid('NO DATA\r>','0C'),null);
 assert.throws(()=>core.parsePid('41 0C 1A\r>','0C'),/incomplete/);
 assert.throws(()=>core.parsePid('CAN ERROR\r>','0C'),/ecu-unavailable/);
 assert.throws(()=>core.parsePid('410C1AF8','43'),/not-allowed/);
});
test('DTC parser distinguishes confirmed empty, unavailable and real fault codes',()=>{
 assert.deepEqual(core.parseDtc('4301330000\r>','03').codes,['P0133']);
 assert.deepEqual(core.parseDtc('47 01 33 00 00\r>','07').codes,['P0133']);
 assert.deepEqual(core.parseDtc('4A C1 23\r>','0A').codes,['U0123']);
 assert.deepEqual(core.parseDtc('43 00 00\r>','03').codes,[]);
 assert.equal(core.parseDtc('NO DATA\r>','03').status,'unsupported-or-no-data');
 assert.throws(()=>core.parseDtc('43 01\r>','03'),/incomplete/);
 assert.throws(()=>core.parseDtc('430000','04'),/not-allowed/);
});
test('prompt channel accumulates serial/BLE fragments and fails closed on unsafe commands',async()=>{
 const written=[];let bus=null,closed=0;
 const link={write:async data=>{written.push(new TextDecoder().decode(data));queueMicrotask(()=>{bus.receive('41 0');bus.receive('C 1A F8\r');bus.receive('>')})},close:async()=>{closed++}};
 bus=new tr.PromptChannel(link);
 const reply=await bus.query('010C',500);
 assert.equal(core.parsePid(reply,'0C'),1726);
 assert.deepEqual(written,['010C\r']);
 await assert.rejects(bus.query('04'),/not-allowed/);
 assert.deepEqual(written,['010C\r']);
 await bus.disconnect();assert.equal(closed,1);
 await assert.rejects(bus.query('010C'),/disconnected/);
});
test('BLE profiles are explicit and network/ECU writing is not present in published page',()=>{
 assert.ok(tr.BLE_PROFILES.length>=4);
 const page=read('obd/index.html'),js=read('obd/obd.js'),transport=read('obd/obd-transports.js'),sw=read('sw.js'),build=read('scripts/build-pages.cjs');
 assert.match(page,/Content-Security-Policy/);assert.match(page,/id="readCodes"/);
 assert.match(js,/core\.parseDtc/);assert.match(js,/core\.parsePid/);
 assert.doesNotMatch(js,/\.innerHTML\s*=|fetch\(|localStorage|indexedDB|geolocation/);
 assert.doesNotMatch(transport,/WebSocket|fetch\(|XMLHttpRequest/);
 for(const item of ['obd/index.html','obd/obd.css','obd/obd-core.js','obd/obd-transports.js','obd/obd.js'])assert.ok(sw.includes(item),item);
 assert.match(build,/'obd'/);
});

test('CAN mode03 count and ELM segmented replies are decoded with protocol evidence',()=>{
 assert.equal(core.parseProtocol('ATDPN\rA6\r>'),true);
 assert.equal(core.parseProtocol('ATDPN\rA3\r>'),false);
 assert.equal(core.parseProtocol('ATDPN\rA0\r>'),null);
 assert.deepEqual(core.parseDtc('43 02 04 20 01 33\r>','03',true).codes,['P0420','P0133']);
 assert.deepEqual(core.parseDtc('43 00\r>','03',true).codes,[]);
 assert.deepEqual(core.parseDtc('47 01 01 33\r>','07',true).codes,['P0133']);
 assert.deepEqual(core.parseDtc('00A\r0: 43 04 04 20 01 33\r1: 03 00 C1 00\r>','03',true).codes,['P0420','P0133','P0300','U0100']);
 assert.throws(()=>core.parseDtc('00A\r0: 43 04 04 20 01 33\r2: 03 00 C1 00\r>','03',true),/frame-sequence/);
 assert.throws(()=>core.parseDtc('43 02 04 20\r>','03',true),/incomplete/);
 assert.throws(()=>core.parseDtc('43\r>','03',true),/incomplete/);
 assert.throws(()=>core.parseDtc('430204200133\r43010133\r>','03',true),/multiple-ecu/);
});

test('Mode 01 extended standard PID values and strict allowlist prevent writes',()=>{
 const cases=[
  ['01','41 01 83 FF FF 00', {milOn:true,reportedDtcCount:3,readinessBytes:[255,255,0]}],
  ['0B','41 0B 65',101],
  ['11','41 11 80',50.2],
  ['06','41 06 90',12.5],
  ['07','41 07 70',-12.5],
  ['0E','41 0E 80',0],
  ['10','41 10 12 34',46.6],
  ['2F','41 2F CC',80],
  ['42','41 42 30 39',12.35],
  ['20','41 20 80 00 00 01',[128,0,0,1]]
 ];
 for(const [pid,response,expected] of cases)assert.deepEqual(core.parsePid(response+'\r>',pid),expected);
 assert.equal(core.parsePid('NO DATA\r>','42'),null);
 for(const command of ['0101','010B','0106','0107','010E','0110','0111','0120','012F','0140','0142'])
  assert.equal(core.assertCommand(command),command);
 for(const command of ['04','14','2100','2F0100','ATSH7E0','ATCRA7E8','22F190','0902'])
  assert.throws(()=>core.assertCommand(command),/not-allowed/);
});
test('PID discovery bitmasks select supported sensors without guessing unsupported ones',()=>{
 const mask=core.parsePid('410080000001\r>','00');
 assert.deepEqual(mask,[128,0,0,1]);
 assert.equal(core.supportsPid(mask,0,'01'),true);
 assert.equal(core.supportsPid(mask,0,'20'),true);
 assert.equal(core.supportsPid(mask,0,'0C'),false);
 assert.equal(core.supportsPid([128,0,0,1],32,'21'),true);
 assert.equal(core.supportsPid([128,0,0,1],32,'40'),true);
 assert.throws(()=>core.supportsPid([256,0,0,0],0,'01'),/mask-invalid/);
 assert.throws(()=>core.supportsPid([128,0,0,1],12,'01'),/base-invalid/);
});

test('Web Serial baud selection is explicit and can only use vetted speeds',()=>{
 const transport=read('obd/obd-transports.js'),html=read('obd/index.html'),ui=read('obd/obd.js');
 assert.match(transport,/async function serialLink\(baud=38400\)/);
 assert.match(transport,/port\.open\(\{baudRate:baud\}\)/);
 assert.match(transport,/obd-invalid-baud-rate/);
 assert.match(html,/id="webBaud"/);
 assert.match(ui,/baud:Number\(\$\('webBaud'\)\.value\)/);
});

test('DTC encoding fuzz uses only valid P/B/C/U formats without misidentifying codes',()=>{
 const virtual=require('../obd/obd-virtual.js');
 const core=require('../obd/obd-core.js');
 for(const prefix of ['P','C','B','U']){
  for(let second=0;second<4;second++){
   for(let i=0;i<256;i+=11){
    const code=prefix+second+('00'+i.toString(16).toUpperCase()).slice(-3);
    const bytes=virtual.encodeCode(code);
    const raw='43 01 '+bytes.map(x=>x.toString(16).padStart(2,'0')).join(' ')+'\r>';
    if(code==='P0000'){
     assert.throws(()=>core.parseDtc(raw,'03',true),/obd-response-incomplete/);
     continue;
    }
    assert.deepEqual(core.parseDtc(raw,'03',true).codes,[code]);
   }
  }
 }
});
