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
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,760]]){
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
     const stamp='2026-10-01T10:00:00.000Z';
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
   const form=page.locator('#maintDoneForm'),description=form.locator('[name=repairDescription]');
   const choose=kind=>form.locator('[data-kind='+kind+']').click();
   await form.locator('#itemFold summary').click();
   await form.locator('#maintCatalogSearch').fill(lang==='ar'?'فلتر الزيت':'oil filter');
   await form.locator('.maint-catalog-option').getByText(lang==='ar'?'فلتر الزيت':'Oil filter',{exact:true}).click();
   await form.locator('#itemFold summary').click();
   await form.locator('#scheduleFold summary').click();
   await form.locator('[data-next-toggle]').check();
   await form.locator('[data-km]').fill('0');
   await choose('repair');
   assert.equal(await form.locator('#periodicMaintFields').isHidden(),true);
   assert.equal(await form.locator('#scheduleFold').isHidden(),true);
   assert.equal(await form.locator('#extraFold').evaluate(x=>x.open),false);
   assert.equal(await form.locator('#costFold').evaluate(x=>x.open),false);
   assert.ok(await form.locator('[data-km]').isDisabled());
   assert.equal(await description.getAttribute('required'),'');
   await form.locator('.maint-save-row button').click();
   assert.equal(await form.isVisible(),true);
   assert.equal(await description.evaluate(x=>x.validity.valueMissing),true);
   const repair=lang==='ar'?'تغيير طلمبة المياه وإصلاح تسريب':'Replaced the water pump and fixed a leak';
   await description.fill(repair);
   await choose('periodic');assert.equal(await description.isDisabled(),true);
   await choose('repair');assert.equal(await description.inputValue(),repair);
   await form.locator('[name=odo]').fill('700');
   await form.locator('[name=date]').fill('2026-11-15');
   await form.locator('#costFold summary').click();
   await form.locator('[name=parts]').fill('133.50');await form.locator('[name=labor]').fill('25');
   await form.locator('#costFold summary').click();
   await form.locator('#extraFold summary').click();
   await form.locator('[name=place]').fill('QA Service');await form.locator('[name=notes]').fill('QA note');
   await form.locator('#maintAttachments input[type=file]').setInputFiles({name:'test-receipt.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% QA fixture\n%%EOF')});
   await form.locator('.attachment-open b').getByText('PDF',{exact:true}).waitFor();
   await form.locator('#extraFold summary').click();
   const geometry=await form.evaluate(f=>{const body=f.querySelector('.maint-record-body'),footer=f.querySelector('.maint-save-row').getBoundingClientRect();return {width:body.scrollWidth-body.clientWidth,bodyBottom:body.getBoundingClientRect().bottom,footerTop:footer.top,footerBottom:footer.bottom,height:innerHeight}});
   assert.ok(geometry.width<=1&&geometry.bodyBottom<=geometry.footerTop+1&&geometry.footerBottom<=geometry.height+1,JSON.stringify(geometry));
   if(lang==='ar'&&process.env.MAINT_REPAIR_CAPTURE){await form.locator('.maint-record-body').evaluate(x=>{x.scrollTop=0;document.activeElement?.blur()});await page.screenshot({path:process.env.MAINT_REPAIR_CAPTURE,animations:'disabled'});}
   await form.locator('.maint-save-row button').click();
   await page.locator('.toast').first().waitFor();const saveMessage=await page.locator('.toast').first().textContent();assert.match(saveMessage,/تم تسجيل الصيانة|Maintenance saved/);await form.waitFor({state:'detached'});
   const saved=await page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result, tx=db.transaction(['maintenanceEntries','expenseEntries','vehicles']);let out={};for(let key of ['maintenanceEntries','expenseEntries','vehicles']){const r=tx.objectStore(key).getAll();r.onsuccess=()=>out[key]=r.result;}tx.oncomplete=()=>{db.close();resolve(out)};tx.onerror=()=>reject(tx.error)}}));
   assert.equal(saved.maintenanceEntries.length,1);const x=saved.maintenanceEntries[0];
   assert.equal(x.maintenanceKind,'repair');assert.equal(x.type,repair);assert.equal(x.total,158.5);assert.equal(x.odometer,700);assert.ok(x.recordedAt.startsWith('2026-11-15'));
   assert.equal(x.nextDueOdometer,null);assert.equal(x.nextDueDate,null);assert.equal(x.place,'QA Service');assert.equal(x.notes,'QA note');
   assert.equal(x.attachments[0].name,'test-receipt.pdf');assert.equal(x.attachments[0].type,'application/pdf');
   assert.equal(saved.vehicles.find(v=>v.id==='fixture-1').currentOdometer,700);
   const expense=saved.expenseEntries.find(row=>row.sourceRef===x.visitId);assert.equal(expense.amount,158.5);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: repair type switch and validation, fixed save, PDF attachment, cost, mileage and persisted records in Arabic and English');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
