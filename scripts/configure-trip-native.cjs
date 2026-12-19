'use strict';
const fs=require('node:fs'),path=require('node:path');
const {assertNoOfflinePayload}=require('./offline-package-payload.cjs');
const LEGACY_DEMO_ID='cairo-suez-balanced-v1';
const root=path.resolve(__dirname,'..'),base=path.join(root,'android/app/src/main'),check=process.argv.includes('--check');
function update(file,value){if(check){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==value)throw Error('Trip integration out of date: '+file)}else fs.writeFileSync(file,value)}
const manifest=path.join(base,'AndroidManifest.xml'),activity=path.join(base,'java/com/altabloh/app/MainActivity.java');
let xml=fs.readFileSync(manifest,'utf8');
for(const permission of ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_LOCATION','FOREGROUND_SERVICE_DATA_SYNC','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','ACCESS_NETWORK_STATE','POST_NOTIFICATIONS'])if(!xml.includes('android.permission.'+permission+'"'))xml=xml.replace('<application','<uses-permission android:name="android.permission.'+permission+'" />\n    <application');
if(!xml.includes('android:name=".TablohTripService"'))xml=xml.replace('</application>','<service android:name=".TablohTripService" android:exported="false" android:foregroundServiceType="location" android:stopWithTask="false" />\n    </application>');
// Merge the dataSync type onto WorkManager's single foreground service.
if(!xml.includes('xmlns:tools='))xml=xml.replace(/<manifest(?=\s)/,'<manifest xmlns:tools="http://schemas.android.com/tools"');
const transferService='<service android:name="androidx.work.impl.foreground.SystemForegroundService" android:foregroundServiceType="dataSync" tools:node="merge" />';
if(!xml.includes('androidx.work.impl.foreground.SystemForegroundService'))xml=xml.replace('</application>',transferService+'\n    </application>');
else if(!xml.includes(transferService))throw Error('Offline transfer service manifest registration differs');
const ttsQuery='<intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>';
if(!xml.includes('android.intent.action.TTS_SERVICE')){
 xml=xml.includes('</queries>')?xml.replace('</queries>',ttsQuery+'\n    </queries>'):
  xml.replace('<application','<queries>'+ttsQuery+'</queries>\n    <application');
}
const nativePreview='<activity android:name=".TablohNativeMapActivity" android:exported="false" android:theme="@android:style/Theme.Material.NoActionBar" />';
if(!xml.includes('android:name=".TablohNativeMapActivity"')){
 if(!xml.includes('</application>'))throw Error('Where to register the native map preview is missing');
 xml=xml.replace('</application>',nativePreview+'\n    </application>');
}else if(!xml.includes(nativePreview))throw Error('Native map preview manifest registration differs');
update(manifest,xml);
let java=fs.readFileSync(activity,'utf8');
if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('MainActivity onCreate hook missing; run configure-android first');
if(!java.includes('registerPlugin(TablohTripPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohTripPlugin.class);\n        super.onCreate(savedInstanceState);');
if(!java.includes('registerPlugin(TablohNavigationPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohNavigationPlugin.class);\n        super.onCreate(savedInstanceState);');
if(!java.includes('registerPlugin(TablohOfflineTripPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohOfflineTripPlugin.class);\n        super.onCreate(savedInstanceState);');
update(activity,java);
for(const name of ['TablohTripPlugin.java','TablohTripService.java','TablohNavigationPlugin.java','TablohNativeMapActivity.java','TablohNavigationMap.java','TripPackageStore.java','TripChunkProbe.java','TripDirectMapDownload.java','TripDataInstaller.java','TripSearchQuery.java','TripLandmarkSearch.java','TripSearchStore.java','TripGraphStore.java','TablohOfflineTripPlugin.java','TablohOfflineDownloadWorker.java','TablohOfflineUpdateWorker.java','OfflinePackUpdateCore.java'])update(path.join(base,'java/com/altabloh/app',name),fs.readFileSync(path.join(root,'src/native/android',name),'utf8'));

for(const name of ['TripServiceTest.java','ObdDiagnosticPolicyTest.java']){const testSource=path.join(root,'src/native/tests',name),testTarget=path.join(base,'..','test/java/com/altabloh/app',name);if(!check)fs.mkdirSync(path.dirname(testTarget),{recursive:true});update(testTarget,fs.readFileSync(testSource,'utf8'));}
for(const [folder,labels] of [
 ['values',['Back to navigation','Loading native map…','Map unavailable · Retry']],
 ['values-ar',['رجوع للملاحة','جارٍ تحميل الخريطة…','الخريطة غير متاحة · حاول تاني']]
]){
 const dir=path.join(base,'res',folder);
 if(!check)fs.mkdirSync(dir,{recursive:true});
 update(path.join(dir,'tabloh_native_map_preview.xml'),'<resources>\n'+['back','loading','retry'].map((name,index)=>
  '    <string name="tabloh_native_map_'+name+'">'+labels[index]+'</string>').join('\n')+'\n</resources>\n');
}
const appGradle=path.join(root,'android/app/build.gradle');let gradle=fs.readFileSync(appGradle,'utf8');
if(!gradle.includes("org.robolectric:robolectric:4.14.1"))gradle=gradle.replace('dependencies {',"dependencies {\n    testImplementation 'org.robolectric:robolectric:4.14.1'");
if(!gradle.includes('unitTests.includeAndroidResources'))gradle=gradle.replace('android {','android {\n    testOptions { unitTests.includeAndroidResources = true }');
const mapDependency="implementation 'org.maplibre.gl:android-sdk-opengl:13.5.5'";
if(!gradle.includes(mapDependency)){
 if(!gradle.includes('dependencies {'))throw Error('Native map dependency block missing');
 gradle=gradle.replace('dependencies {','dependencies {\n    '+mapDependency);
}
// AGP needs the NDK's llvm-strip for the prebuilt Valhalla library. Without
// symbols removed the x86_64 library alone adds more than 125 MiB to the APK.
const routingNdk="ndkVersion '27.3.13750724'";
if(!/\bndkVersion\s/.test(gradle))gradle=gradle.replace('android {','android {\n    '+routingNdk);
const engineDependency="implementation 'io.github.rallista:valhalla-mobile:0.6.6'";
if(!gradle.includes(engineDependency))gradle=gradle.replace('dependencies {','dependencies {\n    '+engineDependency);
update(appGradle,gradle);
const offlineAssets=path.join(base,'assets','tabloh-trip');
if(!check)fs.mkdirSync(offlineAssets,{recursive:true});
// Keep the compatibility manifest for upgrades; it is not a fresh catalog offer.
const packManifest=path.join(root,'offline-data',LEGACY_DEMO_ID,'manifest.json');
update(path.join(offlineAssets,'manifest.json'),fs.readFileSync(packManifest,'utf8'));
// Embed trusted immutable manifests only, never the actual map/graph downloads.
// Hosted chunks are checksum-validated again before installation.
const published=path.join(root,'offline-data'),manifestDir=path.join(offlineAssets,'manifests');
const packIds=fs.readdirSync(published,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
if(packIds.length>64)throw Error('Too many offline corridor manifests');
if(!check)fs.mkdirSync(manifestDir,{recursive:true});
for(const id of packIds){
 if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id))throw Error('Invalid offline corridor ID: '+id);
 const source=fs.readFileSync(path.join(published,id,'manifest.json'),'utf8'),data=JSON.parse(source);
 const mapOnly=data.mapOnly===true;
 const map=data.maps?.balanced;
 const direct=map&&Object.prototype.hasOwnProperty.call(map,'directFile');
 const validDirect=!direct||(/^eg-[a-z0-9]{1,4}\.pmtiles$/.test(map.directFile)&&id.startsWith(map.directFile.slice(0,-8)+'-map-')&&Number.isSafeInteger(map.bytes)&&map.bytes>=127&&map.bytes<=25*1024*1024&&/^[a-f0-9]{64}$/.test(map.sha256)&&data.chunks?.length===0);
 const validMapOnly=mapOnly&&!data.graph&&Object.keys(data.maps||{}).length===1&&map?.name==='map.pmtiles'&&Array.isArray(map.bounds)&&map.bounds.length===4&&map.bounds.every(Number.isFinite)&&map.coverageRows&&Array.isArray(data.chunks)&&validDirect;
 const validPair=!mapOnly&&data.graph&&['economy','balanced','extended'].every(profile=>data.maps?.[profile]?.coverageRows);
 if(data.id!==id||!(validMapOnly||validPair))throw Error('Invalid offline package manifest: '+id);
 if(id!==LEGACY_DEMO_ID)update(path.join(manifestDir,id+'.json'),source);
}
update(path.join(offlineAssets,'catalog.json'),JSON.stringify(packIds.filter(id=>id!==LEGACY_DEMO_ID))+'\n');
// Optional exact ADM1 polygons derived from the preserved original boundary input.
const boundaryPath=path.join(published,'egypt-governorate-boundaries.json');
let boundaryCatalog=null;
if(fs.existsSync(boundaryPath)){
 if(fs.statSync(boundaryPath).size>12*1024*1024)throw Error('Boundary catalog too large');
 boundaryCatalog=JSON.parse(fs.readFileSync(boundaryPath,'utf8'));
 const expected=[...new Set(packIds.filter(id=>/^eg-[a-z0-9]{1,4}-map-/.test(id)).map(id=>id.split('-map-')[0]))];
 const polygons=boundaryCatalog.polygons;
 if(boundaryCatalog.schema!=='tabloh-governorate-boundaries/1'||boundaryCatalog.source!=='geoBoundaries EGY-ADM1-46179711, OpenStreetMap and Wambacher (ODbL-1.0)'||boundaryCatalog.license!=='ODbL-1.0'||!/^[a-f0-9]{64}$/.test(boundaryCatalog.sourceSha256)||expected.length!==27||!polygons||Object.keys(polygons).length!==27||!expected.every(id=>['Polygon','MultiPolygon'].includes(polygons[id]?.type)&&Array.isArray(polygons[id].coordinates)))throw Error('Invalid exact ADM1 boundary catalog');
}
update(path.join(offlineAssets,'governorate-boundaries.json'),JSON.stringify(boundaryCatalog)+'\n');
// Independent search manifests are embedded only after a real release is staged in the repo.
const searchRoot=path.join(root,'offline-search-data'),searchCatalog=[],searchRegions=new Map();
if(fs.existsSync(searchRoot)){
 for(const id of fs.readdirSync(searchRoot,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort()){
  const m=JSON.parse(fs.readFileSync(path.join(searchRoot,id,'manifest.json'),'utf8'));
  const gov=m.governorate,mapId=packIds.find(p=>p.startsWith(gov+'-map-'));
  const validFile=(f,name)=>f?.name===name&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&f.bytes<=1000*1024*1024&&/^[a-f0-9]{64}$/.test(f.sha256);
  if(m.schema!=='tabloh-search-sqlite/1'||m.license!=='ODbL-1.0'||m.id!==id||!/^eg-[a-z0-9]{1,4}-search-[0-9]{8}$/.test(id)||typeof gov!=='string'||!id.startsWith(gov+'-search-')||!mapId||(searchRegions.get(gov)||0)>=2||!Number.isSafeInteger(m.records)||m.records<1||m.records>10000000||!validFile(m.database,'places.sqlite')||!validFile(m.compressed,'places.sqlite.gz')||!Array.isArray(m.chunks)||!m.chunks.length||m.chunks.length>2048||!m.chunks.every((c,i)=>c.file==='places.sqlite.gz.'+String(i).padStart(4,'0')&&Number.isSafeInteger(c.bytes)&&c.bytes>0&&c.bytes<=2*1024*1024&&/^[a-f0-9]{64}$/.test(c.sha256))||m.chunks.reduce((n,c)=>n+c.bytes,0)!==m.compressed.bytes)throw Error('Invalid independent search manifest: '+id);
  const map=JSON.parse(fs.readFileSync(path.join(published,mapId,'manifest.json'),'utf8'));
  searchRegions.set(gov,(searchRegions.get(gov)||0)+1);searchCatalog.push({...m,name:map.name});
 }
}
update(path.join(offlineAssets,'search-catalog.json'),JSON.stringify(searchCatalog)+'\n');
// Independently verified regional graph manifests; never ship the road binaries in the APK.
const graphRoot=path.join(root,'offline-routing-data'),graphCatalog=[];
if(fs.existsSync(graphRoot)){
 for(const id of fs.readdirSync(graphRoot,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort()){
  const m=JSON.parse(fs.readFileSync(path.join(graphRoot,id,'manifest.json'),'utf8')),g=m.graph;
  const validBytes=v=>Number.isSafeInteger(v)&&v>0&&v<=1000*1024*1024;
  const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
  const govs=m.governorates,probes=m.hostProbes;
  if(m.schema!=='tabloh-routing-graph/1'||m.license!=='ODbL-1.0'||m.id!==id||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)||packIds.includes(id)||searchCatalog.some(p=>p.id===id)||!Number.isSafeInteger(m.graphTiles)||m.graphTiles<1||!sha(m.sourceSha256)||!Array.isArray(govs)||!govs.length||new Set(govs).size!==govs.length||!govs.every(gov=>typeof gov==='string'&&packIds.some(p=>p.startsWith(gov+'-map-')))||g?.name!=='routing.tar.gz'||!validBytes(g.bytes)||!validBytes(g.installedBytes)||!sha(g.sha256)||!sha(g.installedSha256)||!Array.isArray(m.chunks)||!m.chunks.length||m.chunks.length>2048||!m.chunks.every((c,i)=>c.source==='routing.tar.gz'&&c.file==='routing.tar.gz.'+String(i).padStart(4,'0')&&Number.isSafeInteger(c.bytes)&&c.bytes>0&&c.bytes<=2*1024*1024&&sha(c.sha256))||m.chunks.reduce((n,c)=>n+c.bytes,0)!==g.bytes||!Array.isArray(probes)||!probes.length||probes.length>1000||!probes.some(p=>p.costing==='auto')||!probes.some(p=>p.costing==='motorcycle')||!probes.some(p=>p.points?.length>2))throw Error('Invalid independent graph manifest: '+id);
  const labels=govs.map(gov=>JSON.parse(fs.readFileSync(path.join(published,packIds.find(p=>p.startsWith(gov+'-map-')),'manifest.json'),'utf8')).name.split(' / ')[0]);
  graphCatalog.push({...m,name:typeof m.name==='string'&&m.name.trim()&&m.name.length<=180?m.name:'طرق '+labels.slice(0,5).join(' – ')+(labels.length>5?' +'+(labels.length-5):'')});
 }
}
if(graphCatalog.length>32)throw Error('Too many independent graphs');
update(path.join(offlineAssets,'graph-catalog.json'),JSON.stringify(graphCatalog)+'\n');

update(path.join(offlineAssets,'endpoint.txt'),'https://al-tabloh.web.app/offline-data\n');
const mapsEndpoint=process.env.TABLOH_MAP_PACK_ENDPOINT||'https://3al-tabloh-egypt-maps.pages.dev/offline-data';
const mapsUrl=new URL(mapsEndpoint);
if(mapsUrl.protocol!=='https:'||mapsUrl.username||mapsUrl.password||mapsUrl.search||mapsUrl.hash||!mapsUrl.pathname.endsWith('/offline-data'))throw Error('Invalid governorate data endpoint');
update(path.join(offlineAssets,'maps-endpoint.txt'),mapsUrl.href+'\n');
const shortbreadStyle=require('../benchmarks/offline-egypt/shortbread-style.js');
for(const mode of ['day','night'])update(path.join(offlineAssets,mode+'.json'),JSON.stringify(shortbreadStyle('pmtiles://file:///TABLOH_MAP_FILE',mode))+'\n');
// The emulator-only source set takes precedence over main for the QA debug build.
const qaAssets=path.join(base,'..','debug','assets','tabloh-trip');
const qaOverrides={'legacy-demo.txt':'debug-loopback-only\n','endpoint.txt':'http://127.0.0.1:18769/offline-data\n',
 'maps-endpoint.txt':'http://127.0.0.1:18769/offline-data\n'};
if(process.env.TABLOH_TRIP_LOOPBACK_QA==='1'){
 if(!check)fs.mkdirSync(qaAssets,{recursive:true});
 for(const [name,value] of Object.entries(qaOverrides))update(path.join(qaAssets,name),value);
}else for(const [name,value] of Object.entries(qaOverrides)){
 const file=path.join(qaAssets,name);
 if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==value)continue;
 if(check)throw Error('Stale Android offline fixture override: '+file);
 fs.rmSync(file);
}
// Guard the actual Capacitor/Gradle input too, including any stale native sync.
const sourceSets=path.join(base,'..');
for(const entry of fs.readdirSync(sourceSets,{withFileTypes:true})){
 if(entry.isDirectory())assertNoOfflinePayload(path.join(sourceSets,entry.name,'assets'));
}
