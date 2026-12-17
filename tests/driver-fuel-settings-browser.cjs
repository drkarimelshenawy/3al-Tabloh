'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'.');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}
  catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,740],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'allow',reducedMotion:'reduce'});
   page.setDefaultTimeout(11000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{if(!localStorage.getItem('3at-theme'))localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();

   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture',status:'active',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:100,vehicleKind:'car',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture'],['uiIntroVersion',version],['localProfile',{name:'Fixture',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);


   await page.goto(origin+'/index.html#/settings');
   await page.locator('[data-settings=drivers]').click();
   const drivers=page.locator('.driver-settings-clean');
   await drivers.waitFor();
   await page.locator('#g3AddDriver').click();
   const form=page.locator('#g3DriverForm');
   await form.locator('[name=name]').fill('سائق تجريبي');
   await form.locator('[name=number]').fill('1001');
   await form.locator('[name=issueDate]').fill('2026-01-01');
   await form.locator('[name=expiryDate]').fill('2031-01-01');
   assert.equal(await form.locator('[name=vehicleIds]').isVisible(),false);
   await form.locator('.driver-form-more summary').click();
   await form.locator('[name=vehicleIds]').check();
   await form.locator('[name=notes]').fill('ملاحظة تجريبية');
   await form.locator('[data-doc-lead="15"]').check();
   await form.locator('[type=submit]').click();
   const card=drivers.locator('.settings-driver-card');
   await card.getByText('سائق تجريبي',{exact:true}).waitFor();
   assert.match(await card.innerText(),/1001/);
   assert.match(await card.innerText(),/Lanos/);
   await card.locator('[data-g3-edit]').click();
   assert.equal(await form.locator('[data-doc-lead="15"]').isChecked(),true);
   await form.locator('.driver-form-more summary').click();
   assert.equal(await form.locator('[name=vehicleIds]').isChecked(),true);
   assert.equal(await form.locator('[name=notes]').inputValue(),'ملاحظة تجريبية');
   await form.locator('[name=number]').fill('1002');
   await form.locator('[type=submit]').click();
   await card.getByText('1002',{exact:true}).waitFor();
   const capture=process.env.TABLOH_VEHICLE_SETTINGS_CAPTURE;
   if(capture&&lang==='ar'&&width===390){await page.waitForFunction(()=>!document.querySelector('.toast'));await page.screenshot({path:capture+'/tabloh-driver-settings.png',animations:'disabled'});}
   page.once('dialog',d=>d.dismiss());
   await card.locator('[data-g3-delete]').click();
   assert.equal(await card.count(),1);
   await page.locator('#settingsBack').click();
   await page.locator('[data-settings=fuel]').click();
   const fuel=page.locator('#fuelSettings'),rows=fuel.locator('.fuel-settings-row');
   await fuel.waitFor();
   assert.equal(await fuel.locator('.fuel-settings-group').count(),3);
   assert.equal(await rows.count(),6);
   for(const field of await rows.locator('input').all()){
    const box=await field.boundingBox();assert.ok(box.height>=44);assert.ok(box.width>=34);
   }
   assert.ok(await fuel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   const gas=fuel.locator('[name="غاز طبيعي"]'),electric=fuel.locator('[name="كهرباء"]');
   assert.match(await gas.locator('..').innerText(),/م³|m³/);
   assert.match(await electric.locator('..').innerText(),/ك\.و\.س|kWh/);
   if(capture&&lang==='ar'&&width===390)await page.screenshot({path:capture+'/tabloh-fuel-settings.png',animations:'disabled'});
   await gas.fill('13');await electric.fill('3.39');
   await fuel.locator('[type=submit]').click();
   await page.getByText(lang==='ar'?'تم حفظ الأسعار':'Prices saved',{exact:true}).waitFor();
   await page.reload();
   await fuel.waitFor();
   assert.equal(await gas.inputValue(),'13');assert.equal(await electric.inputValue(),'3.39');
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height+': driver create/edit, links, reminder, cancel delete; fuel groups/units and save/reload');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
