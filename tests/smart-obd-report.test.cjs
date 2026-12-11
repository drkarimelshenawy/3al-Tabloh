'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const p=require('../assets/obd-profile-store.js'),r=require('../diagnostics/smart-obd-reports.js'),alerts=require('../cockpit/smart-obd-alerts.js'),cipher=require('../assets/encrypted-transfer.js');
const sample={id:'qa-report-0001',at:Date.UTC(2026,11,4),transport:'wifi',storedDtc:['P0300'],pendingDtc:null,permanentDtc:[],freezeFrame:{'05':{value:96,unit:'°C'}},readiness:{mil:true,dtcCount:1,monitors:[{name:'Misfire',supported:true,complete:true}]}};
test('inspection guidance distinguishes unknown response, no stored code, and actual findings',()=>{
 const report=p.normalizeInspection(sample);
 assert.deepEqual(r.assess(report,[{storedDtc:['P0300']}]),{phase:'inspect',known:['P0300'],repeated:['P0300'],incomplete:0,answered:2});
 assert.equal(r.assess({storedDtc:null}).phase,'insufficient');
 assert.equal(r.assess({storedDtc:[]}).phase,'noStored');
 assert.equal(r.assess({storedDtc:[],pendingDtc:['P0420']}).phase,'follow');
 assert.match(r.reportSections(report,'QA',true).map(x=>x.text).join(' '),/للمحرك والانبعاثات/);
 assert.match(r.reportSections(report,'QA',false).map(x=>x.text).join(' '),/No verified response/);
});
test('maintenance plan is a dated follow-up only with a stable inspection link',()=>{
 let plan=r.makePlan('car-1',p.normalizeInspection(sample),'2026-12-06',true);
 assert.equal(plan.status,'planned');assert.equal(plan.total,0);assert.equal(plan.sourceRef,sample.id);
 assert.equal(plan.id,r.makePlan('car-1',sample,'2026-12-08',false).id);
 assert.throws(()=>r.makePlan('car-1',sample,'2026-02-30',true));
 assert.throws(()=>r.makePlan('car-1',{...sample,readiness:null,storedDtc:[]},'2026-12-06',false));
});
test('encrypted report round trip is vehicle-scoped and merges without replacing local records',async()=>{
 const backup=p.inspectionsBackup('car-1',[sample]),password='sufficient QA passphrase';
 const encrypted=await cipher.encrypt(backup,password);assert.doesNotMatch(encrypted,/P0300|car-1/);
 const recovered=await cipher.decrypt(encrypted,password);assert.equal(p.verifyInspectionBackup(recovered,'car-1')[0].id,sample.id);
 assert.throws(()=>p.verifyInspectionBackup(recovered,'car-2'));
 await assert.rejects(()=>cipher.decrypt(encrypted,'incorrect passphrase'));
 const newest={...sample,id:'qa-report-0002',at:sample.at+100};
 const merged=p.mergeInspections([sample],[newest,{...sample,storedDtc:['P0420']}]);
 assert.deepEqual(merged.map(x=>x.id),[newest.id,sample.id]);assert.deepEqual(merged[1].storedDtc,['P0300']);
});
test('coverage validation excludes identity and cannot enable a Mode 04 action',()=>{
 const value=p.normalizeCoverage({transport:'classic',at:42,protocol:'ISO 15765-4 CAN',mac:'12:34:56',vin:'private-id',states:{clearCodes:'supported',mode01:'supported',mode09:'fake'},observedPids:['0D','0D','bad']});
 assert.equal(value.states.mode01,'supported');assert.equal(value.states.mode09,'unknown');assert.equal(value.states.clearCodes,'disabled');
 assert.deepEqual(value.observedPids,['0D']);assert.ok(!('mac' in value)&&!('vin' in value));
});
test('PDF contains bounded valid cross-references without external images',async()=>{
 const img=Uint8Array.of(255,216,255,217),pdf=r.pdfFromPages([img,img]),text=Buffer.from(await pdf.arrayBuffer()).toString('latin1');
 assert.equal(pdf.type,'application/pdf');assert.match(text,/^%PDF-1\.4/);assert.match(text,/\/Count 2/);
 const start=Number(/startxref\n(\d+)/.exec(text)[1]);assert.equal(text.slice(start,start+4),'xref');
 for(const [i,v] of [...text.matchAll(/^(\d{10}) 00000 n /gm)].entries())assert.ok(text.slice(Number(v[1])).startsWith(i+1+' 0 obj'));
 assert.throws(()=>r.pdfFromPages([new Uint8Array(4)]));
});
test('driving notifications use actual transitions without assuming fault severity',()=>{
 const v={connected:true,vehicleId:'car-1',storedDtcCount:0,mil:false};
 assert.equal(alerts.nextNotice(v,{...v,mil:true},true),'mil');
 assert.equal(alerts.nextNotice({...v,mil:true},{...v,mil:true},true),null);
 assert.equal(alerts.nextNotice(v,{...v,storedDtcCount:2},true),'new-codes');
 assert.equal(alerts.nextNotice(v,{connected:false},true),'disconnect');
 assert.equal(alerts.nextNotice(v,{connected:false},false),null);
 assert.equal(alerts.nextNotice(v,{...v,vehicleId:'car-2',mil:true},true),null);
});
test('optional fuel trims, fuel pressure, ignition advance and oxygen reading use independent units',()=>{
 const {decode}=require('../diagnostics/obd-pid-core.js');
 for(const [pid,data,expected,unit] of [['06','80',0,'%'],['07','00',-100,'%'],['08','C0',50,'%'],['09','40',-50,'%'],['0A','64',300,'kPa'],['0E','9A',13,'°'],['14','80 FF',.64,'V']]){
  const r=decode(pid,'41 '+pid+' '+data);assert.equal(r.value,expected);assert.equal(r.unit,unit);
  assert.equal(decode(pid,'NO DATA'),null);
 }
 assert.equal(decode('14','41 14 80'),null);
});
test('capability profiles identify an adapter locally without storing its raw endpoint',async()=>{
 const m=new Map();globalThis.localStorage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 try{
  const a=await p.adapterFingerprint('wifi',{host:'192.168.0.10',port:35000});
  assert.match(a,/^[a-f0-9]{64}$/);assert.equal(a,await p.adapterFingerprint('wifi',{host:'192.168.0.10',port:35000}));
  assert.notEqual(a,await p.adapterFingerprint('wifi',{host:'192.168.0.10',port:35001}));
  assert.ok(!JSON.stringify([...m]).includes('192.168.0.10'));
 }finally{delete globalThis.localStorage}
});
test('Android reports and encrypted backups use private Cache and only report a chooser outcome',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const writes=[],shares=[],deletes=[],timers=[];
 const filesystem={readdir:async()=>({files:[]}),writeFile:async opts=>{writes.push(opts);return {uri:'file:///private/cache/'+opts.path}},stat:async()=>({size:123}),deleteFile:async opts=>deletes.push(opts)};
 const share={canShare:async()=>({value:true}),share:async opts=>shares.push(opts)};
 const window={location:{hash:'#/home'},Capacitor:{Plugins:{Filesystem:filesystem,Share:share,App:{addListener:()=>Promise.resolve()}}}};
 const document={querySelector:()=>null,documentElement:{lang:'en'}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/native/native-platform.js'),'utf8'),{window,document,console,setTimeout:(fn,ms)=>{timers.push({fn,ms});return 1}});
 const p=window.TablohPlatform;
 const pdf=Buffer.from('%PDF-1.4\nlocal fixture').toString('base64');
 const backup=JSON.stringify({format:'3al-tabloh-encrypted-transfer',cipher:'AES-256-GCM',ciphertext:'dGVzdA=='});
 assert.equal((await p.shareObdFile(pdf,'3al-tabloh-obd-report-2026-12-04.pdf')).chooserShown,true);
 assert.equal((await p.shareObdFile(backup,'3al-tabloh-obd-backup-2026-12-04.altobd')).chooserShown,true);
 assert.equal(writes.length,2);assert.equal(writes[0].directory,'CACHE');assert.equal(writes[0].encoding,undefined);assert.equal(writes[1].encoding,'utf8');
 assert.equal(shares.length,2);assert.ok(timers.some(x=>x.ms===900000));assert.equal(deletes.length,0);
 await assert.rejects(()=>p.shareObdFile(pdf,'../report.pdf'));
 await assert.rejects(()=>p.shareObdFile('bad-pdf','3al-tabloh-obd-report-2026-12-04.pdf'));
 await assert.rejects(()=>p.shareObdFile('{}','3al-tabloh-obd-backup-2026-12-04.altobd'));
 assert.equal(writes.length,2);
 window.Capacitor.Plugins.Share={...share,share:async()=>{throw Error('chooser denied')}};
 await assert.rejects(()=>p.shareObdFile(pdf,'3al-tabloh-obd-report-2026-12-04.pdf'),/chooser denied/);
 assert.equal(deletes.length,1);
});

