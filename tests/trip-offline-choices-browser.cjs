'use strict';
// Physical Playwright clicks and real Leaflet; all external requests are intercepted.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const sources=['assets/vendor/leaflet/leaflet.js','cockpit/navigation-core.js','cockpit/routing-service.js','cockpit/native-trip.js','cockpit/hybrid-navigation.js'];
const styles=['assets/vendor/leaflet/leaflet.css','cockpit/hybrid-navigation.css','cockpit/cockpit-menus.css','cockpit/cockpit-menu-theme.css'];
const rtl=process.env.QA_RTL==='1';
const html='<!doctype html><html lang="en" dir="'+(rtl?'rtl':'ltr')+'"><head><meta charset="utf-8">'+styles.map(p=>'<link rel="stylesheet" href="/'+p+'">').join('')+
 '<style>.automotive>details{position:fixed;inset:8px;max-width:520px}.nav-destination-field input{height:44px}</style></head><body class="sovereign-ui precision-ui" data-runtime="drive"><div class="automotive"><details class="runtime-menu" id="navigationPanel" open><header class="runtime-menu-header"><h2>Navigation</h2><button class="runtime-close">Close</button></header><summary>Navigation</summary><div id="navJourney"></div><div id="navSettings"><label class="nav-destination-field">Destination <input id="navDestination"></label><select id="navMode"><option value="driving">Drive</option></select><input id="navAvoidTolls"><input id="navAvoidHighways"></div></details></div>'+sources.map(p=>'<script src="/'+p+'"></script>').join('')+'</body></html>';
