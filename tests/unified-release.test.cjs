'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parity}=require('../scripts/release-manifest.cjs');
test('all shared web/native files match outside explicit platform adapters',{skip:!fs.existsSync('dist-android/index.html')},()=>{
 const result=parity('dist','dist-android');
 assert.ok(result.shared.length>100);
 for(const file of ['assets/app.js','assets/app.css','assets/data-services.js','assets/appcore-pair.mjs'])assert.ok(result.shared.some(x=>x.path===file),file);
});

test('parity rejects modified, missing and extra non-platform files',()=>{
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tabloh-parity-'));
 const w=path.join(tmp,'web'),n=path.join(tmp,'native');
 const put=(dir,file,body)=>{const p=path.join(dir,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body)};
 try{
  for(const f of ['index.html',...['transfer','egypt-market','cockpit','diagnostics','roadside','trips','install','privacy','terms'].map(x=>x+'/index.html')]){put(w,f,'web');put(n,f,'native')}
  for(const f of ['sw.js','manifest.webmanifest','assets/pwa.js','version.json'])put(w,f,'web');
  for(const f of ['assets/native-platform.js','assets/native-platform.css'])put(n,f,'native');
  put(w,'assets/shared.js','same');put(n,'assets/shared.js','same');
  assert.equal(parity(w,n).shared.length,1);
  put(n,'assets/shared.js','changed');assert.throws(()=>parity(w,n),/Shared bundle mismatch/);
  fs.rmSync(path.join(n,'assets/shared.js'));assert.throws(()=>parity(w,n),/Missing Android asset/);
  put(n,'assets/shared.js','same');put(n,'assets/unexpected.js','extra');assert.throws(()=>parity(w,n),/Unexpected Android asset/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
