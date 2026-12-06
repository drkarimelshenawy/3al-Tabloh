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

   await page.locator('.global-menu').click();
   await page.locator('.side-drawer [data-short=tools]').click();
   await page.locator('.tools-primary').waitFor();
   async function capture(route){
    if(process.env.WORKSHOP_CAPTURE){
     await page.evaluate(()=>document.fonts.ready);
     await page.screenshot({path:path.join(process.env.WORKSHOP_CAPTURE,'after-'+route+'-'+lang+'.png')});
    }
   }
   await capture('tools');
   await page.locator('#workshopAssistant').click();
   const chat=page.locator('.workshop-chat'),ask=chat.locator('input[name=question]');
   await ask.fill(lang==='ar'?'فلتر الوقود':'Fuel filter');await chat.locator('[type=submit]').click();
   await chat.getByText(/23[,٬]?000|٢٣[٬,]?٠٠٠/).waitFor();
   const prompt='When should I check tire pressure?';
   await page.route('https://openrouter.ai/api/v1/models',r=>r.fulfill({json:{data:[
    {id:'test/free:free',name:'Free model',pricing:{prompt:'0',completion:'0'},architecture:{output_modalities:['text']}},
    {id:'test/paid',name:'Paid model',pricing:{prompt:'1',completion:'1'},architecture:{output_modalities:['text']}}
   ]}}));
   await page.route('https://openrouter.ai/api/v1/chat/completions',r=>{
    const data=r.request().postDataJSON();assert.equal(data.model,'test/free:free');
    assert.deepEqual(data.provider.max_price,{prompt:0,completion:0,request:0});
    assert.equal(data.messages.length,2);assert.equal(data.messages.at(-1).content,prompt);
    return r.fulfill({json:{model:'test/free:free',choices:[{message:{content:'Fixture response'}}]}});
   });
   await chat.locator('[name=source]').selectOption('ai');
   await chat.locator('[name=model]').selectOption('test/free:free');assert.equal(await chat.locator('[name=model] option').count(),2);
   await chat.locator('[name=credential]').fill('mock-only');await ask.fill(prompt);await chat.locator('[type=submit]').click();
   await chat.getByText('Fixture response').waitFor();await page.locator('.sheet-close').click();
   await page.locator('[data-nav=maintenance]').click();const vehicle=page.locator('#workshopVehicle');
   await vehicle.waitFor();
   const geometry=await page.locator('#maintCards .maint-row-new').first().evaluate(row=>{
    const boxes=Object.fromEntries(['.maint-item-icon','.maint-row-copy','.smart-edit','.maint-inline-action'].map(k=>[k,row.querySelector(k).getBoundingClientRect().toJSON()]));
    const hero=document.querySelector('.workshop-heading');
    return {boxes,heroImage:getComputedStyle(hero).backgroundImage,pageWidth:innerWidth,actualWidth:document.documentElement.scrollWidth};
   });
   assert.match(geometry.heroImage,/workshop-bay-banner\.webp/);
   await page.evaluate(async()=>{const art=new Image();art.src='/assets/workshop-bay-banner.webp';await art.decode();if(!art.naturalWidth)throw Error('Missing workshop artwork')});
   const copy=geometry.boxes['.maint-row-copy'], art=geometry.boxes['.maint-item-icon'], edit=geometry.boxes['.smart-edit'], perform=geometry.boxes['.maint-inline-action'];
   assert.ok(copy.right<=art.left+1||copy.left>=art.right-1,'part illustration must not overlap the title or status');
   assert.ok(edit.height>=44&&perform.height>=44,'minimum touch target for both service actions');
   assert.ok(edit.left>=perform.right-1||edit.right<=perform.left+1,'service actions must not overlap');
   assert.ok(geometry.actualWidth<=geometry.pageWidth+1,'no horizontal page overflow');
   await capture('maintenance');
   await vehicle.selectOption('fixture-2');await page.waitForFunction(()=>document.querySelector('#workshopVehicle')?.disabled===false&&document.querySelectorAll('[data-edit-due]').length===0);
   await vehicle.selectOption('fixture-1');await page.locator('[data-edit-due=legacy-test-plan]').click();
   await page.locator('#editServiceDue [name=km]').fill('26000');await page.locator('#editServiceDue [type=submit]').click();
   await page.locator('#editServiceDue').waitFor({state:'detached'});await page.reload();
   await page.locator('[data-edit-due=legacy-test-plan]').click();assert.equal(await page.locator('#editServiceDue [name=km]').inputValue(),'26000');
   await page.locator('.sheet-close').click();await page.locator('[data-filter=overdue]').click();
   await page.getByText(/لا توجد بنود بهذه الحالة|No items with this status/).waitFor();
   await page.locator('[data-filter=all]').click();await page.locator('#addMaint').click();await page.locator('#maintUnifiedForm').waitFor();await page.locator('.sheet-close').click();
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS workshop selection, filters, due edit/reload, local lookup, free model routing and conversation isolation.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
