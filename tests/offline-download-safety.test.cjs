'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('optional road downloads and Range requests bypass the app shell cache',()=>{
 const handlers={};const self={location:{origin:'https://localhost',href:'https://localhost/sw.js'},addEventListener:(name,fn)=>handlers[name]=fn};
 const context=vm.createContext({self,URL});
 context.importScripts=filename=>{assert.equal(filename,'./assets/appcore-web-update.js');vm.runInContext(fs.readFileSync(filename,'utf8'),context);self.TablohWebUpdatePolicy=context.TablohWebUpdatePolicy;};
 vm.runInContext(fs.readFileSync('sw.js','utf8'),context);
 assert.equal(typeof self.TablohWebUpdatePolicy.canActivate,'function');
 for(const path of ['/assets/offline-regions/cairo-centre-qa.roads','/assets/offline-regions.json']){
  let intercepted=false;handlers.fetch({request:{method:'GET',url:'https://localhost'+path},respondWith(){intercepted=true}});assert.equal(intercepted,false);
 }
});
test('region manifests cannot redirect downloads to another origin or arbitrary local endpoint',()=>{
 const core=require('../assets/offline-region-download.js');const row={id:'test',name:'Test',bytes:1,sha256:'a'.repeat(64),url:'/assets/offline-regions/test.roads'};
 assert.equal(core.metadata(row,'https://localhost').url,'https://localhost/assets/offline-regions/test.roads');
 for(const url of ['https://other.test/assets/offline-regions/test.roads','/admin/secrets.json','/assets/offline-regions/../../admin/secrets.json'])assert.throws(()=>core.metadata({...row,url},'https://localhost'),/origin-not-allowed/);
});