test('report history and bilingual PDF retain partial-scan evidence and only confirmed addresses',()=>{
 const report=p.normalizeInspection({...sample,dtcEvidence:{
  storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300','P0442']},{source:null,codes:['P0300']},{source:'invalid-address',codes:['P0300']}]},
  pendingDtc:{partial:true,controllers:[]}
 }});
 assert.deepEqual(report.dtcEvidence.storedDtc,{partial:true,controllers:[{source:'7E8',codes:['P0300']},{source:null,codes:['P0300']}]});
 assert.equal(report.pendingDtc,null);
 const en=r.reportSections(report,'Test',false).map(x=>x.text).join(' ');
 const ar=r.reportSections(report,'Test',true).map(x=>x.text).join(' ');
 assert.match(en,/Scan incomplete.*ECU address 7E8: P0300.*Source not identified: P0300/);
 assert.match(ar,/الفحص غير مكتمل.*عنوان وحدة التحكم 7E8: P0300/);
 assert.doesNotMatch(en,/P0442|invalid-address/);
 assert.equal(p.compareInspections(report,{storedDtc:['P0442']}).notSeen,null);
 assert.equal(p.compareInspections({storedDtc:['P0442']},report).added,null);
 const payload=p.inspectionsBackup('car-1',[report,{...sample,id:'qa-report-older',at:sample.at-1000}]);
 assert.deepEqual(p.verifyInspectionBackup(payload,'car-1')[0].dtcEvidence,report.dtcEvidence);
});
test('partial response alone can be preserved, and never reads as an empty clean scan',()=>{
 const partial=p.normalizeInspection({...sample,storedDtc:[],pendingDtc:null,permanentDtc:null,freezeFrame:{},readiness:null,
  dtcEvidence:{storedDtc:{partial:true,controllers:[]}}});
 assert.equal(partial.storedDtc,null);
 assert.equal(r.assess(partial).phase,'insufficient');
 assert.equal(p.compareInspections(partial,{storedDtc:['P0300']}),null);
 assert.doesNotMatch(r.reportSections(partial,'Test',false).map(x=>x.text).join(' '),/No stored codes reported/);
});