const origin=[31,30],end=[31.0018,29.9992];
const points=[origin,[31,29.9992],end];
const routed={distance:270,duration:40,geometry:{type:'LineString',coordinates:points},legs:[{steps:[
 {name:'South Rd',maneuver:{type:'depart',location:origin}},{name:'East Rd',maneuver:{type:'turn',modifier:'left',location:points[1]}},{name:'End',maneuver:{type:'arrive',location:end}}
]}]};
(async()=>{
 const nativeMode=process.env.TABLOH_TEST_NATIVE_HTTP==='1', background=process.env.TABLOH_TEST_BACKGROUND==='1';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:Number(process.env.QA_WIDTH)||420,height:Number(process.env.QA_HEIGHT)||860}});
  page.setDefaultTimeout(4000);
  let provider='error',queries=[],trackOffline=false,offlineExternal=[];
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>{errors.push('Unexpected dialog: '+d.message());void d.dismiss()});
  function photonReply(raw){
   const u=new URL(raw);
   assert.equal(u.hostname,'photon.komoot.io');
   assert.deepEqual([...u.searchParams.keys()],['q','limit']);
   queries.push(u.searchParams.get('q'));
   if(provider==='error')return {status:503,data:{}};
   if(provider==='malformed')return {status:200,data:{message:'not geojson'}};
   if(provider==='correction')return {status:200,data:{features:u.searchParams.get('q')==='دمنهور'?[{properties:{name:'دمنهور',city:'البحيرة'},geometry:{type:'Point',coordinates:end}}]:[]}};
   return {status:200,data:{features:provider==='empty'?[]:[{properties:{name:'Damanhur',state:'Lake',country:'Egypt'},geometry:{type:'Point',coordinates:end}}]}};
  }
  if(nativeMode)await page.exposeFunction('testNativePhoton',options=>photonReply(options.url));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),n=u.pathname.slice(1);
   if(trackOffline&&u.hostname!=='test.invalid')offlineExternal.push(u.hostname);
   if(u.hostname==='test.invalid'&&!n)return r.fulfill({body:html,contentType:'text/html; charset=utf-8'});
   if(u.hostname==='test.invalid'&&[...sources,...styles].includes(n))return r.fulfill({body:fs.readFileSync(n),contentType:n.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8'});
   if(u.hostname==='photon.komoot.io'){
    assert.equal(nativeMode,false,'Android native search must not issue a WebView request');
    const {status,data}=photonReply(r.request().url());
    return r.fulfill({status,json:data,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(u.hostname==='router.project-osrm.org')return r.fulfill({json:{code:'Ok',routes:[routed]},headers:{'Access-Control-Allow-Origin':'*'}});
   return r.fulfill({status:404,body:''});
  });
  await page.addInitScript(({nativeMode,background})=>{
   const boundaries=Object.fromEntries(Array.from({length:27},(_,i)=>[i===0?'eg-c':i===1?'eg-gz':'eg-test'+i,{type:'Polygon',coordinates:[i===0?[[30.9,29.9],[31.0005,29.9],[31.0005,30.2],[30.9,30.2],[30.9,29.9]]:i===1?[[31.0005,29.9],[31.3,29.9],[31.3,30.2],[31.0005,30.2],[31.0005,29.9]]:[]]}]));
   const mockMap=(id,name,bounds)=>({id,name,mapOnly:true,profiles:{balanced:{total:4000000,received:1000000,requiredBytes:7000000,bounds}}});
   const maps=[mockMap('eg-c-map-fixture','Cairo',[30.9,29.9,31.0005,30.2]),mockMap('eg-gz-map-fixture','Giza',[31.0005,29.9,31.3,30.2])];
   const graph={id:'delta-roads',name:'Delta roads',bytes:12000000,installedBytes:20000000,governorates:['eg-c','eg-gz']};
   window.transfers=[];window.packageChecks=[];window.nativeJobs=[];window.finishDownload=null;
   let nativeRunning=false;
   if(background)localStorage.setItem('tabloh.offline-trip.wifi-only','true');
   const offline={info:async()=>({packages:Object.fromEntries(maps.map(p=>[p.id,p])),backgroundDownloads:background,transferState:nativeRunning?'running':''}),
     downloadSelection:async data=>{
      window.nativeJobs.push(data);nativeRunning=true;
      await new Promise(resolve=>{window.finishDownload=resolve});
      for(const {kind,id} of data.packs){window.transfers.push(id);if(kind==='map')maps.find(p=>p.id===id).profiles.balanced.mapInstalled=true;else graph.installed=true}
      nativeRunning=false;return {installed:true};
     },
     pauseSelection:async()=>{throw Error('Download should not be paused by closing the panel')},
     governorateBoundaries:async()=>({catalog:{schema:'tabloh-governorate-boundaries/1',polygons:boundaries}}),
     graphCatalog:async()=>({packages:[graph]}),
     searchPlaces:async()=>({results:[{name:'Damanhur',location:[31.0018,29.9992]}],installedRegions:1}),
     checkAvailability:async({packageId})=>{window.packageChecks.push(packageId);return {published:true}},
     checkDataAvailability:async({id})=>{window.packageChecks.push(id);return {state:'available'}},
     download:async({packageId})=>{window.transfers.push(packageId);const p=maps.find(p=>p.id===packageId);p.profiles.balanced.mapInstalled=true;return {installed:true}},
     graphDownload:async({packageId})=>{window.transfers.push(packageId);graph.installed=true;return {installed:true}}
   };
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',
    registerPlugin:n=>n==='TablohOfflineTrip'?offline:null,isPluginAvailable:n=>n==='TablohOfflineTrip'||(nativeMode&&n==='CapacitorHttp'),
    Plugins:{TablohOfflineTrip:offline,CapacitorHttp:{get:options=>window.testNativePhoton(options)}}};
   window.explicitLocationRequests=0;window.TablohGpsScreen={acquireNavigation(){window.explicitLocationRequests++},releaseNavigation(){}};
   window.addEventListener('tabloh-drive-navigation-summary',e=>window.report=e.detail);
   window.fix=()=>{const fix={lat:30,lon:31,heading:180,accuracy:4,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:36,fix,mapFix:fix}}))};
  },{nativeMode,background});
  await page.goto('http://test.invalid/');
  const input=page.locator('#navDestination'),status=page.locator('#navSearchStatus');
  const button=name=>page.getByRole('button',{name,exact:true});
  provider='result';await page.evaluate(()=>fix());
  await input.fill('دمنهور البحيرة');await button('Search destination').click();
  await button('Search online').click();

  const result=page.getByRole('button',{name:/^Damanhur/});
  await result.click();assert.match(await input.inputValue(),/^Damanhur/);
  assert.match(await input.inputValue(),/^Damanhur/);
  await button('Preview route').click();await page.evaluate(()=>fix());
  await button('Start guidance').waitFor({state:'visible'});
  await button('Expand map').click();
  const offlineButton=button('Offline navigation');
  await offlineButton.waitFor({state:'visible'});await offlineButton.click();
  const dialog=page.getByRole('dialog',{name:'Offline navigation for this trip'});
  await dialog.getByText('Cairo',{exact:true}).waitFor();
  assert.equal(await dialog.getByRole('checkbox').count(),3);
  assert.equal(await dialog.getByRole('button',{name:'Download selection'}).isDisabled(),true);
  assert.deepEqual(await page.evaluate(()=>window.transfers),[]);
  await dialog.getByRole('button',{name:'Check availability'}).click();
  const maps=dialog.getByRole('checkbox',{name:/Cairo|Giza/}),roads=dialog.getByRole('checkbox',{name:/Delta roads/});
  await maps.first().waitFor();await maps.first().check();
  assert.match(await dialog.textContent(),/Download: 3 MB.*Estimated free space needed: 7 MB/);
  await maps.first().uncheck();await roads.check();
  assert.match(await dialog.textContent(),/Download: 12 MB/);
  assert.deepEqual(await page.evaluate(()=>window.packageChecks),['eg-c-map-fixture','eg-gz-map-fixture','delta-roads']);
  assert.deepEqual(await page.evaluate(()=>window.transfers),[]);
  await maps.first().check();await dialog.getByRole('button',{name:'Download selection'}).click();
  if(background){
   await dialog.getByText('Downloading in the background.',{exact:false}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.nativeJobs),[{packs:[
    {kind:'map',id:'eg-c-map-fixture',profile:'balanced'},{kind:'graph',id:'delta-roads',profile:''}],wifiOnly:true}]);
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>window.transfers),[]);
   await offlineButton.click();
   await dialog.getByText('Cairo',{exact:true}).waitFor();
   await page.evaluate(()=>window.finishDownload());
  }
  await dialog.getByText('Selected packages downloaded.').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.transfers),['eg-c-map-fixture','delta-roads']);
  await page.evaluate(()=>document.body.dataset.drivingSafety='active');await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS trip preview: separate map/road choices, verify-only, aggregate sizes, explicit selected download, and driving gate.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
