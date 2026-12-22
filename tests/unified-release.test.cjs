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
  for(const f of ['index.html','trips/parking.html',...['transfer','egypt-market','content','cockpit','diagnostics','roadside','trips','install','privacy','terms','design-studio'].map(x=>x+'/index.html')]){put(w,f,'web');put(n,f,'native')}
  for(const f of ['sw.js','manifest.webmanifest','assets/pwa.js','version.json'])put(w,f,'web');
  for(const file of ['native-platform.js','native-platform.css','native-update-notice.js'])
   put(n,'assets/'+file,fs.readFileSync(path.join(__dirname,'..','src','native',file)));
  const src=path.join(__dirname,'..','src','native');
  const compact=path.join(src,'garage-preview-data');
  const vanilla=path.join(__dirname,'..','assets','garaj','previews');
  fs.cpSync(compact,path.join(n,'assets/garaj/preview-data'),{recursive:true});
  fs.cpSync(vanilla,path.join(w,'assets/garaj/previews'),{recursive:true});
  put(n,'assets/garaj/compact-preview.js',fs.readFileSync(path.join(src,'garage-preview.js')));
  const nativeColor='assets/garaj/preview-data/sedan-b3121a.webp';
  const byteFixture=fs.readFileSync(path.join(n,nativeColor));
  put(n,nativeColor,'changed');assert.throws(()=>parity(w,n),/Android adapter does not match source/);
  put(n,nativeColor,byteFixture);
  put(w,'assets/shared.js','same');put(n,'assets/shared.js','same');
  put(w,'design-studio/core.js','same studio code');put(n,'design-studio/core.js','same studio code');
  assert.equal(parity(w,n).shared.length,2);
  const navigation='cockpit/hybrid-navigation.js';
  const original=Buffer.from('/* '+('fixture '.repeat(10000))+' */\nfunction navigation(){return 1;}');
  const expected=require('../scripts/native-navigation-compaction.cjs').compactNavigation(original);
  put(w,navigation,original);put(n,navigation,expected);
  assert.equal(parity(w,n).shared.length,2);
  put(n,navigation,Buffer.concat([expected,Buffer.from('changed')]));
  assert.throws(()=>parity(w,n),/Shared bundle mismatch cockpit\/hybrid-navigation\.js/);
  fs.rmSync(path.join(w,navigation));fs.rmSync(path.join(n,navigation));

  // Hosted metadata stays outside the APK and must match the tracked source.
  const boundary='offline-data/egypt-governorate-boundaries.json';
  const mapManifest='offline-data/eg-alx-map-20261215/manifest.json';
  for(const file of [boundary,mapManifest])put(w,file,fs.readFileSync(path.join(__dirname,'..',file)));
  assert.equal(parity(w,n).shared.length,2);
  put(w,boundary,'modified');assert.throws(()=>parity(w,n),/boundary metadata does not match source/);
  put(w,boundary,fs.readFileSync(path.join(__dirname,'..',boundary)));
  put(n,boundary,'unexpected');assert.throws(()=>parity(w,n),/Hosted trip download included in Android/);
  fs.rmSync(path.join(n,'offline-data'),{recursive:true});
  const extra='offline-data/eg-alx-map-20261215/unlisted.pmtiles';
  put(w,extra,'unexpected');assert.throws(()=>parity(w,n),/Unexpected file beside hosted map metadata/);
  fs.rmSync(path.join(w,'offline-data'),{recursive:true});
  const invalidDownload='offline-data/unlisted-region/map.pmtiles';
  put(w,invalidDownload,'unexpected');
  assert.throws(()=>parity(w,n),/Hosted trip manifest does not match source/);
  fs.rmSync(path.join(w,'offline-data'),{recursive:true});
  const icon='assets/icon-maskable-512.png';
  put(w,icon,'web maskable');
  put(w,'manifest.webmanifest',JSON.stringify({icons:[{src:icon,purpose:'any'}]}));
  assert.throws(()=>parity(w,n),/not a declared PWA maskable icon/);
  put(w,'manifest.webmanifest',JSON.stringify({icons:[{src:icon,purpose:'maskable'}]}));
  assert.equal(parity(w,n).shared.length,2);
  const adapter='assets/native-update-notice.js',actual=fs.readFileSync(path.join(n,adapter));
  put(w,adapter,actual);assert.throws(()=>parity(w,n),/Android adapter leaked into Web bundle/);
  fs.rmSync(path.join(w,adapter));put(n,adapter,'unexpected');assert.throws(()=>parity(w,n),/Android adapter does not match source/);
  put(n,adapter,actual);
  put(n,'design-studio/core.js','changed');assert.throws(()=>parity(w,n),/Shared bundle mismatch design-studio\/core\.js/);put(n,'design-studio/core.js','same studio code');
  put(n,'assets/shared.js','changed');assert.throws(()=>parity(w,n),/Shared bundle mismatch/);
  fs.rmSync(path.join(n,'assets/shared.js'));assert.throws(()=>parity(w,n),/Missing Android asset/);
  put(n,'assets/shared.js','same');put(n,'assets/unexpected.js','extra');assert.throws(()=>parity(w,n),/Unexpected Android asset/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
