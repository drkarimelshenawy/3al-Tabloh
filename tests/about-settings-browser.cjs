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
   const nav=page.locator('[data-settings=about]');
   await nav.click();
   const about=page.locator('.settings-about');
   await about.waitFor();
   assert.equal(await about.locator('[data-appcore-update]').count(),0);
   assert.equal(await about.locator('.settings-about-version bdi').innerText(),require('../package.json').version);
   assert.equal(await about.locator('.settings-about-credit strong').innerText(),'K.A');
   assert.ok(await about.locator('.about-wordmark img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
   const links=about.getByRole('navigation').getByRole('link');
   assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(x=>x.getAttribute('href'))),['mailto:AppCore.web@gmail.com','privacy/','terms/']);
   for(const link of await links.all())assert.ok((await link.boundingBox()).height>=44);
   assert.ok(await about.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator('#settingsBack').click();
   await nav.waitFor();
   // Exercise the existing Android presentation branch without native or network calls.
   await page.evaluate(()=>{window.TablohNativeApp=true;window.TablohAppCoreUpdate={available:()=>false};});
   await nav.click();
   const update=about.locator('.settings-about-meta [data-appcore-update]');
   await update.waitFor();
   assert.ok((await update.boundingBox()).y<(await about.locator('.about-tagline').boundingBox()).y);
   if(process.env.TABLOH_ABOUT_CAPTURE&&lang==='ar'&&width===390){
    await page.evaluate(async()=>{await document.fonts.ready});
    await page.screenshot({path:process.env.TABLOH_ABOUT_CAPTURE,animations:'disabled'});
   }
   await update.click();await page.locator('#settingsUpdate').waitFor();
   assert.ok((await page.locator('#settingsUpdate').innerText()).includes(require('../package.json').version));
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height+': version, grouped links, original art/credit and Android update entry');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
