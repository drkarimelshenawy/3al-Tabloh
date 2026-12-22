'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),version=require('../package.json').version;
const code=require('./release-version.cjs').releaseCode(version);
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function inventory(dir){
 const result=new Map();
 function visit(base){for(const e of fs.readdirSync(base,{withFileTypes:true})){
 const p=path.join(base,e.name);
 if(e.isDirectory())visit(p);else if(e.isFile())result.set(path.relative(dir,p).split(path.sep).join('/'),hash(p));else throw Error('Unexpected bundle entry '+p);
 }}
 visit(dir);return result;
}
function hostedTripFiles(web){
 const hosted=new Set(),packages=new Set();
 for(const file of web.keys()){
  if(!file.startsWith('offline-data/'))continue;
  // Published governorate geometry is metadata, not a chunked trip package.
  if(file==='offline-data/egypt-governorate-boundaries.json'){
   if(web.get(file)!==hash(path.join(root,file)))throw Error('Hosted boundary metadata does not match source');
   hosted.add(file);continue;
  }
  const match=/^offline-data\/([a-z0-9][a-z0-9-]*)\//.exec(file);
  if(!match)throw Error('Invalid hosted trip asset '+file);
  packages.add(match[1]);
 }
 for(const pack of packages){
  const prefix='offline-data/'+pack+'/';
  const manifestPath=prefix+'manifest.json',readmePath=prefix+'README.md';
  const source=path.join(root,manifestPath);
  if(!fs.existsSync(source)||web.get(manifestPath)!==hash(source))
   throw Error('Hosted trip manifest does not match source '+pack);
  const manifest=JSON.parse(fs.readFileSync(source,'utf8'));
  hosted.add(manifestPath);
  // Governorate map manifests are pointers to separately hosted PMTiles.
  // They carry inline attribution and deliberately contain no local chunks.
  if(manifest.mapOnly===true&&manifest.schema===1&&manifest.id===pack&&
     Array.isArray(manifest.chunks)&&manifest.chunks.length===0&&
     manifest.license&&manifest.attribution&&manifest.maps?.balanced?.directFile){
   if([...web.keys()].some(file=>file.startsWith(prefix)&&file!==manifestPath))
    throw Error('Unexpected file beside hosted map metadata '+pack);
   continue;
  }
  if(web.get(readmePath)!==hash(path.join(root,readmePath)))throw Error('Hosted trip attribution does not match source '+pack);
  hosted.add(readmePath);
  for(const chunk of manifest.chunks){
   if(!/^[a-z0-9.-]+$/.test(chunk.file)||!/^[a-f0-9]{64}$/.test(chunk.sha256))
    throw Error('Invalid hosted trip manifest chunk '+pack);
   const name=prefix+chunk.file;
   if(hosted.has(name)||web.get(name)!==chunk.sha256)throw Error('Missing or mismatched hosted trip chunk '+name);
   hosted.add(name);
  }
 }
 return hosted;
}
function parity(web,native){
 const w=inventory(web),n=inventory(native),hosted=hostedTripFiles(w);
 const removed=new Set(['sw.js','manifest.webmanifest','assets/pwa.js','version.json']);
 // Historical optional Web-only road/place archives must never ride along
 // with the fresh Android install. Preserve byte-for-byte Web source parity.
 for(const [name,digest] of w){
  if(!/^assets\/offline-regions\/[a-z0-9.-]+\.roads(?:\.gz)?$/.test(name))continue;
  const source=path.join(root,name);
  if(!fs.existsSync(source)||hash(source)!==digest)throw Error('Unverified legacy Web route payload '+name);
  removed.add(name);
 }

 const browserTrial=new Set(['cockpit/maplibre-trial.js','cockpit/maplibre-trial.css',
  ...['maplibre-gl-csp.js','maplibre-gl-csp-worker.js','maplibre-gl.css','LICENSE.txt'].map(file=>'assets/vendor/maplibre/'+file)]);
 for(const p of browserTrial){
  if(w.has(p))throw Error('Retired browser map trial included in Web '+p);
  if(n.has(p))throw Error('Web map trial included in Android '+p);
 }
 // The browser manifest's maskable icon is a web-install asset; the native
 // launcher resources are built separately. If a native page still uses the
 // image, it remains part of ordinary byte-for-byte shared parity instead.
 const maskable='assets/icon-maskable-512.png';
 if(w.has(maskable)&&!n.has(maskable)){
  const manifest=JSON.parse(fs.readFileSync(path.join(web,'manifest.webmanifest'),'utf8'));
  if(!manifest.icons?.some(x=>String(x.src).replace(/^\.\//,'')===maskable&&String(x.purpose).split(/\s+/).includes('maskable')))
   throw Error('Missing native asset is not a declared PWA maskable icon');
  removed.add(maskable);
 }
 const added=new Map(['native-platform.js','native-platform.css','native-update-notice.js']
  .map(file=>['assets/'+file,hash(path.join(root,'src','native',file))]));
 // Native-only lossless representation of these exact generic images.
 const previewSource='assets/garaj/previews/',previewTarget='assets/garaj/preview-data/';
 const previewBase=path.join(root,'src','native','garage-preview-data');
 const previewManifest=path.join(previewBase,'manifest.json');
 const derivatives=JSON.parse(fs.readFileSync(previewManifest,'utf8'));
 const previewNames=Object.keys(derivatives).sort();
 if(previewNames.length!==96)throw Error('Missing entries in native Garage preview manifest');
 added.set('assets/garaj/compact-preview.js',hash(path.join(root,'src/native/garage-preview.js')));
 added.set(previewTarget+'manifest.json',hash(previewManifest));
 for(const [file,entry] of Object.entries(derivatives)){
  if(!/^[a-z-]+[a-f0-9]{6}\.webp$/.test(file)||
     w.get(previewSource+file)!==entry.sourceSha||
     hash(path.join(previewBase,file))!==entry.encodedSha)throw Error('Unverified native Garage preview '+file);
  removed.add(previewSource+file);
  added.set(previewTarget+file,entry.encodedSha);
 }
 const changed=new Set(['index.html','trips/parking.html',...['transfer','egypt-market','cockpit','diagnostics','roadside','trips','install','privacy','terms','content','design-studio'].map(x=>x+'/index.html')]);
 const shared=[];
 for(const [p,h] of w){
  if(added.has(p))throw Error('Android adapter leaked into Web bundle '+p);
  if(hosted.has(p)){if(n.has(p))throw Error('Hosted trip download included in Android '+p);continue}
  if(removed.has(p)){if(n.has(p))throw Error('Unexpected web-only asset in Android '+p);continue}
  if(!n.has(p))throw Error('Missing Android asset '+p);
  if(changed.has(p)){if(h===n.get(p))throw Error('Missing Android HTML adaptation '+p);continue}
  if(h!==n.get(p)){
   // Do not exempt the native navigation source: independently reproduce the
   // pinned, identifier-only transformation and compare its exact digest.
   if(p!=='cockpit/hybrid-navigation.js')throw Error('Shared bundle mismatch '+p);
   const bytes=fs.readFileSync(path.join(web,p));
   const expected=require('./native-navigation-compaction.cjs').compactNavigation(bytes);
   if(crypto.createHash('sha256').update(expected).digest('hex')!==n.get(p))
    throw Error('Shared bundle mismatch '+p);
   continue;
  }
  shared.push({path:p,sha256:h});
 }
 for(const p of n.keys())if(!w.has(p)&&!added.has(p))throw Error('Unexpected Android asset '+p);
 for(const [p,expected] of added){
  if(!n.has(p))throw Error('Missing Android adapter '+p);
  if(n.get(p)!==expected)throw Error('Android adapter does not match source '+p);
 }
 for(const p of changed)if(!n.has(p))throw Error('Missing Android adapter '+p);
 for(const p of removed)if(!w.has(p))throw Error('Missing web-only asset '+p);
 return {shared,web:Object.fromEntries(w),android:Object.fromEntries(n)};
}
if(require.main===module){
 const apk=process.argv[2],sha=process.env.GITHUB_SHA;
 if(!apk||!fs.statSync(apk).isFile())throw Error('Signed APK required');
 if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('Exact source commit required');
 const bundles=parity(path.join(root,'dist'),path.join(root,'dist-android'));
 const manifest={version,versionCode:code,applicationId:'com.altabloh.app',appCoreProjectId:'altabloh',commit:sha,apk:path.basename(apk),apkSha256:hash(apk),...bundles};
 fs.mkdirSync(path.join(root,'release'),{recursive:true});
 fs.writeFileSync(path.join(root,'release','build-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 const sums=[hash(apk)+'  '+path.relative(root,apk),...Object.entries(bundles.web).map(([p,h])=>h+'  dist/'+p),...Object.entries(bundles.android).map(([p,h])=>h+'  dist-android/'+p)];
 fs.writeFileSync(path.join(root,'release','SHA256SUMS'),sums.join('\n')+'\n');
 console.log('PASS release manifest',version,code,sha,'shared files:',bundles.shared.length);
}
module.exports={parity};
