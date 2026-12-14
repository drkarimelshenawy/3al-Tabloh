// Optional browser integration test. Requires Playwright and an installed Chromium. Mock transports are fixtures only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
// Test-only graph and transport fixture: never add synthetic roads to the production catalog.
const qaPath='/assets/offline-regions/phase06-browser-qa.json';
const qaPack={schema:'tabloh-offline-roads/1',profile:'motorcar-directed-turn-aware',id:'phase06-browser-qa',
 name:'Synthetic range-resume graph',source:'https://example.test/qa-only',license:'Test fixture',
 attribution:'Synthetic test roads, never production',updated:'2026-12-13',bounds:[31.23,30.04,31.25,30.06],
 nodes:Array.from({length:26},(_,i)=>[31.2357+(31.24-31.2357)*i/25,30.0444+(30.05-30.0444)*i/25]),
 edges:Array.from({length:25},(_,i)=>[i,i+1,50,6,'Fixture road'])};
const qaBytes=Buffer.from(JSON.stringify(qaPack)+' '.repeat(300000));
const qaMeta={id:qaPack.id,name:qaPack.name,url:qaPath,bytes:qaBytes.length,
 sha256:require('node:crypto').createHash('sha256').update(qaBytes).digest('hex'),compression:'none'};
(async()=>{const http=require('node:http'),path=require('node:path');let resumedRanges=0;const server=http.createServer((req,res)=>{const requested=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const name=path.join(process.cwd(),requested.startsWith('/qa-fixture/')?'/tests/fixtures/functional-closure/'+path.basename(requested):requested);const type=name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':name.endsWith('.json')?'application/json':'text/html';const serve=(error,data)=>{if(!error&&(requested===qaPath||name.endsWith('.roads'))){let offset=Number(/^bytes=(\d+)-$/.exec(req.headers.range||'')?.[1]||0),cursor=offset;const headers={'Content-Type':'application/octet-stream','ETag':'qa-roads-stable','Accept-Ranges':'bytes','Content-Length':data.length-offset};if(offset){resumedRanges++;headers['Content-Range']='bytes '+offset+'-'+(data.length-1)+'/'+data.length}res.writeHead(offset?206:200,headers);const timer=setInterval(()=>{res.write(data.subarray(cursor,Math.min(data.length,cursor+65536)));cursor+=65536;if(cursor>=data.length){clearInterval(timer);res.end()}},20);res.on('close',()=>clearInterval(timer));return}res.writeHead(error?404:200,{'Content-Type':type});res.end(error?'missing':data)};if(requested===qaPath)serve(null,qaBytes);else fs.readFile(name,serve)});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']}),page=await browser.newPage({viewport:{width:900,height:900}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/qa-fixture/integration.html');
await page.evaluate(async()=>{await new Promise((resolve,reject)=>{const req=indexedDB.open('3alTablohDB',1);req.onupgradeneeded=()=>{req.result.createObjectStore('settings',{keyPath:'id'});req.result.createObjectStore('vehicles',{keyPath:'id'})};req.onsuccess=()=>{const db=req.result,tx=db.transaction(['vehicles','settings'],'readwrite');tx.objectStore('vehicles').put({id:'car-a',make:'Test',model:'A',status:'active'});tx.objectStore('settings').put({id:'activeVehicleId',value:'car-a'});tx.oncomplete=()=>{db.close();resolve()}};req.onerror=reject})});
await page.locator('#driveAppsPanel summary').click();await page.waitForFunction(()=>document.getElementById('driveAppsStatus').textContent.includes('220'));
const rows=page.locator('.drive-app-row');
assert.equal(await rows.count(),16,'900×900 portrait drawer shows a 4×4 page');assert.ok(await page.evaluate(()=>mock.icons)<220);
const firstPage=await rows.allTextContents();
await page.getByRole('button',{name:'Next page',exact:true}).click();
assert.equal(await rows.count(),16);assert.notDeepEqual(await rows.allTextContents(),firstPage);
await page.getByRole('button',{name:'Previous page',exact:true}).click();assert.deepEqual(await rows.allTextContents(),firstPage);
const hidden=page.getByText('Manage hidden apps',{exact:true});const before=await page.evaluate(()=>mock.listCalls);await hidden.click();await page.waitForFunction(()=>document.querySelector('#driveLauncherPanel details').open===false);assert.equal(await page.evaluate(()=>mock.listCalls),before,'denied authentication must not load hidden inventory');
await page.evaluate(()=>mock.auth=true);await hidden.click();await page.waitForFunction(()=>document.querySelectorAll('#driveLauncherPanel details label').length===220);await page.locator('#driveLauncherPanel details label input').first().check();assert.equal(await page.evaluate(()=>TablohHiddenApps.has('test.app0')),true);assert.ok(!(await page.locator('#driveAppsList').textContent()).includes('App 000'));
await page.getByRole('button',{name:'Manage apps',exact:true}).click();page.once('dialog',d=>d.accept('My folder'));await page.getByRole('button',{name:'New folder',exact:true}).click();await rows.first().locator('button').first().click({button:'right'});const context=page.getByRole('dialog',{name:'App options'});await context.waitFor();await context.getByRole('combobox',{name:/^Move to folder:/}).selectOption('My folder');await context.waitFor({state:'hidden'});await page.getByRole('button',{name:'Filter by folder',exact:true}).click();await page.getByLabel('Folder',{exact:true}).selectOption('My folder');assert.equal(await page.locator('.drive-app-row').count(),1);
const tripPanel=page.locator('#tripTrackingPanel');
await tripPanel.locator(':scope > summary').click();
assert.equal(await tripPanel.evaluate(panel=>panel.open),true);
await tripPanel.locator('.trip-options > summary').click();
assert.equal(await tripPanel.locator('.trip-options').evaluate(options=>options.open),true);
const start=tripPanel.locator('[data-trip-command=start]');
await start.click();
await page.waitForFunction(()=>mock.controls.length>0);
assert.equal(await page.evaluate(()=>mock.controls[0].vehicleId),'car-a');
assert.equal(await page.evaluate(()=>mock.controls[0].command),'start');
await page.waitForFunction(()=>document.querySelector('#tripTrackingPanel [data-trip-command=pause]')?.disabled===false);
assert.equal(await start.isDisabled(),true);
const dbLock=await page.evaluate(async()=>{const db=await TablohActiveVehicle.open();try{await TablohActiveVehicle.select(db,'car-b');return 'allowed'}catch(e){return e.message}finally{db.close()}});assert.equal(dbLock,'active-trip-vehicle-locked');
await tripPanel.locator(':scope > summary').click();
const navigationPanel=page.locator('#navigationPanel');
if(!await navigationPanel.evaluate(p=>p.open))await navigationPanel.locator(':scope > summary').click();
assert.equal(await navigationPanel.evaluate(p=>p.open),true);

await page.route('https://tile.openstreetmap.org/**',route=>route.abort());
await page.evaluate(()=>{window.navSummaries=[];window.navVoice=[];window.addEventListener('tabloh-drive-navigation-summary',event=>navSummaries.push(event.detail));const available=Capacitor.isPluginAvailable,register=Capacitor.registerPlugin;Capacitor.isPluginAvailable=name=>name==='TablohNavigation'||available(name);Capacitor.registerPlugin=name=>name==='TablohNavigation'?{async speak(utterance){navVoice.push(utterance)},async stop(){}}:register(name)});
await page.route('https://router.project-osrm.org/**',async request=>{
 const [from,to]=request.request().url().split('/driving/')[1].split('?')[0].split(';').map(x=>x.split(',').map(Number));
 const turn=[from[0]+.0008,from[1]];await request.fulfill({json:{code:'Ok',routes:[{distance:1000,duration:120,geometry:{type:'LineString',coordinates:[from,turn,to]},legs:[{steps:[{distance:77,name:'Synthetic test road',maneuver:{type:'depart',location:from}},{distance:923,name:'Fixture turn street',maneuver:{type:'turn',modifier:'left',location:turn}},{name:'Test destination',maneuver:{type:'arrive',location:to}}]}]}]}});
});
page.once('dialog',dialog=>dialog.accept());
await page.getByRole('button',{name:'Choose on map',exact:true}).click();
await page.getByRole('button',{name:'My location',exact:true}).click();
await page.waitForFunction(()=>document.getElementById('navigationPanel').textContent.includes('Location ready'));
await page.route('https://photon.komoot.io/api/**',async request=>{
 const params=new URL(request.request().url()).searchParams;
 assert.ok(['محطة مصر','محطه مصر'].includes(params.get('q')),'only original or normalized Arabic query is sent');
 assert.equal(params.has('lang'),false,'the public Photon instance rejects an explicit Arabic language override');
 await request.fulfill({json:{features:[{geometry:{type:'Point',coordinates:[31.246,30.062]},properties:{name:'محطة رمسيس',city:'القاهرة'}}]}});
});
await page.locator('#navDestination').fill('محطة مصر');
await page.getByRole('button',{name:'Search destination',exact:true}).click();
await page.getByRole('button',{name:/محطة رمسيس/}).waitFor();
await page.locator('#navDestination').fill('30.047,31.24');
await page.getByRole('button',{name:'Search destination',exact:true}).click();
await page.getByRole('button',{name:'Preview route',exact:true}).click();
await page.waitForFunction(()=>window.navSummaries.at(-1)?.phase==='preview');
const preview=await page.evaluate(()=>navSummaries.at(-1));
assert.equal(preview.points.length,3,'summary provides the actual preview geometry');
assert.match(preview.instruction,/guidance not started/);
assert.equal(await page.evaluate(()=>window.navVoice.length),0,'preview must not start speech');
assert.ok(await page.locator('.tabloh-map svg path').count()>0,'actual Leaflet route geometry must render');
const tripDownload=page.locator('.tabloh-trip-download');
// Current product only offers verified native map+road packages, never a legacy web package.
await tripDownload.getByText('No offline package for this trip',{exact:true}).waitFor();
assert.equal(await tripDownload.getByRole('button',{name:/Download trip (?:roads|package)/}).count(),0);
// Retain the transport regression on a same-origin, checksummed test-only graph.
const paused=await page.evaluate(async meta=>{const controller=new AbortController();try{
 await TablohRegionDownload.download(meta,{signal:controller.signal,onProgress:p=>{if(p.received>=131072)controller.abort()}});
 return false;
 }catch(e){return e.name==='AbortError'}},qaMeta);
assert.equal(paused,true);
const resumed=await page.evaluate(async meta=>{const saved=await TablohRegionDownload.resumableBytes(meta);
 const downloaded=await TablohRegionDownload.download(meta);
 await downloaded.complete();return {saved,pack:downloaded.pack,bytes:downloaded.bytes}},qaMeta);
assert.ok(resumed.saved>=131072&&resumed.saved<qaMeta.bytes);
assert.equal(resumed.bytes,qaMeta.bytes);
assert.equal(resumedRanges,1,'confirmed HTTP Range resumed the same test-only graph');
assert.deepEqual(resumed.pack,qaPack);
await page.getByRole('button',{name:'Start guidance',exact:true}).click();
await page.waitForFunction(()=>navSummaries.at(-1)?.phase==='guidance'&&navVoice.length===1);
const live=await page.evaluate(()=>({summary:navSummaries.at(-1),voice:navVoice[0]}));
assert.match(live.summary.instruction,/Turn left.*Fixture turn street/);assert.match(live.summary.distanceLabel,/ m$/);assert.equal(live.summary.turnDirection,'left');
assert.match(live.voice.text,/^In .* meters, Turn left/);assert.equal(live.voice.lang,'en');
assert.match(await page.locator('.tabloh-nav-progress').textContent(),/ETA/);
await page.getByRole('button',{name:'Stop guidance',exact:true}).click();
await page.waitForFunction(()=>navSummaries.at(-1)?.phase==='preview'&&window.navCallback===null);
const region={schema:'tabloh-offline-roads/1',profile:'motorcar-directed-turn-aware',id:'browser-test-only',name:'Synthetic test region',source:'https://example.test/test-only',license:'Test fixture',attribution:'Synthetic data, never production',updated:'2026-11-30',bounds:[31.23,30.04,31.25,30.06],nodes:[[31.2357,30.0444],[31.2367,30.0444]],edges:[[0,1,100,10,'Test road']]};
await page.getByRole('button',{name:'Navigation settings',exact:true}).click();
const navSettings=page.getByRole('dialog',{name:'Navigation settings'});
await navSettings.getByText('Downloaded maps',{exact:true}).click();
await navSettings.getByText('Import and manage road-only bundles',{exact:true}).click();
const regionInput=navSettings.getByLabel('Import roads bundle',{exact:true}),regionSelect=navSettings.getByRole('combobox',{name:'Local road bundle',exact:true});
await regionInput.setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(region))});
await page.waitForFunction(()=>document.querySelector('#navSettings select[aria-label="Local road bundle"]')?.value==='browser-test-only');
await navSettings.getByRole('button',{name:'Use downloaded roads',exact:true}).click();
assert.match(await navSettings.textContent(),/Using a legacy roads-only bundle; full map unavailable/);
await regionInput.setInputFiles({name:'resumed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(resumed.pack))});
await page.waitForFunction(id=>document.querySelector('#navSettings select[aria-label="Local road bundle"]')?.value===id,qaPack.id);
const localProof=await page.evaluate(async id=>{const db=await TablohActiveVehicle.open();try{
 const pack=await new Promise((resolve,reject)=>{const tx=db.transaction('settings'),r=tx.objectStore('settings').get('offlineRoads:'+id);tx.oncomplete=()=>resolve(r.result.value);tx.onabort=reject});
 const result=TablohOfflineRouting.route(pack,[31.2357,30.0444],[31.24,30.05]);return {distance:result.distance,points:result.geometry.coordinates.length}
 }finally{db.close()}},qaPack.id);
assert.ok(localProof.distance>1000&&localProof.points>20);
await navSettings.getByRole('button',{name:'Use downloaded roads',exact:true}).click();
await navSettings.getByRole('button',{name:'Close',exact:true}).click();
assert.equal(await page.locator('.tabloh-map .leaflet-tile-container').count(),0,'roads-only map must not use web tiles');
assert.ok(await page.locator('.tabloh-map canvas').count()>=1,'imported local graph renders offline');

console.log('PASS browser Drive apps, trip lock, navigation, Smart Offline Trip, offline map and Range resume');
await page.goto('http://127.0.0.1:'+server.address().port+'/qa-fixture/obd.html');
const obdHost=page.locator('#obdHost');
await page.waitForFunction(()=>document.getElementById('obdStatus').textContent.includes('Ready for manual connection'));
assert.equal(await obdHost.inputValue(),'','No adapter address should be inferred for a new vehicle');
await obdHost.fill('192.168.0.10');
await page.locator('#obdPort').fill('35000');
await page.locator('#obdConnect').click();
await page.waitForFunction(()=>obdMock.connected===true);
await page.locator('#obdRead').click();
await page.waitForFunction(()=>document.getElementById('obdSummary').textContent.includes('90 km/h')&&!document.getElementById('obdRead').disabled);
assert.ok((await page.locator('#obdResults').textContent()).includes('2000 rpm'));
console.log('PASS browser OBD manual endpoint and synthetic speed/RPM');
await page.getByRole('button',{name:'Read advanced diagnostics',exact:true}).click();
await page.locator('#obdDiagnosticReport').getByText('P0133',{exact:true}).first().waitFor();
assert.equal(await page.locator('#obdDiagnosticReport').getByText('ON',{exact:true}).count(),1);
await page.getByText('Raw sensor responses',{exact:true}).click();
await page.getByLabel('Supported PID',{exact:true}).selectOption('01');
await page.getByRole('button',{name:'Read selected PID (raw response)',exact:true}).click();
await page.getByText(/PID 01 · Raw response/).waitFor();
assert.equal(await page.getByRole('button',{name:/Clear DTC/i}).count(),0);
assert.ok((await page.evaluate(()=>obdMock.commands)).every(({command})=>/^(?:01[0-9A-F]{2}|020[25]00|020[CD]00|03|07|0A)$/.test(command)), 'Drive dashboard used only read commands');
const mismatch=await page.evaluate(async()=>{const db=await TablohActiveVehicle.open();try{await TablohActiveVehicle.select(db,'car-b');return 'allowed'}catch(e){return e.message}finally{db.close()}});assert.equal(mismatch,'active-obd-vehicle-locked');
await page.locator('#obdDisconnect').click();await page.waitForFunction(()=>!obdMock.connected&&!document.getElementById('obdConnect').disabled);
await page.evaluate(()=>{obdMock.fail=true;obdMock.connectCalls=0;const old=setTimeout;window.setTimeout=(fn,ms,...args)=>old(fn,[2000,5000,10000].includes(ms)?10:ms,...args)});await page.getByLabel('Optional Bluetooth reconnect with verified binding, maximum 3 attempts').check();
assert.equal(await page.locator('#obdTransport').inputValue(),'wifi');
await page.locator('#obdConnect').click();
await page.waitForFunction(()=>obdMock.connectCalls>=1&&!document.getElementById('obdConnect').disabled);
await page.waitForTimeout(100);
assert.equal(await page.evaluate(()=>obdMock.connectCalls),1,'Wi-Fi must not reconnect autonomously even with Bluetooth retry selected');
assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:['220-app batching','lazy icons','authentication denies inventory','hidden search filtering','manual folder assignment','trip start vehicle binding','trip prevents vehicle switch','Leaflet route/ETA with simulated position','synthetic region import','checksummed synthetic package download and Range resume','offline routing on imported synthetic test graph','OBD PID and diagnostics UI on synthetic responses','discovered Mode01 raw inspection','Drive dashboard cannot clear DTCs','OBD vehicle switch guard','no automatic Wi-Fi reconnect'],pageErrors:errors}));await browser.close();server.close();})().catch(e=>{console.error(e);process.exit(1)});
