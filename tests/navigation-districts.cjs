'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const studio=await browser.newPage({serviceWorkers:'block'}),studioErrors=[];
  studio.on('pageerror',e=>studioErrors.push(e.message));
  await studio.goto(origin+'/design-studio/index.html');
  for(const surface of ['drive','autohome']){
   await studio.locator('#field-surface').selectOption(surface,{timeout:4000});
   const link=studio.locator('#nav-design-settings');
   assert.ok(await link.isVisible());
   assert.equal(await link.getAttribute('href'),'../cockpit/index.html?mode='+surface+'&navigationSettings=1');
  }
  assert.deepEqual(studioErrors,[]);await studio.close();
  for(const display of ['dark-blue','light'])for(const [width,height,mode,lang] of [[412,870,'drive','ar'],[900,430,'autohome','en']]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
   page.setDefaultTimeout(4500);
   const errors=[],remote=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{const url=r.request().url();if(!url.startsWith(origin)){remote.push(url.split('?')[0]);return r.abort()}return r.continue()});
   await page.addInitScript(({mode,lang,display})=>{
    const profile={version:1,surface:mode,theme:'titanium',display,clock:'analog',gauge:'theme',layout:mode==='drive'?'hybrid':'carmate',background:'none',date:true};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[mode]:profile}}));
    localStorage.setItem('3al-tabloh:nav-places:v1',JSON.stringify({home:[29.9,31.2],work:[29.904,31.202]}));
    localStorage.setItem('3at-lang',lang);localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
   },{mode,lang,display});
   await page.goto(origin+'/assets/offline-regions.json');
   await page.evaluate(()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('3alTablohDB',1);
    req.onupgradeneeded=()=>{for(const name of ['vehicles','settings'])req.result.createObjectStore(name,{keyPath:'id'})};
    req.onsuccess=()=>{req.result.close();resolve()};req.onerror=()=>reject(req.error);
   }));
   await page.goto(origin+'/cockpit/index.html?mode='+mode+'&navigationSettings=1');
   await page.waitForSelector('#navSettingsDialog[open]');
   const places=page.locator('[data-pack="poi-raml"]'),roads=page.locator('[data-pack="eg-raml"]');
   await page.locator('details:has(> .tabloh-districts)>summary').click();
   await places.click();
   await page.waitForSelector('[data-pack="poi-raml"][data-installed=true]');
   await roads.click();
   await page.waitForSelector('[data-pack="eg-raml"][data-installed=true]');
   await page.locator('.tabloh-districts').evaluate(el=>el.closest('details').scrollIntoView({block:'start'}));await page.locator('#navSettingsDialog').evaluate(el=>el.scrollTop-=55);
   assert.ok(await page.locator('#navSettingsDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/nav-'+mode+'-'+display+'.png'});
   await page.reload();
   await page.waitForSelector('[data-pack="poi-raml"][data-installed=true]',{state:'attached'});
   await page.waitForSelector('[data-pack="eg-raml"][data-installed=true]',{state:'attached'});
   await page.context().setOffline(true);remote.length=0;
   await page.evaluate(()=>document.dispatchEvent(new Event('tabloh-open-navigation-settings')));
   await page.locator('details:has(> .tabloh-itinerary)>summary').click();
   const list=page.locator('.tabloh-itinerary');
   await list.locator('button').first().click();
   await list.locator('select').selectOption('1');
   await list.locator('button').first().click();
   assert.equal(await list.locator('.tabloh-nav-tools').count(),3);
   await list.locator('.tabloh-nav-tools').last().locator('button').nth(1).click();
   assert.match(await list.locator('.tabloh-nav-tools').nth(1).innerText(),/Work|الشغل/);
   await list.locator('.tabloh-nav-tools').last().locator('button').last().click();
   assert.equal(await list.locator('.tabloh-nav-tools').count(),2);
   await page.locator('details:has(> .tabloh-districts)>summary').click();
   await roads.click();
   await page.evaluate(()=>document.querySelector('#navSettingsDialog').close());
   await page.evaluate(()=>{
    const field=document.querySelector('#navDestination');field.value='صيدلية الطيبي محطة الرمل';field.dispatchEvent(new Event('input',{bubbles:true}));
   });
   await page.waitForFunction(()=>document.querySelector('.tabloh-nav-results')?.textContent.includes('الطيبي'));
   await page.evaluate(()=>document.querySelector('.tabloh-nav-results button').click());
   assert.match(await page.locator('#navDestination').inputValue(),/أسامة الطيبي/);
   await page.evaluate(()=>document.dispatchEvent(new Event('tabloh-open-navigation-map')));
   await page.waitForSelector('.tabloh-map.leaflet-container');
   await page.waitForSelector('.tabloh-street-label');
   assert.equal(await page.locator('body').getAttribute('data-p7-mode'),display);
   if(process.env.SHOTS){await page.waitForTimeout(650);await page.screenshot({path:process.env.SHOTS+'/roads-'+mode+'-'+display+'.png'})}
   assert.deepEqual(remote.filter(x=>/photon|nominatim|osrm/.test(x)),[]);
   assert.deepEqual(errors,[]);
   console.log('PASS',mode,width,height,lang,display);
   await page.close();
  }
 }finally{await browser?.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
