'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(404).end();try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'light'});
  page.setDefaultTimeout(20000);await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.addInitScript(()=>{localStorage.setItem('3at-lang','en');localStorage.setItem('3at-theme','light')});
  await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
  await page.evaluate(async version=>{
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
   const tx=db.transaction(['vehicles','settings'],'readwrite'),finished=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
   tx.objectStore('vehicles').put({id:'qa-appearance-car',status:'active',make:'MG',model:'HS',year:2026,vehicleKind:'car',currentOdometer:10230,preferredFuel:'بنزين 92'});
   for(const [id,value] of [['activeVehicleId','qa-appearance-car'],['uiIntroVersion',version],['localProfile',{name:'QA',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:'2026-10-01T12:00:00Z'});
   await finished;db.close();
  },require('../package.json').version);
  await page.goto(origin+'/diagnostics/index.html');await page.locator('#obd-health-state').waitFor({state:'attached'});
  const readHealth=()=>page.evaluate(()=>({verdict:document.getElementById('obd-health-state').textContent,caption:document.querySelector('.obd-health-caption').textContent,tyres:[...document.querySelectorAll('.obd-tyre-card')].map(n=>[n.dataset.status,n.querySelector('.obd-tyre-value').textContent]),fills:document.querySelectorAll('.obd-health-fill').length}));
  const original=await readHealth();assert.equal(original.fills,0);assert.equal(original.tyres.length,4);
  await page.goto(origin+'/design-studio/index.html?surface=app');await page.locator('#field-theme').waitFor();await page.selectOption('#field-theme','luxury');await page.selectOption('#field-display','dark-blue');await page.locator('#surface-save').click();
  await page.goto(origin+'/index.html#/settings/appearance');await page.locator('.gpro-appearance [data-p7-action=apply]').waitFor();await page.locator('.gpro-appearance [data-p7-action=apply]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.p7Theme==='luxury');
  const persisted=await page.evaluate(()=>TablohAppearanceRuntime.active(localStorage,'app')?.appearance.theme);assert.equal(persisted,'luxury');
  await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.p7Theme==='luxury');
  await page.goto(origin+'/diagnostics/index.html');await page.locator('#obd-health-state').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.documentElement.dataset.p7Theme==='luxury');
  const palette=await page.evaluate(()=>{const p=getComputedStyle(document.querySelector('#smart-obd'));return [p.getPropertyValue('--obd-accent').trim(),getComputedStyle(document.documentElement).getPropertyValue('--p7-accent').trim()]});
  assert.equal(palette[0],palette[1]);assert.ok(palette[1]);
  assert.deepEqual(await readHealth(),original,'theme must not change measurements or health verdict');
  await page.goto(origin+'/index.html#/settings/appearance');await page.locator('.gpro-appearance [data-p7-action=revert]').click();await page.waitForFunction(()=>!document.documentElement.dataset.p7Theme);
  await page.goto(origin+'/diagnostics/index.html');await page.locator('#obd-health-state').waitFor({state:'attached'});assert.equal(await page.locator('html').getAttribute('data-p7-theme'),null);assert.deepEqual(await readHealth(),original);
  console.log('PASS application profile activation, persistence, Vehicle Health palette and unchanged diagnostic evidence, rollback');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
