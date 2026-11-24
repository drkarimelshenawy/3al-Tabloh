'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const sourceCore=fs.existsSync(path.join(root,'assets/core-services.js'))?read('assets/core-services.js'):read('core-services-for-tests.js');
const context={atob,btoa,TextEncoder,TextDecoder};context.globalThis=context;
vm.runInNewContext(sourceCore,context);
const model=require('../transfer/transfer-model.js');
const sample=()=>({format:'3al-tabloh-backup',version:2,schemaVersion:6,stores:Object.fromEntries(model.STORES.map(n=>[n,[]]))});

test('strict backup inspection uses the existing validator and preserves counts',()=>{
 const b=sample();b.stores.vehicles=[{id:'car1',make:'Hyundai',model:'Elantra',currentOdometer:0}];
 b.stores.settings=[{id:'tripJournal:car1',value:{version:1,revision:0,entries:[]}}];
 const result=model.inspect(b,context.TablohCore);
 assert.equal(result.vehicleCount,1);assert.equal(result.records,1);assert.equal(result.counts.settings,1);assert.equal(result.schemaVersion,6);
 assert.ok(Object.isFrozen(result));
});
test('transfer inspection fails closed for incomplete, foreign and unsafe backups',()=>{
 const broken=sample();delete broken.stores.documents;
 assert.throws(()=>model.inspect(broken,context.TablohCore),/missing-store-documents/);
 const tooNew=sample();tooNew.schemaVersion=7;assert.throws(()=>model.inspect(tooNew,context.TablohCore),/newer-schema/);
 const orphan=sample();orphan.stores.fuelEntries=[{id:'fuel1',vehicleId:'unknown'}];assert.throws(()=>model.inspect(orphan,context.TablohCore),/orphan|invalid/);
 assert.throws(()=>model.inspect(sample(),null),/validation-unavailable/);
});
test('secure transfer view never performs storage writes, sends requests or auto-restores',()=>{
 const page=read('transfer/index.html'),code=read('transfer/transfer.js'),css=read('transfer/transfer.css');
 assert.match(page,/Content-Security-Policy/);assert.match(page,/script-src 'self'/);
 assert.match(page,/encrypted-transfer\.js/);assert.match(page,/transfer-model\.js/);
 assert.doesNotMatch(page,/id="ack"|id="downloadPlain"/);assert.match(page,/استورد نفس ملف النقل المشفّر/);
 assert.doesNotMatch(code,/indexedDB|localStorage|sessionStorage|navigator\.bluetooth|navigator\.geolocation|\bfetch\s*\(|XMLHttpRequest|WebSocket/);
 assert.doesNotMatch(code,/\.innerHTML\s*=/);
 assert.match(code,/model\.inspect\(raw,core\)/);assert.match(code,/model\.inspect\(payload,core\)/);
 assert.doesNotMatch(code,/downloadPlain|decrypted=null/);
 assert.match(css,/@media\(max-width:690px\)/);
});
test('preview is wired from backup settings into build and offline shell',()=>{
 const settings=read('src/app/06-install-and-settings.part');
 const build=read('scripts/build-pages.cjs');const sw=read('sw.js');
 assert.match(settings,/href="#\/module\/transfer"/);assert.match(build,/'transfer'/);
 for(const p of ['transfer/index.html','transfer/transfer.js','transfer/transfer.css','transfer/transfer-model.js'])assert.ok(sw.includes(p),p);
 assert.match(sw,/isTransfer=/);assert.match(read('index.html'),/assets\/encrypted-transfer\.js/);
});