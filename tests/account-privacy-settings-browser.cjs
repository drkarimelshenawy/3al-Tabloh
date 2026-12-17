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
   const capture=process.env.TABLOH_ACCOUNT_SETTINGS_CAPTURE;
   const shot=async file=>{if(capture&&lang==='ar'&&width===390)await page.screenshot({path:capture+'/'+file,animations:'disabled'})};
   const plain=async file=>{const out=await file.path();return JSON.parse(await fs.readFile(out,'utf8'))};
   await page.locator('[data-settings=backup]').click();
   const account=page.locator('.account-settings-clean');await account.waitFor();
   assert.equal(await account.locator('#accountLogin').isVisible(),true);
   assert.equal(await account.locator('#driveBackup').count(),0);
   assert.ok(await account.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await shot('tabloh-backup-settings.png');
   const downloaded=page.waitForEvent('download');
   await account.locator('#export').click();
   const backup=await plain(await downloaded);
   assert.ok(backup.stores.vehicles.some(v=>v.id==='fixture'));
   await account.locator('.settings-account-storage summary').click();
   assert.equal(await account.locator('#persistStorage').isVisible(),true);
   await page.locator('#settingsBack').click();
   await page.locator("[data-settings=tabloh-chat]").waitFor();
   assert.equal(await page.locator('[data-settings=tabloh-chat] [data-icon=telegram]').count(),1);
   await page.locator('[data-settings=tabloh-chat]').click();
   const chat=page.locator('.chat-settings-clean');await chat.waitFor();
   assert.equal(await chat.locator('#chatStart').isDisabled(),true);
   assert.equal(await chat.locator('#chatNotice').isVisible(),false);
   assert.equal(await chat.locator('#chatRevoke').isVisible(),false);
   assert.ok(await chat.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await shot('tabloh-chat-settings.png');
   await chat.locator('.chat-settings-fold summary').first().click();
   assert.equal(await chat.locator('#chatNotice').isVisible(),true);
   assert.equal(await chat.locator('#chatNoticeSave').isDisabled(),true);
   await chat.locator('.chat-settings-fold summary').last().click();
   assert.equal(await chat.locator('#chatDeviceTransfer').isVisible(),true);
   assert.equal(await chat.locator('#chatRevoke').isDisabled(),true);
   await page.locator('#settingsBack').click();
   await page.locator('[data-settings=privacy-controls]').click();
   const privacy=page.locator('.privacy-settings-clean');await privacy.waitFor();
   await privacy.locator('#settingsRegistryStatus').waitFor();
   assert.ok(await privacy.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await shot('tabloh-privacy-settings.png');
   await privacy.locator('a[href="#/settings/data"]').click();
   await page.waitForURL(/#\/settings\/data$/);
   await page.locator('.data-delete-options').waitFor();
   const promptDone=new Promise(resolve=>page.once('dialog',async d=>{const confirm=d.type()==='confirm';await d.dismiss();resolve(confirm)}));
   await page.locator('.data-delete-options [data-delete=device]').click();
   assert.equal(await promptDone,true);
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height+': backup export, Telegram groups & disabled controls, privacy and deletion entry');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
