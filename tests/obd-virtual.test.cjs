'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),core=require('../obd/obd-core.js'),virtual=require('../obd/obd-virtual.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('all virtual profiles run the real command parser with zero device access',async()=>{
 for(const name of Object.keys(virtual.scenarios)){
  const link=virtual.connect(name);
  for(const command of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0','ATI','0100']){
   const raw=await link.query(command);
   assert.match(raw,/>$/);
  }
  const can=core.parseProtocol(await link.query('ATDPN'));
  assert.equal(can,name!=='legacy');
  const mask=core.parsePid(await link.query('0100'),'00');
  assert.equal(core.supportsPid(mask,0,'0C'),true);
  assert.equal(core.supportsPid(mask,0,'20'),true);
  assert.equal(core.supportsPid(core.parsePid(await link.query('0120'),'20'),32,'40'),true);
  assert.equal(core.supportsPid(core.parsePid(await link.query('0140'),'40'),64,'42'),true);
  const status=core.parsePid(await link.query('0101'),'01');
  assert.equal(status.milOn,virtual.scenarios[name].mil);
  assert.equal(status.reportedDtcCount,virtual.scenarios[name].dtc);
  if(name==='noData')assert.equal(core.parsePid(await link.query('010C'),'0C'),null);
  else assert.equal(core.parsePid(await link.query('010C'),'0C'),1726);
  if(name==='malformed'){
   const dtcRaw=await link.query('03');
   assert.throws(()=>core.parseDtc(dtcRaw,'03',can),/frame-sequence|response-incomplete/);
  }
  else {
   const dtc=core.parseDtc(await link.query('03'),'03',can);
   assert.deepEqual(dtc.codes,virtual.scenarios[name].codes);
   const pending=core.parseDtc(await link.query('07'),'07',can);
   assert.deepEqual(pending.codes,virtual.scenarios[name].pending);
   const permanent=core.parseDtc(await link.query('0A'),'0A',can);
   assert.deepEqual(permanent.codes,virtual.scenarios[name].permanent);
  }
  await link.close();
  await assert.rejects(link.query('010C'),/disconnected/);
 }
});
test('virtual adapter cannot clear faults or send arbitrary AT/CAN commands',async()=>{
 const v=virtual.connect('faults'),before=v.requests.length;
 for(const cmd of ['04','14','ATSH7E0','22F190','0902','03\r04']){
  await assert.rejects(v.query(cmd),/not-allowed/);
 }
 assert.equal(v.requests.length,before);
 assert.throws(()=>virtual.connect('not-supported'),/scenario-unknown/);
});
test('virtual transcript supports read-only dashboards but never impersonates real ECU',async()=>{
 const v=virtual.connect('faults');
 assert.match(v.label,/SIMULATED/);
 assert.match(await v.query('ATI'),/SIMULATED/);
 const actual=Object.fromEntries(await Promise.all(core.LIVE.map(async item=>[item.key,core.parsePid(await v.query(item.command),item.pid)])));
 assert.equal(actual.rpm,1726);assert.equal(actual.speed,40);
 assert.equal(actual.coolant,80);assert.equal(actual.map,101);
 assert.equal(actual.maf,46.6);assert.equal(actual.moduleVoltage,12.35);
 assert.deepEqual(v.requests,['ATI',...core.LIVE.map(item=>item.command)]);
});
test('demo never touches navigator.bluetooth, network, native bridge, storage or user location',()=>{
 const src=read('obd/obd-virtual.js');
 for(const forbidden of [/fetch\s*\(/,/XMLHttpRequest/,/WebSocket/,/navigator\./,/localStorage/,/indexedDB/,/geolocation/,/document\./])
  assert.doesNotMatch(src,forbidden);
 const sandbox={};sandbox.globalThis=sandbox;
 vm.runInNewContext(read('obd/obd-core.js'),sandbox);
 vm.runInNewContext(src,sandbox);
 assert.ok(sandbox.AlTablohOBDVirtual);
});

test('virtual scenario UI is explicitly labelled as simulated and offline cached',()=>{
 const html=read('obd/index.html'),ui=read('obd/obd.js'),sw=read('sw.js'),pkg=require('../package.json');
 assert.match(html,/id="demoScenario"/);assert.match(html,/id="demoBanner"[^>]*hidden/);
 assert.match(ui,/virtual\.connect\(options\?\.scenario\)/);
 assert.match(ui,/connection\?\.type!=='demo'/);
 assert.match(ui,/core\.supportsPid/);assert.match(ui,/pidSupport\.has\(item\.pid\)/);
 assert.match(html,/id="readReadiness"/);
 assert.match(sw,/obd\/obd-virtual\.js\?v=1/);assert.match(sw,/3al-tabloh-v0\.9\.10\.1-r10/);
 assert.match(pkg.scripts.check,/obd-virtual\.js/);
});
