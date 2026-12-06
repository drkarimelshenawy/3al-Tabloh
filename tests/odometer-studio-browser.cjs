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
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','expenseEntries','fuelEntries','odometerReadings'],'readwrite');
     const stamp='2026-10-01T10:00:00.000Z';
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'إم جي',model:'IM6',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     tx.objectStore('vehicles').put({id:'fixture-2',status:'inactive',make:'Toyota',model:'Corolla',year:2024,currentOdometer:23400,vehicleKind:'car',preferredFuel:'بنزين 95',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     for(const [i,reading] of [610,650,659,666].entries())tx.objectStore('odometerReadings').put({id:'fixture-reading-'+i,vehicleId:'fixture-1',reading,source:i===3?'maintenance':'manual',recordedAt:'2026-11-'+(10+i)+'T12:00:00.000Z'});
     tx.objectStore('expenseEntries').put({id:'fixture-exp',vehicleId:'fixture-1',amount:360,recordedAt:stamp,category:'مصروف',description:'QA expense',auto:false});
     tx.objectStore('fuelEntries').put({id:'fixture-fuel',vehicleId:'fixture-1',liters:28,total:490,odometer:666,recordedAt:'2026-11-13T12:00:00.000Z',fuelType:'بنزين 92',isFull:false});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.reload();
   const dashboard=page.locator('.tabloh-dashboard');await dashboard.waitFor();
   await dashboard.locator('#odoQuick').click();
   const form=page.locator('#odoCluster'), read=form.locator('#odoDigits'), save=form.locator('.odo-save');await form.waitFor();
   const dial=form.locator('#odoOemDial'),needle=form.locator('#odoOemNeedle');await dial.waitFor();assert.equal(await dial.locator('text').count(),0);const resting=await needle.getAttribute('transform');
   const plus=form.locator('[data-dir="1"]'),minus=form.locator('[data-dir="-1"]');
   assert.equal(await save.isDisabled(),true);assert.equal(await minus.isDisabled(),true);
   assert.equal(await form.locator('#odoReadingList article:visible').count(),3);
   await form.locator('#odoHistoryToggle').click();assert.equal(await form.locator('#odoReadingList article:visible').count(),4);
   await form.locator('#odoHistoryToggle').click();assert.equal(await form.locator('#odoReadingList article:visible').count(),3);
   await plus.click();assert.match(await read.getAttribute('aria-label'),/676/);assert.match(await form.locator('#odoDelta').textContent(),lang==='ar'?/^الفرق: \+10 كم$/:/^Difference: \+10 km$/);assert.notEqual(await needle.getAttribute('transform'),resting);
   await form.locator('[data-amount="100"]').click();await plus.focus();await plus.press('Space');assert.match(await read.getAttribute('aria-label'),/776/);
   await minus.click();assert.match(await read.getAttribute('aria-label'),/676/);await form.locator('[data-amount="10"]').click();assert.equal(await form.locator('#odoDelta bdi').getAttribute('dir'),'ltr');
   if(lang==='ar'&&process.env.ODO_CAPTURE){await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:process.env.ODO_CAPTURE,animations:'disabled'});}
   await read.click();const manual=page.locator('#odoStudioManualForm'),input=manual.locator('#odoManualInput');
   await input.fill('665');await manual.locator('button.primary').click();assert.equal(await manual.locator('#odoDialogError').isVisible(),true);
   await input.fill('٩٬٩٩٩٬٩٩٩');await manual.locator('button.primary').click();await manual.waitFor({state:'detached'});assert.equal(await plus.isDisabled(),true);assert.match(await form.locator('#odoDelta').textContent(),/9,999,333/);
   const d=await form.locator('.odo-studio-reading').evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth,width:el.getBoundingClientRect().width,panel:el.closest('.odo-studio-panel').getBoundingClientRect().width}));
   assert.ok(d.width<d.panel&&d.scroll<=d.client+1,JSON.stringify(d));
   await read.click();await input.fill('٧٠٥');await manual.locator('button.primary').click();await manual.waitFor({state:'detached'});assert.match(await read.getAttribute('aria-label'),/705/);
   await save.click();await dashboard.waitFor();
   const changes=await page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction(['vehicles','odometerReadings']);const veh=tx.objectStore('vehicles').get('fixture-1'), rows=tx.objectStore('odometerReadings').getAll();tx.oncomplete=()=>{db.close();resolve({current:veh.result.currentOdometer,rows:rows.result})};tx.onerror=()=>reject(tx.error)}}));
   assert.equal(changes.current,705);assert.equal(changes.rows.filter(r=>r.reading===705&&r.source==='manual').length,1);
   await dashboard.locator('#odoQuick').click();await form.waitFor();
   await form.locator('[data-odo-edit=fixture-reading-3]').click();const edit=page.locator('#odoEditForm');await edit.locator('[name=reading]').fill('667');await edit.locator('button.primary').click();await edit.locator('#odoEditError').getByText(lang==='ar'?/مرتبطة/:/linked/).waitFor();
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: studio odometer +/- and keyboard, Arabic digit entry, upper bound, history and linked-record protection');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
