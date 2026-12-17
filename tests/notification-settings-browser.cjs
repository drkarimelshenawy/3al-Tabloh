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
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();

   const setting=(id)=>page.evaluate(id=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{const db=q.result,r=db.transaction('settings').objectStore('settings').get(id);r.onsuccess=()=>{db.close();resolve(r.result?.value??null)};r.onerror=()=>reject(r.error)};
   }),id);
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture',status:'active',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:100,vehicleKind:'car',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture'],['uiIntroVersion',version],['localProfile',{name:'Fixture',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);
   // Headless Chromium may deny OS notifications; stub delivery, not the settings handlers.
   if(lang==='en')await page.addInitScript(()=>{
    Object.defineProperty(Notification,'permission',{configurable:true,get:()=> 'granted'});
    navigator.serviceWorker.getRegistration=async()=>({active:true,showNotification:async(title,options)=>{window.notificationTestResult={title,options};}});
   });
   await page.goto(origin+'/index.html#/settings/notifications');
   const settings=page.locator('.notification-settings-v5'),toggle=settings.getByRole('switch').first();
   await settings.waitFor();
   assert.equal(await toggle.isChecked(),true);
   assert.equal(await settings.getByText(/تشخيص المحرك|Engine diagnostics/).count(),0);
   assert.equal(await settings.locator('#notificationTest').isVisible(),false);
   assert.equal(await settings.locator('.reminder-choice-grid label').count(),6);
   for(const label of await settings.locator('.reminder-choice-grid label').all()){
    assert.ok((await label.boundingBox()).height>=44);
    assert.ok(await label.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
   assert.ok(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   const custom=settings.locator('input[value="15"]');
   await custom.check();
   await settings.locator('#saveReminderLeads').click();
   await page.waitForFunction(()=>document.body.textContent.includes(document.documentElement.lang==='ar'?'تم حفظ مواعيد التذكير':'Reminder timing saved'));
   assert.deepEqual(await setting('reminderLeadDays'),[15,7,1,0]);
   await toggle.uncheck();
   await settings.getByRole('switch').first().waitFor();
   assert.equal(await setting('webNotificationsEnabled'),false);
   await page.reload();
   await settings.waitFor();
   assert.equal(await toggle.isChecked(),false);
   assert.equal(await custom.isChecked(),true);
   await toggle.check();
   await page.waitForFunction(()=>!document.getElementById("notificationPermission")?.disabled);
   assert.equal(await setting('webNotificationsEnabled'),true);
   await settings.locator('.notify-advanced>summary').click();
   assert.equal(await settings.locator('#notificationTest').isEnabled(),lang==='en');
   if(lang==='en'){
    await settings.locator('#notificationTest').click();
    await page.getByText('Test request sent',{exact:true}).waitFor();
    const result=await page.evaluate(()=>window.notificationTestResult);
    assert.equal(result?.title,'3al-Tabloh test');
    assert.match(result.options.data.url,/#\/settings\/notifications$/);
   }
   await settings.locator('.notify-technical>summary').click();
   assert.ok(await settings.locator('.notify-technical dl').isVisible());
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
