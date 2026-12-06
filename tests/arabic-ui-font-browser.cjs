'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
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
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','ar',320,690],['light','en',390,844],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1.3,serviceWorkers:'block'}),errors=[];
   page.setDefaultTimeout(10500);
   page.on('pageerror',e=>errors.push(e.message));const fonts=[];page.on('request',r=>{if(r.resourceType()==='font')fonts.push(r.url())});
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
   const testArabic=lang==='ar';
   await page.evaluate(()=>document.fonts.ready);
   const cssFamily=el=>el.evaluate(e=>getComputedStyle(e).fontFamily);
   assert.equal((await cssFamily(page.locator('body'))).includes('Tabloh Arabic'),testArabic);
   await dashboard.locator('.dashboard-shortcuts a[href="#/cars"]').click();
   const garage=page.locator('.tabloh-garage-banner h1');await garage.waitFor();
   await page.locator('.garage-shutter').waitFor({state:'detached'});
   await page.evaluate(()=>document.fonts.ready);
   assert.equal((await cssFamily(garage)).includes('Tabloh Arabic'),testArabic);
   assert.equal((await garage.textContent()).trim(),testArabic?'الجراچ':'The Garage');
   if(testArabic){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');await cdp.send('CSS.enable');
    const {root:r}=await cdp.send('DOM.getDocument');
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:r.nodeId,selector:'.tabloh-garage-banner h1'});
    const {fonts:used}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.ok(used.some(x=>x.isCustomFont&&/Noto Sans Arabic/.test(x.familyName)&&x.glyphCount>=5),JSON.stringify(used));
    assert.ok(fonts.some(u=>u===origin+'/assets/fonts/noto-sans-arabic-ui.woff2'));
    assert.ok(fonts.every(u=>u.startsWith(origin)));
    if(width===390&&process.env.ARABIC_FONT_CAPTURE)await page.screenshot({path:process.env.ARABIC_FONT_CAPTURE,animations:'disabled'});
   }else assert.equal(fonts.length,0);
   const sizes=await page.evaluate(()=>{const frame=document.querySelector('.app-scroll'),nav=document.querySelector('.app-frame>nav');return {view:frame.clientWidth,wide:frame.scrollWidth,labels:[...nav.querySelectorAll('button span')].map(x=>x.getBoundingClientRect().bottom),edge:nav.getBoundingClientRect().bottom}});
   assert.ok(sizes.wide<=sizes.view+1&&sizes.labels.every(n=>n<=sizes.edge+1),JSON.stringify(sizes));
   await page.locator('nav [data-nav=home]').click();await dashboard.waitFor();
   await page.locator('#homeFab').click();await page.locator('[data-fab=maintenance]').click();
   const form=page.locator('#maintUnifiedForm');await form.waitFor();
   assert.equal((await cssFamily(form.locator('#maintCatalogSearch'))).includes('Tabloh Arabic'),testArabic);
   await page.locator('.maint-record-sheet .sheet-close').click();await dashboard.locator('#odoQuick').click();
   const digits=page.locator('.odo-studio-reel').first();await digits.waitFor();assert.match(await cssFamily(digits),/monospace/);
   assert.doesNotMatch(await cssFamily(digits),/Tabloh Arabic/);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: locally rendered Arabic glyphs including چ, Arabic and English layouts, garage, maintenance form, unmodified instrument numerals');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
