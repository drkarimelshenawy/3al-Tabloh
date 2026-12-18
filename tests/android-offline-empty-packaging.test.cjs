'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const repo=path.resolve(__dirname,'..');

test('generated Android config retains all manual catalogs and an upgrade-only legacy manifest, without pack payloads',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-native-empty-packs-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const here=p=>path.join(tmp,p);
 const write=(p,value)=>{fs.mkdirSync(path.dirname(here(p)),{recursive:true});fs.writeFileSync(here(p),value);};
 const copy=p=>write(p,fs.readFileSync(path.join(repo,p)));
 const read=p=>fs.readFileSync(here(p),'utf8');
 const main='android/app/src/main',debug='android/app/src/debug',trip=main+'/assets/tabloh-trip';
 const run=(qa=false,args=[])=>spawnSync(process.execPath,[here('scripts/configure-trip-native.cjs'),...args],
  {encoding:'utf8',env:{...process.env,TABLOH_TRIP_LOOPBACK_QA:qa?'1':'0'}});
 const assertSuccess=result=>assert.equal(result.status,0,result.stderr);
 ['scripts/configure-trip-native.cjs','scripts/offline-package-payload.cjs',
  'benchmarks/offline-egypt/shortbread-style.js','src/native/tests/TripServiceTest.java',
  'src/native/tests/ObdDiagnosticPolicyTest.java'].forEach(copy);
 for(const file of fs.readdirSync(path.join(repo,'src/native/android')))if(file.endsWith('.java'))copy('src/native/android/'+file);
 for(const directory of ['offline-data','offline-search-data','offline-routing-data']){
  const actual=path.join(repo,directory);
  for(const entry of fs.readdirSync(actual,{withFileTypes:true})){
   if(entry.isDirectory())copy(directory+'/'+entry.name+'/manifest.json');
  }
 }
 copy('offline-data/egypt-governorate-boundaries.json');
 write(main+'/AndroidManifest.xml','<manifest>\n<application>\n</application></manifest>');
 write(main+'/java/com/altabloh/app/MainActivity.java','super.onCreate(savedInstanceState);');
 write('android/app/build.gradle','android {\n}\ndependencies {\n}');
 assertSuccess(run());
 const legacy='cairo-suez-balanced-v1';
 const map=JSON.parse(read(trip+'/catalog.json'));
 assert.equal(map.length,27);
 assert.ok(map.every(id=>/^eg-[a-z0-9]{1,4}-map-/.test(id)));
 assert.ok(!map.includes(legacy));
 assert.equal(JSON.parse(read(trip+'/manifest.json')).id,legacy);
 assert.equal(fs.readdirSync(here(trip+'/manifests')).length,27);
 assert.ok(!fs.existsSync(here(trip+'/manifests/'+legacy+'.json')));
 assert.equal(JSON.parse(read(trip+'/search-catalog.json')).length,27);
 assert.equal(JSON.parse(read(trip+'/graph-catalog.json')).length,6);
 assert.match(read(trip+'/maps-endpoint.txt'),/^https:/);
 const {assertNoOfflinePayload}=require('../scripts/offline-package-payload.cjs');
 assertNoOfflinePayload(here(main+'/assets'));
 assert.ok(!fs.existsSync(here(debug+'/assets/tabloh-trip/legacy-demo.txt')));
 const bridge=read(main+'/java/com/altabloh/app/TablohOfflineTripPlugin.java');
 assert.match(bridge,/if \(legacyVisible\(legacy\)\) stores\.put\(legacy\.id,legacy\)/);
 assert.match(bridge,/store\.storedMapBytes\(\)>0 \|\| store\.storedGraphBytes\(\)>0 \|\| store\.storedPartialBytes\(\)>0/);
 assert.doesNotMatch(bridge,/getString\("packageId",TripPackageStore\.ID\)/);
 assert.match(bridge,/ApplicationInfo\.FLAG_DEBUGGABLE/);
 assertSuccess(run(false,['--check']));
 assertSuccess(run(true));
 assert.equal(read(debug+'/assets/tabloh-trip/legacy-demo.txt'),'debug-loopback-only\n');
 assert.deepEqual(JSON.parse(read(trip+'/catalog.json')),map);
 assertSuccess(run(true,['--check']));
 assert.match(run(false,['--check']).stderr,/Stale Android offline fixture override/);
 assertSuccess(run());
 assert.ok(!fs.existsSync(here(debug+'/assets/tabloh-trip/legacy-demo.txt')));
 write(main+'/assets/public/assets/routing.tar.gz.0000','synthetic payload');
 const leaked=run();
 assert.notEqual(leaked.status,0);
 assert.match(leaked.stderr,/Offline map, graph or search payload forbidden in Android assets/);
});
