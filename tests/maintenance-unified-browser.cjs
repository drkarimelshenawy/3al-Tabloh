'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const data=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(data);}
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
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','expenseEntries','fuelEntries','maintenanceEntries'],'readwrite');
     const stamp='2026-10-01T10:00:00.000Z';
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'إم جي',model:'IM6',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     tx.objectStore('vehicles').put({id:'fixture-2',status:'inactive',make:'Toyota',model:'Corolla',year:2024,currentOdometer:23400,vehicleKind:'car',preferredFuel:'بنزين 95',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.objectStore('maintenanceEntries').put({id:'legacy-test-plan',vehicleId:'fixture-1',type:'فلتر الوقود',maintenanceKind:'periodic',status:'planned',dueMode:'km',nextDueOdometer:23000,nextDueDate:null,total:0,recordedAt:stamp});
     tx.objectStore('expenseEntries').put({id:'fixture-exp',vehicleId:'fixture-1',amount:360,recordedAt:stamp,category:'مصروف',description:'QA expense',auto:false});
     tx.objectStore('fuelEntries').put({id:'fixture-fuel',vehicleId:'fixture-1',liters:28,total:490,odometer:666,recordedAt:stamp,fuelType:'بنزين 92',isFull:false});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.reload();
   const dashboard=page.locator('.tabloh-dashboard');await dashboard.waitFor();
   const form=page.locator('#maintUnifiedForm'), search=form.locator('#maintCatalogSearch'), save=form.locator('[type=submit]');
   const state=m=>form.locator('[data-maint-state='+m+']'), due=m=>form.locator('[data-maint-due='+m+']');
   async function open(){
    await dashboard.waitFor();await page.locator('#homeFab').click();await page.locator('[data-fab=maintenance]').click();await form.waitFor();
    assert.equal(await save.isDisabled(),true);assert.equal(await form.locator('#unifiedDue').isHidden(),true);
   }
   async function pick(query,label){await search.fill(query);await form.locator('.maint-catalog-option').getByText(label,{exact:true}).click();await form.locator('#maintCatalogDone').click()}
   async function dbRows(){return page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result, tx=db.transaction(['maintenanceEntries','expenseEntries','vehicles']);let out={};for(let key of ['maintenanceEntries','expenseEntries','vehicles']){const r=tx.objectStore(key).getAll();r.onsuccess=()=>out[key]=r.result;}tx.oncomplete=()=>{db.close();resolve(out)};tx.onerror=()=>reject(tx.error)}}))}
   const odo=rows=>rows.vehicles.find(v=>v.id==='fixture-1').currentOdometer;
   await open();
   await pick(lang==='ar'?'طلمبة المياه':'water pump',lang==='ar'?'طرمبة المياه':'Water pump');
   await pick(lang==='ar'?'خرطوم الردياتير':'radiator hose',lang==='ar'?'خرطوم الردياتير':'Radiator hose');
   assert.equal(await form.locator('#maintSelectedItems button').count(),2);
   await state('done').click();assert.equal(await form.locator('#unifiedRecurring').isChecked(),false);
   await form.locator('#unifiedCost summary').click();await form.locator('[name=parts]').fill('850');await form.locator('[name=labor]').fill('150');
   await form.locator('#unifiedCost summary').click();
   await form.locator('[name=odo]').fill('700');await form.locator('#unifiedExtras summary').click();
   await form.locator('[name=workDescription]').fill('Leak repaired');
   await form.locator('#unifiedExtras summary').click();
   await save.click();await form.waitFor({state:'detached'});
   let r=await dbRows();const once=r.maintenanceEntries.filter(x=>x.status==='completed');assert.equal(once.length,2);assert.ok(once.every(x=>x.maintenanceKind==='oneoff'&&x.nextDueDate===null&&x.nextDueOdometer===null));assert.equal(new Set(once.map(x=>x.visitId)).size,1);assert.equal(once.reduce((n,x)=>n+x.total,0),1000);assert.ok(r.maintenanceEntries.some(x=>x.workDescription==='Leak repaired'));assert.equal(odo(r),700);
   const smart=await page.evaluate(()=>{const v={id:'fixture-1',vehicleKind:'car',currentOdometer:700};const base=TablohSmart.initial(v,'2026-12-06');const settings={...base,enabled:true};const row={type:'زيت المحرك',status:'completed',odometer:700,recordedAt:'2026-12-06T12:00:00Z'};
    return [TablohSmart.buildPlans(v,settings,[{...row,maintenanceKind:'oneoff'}],'2026-12-06').some(x=>x.smartKey==='engineOil'),TablohSmart.buildPlans(v,settings,[{...row,maintenanceKind:'periodic'}],'2026-12-06').some(x=>x.smartKey==='engineOil')]});
   assert.deepEqual(smart,[false,true]);
   const nExpenses=r.expenseEntries.length;assert.equal(r.expenseEntries.filter(x=>x.source==='maintenance').length,1);
   await open();await pick(lang==='ar'?'فلتر الزيت':'oil filter',lang==='ar'?'فلتر الزيت':'Oil filter');
   await state('done').click();await form.locator('#unifiedRecurring').check();await due('both').click();
   await form.locator('[name=dueOdo]').fill('10000');await form.locator('[name=dueDate]').fill('2030-05-12');
   await state('planned').click();assert.equal(await form.locator('#unifiedRecurring').isHidden(),true);assert.equal(await form.locator('[name=date]').isDisabled(),true);
   await state('done').click();assert.equal(await form.locator('#unifiedRecurring').isChecked(),true);
   assert.equal(await form.locator('[name=dueDate]').inputValue(),'2030-05-12');assert.equal(await form.locator('[name=dueOdo]').inputValue(),'10000');
   const geom=await form.locator('[data-maint-due]').evaluateAll(buttons=>buttons.map(b=>b.getBoundingClientRect().top));assert.ok(geom.every(x=>x===geom[0]));
   if(lang==='ar'&&process.env.UNIFIED_MAINT_CAPTURE){await page.locator('.toast').first().waitFor({state:'detached'});await form.locator('.maint-record-body').evaluate(b=>{b.scrollTop=0;document.activeElement?.blur()});await page.screenshot({path:process.env.UNIFIED_MAINT_CAPTURE,animations:'disabled'});}
   await save.click();await form.waitFor({state:'detached'});r=await dbRows();const periodic=r.maintenanceEntries.find(x=>x.type==='فلتر الزيت');assert.equal(periodic.recurrenceMode,'km-date');assert.equal(periodic.nextDueDate,'2030-05-12');assert.equal(periodic.nextDueOdometer,10700);assert.equal(r.expenseEntries.length,nExpenses);
   await open();await pick(lang==='ar'?'فلتر الهواء':'air filter',lang==='ar'?'فلتر الهواء':'Air filter');
   await form.locator('#unifiedCost summary').click();await form.locator('[name=parts]').fill('450');await form.locator('#unifiedCost summary').click();
   await state('planned').click();await due('date').click();await form.locator('[name=dueDate]').fill('2030-07-19');
   assert.equal(await form.locator('[name=dueOdo]').isDisabled(),true);
   await save.click();await form.waitFor({state:'detached'});r=await dbRows();const plan=r.maintenanceEntries.find(x=>x.status==='planned'&&x.type==='فلتر الهواء');assert.equal(plan.type,'فلتر الهواء');assert.equal(plan.estimatedTotal,450);assert.equal(plan.total,0);assert.equal(plan.nextDueDate,'2030-07-19');assert.equal(plan.nextDueOdometer,null);assert.equal(r.expenseEntries.length,nExpenses);assert.equal(odo(r),700);
   await page.locator('[data-complete="'+plan.id+'"]').click();
   const legacy=page.locator('#maintDoneForm');await legacy.waitFor();assert.equal(await legacy.locator('[name=parts]').inputValue(),'0');assert.equal(await legacy.locator('#maintSelectedItems button').count(),1);
   await legacy.locator('#costFold summary').click();await legacy.locator('[name=parts]').fill('300');await legacy.locator('#costFold summary').click();await legacy.locator('.maint-save-row button').click();await legacy.waitFor({state:'detached'});
   r=await dbRows();assert.equal(r.maintenanceEntries.find(x=>x.id===plan.id).status,'fulfilled');assert.equal(r.maintenanceEntries.find(x=>x.status==='completed'&&x.type==='فلتر الهواء').total,300);assert.equal(r.expenseEntries.length,nExpenses+1);
   await page.evaluate(()=>location.hash='#/maintenance');await page.locator('[data-complete=legacy-test-plan]').click();
   await legacy.waitFor();assert.equal(await legacy.locator('#maintSelectedItems button').count(),1);
   await legacy.locator('.maint-save-row button').click();await legacy.waitFor({state:'detached'});r=await dbRows();
   assert.equal(r.maintenanceEntries.find(x=>x.id==='legacy-test-plan').status,'fulfilled');
   assert.equal(r.maintenanceEntries.filter(x=>x.type==='فلتر الوقود'&&x.status==='completed').length,1);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: unified maintenance entry, one-off, date+distance recurrence, planned estimate isolation and real plan completion (Arabic/English)');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
