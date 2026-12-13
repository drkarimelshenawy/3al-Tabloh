'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(b)}
  catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
  const origin='http://127.0.0.1:'+server.address().port;
  for(const [theme,lang,width,native] of [['light','ar',390,true],['dark','ar',390,true],['dark','en',320,true],['light','en',780,false]]){
   const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.fallback():r.abort());
   if(!native)await page.route('**/assets/native-platform.js',r=>r.fulfill({contentType:'text/javascript',body:''}));
   await page.route('**/assets/appcore-release.mjs',async r=>{
    const orig=await r.fetch();
    const body=await orig.text();
    await r.fulfill({response:orig,body:body+'\nglobalThis.aboutChecks=0;globalThis.TablohAppCoreUpdate={...globalThis.TablohAppCoreUpdate,checkForeground:async()=>null,check:async()=>{globalThis.aboutChecks++;return null}};'});
   });
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),updatedAt=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'Toyota',model:'Corolla',year:2024,vehicleKind:'car',currentOdometer:54000,updatedAt,createdAt:updatedAt});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);
   await page.goto(origin+'/index.html#/settings/about');
   await page.reload();
   const about=page.locator('.settings-about');await about.waitFor();
   assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
   assert.equal((await about.locator('.settings-about-version').textContent()).trim().split(/\s+/).at(-1),require('../package.json').version);
   const logo=about.locator('.about-wordmark img');
   await logo.evaluate(img=>img.decode());
   const filter=await logo.evaluate(img=>getComputedStyle(img).filter);
   assert.equal(filter.includes('night-wordmark'),theme==='dark');
   const art=about.locator('.about-developer-art img:visible');
   assert.equal(await art.count(),1);
   assert.match(await art.getAttribute('src'),new RegExp('ka-'+theme+'\\.webp$'));
   await art.evaluate(img=>img.decode());
   assert.equal(await about.locator('nav a').count(),3);
   const fit=await about.evaluate(el=>{
    const rect=el.getBoundingClientRect(),logo=el.querySelector('.about-wordmark').getBoundingClientRect();
    return rect.width>=el.scrollWidth-1&&Math.abs((rect.x+rect.width/2)-(logo.x+logo.width/2))<2;
   });
   assert.ok(fit,'wordmark is centered with no horizontal overflow');
   const update=about.locator('.settings-about-update');
   assert.equal(await update.count(),native?1:0);
   if(process.env.TABLOH_ABOUT_CAPTURES&&width===390)await page.screenshot({path:path.join(process.env.TABLOH_ABOUT_CAPTURES,'about-'+theme+'.png')});
   if(native){
    assert.equal(await page.evaluate(()=>aboutChecks),0);
    await update.click();
    await page.locator('#settingsUpdate[data-state="current"]').waitFor();
    assert.equal(await page.evaluate(()=>aboutChecks),1);
    // The manual update flow is now a modal, not a separate settings page.
    await page.locator('#settingsUpdate #updateLater').click();
    await page.locator('#settingsUpdate').waitFor({state:'hidden'});
    await page.waitForURL('**#/settings/about');
    await about.waitFor();
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS centered About; Android manual check and return; Web, light/dark, Arabic/English and phone/tablet.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
