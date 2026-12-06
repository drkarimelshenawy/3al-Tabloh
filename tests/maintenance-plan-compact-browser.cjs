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
   const q=page.locator('#maintPlanForm'), item=q.locator('[name=item]'), opts=q.locator('.maint-plan-option');
   async function checkMode(mode){
    assert.deepEqual(await q.locator('[data-due]').evaluateAll(el=>el.map(b=>b.getAttribute('aria-pressed'))),['km','date','both'].map(m=>String(m===mode)));
    assert.equal(await q.locator('#dueKm').isVisible(),mode!=='date');
    assert.equal(await q.locator('#dueDate').isVisible(),mode!=='km');
    assert.equal(await q.locator('[name=dueOdo]').isDisabled(),mode==='date');
    assert.equal(await q.locator('[name=dueDate]').isDisabled(),mode==='km');
    assert.equal(await q.locator('#maintPlanFirst').isVisible(),mode==='both');
   }
   async function savedRows(){
    return page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,r=db.transaction('maintenanceEntries').objectStore('maintenanceEntries').getAll();r.onsuccess=()=>{db.close();resolve(r.result)}}}));
   }
   for(const mode of ['both','km','date']){
    await dashboard.waitFor();await open('#maintPlan');await q.waitFor();await checkMode('km');
    assert.ok((await q.locator('[data-due]').evaluateAll(btns=>btns.map(b=>b.getBoundingClientRect().top))).every((x,i,a)=>x===a[0]));
    assert.equal(await q.locator('.maint-plan-notes').evaluate(x=>x.open),false);
    await item.fill(lang==='ar'?'فحمات':'brake pads');await opts.getByText(lang==='ar'?'تيل الفرامل':'Brake pads',{exact:true}).click();
    assert.equal(await q.locator('#maintPlanResults').isVisible(),false);
    await q.locator('[data-due=both]').click();await checkMode('both');
    await q.locator('[name=dueOdo]').fill('18000');await q.locator('[name=dueDate]').fill('2027-03-10');
    if(mode!=='both'){await q.locator('[data-due='+mode+']').click();await checkMode(mode)}
    const data=await q.evaluate(form=>Object.fromEntries(new FormData(form)));
    assert.equal('dueOdo' in data,mode!=='date');assert.equal('dueDate' in data,mode!=='km');
    if(mode==='both'){
     assert.ok(await q.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     if(lang==='ar'&&process.env.MAINT_PLAN_CAPTURE)await page.screenshot({path:process.env.MAINT_PLAN_CAPTURE,animations:'disabled'});
     await q.locator('.maint-plan-notes summary').click();await q.locator('[name=notes]').fill('QA note');await q.locator('.maint-plan-notes summary').click();
    }
    await q.locator('button.primary').click();await q.waitFor({state:'detached'});
    let row=(await savedRows()).find(row=>row.dueMode===mode);
    assert.equal(row.type,'تيل الفرامل');assert.equal(row.nextDueOdometer,mode==='date'?null:18000);assert.equal(row.nextDueDate,mode==='km'?null:'2027-03-10');assert.equal(row.notes,mode==='both'?'QA note':'');
    if(mode==='both'){
     const source=await fs.readFile(path.join(root,'assets/app.js'),'utf8');
     const productionState=source.match(/^function maintState\(v,m\)\{[^\n]+\}/m)?.[0];assert.ok(productionState);
     const status=require('node:vm').runInNewContext('('+productionState+')');
     const day=d=>new Date(Date.now()+d*864e5).toISOString().slice(0,10);
     const states=[status({currentOdometer:20000},{...row,nextDueDate:day(100)}),status({currentOdometer:666},{...row,nextDueDate:day(-5)}),status({currentOdometer:666},{...row,nextDueDate:day(100)})];
     assert.deepEqual(states,['overdue','overdue','upcoming']);
    }
    await page.locator('[data-nav=home]').click();
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: compact upcoming maintenance, all 3 due modes, conditional persisted fields, Arabic and English');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
