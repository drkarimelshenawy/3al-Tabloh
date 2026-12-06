'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(await fs.readFile(f));}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
 try{
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,568],['dark','ar',1024,350]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),outbound=[];
   page.route('**/*',r=>{if(r.request().url().startsWith(origin))return r.continue();outbound.push(r.request().url());return r.abort()});
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','maintenanceEntries'],'readwrite');
     const stamp='2026-10-08T12:00:00Z';
     for(const id of ['fixture-1','fixture-2'])tx.objectStore('vehicles').put({id,make:'MG',model:id==='fixture-1'?'HS':'ZS',year:2026,currentOdometer:27395,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     for(const r of [
      {id:'filter',vehicleId:'fixture-1',type:'فلتر الزيت',status:'completed',recordedAt:stamp,odometer:27119,nextDueOdometer:37481},
      {id:'housing',vehicleId:'fixture-1',type:'بيت فلتر الزيت',status:'completed',recordedAt:'2026-11-04T12:00:00Z',odometer:27299},
      {id:'other',vehicleId:'fixture-2',type:'فلتر الزيت',status:'completed',recordedAt:'2026-11-05T12:00:00Z',odometer:27301},
     ])tx.objectStore('maintenanceEntries').put(r);
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.goto(origin+'/index.html#/tools');
   await page.locator('a[href="#/tools/assistant"]').last().click();
   const chat=page.locator('#workshopChat');await chat.waitFor();
   assert.equal(await page.locator('.sheet-shade').count(),0);
   assert.equal(await chat.locator('select[name=source] option[value=trial]').evaluate(option=>option.disabled),true);
   await chat.locator('button[data-prompt]').first().click();
   await chat.locator('button[type=submit]').click();
   const reply=chat.locator('[data-kind=answer]').last();await reply.waitFor();
   const content=(await reply.textContent()).replaceAll(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,٬]/g,'');
   assert.match(content,/27119/);assert.match(content,/37481/);assert.doesNotMatch(content,/27299|27301/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(outbound.some(url=>/openrouter|workshop\/ask/.test(url)),false);
   if(process.env.WORKSHOP_QA_SCREENSHOT&&width===390)await page.screenshot({path:process.env.WORKSHOP_QA_SCREENSHOT,fullPage:true});
   await page.locator('.workshop-assistant-top a').click();await page.locator('.vehicle-tools-hub').waitFor();
   console.log('PASS',lang,theme,width,height);
   await page.close();
  }
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
