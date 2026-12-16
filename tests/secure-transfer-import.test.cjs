'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const transfer=require('../assets/encrypted-transfer.js');
const root=path.resolve(__dirname,'..');
const script=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
const STORES=['vehicles','odometerReadings','fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','settings'];
const source=name=>{const row=script.split('\n').find(s=>s.startsWith('async function '+name+'('));assert.ok(row,'missing '+name);return row+'\n'+name};
const backup=()=>({format:'3al-tabloh-backup',version:2,schemaVersion:6,stores:Object.fromEntries(STORES.map(k=>[k,[]]))});
const pass='secure-transfer-passphrase-123';

test('encrypted transfer can enter the existing backup import without creating a plaintext download',async()=>{
 const input=backup();input.stores.vehicles.push({id:'car1',make:'Toyota',model:'Corolla',currentOdometer:0});
 const file=await transfer.encrypt(input,pass);
 let seen=null,events=0,renders=0;
 const ctx={
  globalThis:{AlTablohEncryptedTransfer:transfer},prompt:()=>pass,currentLang:'en',
  T:(_,en)=>en,applyBackupObject:async data=>{seen=data;return true},
  toast:()=>{},telemetryEvent:()=>events++,activeVehicle:async()=>({id:'car1'}),
  render:()=>renders++,console:{error(){}}
 };
 const fn=vm.runInNewContext(source('importBackup'),ctx);
 const e={target:{files:[{size:Buffer.byteLength(file),text:async()=>file}],value:'some-file'}};
 await fn(e);
 assert.deepEqual(seen,input);
 assert.equal(events,1);assert.equal(renders,1);assert.equal(e.target.value,'');
 assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/encrypted-transfer\.js/);
 assert.doesNotMatch(fs.readFileSync(path.join(root,'transfer/transfer.js'),'utf8'),/downloadPlain/);
});

test('incorrect or cancelled passphrase refuses replacement',async()=>{
 const file=await transfer.encrypt(backup(),pass);
 for(const response of ['incorrect-password-12',null]){
  let writes=0,errors=0;
  const ctx={
   globalThis:{AlTablohEncryptedTransfer:transfer},prompt:()=>response,currentLang:'en',
   T:(_,en)=>en,applyBackupObject:async()=>{writes++;return true},
   toast:()=>errors++,telemetryEvent:()=>{throw Error('unexpected successful import')},
   console:{error(){}}
  };
  const fn=vm.runInNewContext(source('importBackup'),ctx);
  const e={target:{files:[{size:Buffer.byteLength(file),text:async()=>file}],value:'file'}};
  await fn(e);
  assert.equal(writes,0);
  assert.equal(e.target.value,'');
  assert.equal(errors,response===null?0:1);
 }
});

test('existing records require two separate approvals, including confirmation of a prior safety backup',async()=>{
 const existing=Object.fromEntries(STORES.map(k=>[k,[]]));
 existing.vehicles.push({id:'existing-car'});
 const clean=Object.fromEntries(STORES.map(k=>[k,[]]));
 clean.vehicles.push({id:'incoming-car'});
 let writes=0,questions=[];
 const ctx={
  TablohDriveSession:require('../assets/google-drive-session.js'),TablohCore:{validateBackup:()=>clean},STORES,VER:6,APP_VERSION:'0.9.10.1',
  dataServices:{snapshot:async()=>existing,restore:async()=>{writes++}},
  T:(_,en)=>en,currentLang:'en',getSetting:async()=>null,uiGoogleProfile:null,
  chatForget:async()=>{},confirm:message=>{questions.push(message);return questions.length===1}
 };
 const fn=vm.runInNewContext(source('applyBackupObject'),ctx);
 assert.equal(await fn(backup()),false);
 assert.equal(writes,0);
 assert.equal(questions.length,2);
 assert.match(questions[0],/Existing records: 1/);
 assert.match(questions[1],/password-encrypted backup/);
 questions=[];ctx.confirm=message=>{questions.push(message);return true};
 assert.equal(await fn(backup()),true);
 assert.equal(writes,1);
 assert.equal(questions.length,2);
});

test('manufacturer-specific evidence gate rejects unverified archive rows and allows fully specified synthetic examples',()=>{
 const gate=require('../diagnostics/manufacturer-evidence.js');
 assert.deepEqual(gate.approvedRecords([{code:'P1234',description:'unverified'}]),[]);
 const example={code:'P1234',manufacturer:'Example Motors',model:'Mock 3',ecu:'Engine',description:'Synthetic test',sourceTitle:'Synthetic evidence',sourceUrl:'https://example.org/test',license:'cc0',yearFrom:2022,yearTo:2024,verifiedAt:'2026-11-20',verified:true};
 assert.equal(gate.validate(example).approved,true);
 assert.equal(gate.validate({...example,verifiedAt:'invalid'}).approved,false);
});
