'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(b)}
  catch{res.writeHead(404).end()}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,headless:true,args:['--no-sandbox']});
  const origin='http://127.0.0.1:'+server.address().port;
  for(const [lang,theme,width,embedded] of [['ar','light',390,true],['en','dark',320,true],['ar','dark',760,false]]){
   const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'}),errors=[],cockpit=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(new URL(r.url()).pathname==='/cockpit/index.html')cockpit.push(r.url())});
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('3at-lang',lang);localStorage.setItem('3at-theme',theme);
    globalThis.disconnectCalls=0;
    const wifi={connectionStatus:async()=>({connected:sessionStorage.getItem('qaSocket')==='open'}),
     connect:async()=>{sessionStorage.setItem('qaOpens',Number(sessionStorage.getItem('qaOpens')||0)+1);sessionStorage.setItem('qaSocket','open');return {connected:true}},
     disconnect:async()=>{globalThis.disconnectCalls++;sessionStorage.removeItem('qaSocket')},
     readPid:async({pid})=>({pid,raw:pid==='0C'?'41 0C 1F 40':'NO DATA'})};
    globalThis.Capacitor={isNativePlatform:()=>true,isPluginAvailable:n=>n==='TablohObdWifi',registerPlugin:()=>wifi,Plugins:{TablohObdWifi:wifi}};
   },{lang,theme});
   if(embedded){
    await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
    await page.evaluate(version=>new Promise((resolve,reject)=>{
     const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
     q.onsuccess=()=>{
      const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),updatedAt=new Date().toISOString();
      tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'Toyota',model:'Corolla',year:2024,vehicleKind:'car',currentOdometer:54000,updatedAt,createdAt:updatedAt});
      for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt});
      tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
     };
    }),require('../package.json').version);
    await page.goto(origin+'/index.html#/module/diagnostics');await page.reload();
   }else await page.goto(origin+'/diagnostics/index.html#connection');
   const module=embedded?page.frameLocator('.embedded-module-frame'):page;
   const overview=module.locator('#smart-obd'),view=module.locator('#obd-connection-view');
   if(embedded){
    await overview.waitFor();
    await module.locator('#q').fill('P0420');
    await module.locator('#obd-open-connection').click();
   }
   await view.waitFor();
   assert.equal(await overview.isVisible(),false);
   for(const id of ['#obd-connection-readings','#obd-connection-tools','.obd-connection-help'])assert.equal(await module.locator(id).evaluate(e=>e.open),false);
   assert.equal(await module.locator('.auto-stage,.runtime-bar,#tabloh-startup').count(),0);
   assert.equal(await view.evaluate(e=>e.scrollWidth<=Math.ceil(e.getBoundingClientRect().width)),true);
   assert.equal(await module.locator('#obdRead').isEnabled(),false);
   if(process.env.DIAG_CAPTURE&&width===390){
    await page.screenshot({path:path.join(process.env.DIAG_CAPTURE,'obd-connection.png')});
   }
   if(embedded&&width===390){
    await module.locator('#obdHost').fill('192.168.0.10');await module.locator('#obdConnect').click();
    await module.locator('.obd-connection-pill[data-connection=connected]').waitFor({state:'attached'});
    // The parent and diagnostics iframe have independent lock clients on the same origin.
    const adapterAvailable=()=>navigator.locks.request('tabloh-obd-adapter',{ifAvailable:true},lock=>Boolean(lock));
    assert.equal(await page.evaluate(adapterAvailable),false);
    await module.locator('#obd-connection-readings > summary').click();
    await module.locator('#obdRead').click();
    await module.locator('[data-pid="0C"][data-quality="live"]').waitFor();
    assert.match(await module.locator('[data-pid="0C"] .obd-sensor-value').textContent(),/٢٬٠٠٠|2,000|2000/);
   }
   assert.equal(await page.evaluate(()=>TablohPlatform.handleBack()),'diagnostics-overview');
   await overview.waitFor();
   assert.equal(await view.isVisible(),false);
   if(embedded){
    assert.match(page.url(),/#\/module\/diagnostics$/);
    assert.equal(await module.locator('#q').inputValue(),'P0420');
    if(width===390){
     await module.locator('#obd-connection-state[data-state=connected]').waitFor();
     assert.equal(await overview.evaluate(()=>window.disconnectCalls),0);
     if(process.env.DIAG_CAPTURE)await page.screenshot({path:path.join(process.env.DIAG_CAPTURE,'obd-overview.png')});
    }
   }
   await module.locator('#obd-open-connection').click();
   await view.waitFor();if(width===390){await module.locator('#obdDisconnect').click();assert.equal(await view.evaluate(()=>window.disconnectCalls),1);assert.equal(await page.evaluate(()=>navigator.locks.request('tabloh-obd-adapter',{ifAvailable:true},lock=>Boolean(lock))),true)}await module.locator('#obd-back-overview').click();await overview.waitFor();
   assert.deepEqual(cockpit,[]);assert.deepEqual(errors,[]);
   if(embedded&&width===390){
    await module.locator('#obd-open-connection').click();
    await module.locator('#obdConnect').click();
    const active='.obd-connection-pill[data-connection=connected]';
    await module.locator(active).waitFor({state:'attached'});
    await page.evaluate(()=>location.assign('./cockpit/index.html?mode=drive'));
    await page.locator(active).waitFor({state:'attached'});
    await page.locator('.auto-dock [data-auto-action=launcher]').click();
    await page.locator('.precision-choice').filter({hasText:'AutoHome'}).click();
    await page.locator(active).waitFor({state:'attached'});
    await page.locator('.precision-drive-entry').click();
    await page.locator(active).waitFor({state:'attached'});
    await page.evaluate(()=>location.assign('../index.html#/module/diagnostics'));
    await module.locator('#obd-connection-state[data-state=connected]').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('qaOpens')),'2');
    await module.locator('#obd-open-connection').click();await module.locator('#obdDisconnect').click();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('qaSocket')),null);
    await module.locator('#obdConnect').click();await module.locator(active).waitFor({state:'attached'});
    // Emulate the native layer losing the socket between screens.
    await page.evaluate(()=>{sessionStorage.removeItem('qaSocket');location.assign('./cockpit/index.html?mode=drive')});
    await page.waitForURL('**/cockpit/index.html?mode=drive');
    await page.waitForFunction(()=>!sessionStorage.getItem('3at:obd:handoff')&&document.querySelector('.obd-connection-pill')?.dataset.connection==='off');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('qaOpens')),'3');
    assert.deepEqual(errors,[]);
   }
   await page.close();
  }
  console.log('PASS diagnostic view stays in the same module; UI and Android Back; one confirmed native socket through diagnostics, Drive and AutoHome; lost sockets stay disconnected; Arabic/English; phone/tablet.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
