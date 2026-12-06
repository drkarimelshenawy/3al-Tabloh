'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes);}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});page.setDefaultTimeout(10000);
  const stamp=Date.now()-3600000, payload={schemaVersion:1,revision:1,fuel:{revision:1,publishedAt:stamp,effectiveAt:stamp,prices:{petrol80:20,petrol92:23.75,petrol95:25,diesel:21,cng:11}},features:{assistant:'hidden',drive:'hidden',autohome:'off'}};
  let offline=true; // Seed old user data before allowing the first publication.
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.endsWith('/api/v1/apps/altabloh/management'))return route.fulfill({status:offline?503:200,json:payload,headers:{'Access-Control-Allow-Origin':'*'}});
   return url.startsWith(origin)?route.continue():route.abort();
  });
  await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
  await page.evaluate(async version=>{
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
   const tx=db.transaction(['vehicles','settings','fuelEntries'],'readwrite'),finished=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
   tx.objectStore('vehicles').put({id:'managed-car',status:'active',make:'MG',model:'HS',year:2026,vehicleKind:'car',currentOdometer:10230,preferredFuel:'بنزين 92'});
   tx.objectStore('fuelEntries').put({id:'old-fuel',vehicleId:'managed-car',recordedAt:'2026-10-01T12:00:00Z',type:'fuel',fuelType:'بنزين 92',odometer:10000,liters:15,pricePerLiter:17,total:255});
   for(const [id,value] of [['activeVehicleId','managed-car'],['uiIntroVersion',version],['localProfile',{name:'QA',mode:'local'}],['fuelPrices',{'بنزين 92':17,'كهرباء':3.65}]])tx.objectStore('settings').put({id,value,updatedAt:'2026-10-01T12:00:00Z'});
   await finished;db.close();
  },require('../package.json').version);
  offline=false;
  await page.goto(origin+'/index.html#/tools');
  await page.locator('.vehicle-tools-hub').waitFor();
  await page.evaluate(()=>window.TablohManagement.refresh({force:true}));
  await page.waitForFunction(()=>window.TablohManagement.get()?.revision===1);
  assert.equal(await page.locator('.tools-assistant').isVisible(),false);
  await page.evaluate(()=>{location.hash='#/tools/assistant'});
  await page.waitForFunction(()=>location.hash==='#/tools');
  await page.goto(origin+'/index.html#/module/cockpit?panel=autohome');
  await page.locator('[data-managed-off=autohome]').waitFor();
  for(const mode of ['drive','autohome']){
   await page.goto(origin+'/cockpit/index.html?mode='+mode);
   await page.waitForFunction(()=>document.documentElement.dataset.managedCockpitBlocked==='true');
   assert.equal(await page.locator('#cockpit').isVisible(),false);
   assert.equal(await page.locator('#tabloh-startup').count(),0);
  }
  await page.goto(origin+'/index.html#/refuel');await page.locator('#fuelSheet').waitFor();
  assert.equal(await page.locator('#rfPrice').inputValue(),'23.75');
  await page.locator('#rfOfficialPriceNotice').waitFor();
  await page.goto(origin+'/index.html#/settings/fuel');
  assert.equal(await page.locator('input[name="كهرباء"]').inputValue(),'3.65');
  await page.locator('input[name="بنزين 92"]').fill('24.35');
  await page.locator('#fuelSettings button').click();
  await page.waitForFunction(()=>document.body.textContent.includes('تم حفظ الأسعار'));
  await page.goto(origin+'/index.html#/refuel');await page.locator('#fuelSheet').waitFor();
  assert.equal(await page.locator('#rfPrice').inputValue(),'24.35');assert.equal(await page.locator('#rfOfficialPriceNotice').isVisible(),false);
  const original=await page.evaluate(()=>new Promise(resolve=>{
   const q=indexedDB.open('3alTablohDB');q.onsuccess=()=>{const db=q.result,get=db.transaction('fuelEntries').objectStore('fuelEntries').get('old-fuel');get.onsuccess=()=>{resolve(get.result);db.close()}};
  }));
  assert.equal(original.pricePerLiter,17);assert.equal(original.total,255);
  payload.revision=2;payload.features={assistant:'final',drive:'on',autohome:'hidden'};
  await page.goto(origin+'/index.html#/tools');
  await page.evaluate(()=>window.TablohManagement.refresh({force:true}));
  await page.waitForFunction(()=>window.TablohManagement.get()?.revision===2);
  await page.locator('.tools-assistant').click();
  await page.locator('#workshopChat').waitFor();assert.equal(await page.locator('[data-managed-beta]').isVisible(),false);
  offline=true;
  await page.goto(origin+'/index.html#/tools');
  await page.reload();await page.locator('.vehicle-tools-hub').waitFor();
  assert.equal(await page.locator('.tools-assistant').isVisible(),true);assert.equal(await page.locator('[data-short=autohome]').getAttribute('hidden'),'');
  console.log('PASS Chromium: management states, direct cockpit/assistant access, official/manual prices, previous record, offline, once-only notice');
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
