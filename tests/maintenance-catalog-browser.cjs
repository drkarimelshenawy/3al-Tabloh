'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{let data=await fs.readFile(f);if(f===path.join(root,'assets/app.js'))data=data.toString('utf8').replace(/\}\)\(\);\s*$/,'window.qaLegacyMaintenance=async mode=>{const v=await activeVehicle();if(mode==="plan")maintenancePlanForm(v);else maintenanceDoneForm(v);};})();');res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
 try{
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',360,760]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1.3,serviceWorkers:'block'}),errors=[];
   page.setDefaultTimeout(10500);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','expenseEntries','fuelEntries'],'readwrite');
     const stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'إم جي',model:'IM6',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     tx.objectStore('vehicles').put({id:'fixture-2',status:'inactive',make:'Toyota',model:'Corolla',year:2024,currentOdometer:23400,vehicleKind:'car',preferredFuel:'بنزين 95',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.objectStore('expenseEntries').put({id:'fixture-exp',vehicleId:'fixture-1',amount:360,recordedAt:stamp,category:'مصروف',description:'QA expense',auto:false});
     tx.objectStore('fuelEntries').put({id:'fixture-fuel',vehicleId:'fixture-1',liters:28,total:490,odometer:666,recordedAt:stamp,fuelType:'بنزين 92',isFull:false});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.reload();
   const dashboard=page.locator('.tabloh-dashboard');await dashboard.waitFor();
   const open=id=>page.evaluate(id=>window.qaLegacyMaintenance(id==='#maintPlan'?'plan':'done'),id);
   await open('#maintDone');
   const form=page.locator('#maintDoneForm'), input=form.locator('#maintCatalogSearch'), option=form.locator('.maint-catalog-option');
   await form.waitFor();assert.equal(await form.locator('#itemFold').evaluate(el=>el.open),false);
   await form.locator('#itemFold summary').click();await input.click();
   const initial=await option.allTextContents();assert.equal(initial.length,219);
   const cmp=new Intl.Collator(lang,{sensitivity:'base'});assert.deepEqual(initial,initial.slice().sort(cmp.compare));assert.equal(new Set(initial).size,initial.length);
   await input.fill(lang==='ar'?'فحمات':'rear brake pads');assert.ok(await option.count()>0);
   await option.getByText(lang==='ar'?'تيل الفرامل':'Rear brake pads',{exact:true}).click();
   assert.equal(await form.locator('#maintCatalogPopup').isVisible(),true);
   if(lang==='ar'&&process.env.MAINT_CATALOG_CAPTURE)await page.screenshot({path:process.env.MAINT_CATALOG_CAPTURE,animations:'disabled'});
   await input.fill(lang==='ar'?'فلتر الزيت':'oil filter');await option.getByText(lang==='ar'?'فلتر الزيت':'Oil filter',{exact:true}).click();
   const custom=lang==='ar'?'خامة اختبار نادرة':'Rare custom sample';
   await input.fill(custom);assert.equal(await option.count(),0);
   await form.locator('#maintCatalogAdd').click();assert.equal(await form.locator('#maintSelectedItems button').count(),3);
   await form.locator('#itemFold summary').click();assert.equal(await form.locator('#itemFold').evaluate(el=>el.open),false);
   await form.locator('#costFold summary').click();await form.locator('[name=parts]').fill('850');await form.locator('[name=labor]').fill('150');
   await form.locator('#costFold summary').click();let total=await form.locator('#maintCostSummary').textContent();assert.match(total,/1,000|١[٬,]٠٠٠/);
   await form.locator('#scheduleFold summary').click();assert.equal(await form.locator('#applySchedule').isVisible(),true);
   await form.locator('.item-schedule').first().locator('[data-next-toggle]').check();
   await form.locator('.item-schedule').first().locator('[data-mode=km]').click();
   await form.locator('.item-schedule').first().locator('[data-km]').fill('5000');
   await form.locator('#scheduleFold summary').click();
   assert.equal(await form.locator('#extraFold').evaluate(el=>el.open),false);
   await form.locator('.maint-save-row button').click();await form.waitFor({state:'detached'});
   const saved=await page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,r=db.transaction('maintenanceEntries').objectStore('maintenanceEntries').getAll();r.onsuccess=()=>{db.close();resolve(r.result)}}}));
   assert.equal(saved.length,3);assert.equal(saved.reduce((sum,row)=>sum+row.total,0),1000);assert.ok(saved.some(x=>x.type===custom));assert.ok(saved.some(x=>x.nextDueOdometer===5666));
   await dashboard.waitFor();await open('#maintPlan');
   await page.locator('#maintPlanSearchToggle').click();
   assert.equal(await page.locator('#maintPlanResults .maint-plan-option').count(),219);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: Arabic and English sorted maintenance catalog; aliases, selection, new item, cost, recurrence and persisted records');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
